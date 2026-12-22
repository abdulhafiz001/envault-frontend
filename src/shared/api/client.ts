import { sendMessage } from '@/shared/messaging/client'
import type { ApiProxyResponse } from '@/shared/types/messages'

export class ApiClientError extends Error {
  status: number
  body: unknown

  constructor(status: number, message: string, body?: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

/** All authenticated API calls go through the background service worker. */
export async function api<T>(
  path: string,
  options: {
    method?: string
    body?: unknown
    auth?: boolean
  } = {},
): Promise<T> {
  const res = await sendMessage<ApiProxyResponse>({
    type: 'API_PROXY',
    path,
    method: options.method,
    body: options.body,
    auth: options.auth,
  })

  if (!res.ok) {
    throw new ApiClientError(res.status, res.error, res.body)
  }
  return res.data as T
}
