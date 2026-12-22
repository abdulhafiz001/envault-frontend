import { normalizeDomain } from '@/shared/lib/domain'
import { getLoginsForDomain } from './vaultBlob'
import { ensureSessionRestored } from './vaultSession'

const STORAGE_KEY = 'envault.pendingCaptures.v3'
const CAPTURE_TTL_MS = 10 * 60 * 1000

/** Wait this long after the *last* navigation before the first push. */
const SETTLE_MS = 1_800
/** Once shown at least once, re-inject faster across follow-up redirects. */
const RESTICKY_MS = 700

export type PendingCapture = {
  tabId: number
  domain: string
  username: string
  password: string
  captureUrl: string
  at: number
  sticky?: boolean
}

type PendingMap = Record<string, PendingCapture>

/** tabId → timer to push prompt after navigation settles */
const showTimers = new Map<number, ReturnType<typeof setTimeout>>()
/** Monotonic sequence per tab to avoid async timer races */
const scheduleSeq = new Map<number, number>()

export function sameSite(a: string, b: string): boolean {
  const x = normalizeDomain(a)
  const y = normalizeDomain(b)
  if (!x || !y) return false
  if (x === y) return true
  // Dev convenience: localhost ↔ 127.0.0.1
  if (
    (x === 'localhost' || x === '127.0.0.1') &&
    (y === 'localhost' || y === '127.0.0.1')
  ) {
    return true
  }
  if (x.endsWith(`.${y}`) || y.endsWith(`.${x}`)) return true
  const parts = (d: string) => d.split('.').filter(Boolean)
  const xp = parts(x)
  const yp = parts(y)
  if (xp.length < 2 || yp.length < 2) return false
  return xp.slice(-2).join('.') === yp.slice(-2).join('.')
}

async function readMap(): Promise<PendingMap> {
  const data = await chrome.storage.session.get(STORAGE_KEY)
  const raw = (data[STORAGE_KEY] as PendingMap | undefined) ?? {}
  const now = Date.now()
  let mutated = false
  const clean: PendingMap = {}
  for (const [k, v] of Object.entries(raw)) {
    if (v?.password && now - v.at <= CAPTURE_TTL_MS) {
      clean[k] = v
    } else {
      mutated = true
    }
  }
  if (mutated) {
    await chrome.storage.session.set({ [STORAGE_KEY]: clean })
  }
  return clean
}

async function writeMap(map: PendingMap): Promise<void> {
  await chrome.storage.session.set({ [STORAGE_KEY]: map })
}

export async function stashPendingCapture(
  tabId: number,
  input: {
    domain: string
    username: string
    password: string
    captureUrl?: string
  },
): Promise<void> {
  if (!input.password) return
  const map = await readMap()
  const pending: PendingCapture = {
    tabId,
    domain: normalizeDomain(input.domain),
    username: input.username,
    password: input.password,
    captureUrl: input.captureUrl || '',
    at: Date.now(),
    sticky: false,
  }
  map[String(tabId)] = pending
  await writeMap(map)

  // Also schedule a check in case the login succeeds in-place (SPA / same URL)
  if (pending.captureUrl.startsWith('http')) {
    scheduleSavePrompt(tabId, pending.captureUrl)
  }
}

export async function clearPendingCapture(tabId?: number): Promise<void> {
  if (tabId != null) {
    const t = showTimers.get(tabId)
    if (t) clearTimeout(t)
    showTimers.delete(tabId)
    scheduleSeq.set(tabId, (scheduleSeq.get(tabId) ?? 0) + 1)
    const map = await readMap()
    if (map[String(tabId)]) {
      delete map[String(tabId)]
      await writeMap(map)
    }
    return
  }

  for (const t of showTimers.values()) clearTimeout(t)
  showTimers.clear()
  await chrome.storage.session.remove(STORAGE_KEY)
}

export async function getPendingCaptureForTab(
  tabId: number,
): Promise<PendingCapture | null> {
  const map = await readMap()
  return map[String(tabId)] ?? null
}

export async function markCaptureSticky(tabId: number): Promise<void> {
  const map = await readMap()
  const pending = map[String(tabId)]
  if (!pending || pending.sticky) return
  map[String(tabId)] = { ...pending, sticky: true }
  await writeMap(map)
}

async function isNeverDomain(domain: string, host: string): Promise<boolean> {
  const never = await chrome.storage.local.get('envault.never')
  const neverList = (never['envault.never'] as string[] | undefined) ?? []
  const d = normalizeDomain(domain)
  const h = normalizeDomain(host)
  return (
    neverList.includes(d) ||
    neverList.includes(h) ||
    neverList.includes(domain) ||
    neverList.includes(host)
  )
}

/**
 * Called by content script on boot / SPA transition to pull any pending capture
 * for its tab. Resilient even if the service worker restarted mid-redirect.
 */
export async function pullPendingCaptureForTab(
  tabId: number,
  url: string,
): Promise<{
  pending: {
    domain: string
    username: string
    password: string
    sticky?: boolean
    mode?: 'save' | 'update'
  } | null
  unlocked: boolean
}> {
  const unlocked = (await ensureSessionRestored()) === 'unlocked'
  if (!url.startsWith('http')) return { pending: null, unlocked }

  let host = ''
  try {
    host = new URL(url).hostname
  } catch {
    return { pending: null, unlocked }
  }

  const map = await readMap()
  // Prefer exact tabId match; fall back to recent same-site capture (e.g. OAuth popup/new tab)
  let pending: PendingCapture | undefined = map[String(tabId)]
  if (!pending) {
    const now = Date.now()
    pending = Object.values(map).find(
      (p) => now - p.at < 90_000 && sameSite(p.domain, host),
    )
    if (pending) {
      // Adopt into current tabId so Clear/Save applies cleanly
      map[String(tabId)] = { ...pending, tabId }
      await writeMap(map)
    }
  }

  if (!pending || !sameSite(pending.domain, host)) {
    return { pending: null, unlocked }
  }

  if (await isNeverDomain(pending.domain, host)) {
    await clearPendingCapture(tabId)
    return { pending: null, unlocked }
  }

  let mode: 'save' | 'update' = 'save'
  if (unlocked) {
    const existing = await getLoginsForDomain(pending.domain)
    const userLower = pending.username.trim().toLowerCase()

    // Already saved with the exact same credentials — don't nag the user again
    const exactMatch = existing.find((l) => {
      const savedUser = l.username.trim().toLowerCase()
      if (userLower) {
        return savedUser === userLower && l.password === pending.password
      }
      return l.password === pending.password
    })
    if (exactMatch) {
      await clearPendingCapture(tabId)
      return { pending: null, unlocked }
    }

    // Same username exists with a different password — offer to update it
    if (
      userLower &&
      existing.some((l) => l.username.trim().toLowerCase() === userLower)
    ) {
      mode = 'update'
    }
  }

  return {
    pending: {
      domain: pending.domain,
      username: pending.username,
      password: pending.password,
      sticky: pending.sticky,
      mode,
    },
    unlocked,
  }
}

/**
 * Debounced push from SW navigation events.
 * Uses a monotonic sequence token so async storage reads cannot leak old timers.
 */
export function scheduleSavePrompt(tabId: number, url: string): void {
  const existing = showTimers.get(tabId)
  if (existing) clearTimeout(existing)
  showTimers.delete(tabId)

  const seq = (scheduleSeq.get(tabId) ?? 0) + 1
  scheduleSeq.set(tabId, seq)

  void getPendingCaptureForTab(tabId).then((pending) => {
    if (!pending) return
    if (scheduleSeq.get(tabId) !== seq) return
    const delay = pending.sticky ? RESTICKY_MS : SETTLE_MS
    const timer = setTimeout(() => {
      if (scheduleSeq.get(tabId) !== seq) return
      showTimers.delete(tabId)
      void tryShowSavePrompt(tabId, url)
    }, delay)
    showTimers.set(tabId, timer)
  })
}

async function tryShowSavePrompt(tabId: number, url: string): Promise<void> {
  const { pending, unlocked } = await pullPendingCaptureForTab(tabId, url)
  if (!pending) return

  try {
    const res = (await chrome.tabs.sendMessage(tabId, {
      type: 'SHOW_SAVE_PROMPT',
      domain: pending.domain,
      username: pending.username,
      password: pending.password,
      unlocked,
      mode: pending.mode ?? 'save',
    })) as { shown?: boolean } | undefined

    if (res?.shown === true) {
      await markCaptureSticky(tabId)
    }
  } catch {
    // Content script not ready yet — it will pull on boot via GET_PENDING_CAPTURE
  }
}

function onNavSettle(tabId: number, url: string | undefined): void {
  if (!url?.startsWith('http')) return
  void getPendingCaptureForTab(tabId).then((pending) => {
    if (!pending) return
    scheduleSavePrompt(tabId, url)
  })
}

export function registerPendingCaptureNavigation(): void {
  chrome.webNavigation.onCompleted.addListener((details) => {
    if (details.frameId !== 0) return
    onNavSettle(details.tabId, details.url)
  })

  chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
    if (details.frameId !== 0) return
    onNavSettle(details.tabId, details.url)
  })

  chrome.webNavigation.onReferenceFragmentUpdated.addListener((details) => {
    if (details.frameId !== 0) return
    onNavSettle(details.tabId, details.url)
  })

  chrome.tabs.onRemoved.addListener((tabId) => {
    void clearPendingCapture(tabId)
  })
}
