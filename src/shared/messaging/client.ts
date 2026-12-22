import type {
  ExtensionRequest,
  ExtensionResponse,
} from '@/shared/types/messages'

const MESSAGE_TIMEOUT_MS = 25_000

export function sendMessage<T extends ExtensionResponse>(
  message: ExtensionRequest,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      reject(
        new Error(
          'Background worker timed out. Reload the extension and try again.',
        ),
      )
    }, MESSAGE_TIMEOUT_MS)

    try {
      chrome.runtime.sendMessage(message, (response) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        const err = chrome.runtime.lastError
        if (err) {
          reject(
            new Error(
              err.message?.includes('Receiving end does not exist')
                ? 'Background worker is not running. Reload the extension.'
                : err.message ||
                    'Background service worker did not respond. Reload the extension.',
            ),
          )
          return
        }
        if (response == null) {
          reject(
            new Error(
              'Empty response from background worker. Reload the extension.',
            ),
          )
          return
        }
        resolve(response as T)
      })
    } catch (err) {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    }
  })
}

export async function pingBackground(): Promise<number> {
  const res = await sendMessage<{ type: 'PONG'; at: number }>({ type: 'PING' })
  if (res?.type !== 'PONG') {
    throw new Error('Background worker did not respond to PING')
  }
  return res.at
}
