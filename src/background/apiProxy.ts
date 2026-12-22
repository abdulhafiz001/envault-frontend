import { API_BASE_URL } from '@/shared/api/config'
import { clearSession, getToken, setToken } from '@/shared/storage/authStorage'

export class ApiError extends Error {
  status: number
  body: unknown

  constructor(status: number, message: string, body?: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

const REQUEST_TIMEOUT_MS = 20_000

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const { auth = true, headers: initHeaders, signal: outerSignal, ...rest } =
    init
  const headers = new Headers(initHeaders)
  if (!headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json')
  }
  headers.set('Accept', 'application/json')

  if (auth) {
    const token = await getToken()
    if (!token) throw new ApiError(401, 'Not authenticated')
    headers.set('Authorization', `Bearer ${token}`)
  }

  const url = path.startsWith('http')
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  if (outerSignal) {
    if (outerSignal.aborted) controller.abort()
    else {
      outerSignal.addEventListener('abort', () => controller.abort(), {
        once: true,
      })
    }
  }

  let res: Response
  try {
    res = await fetch(url, {
      ...rest,
      headers,
      signal: controller.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        0,
        `Request timed out — is the API running at ${API_BASE_URL}?`,
      )
    }
    throw new ApiError(
      0,
      err instanceof Error
        ? err.message
        : `Network error talking to ${API_BASE_URL}`,
    )
  } finally {
    clearTimeout(timer)
  }

  const text = await res.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }

  if (!res.ok) {
    if (res.status === 401 && auth) {
      await setToken(null)
    }
    const message =
      typeof body === 'object' &&
      body &&
      'message' in body &&
      typeof (body as { message: unknown }).message === 'string'
        ? (body as { message: string }).message
        : `Request failed (${res.status})`
    throw new ApiError(res.status, message, body)
  }

  return body as T
}

export async function apiLogout(): Promise<void> {
  try {
    await apiFetch('/logout', { method: 'POST' })
  } catch {
    // ignore network/logout errors
  }
  await clearSession()
}
