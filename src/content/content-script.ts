import { showAutofillMenu } from './autofillMenu'
import {
  getActiveCapturePrompt,
  showCapturePrompt,
} from './capturePrompt'
import {
  collectLoginFields,
  findAllPasswordFields,
  findPasswordFields,
  getRememberedUsernameForOrigin,
  isPasswordInput,
  isUsernameLikeInput,
  markPasswordField,
  rememberUsernameForOrigin,
} from './formDetector'

const host = location.hostname
let lastCaptureAt = 0
let lastCaptureSig = ''

/** Continuously tracks the most recently typed/filled credentials on this page. */
let lastEntered: { username: string; password: string; at: number } | null =
  null
/** Tracks credentials just autofilled from Envault so we don't prompt to re-save them. */
let lastAutofilled: { username: string; password: string; at: number } | null =
  null
let stashedCurrentEntry = false
let spaWatchTimer: ReturnType<typeof setInterval> | null = null
let pendingPromptTimer: ReturnType<typeof setTimeout> | null = null

async function send<T>(message: unknown): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>
}

function wireAutofill(): void {
  for (const password of findPasswordFields()) {
    markPasswordField(password)
    if (password.dataset.envaultBound) continue
    password.dataset.envaultBound = '1'
    const fields = collectLoginFields(password)
    const target = fields.username ?? password

    target.addEventListener('focus', () => {
      void (async () => {
        try {
          const allowed = await send<{
            allowed: boolean
            unlocked: boolean
          }>({ type: 'AUTOFILL_ALLOWED', domain: host })
          if (!allowed?.allowed || !allowed?.unlocked) return

          const res = await send<{
            logins: {
              id: string
              username: string
              password: string
              domain: string
            }[]
          }>({ type: 'GET_LOGINS_FOR_DOMAIN', domain: host })

          showAutofillMenu(
            target,
            res.logins.map((l) => ({
              id: l.id,
              username: l.username,
              domain: l.domain,
            })),
            (id) => {
              const login = res.logins.find((l) => l.id === id)
              if (!login) return
              lastAutofilled = {
                username: login.username.trim().toLowerCase(),
                password: login.password,
                at: Date.now(),
              }
              if (fields.username) {
                fields.username.value = login.username
                fields.username.dispatchEvent(
                  new Event('input', { bubbles: true }),
                )
              }
              fields.password.value = login.password
              fields.password.dispatchEvent(
                new Event('input', { bubbles: true }),
              )
            },
          )
        } catch {
          // Extension reloaded / context invalidated
        }
      })()
    })
  }
}

function resolveUsername(password: HTMLInputElement | null): string {
  if (password) {
    const fields = collectLoginFields(password)
    const fromField = fields.username?.value?.trim() ?? ''
    if (fromField) {
      rememberUsernameForOrigin(fromField)
      return fromField
    }
  }
  return getRememberedUsernameForOrigin()
}

function updateLastEnteredFromPassword(password: HTMLInputElement): void {
  if (!password.value) return
  const username = resolveUsername(password)
  lastEntered = {
    username,
    password: password.value,
    at: Date.now(),
  }
  stashedCurrentEntry = false
}

/**
 * Stash credentials in the service worker immediately (survives navigation).
 * Also starts an SPA watcher in case login succeeds without a page reload.
 */
function stashCapture(username: string, password: string): void {
  if (!password) return
  const cleanUser = username.trim() || getRememberedUsernameForOrigin()
  if (cleanUser) rememberUsernameForOrigin(cleanUser)

  // Skip stashing if user just autofilled these exact credentials from Envault
  if (
    lastAutofilled &&
    Date.now() - lastAutofilled.at < 5 * 60 * 1000 &&
    lastAutofilled.password === password &&
    (!cleanUser || lastAutofilled.username === cleanUser.toLowerCase())
  ) {
    return
  }

  const sig = `${host}|${cleanUser}|${password}`
  const now = Date.now()
  if (sig === lastCaptureSig && now - lastCaptureAt < 2000) return
  lastCaptureSig = sig
  lastCaptureAt = now
  stashedCurrentEntry = true

  void send({
    type: 'CAPTURE_LOGIN_SEEN',
    domain: host,
    username: cleanUser,
    password,
    captureUrl: location.href,
  }).catch(() => undefined)

  watchForSpaLoginSuccess()
}

function captureFromPassword(password: HTMLInputElement): void {
  if (!password.value) return
  stashCapture(resolveUsername(password), password.value)
}

function captureBestAvailable(scope?: ParentNode): void {
  const passwords = scope
    ? findAllPasswordFields(scope)
    : findPasswordFields()
  const filled =
    passwords.find((p) => Boolean(p.value)) ??
    findAllPasswordFields().find((p) => Boolean(p.value))
  if (filled?.value) {
    captureFromPassword(filled)
    return
  }
  if (lastEntered?.password && Date.now() - lastEntered.at < 2 * 60 * 1000) {
    stashCapture(lastEntered.username, lastEntered.password)
  }
}

function wireCapture(): void {
  // Continuously record typed/autofilled username & password values
  const onFieldActivity = (event: Event) => {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) return
    if (isPasswordInput(target)) {
      if (target.value) updateLastEnteredFromPassword(target)
      return
    }
    if (isUsernameLikeInput(target) && target.value.trim()) {
      rememberUsernameForOrigin(target.value)
      if (lastEntered && Date.now() - lastEntered.at < 2 * 60 * 1000) {
        lastEntered = { ...lastEntered, username: target.value.trim() }
      }
    }
  }

  document.addEventListener('input', onFieldActivity, true)
  document.addEventListener('change', onFieldActivity, true)

  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target
      if (!(form instanceof HTMLFormElement)) return
      captureBestAvailable(form)
    },
    true,
  )

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const btn = target.closest(
        'button, input[type="submit"], input[type="button"], [role="button"], a[role="button"]',
      )
      if (!btn) return

      const form = btn.closest('form')
      const isSubmitBtn =
        (btn instanceof HTMLButtonElement &&
          (btn.type === 'submit' || !btn.getAttribute('type'))) ||
        (btn instanceof HTMLInputElement && btn.type === 'submit')

      const label = (
        btn.textContent ||
        (btn as HTMLInputElement).value ||
        btn.getAttribute('aria-label') ||
        ''
      )
        .toLowerCase()
        .trim()

      const looksLikeLogin =
        isSubmitBtn ||
        /log\s*in|sign\s*in|sign\s*on|continue|submit|next|authenticate|enter|access|proceed|unlock/.test(
          label,
        )

      if (!looksLikeLogin) return
      captureBestAvailable(form ?? undefined)
    },
    true,
  )

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter') return
      const el = event.target
      if (!(el instanceof HTMLInputElement)) return
      if (isPasswordInput(el) || isUsernameLikeInput(el)) {
        captureBestAvailable(el.form ?? undefined)
      }
    },
    true,
  )

  // Fallback for JS-driven navigations (e.g. fetch + window.location.assign)
  const flushBeforeLeave = () => {
    if (
      !stashedCurrentEntry &&
      lastEntered?.password &&
      Date.now() - lastEntered.at < 2 * 60 * 1000
    ) {
      stashCapture(lastEntered.username, lastEntered.password)
    }
  }
  window.addEventListener('pagehide', flushBeforeLeave, true)
  window.addEventListener('beforeunload', flushBeforeLeave, true)
}

function stillOnLoginForm(): boolean {
  return findPasswordFields().length > 0
}

function presentSavePrompt(
  domain: string,
  username: string,
  password: string,
  unlocked: boolean,
  mode: 'save' | 'update' = 'save',
): boolean {
  // Don't flash while the login form is still visibly on screen
  if (stillOnLoginForm()) return false

  showCapturePrompt(
    { domain, username, unlocked, mode },
    {
      onSave: async () => {
        const res = await send<{
          type: string
          ok?: boolean
          error?: string
        }>({
          type: 'SAVE_CAPTURED_LOGIN',
          domain,
          username,
          password,
        })
        if (res?.ok) {
          void send({ type: 'CLEAR_PENDING_CAPTURE' }).catch(() => undefined)
          return { ok: true }
        }
        return {
          ok: false,
          error: res?.error || 'Could not save login',
        }
      },
      onNever: () => {
        void send({ type: 'CLEAR_PENDING_CAPTURE' }).catch(() => undefined)
        void chrome.storage.local.get('envault.never').then((data) => {
          const list = (data['envault.never'] as string[]) ?? []
          if (!list.includes(domain) && !list.includes(host)) {
            void chrome.storage.local.set({
              'envault.never': [...list, domain],
            })
          }
        })
      },
      onDismiss: () => {
        void send({ type: 'CLEAR_PENDING_CAPTURE' }).catch(() => undefined)
      },
    },
  )

  void send({ type: 'MARK_CAPTURE_SHOWN' }).catch(() => undefined)
  return true
}

function checkAndShowPendingCapture(delayMs = 1500): void {
  if (pendingPromptTimer) {
    clearTimeout(pendingPromptTimer)
    pendingPromptTimer = null
  }

  pendingPromptTimer = setTimeout(() => {
    pendingPromptTimer = null
    void (async () => {
      try {
        const res = await send<{
          type: 'GET_PENDING_CAPTURE_RESULT'
          pending: {
            domain: string
            username: string
            password: string
            sticky?: boolean
            mode?: 'save' | 'update'
          } | null
          unlocked: boolean
        }>({
          type: 'GET_PENDING_CAPTURE',
          url: location.href,
        })

        if (!res?.pending) return

        const shown = presentSavePrompt(
          res.pending.domain || host,
          res.pending.username || '',
          res.pending.password,
          res.unlocked,
          res.pending.mode ?? 'save',
        )

        if (!shown) {
          watchForSpaLoginSuccess()
        }
      } catch {
        // SW unavailable or context invalidated
      }
    })()
  }, delayMs)
}

/**
 * Watch for SPA / same-URL login completion where the password input
 * unmounts without triggering a full page reload.
 */
function watchForSpaLoginSuccess(): void {
  if (spaWatchTimer) clearInterval(spaWatchTimer)
  const startedAt = Date.now()
  let formGoneSince: number | null = null

  spaWatchTimer = setInterval(() => {
    if (Date.now() - startedAt > 30_000) {
      if (spaWatchTimer) clearInterval(spaWatchTimer)
      spaWatchTimer = null
      return
    }

    if (getActiveCapturePrompt()) {
      if (spaWatchTimer) clearInterval(spaWatchTimer)
      spaWatchTimer = null
      return
    }

    if (stillOnLoginForm()) {
      formGoneSince = null
      return
    }

    if (formGoneSince == null) {
      formGoneSince = Date.now()
      return
    }

    // Login form has been gone for at least 1.2s — show the save prompt
    if (Date.now() - formGoneSince >= 1200) {
      if (spaWatchTimer) clearInterval(spaWatchTimer)
      spaWatchTimer = null
      checkAndShowPendingCapture(0)
    }
  }, 500)
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'SHOW_SAVE_PROMPT') return
  const shown = presentSavePrompt(
    String(message.domain || host),
    String(message.username || ''),
    String(message.password || ''),
    message.unlocked !== false,
    message.mode === 'update' ? 'update' : 'save',
  )
  sendResponse({ shown })
  return true
})

wireAutofill()
wireCapture()

// Pull pending capture on page boot, BFCache restore, and hash/history changes
checkAndShowPendingCapture(1500)
window.addEventListener('pageshow', () => checkAndShowPendingCapture(1200))
window.addEventListener('hashchange', () => checkAndShowPendingCapture(1200))
window.addEventListener('popstate', () => checkAndShowPendingCapture(1200))

const mo = new MutationObserver(() => {
  wireAutofill()
  // Guard against SPA root re-renders detaching our prompt
  getActiveCapturePrompt()?.ensureMounted()
})
mo.observe(document.documentElement, { childList: true, subtree: true })
