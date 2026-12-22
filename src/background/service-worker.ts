import type { ExtensionRequest } from '@/shared/types/messages'
import { registerAutoLockListener } from './autoLock'
import { handleMessage } from './messageRouter'
import { registerPendingCaptureNavigation } from './pendingCapture'

registerAutoLockListener()
registerPendingCaptureNavigation()

chrome.runtime.onInstalled.addListener(() => {
  console.info('[Envault] extension installed / updated')
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const req = message as ExtensionRequest
  // SW → content prompt messages are handled in the content script listener
  if ((req as { type?: string }).type === 'SHOW_SAVE_PROMPT') {
    return false
  }

  try {
    const result = handleMessage(req, sender)

    if (result instanceof Promise) {
      void result
        .then(sendResponse)
        .catch((err: unknown) => {
          console.error('[Envault] message handler failed', req.type, err)
          sendResponse({
            type: 'ERROR',
            error: err instanceof Error ? err.message : String(err),
          })
        })
      return true
    }

    sendResponse(result)
    return false
  } catch (err) {
    console.error('[Envault] message handler threw', req.type, err)
    sendResponse({
      type: 'ERROR',
      error: err instanceof Error ? err.message : String(err),
    })
    return false
  }
})

console.info('[Envault] background service worker ready')
