import { normalizeDomain } from '@/shared/lib/domain'
import type { ApiVaultItem } from '@/shared/api/types'
import { apiFetch } from './apiProxy'
import {
  decryptWithVault,
  encryptWithVault,
  ensureSessionRestored,
} from './vaultSession'

function unwrap<T>(body: T | { data: T }): T {
  if (body && typeof body === 'object' && 'data' in (body as object)) {
    return (body as { data: T }).data
  }
  return body as T
}

export async function getLoginsForDomain(domain: string): Promise<
  { id: string; name: string; domain: string; username: string; password: string }[]
> {
  if ((await ensureSessionRestored()) !== 'unlocked') return []
  const host = normalizeDomain(domain)

  const never = await chrome.storage.local.get('envault.never')
  const neverList = (never['envault.never'] as string[] | undefined) ?? []
  if (neverList.includes(host) || neverList.includes(domain)) return []

  const exceptions = await chrome.storage.local.get('envault.autofillExceptions')
  const exceptionList =
    (exceptions['envault.autofillExceptions'] as string[] | undefined) ?? []
  if (exceptionList.includes(host)) return []

  try {
    const body = await apiFetch<ApiVaultItem[] | { data: ApiVaultItem[] }>(
      '/vault-items?type=login',
    )
    const items = unwrap(body)
    const matches = []
    for (const item of items) {
      const d = normalizeDomain(item.domain ?? '')
      if (
        !d ||
        !(d === host || host.endsWith(`.${d}`) || d.endsWith(`.${host}`))
      ) {
        continue
      }
      const secret = JSON.parse(
        await decryptWithVault(item.ciphertext, item.iv),
      ) as { username?: string; password?: string }
      matches.push({
        id: item.id,
        name: item.name,
        domain: d,
        username: item.username ?? secret.username ?? '',
        password: secret.password ?? '',
      })
    }
    return matches
  } catch {
    return []
  }
}

export async function saveCapturedLogin(input: {
  domain: string
  username: string
  password: string
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if ((await ensureSessionRestored()) !== 'unlocked') {
    return { ok: false, error: 'Vault is locked' }
  }
  if (!input.password) {
    return { ok: false, error: 'Empty password' }
  }

  try {
    const domain = normalizeDomain(input.domain)
    const existing = await getLoginsForDomain(domain)
    const match = existing.find(
      (l) => l.username.toLowerCase() === input.username.toLowerCase(),
    )

    const payload = await encryptWithVault(
      JSON.stringify({
        username: input.username,
        password: input.password,
      }),
    )

    const body = {
      type: 'login',
      name: domain,
      domain,
      username: input.username,
      ciphertext: payload.ciphertext,
      iv: payload.iv,
    }

    const saved = unwrap(
      match
        ? await apiFetch<ApiVaultItem | { data: ApiVaultItem }>(
            `/vault-items/${match.id}`,
            { method: 'PUT', body: JSON.stringify(body) },
          )
        : await apiFetch<ApiVaultItem | { data: ApiVaultItem }>('/vault-items', {
            method: 'POST',
            body: JSON.stringify(body),
          }),
    )

    void apiFetch('/login-capture-events', {
      method: 'POST',
      body: JSON.stringify({ domain, action: 'captured' }),
    }).catch(() => undefined)

    return { ok: true, id: saved.id }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Save failed',
    }
  }
}

export async function isAutofillAllowed(domain: string): Promise<boolean> {
  if ((await ensureSessionRestored()) !== 'unlocked') return false
  const host = normalizeDomain(domain)
  const never = await chrome.storage.local.get('envault.never')
  const neverList = (never['envault.never'] as string[] | undefined) ?? []
  if (neverList.includes(host) || neverList.includes(domain)) return false
  const exceptions = await chrome.storage.local.get('envault.autofillExceptions')
  const exceptionList =
    (exceptions['envault.autofillExceptions'] as string[] | undefined) ?? []
  return !exceptionList.includes(host)
}
