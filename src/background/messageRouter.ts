import type {
  ExtensionRequest,
  ExtensionResponse,
} from '@/shared/types/messages'
import { ApiError, apiFetch } from './apiProxy'
import { clearAutoLockAlarm, scheduleAutoLock } from './autoLock'
import {
  clearPendingCapture,
  markCaptureSticky,
  pullPendingCaptureForTab,
  stashPendingCapture,
} from './pendingCapture'
import {
  getLoginsForDomain,
  isAutofillAllowed,
  saveCapturedLogin,
} from './vaultBlob'
import {
  decryptWithVault,
  encryptWithPassword,
  encryptWithVault,
  ensureSessionRestored,
  getAutoLockAt,
  lockVault,
  unlockVault,
  recoverVaultWithCode,
  wrapVaultKeyForRecovery,
} from './vaultSession'

export function handleMessage(
  message: ExtensionRequest,
  sender?: chrome.runtime.MessageSender,
): Promise<ExtensionResponse> | ExtensionResponse {
  switch (message.type) {
    case 'PING':
      return { type: 'PONG', at: Date.now() }

    case 'CAPTURE_LOGIN_SEEN': {
      const tabId = sender?.tab?.id
      if (tabId == null) {
        return {
          type: 'CAPTURE_LOGIN_SEEN_RESULT' as const,
          ok: false,
        }
      }
      return stashPendingCapture(tabId, {
        domain: message.domain,
        username: message.username,
        password: message.password,
        captureUrl: message.captureUrl || sender?.tab?.url || '',
      }).then(() => ({
        type: 'CAPTURE_LOGIN_SEEN_RESULT' as const,
        ok: true,
      }))
    }

    case 'CLEAR_PENDING_CAPTURE':
      return clearPendingCapture(sender?.tab?.id).then(() => ({
        type: 'CLEAR_PENDING_CAPTURE_RESULT' as const,
        ok: true as const,
      }))

    case 'GET_PENDING_CAPTURE': {
      const tabId = sender?.tab?.id
      if (tabId == null) {
        return {
          type: 'GET_PENDING_CAPTURE_RESULT' as const,
          pending: null,
          unlocked: false,
        }
      }
      return pullPendingCaptureForTab(tabId, message.url).then((r) => ({
        type: 'GET_PENDING_CAPTURE_RESULT' as const,
        pending: r.pending,
        unlocked: r.unlocked,
      }))
    }

    case 'MARK_CAPTURE_SHOWN': {
      const tabId = sender?.tab?.id
      if (tabId == null) {
        return {
          type: 'MARK_CAPTURE_SHOWN_RESULT' as const,
          ok: true as const,
        }
      }
      return markCaptureSticky(tabId).then(() => ({
        type: 'MARK_CAPTURE_SHOWN_RESULT' as const,
        ok: true as const,
      }))
    }

    case 'VAULT_STATUS':
      return ensureSessionRestored().then((status) => ({
        type: 'VAULT_STATUS_RESULT' as const,
        status,
        autoLockAt: getAutoLockAt(),
      }))

    case 'VAULT_LOCK':
      return lockVault()
        .then(async () => {
          await clearAutoLockAlarm()
          return {
            type: 'VAULT_LOCK_RESULT' as const,
            status: 'locked' as const,
          }
        })
        .catch(async () => {
          await clearAutoLockAlarm()
          return {
            type: 'VAULT_LOCK_RESULT' as const,
            status: 'locked' as const,
          }
        })

    case 'VAULT_UNLOCK':
      return unlockVault({
        masterPassword: message.masterPassword,
        saltB64: message.saltB64,
        wrappedVaultKeyB64: message.wrappedVaultKeyB64,
        autoLockMs: message.autoLockMs,
      })
        .then(async (result) => {
          await scheduleAutoLock(result.autoLockAt)
          return {
            type: 'VAULT_UNLOCK_RESULT' as const,
            ok: true as const,
            saltB64: result.saltB64,
            wrappedVaultKeyB64: result.wrappedVaultKeyB64,
            status: 'unlocked' as const,
            autoLockAt: result.autoLockAt,
          }
        })
        .catch((err: unknown) => ({
          type: 'VAULT_UNLOCK_RESULT' as const,
          ok: false as const,
          error: err instanceof Error ? err.message : 'Unlock failed',
        }))

    case 'VAULT_ENCRYPT':
      return encryptWithVault(message.plaintext)
        .then((payload) => ({
          type: 'VAULT_ENCRYPT_RESULT' as const,
          ok: true as const,
          ciphertext: payload.ciphertext,
          iv: payload.iv,
        }))
        .catch((err: unknown) => ({
          type: 'VAULT_ENCRYPT_RESULT' as const,
          ok: false as const,
          error: err instanceof Error ? err.message : 'Encrypt failed',
        }))

    case 'VAULT_DECRYPT':
      return decryptWithVault(message.ciphertext, message.iv)
        .then((plaintext) => ({
          type: 'VAULT_DECRYPT_RESULT' as const,
          ok: true as const,
          plaintext,
        }))
        .catch((err: unknown) => ({
          type: 'VAULT_DECRYPT_RESULT' as const,
          ok: false as const,
          error: err instanceof Error ? err.message : 'Decrypt failed',
        }))

    case 'VAULT_WRAP_RECOVERY':
      return wrapVaultKeyForRecovery(message.recoveryCode)
        .then((result) => ({
          type: 'VAULT_WRAP_RECOVERY_RESULT' as const,
          ok: true as const,
          recoveryKitWrappedKey: result.recoveryKitWrappedKey,
        }))
        .catch((err: unknown) => ({
          type: 'VAULT_WRAP_RECOVERY_RESULT' as const,
          ok: false as const,
          error: err instanceof Error ? err.message : 'Wrap failed',
        }))

    case 'VAULT_RECOVER':
      return recoverVaultWithCode({
        recoveryCode: message.recoveryCode,
        recoveryKitWrappedKey: message.recoveryKitWrappedKey,
        newMasterPassword: message.newMasterPassword,
        autoLockMs: message.autoLockMs,
      })
        .then(async (result) => {
          await scheduleAutoLock(result.autoLockAt)
          return {
            type: 'VAULT_RECOVER_RESULT' as const,
            ok: true as const,
            saltB64: result.saltB64,
            wrappedVaultKeyB64: result.wrappedVaultKeyB64,
            recoveryKitWrappedKey: result.recoveryKitWrappedKey,
            status: 'unlocked' as const,
            autoLockAt: result.autoLockAt,
          }
        })
        .catch((err: unknown) => ({
          type: 'VAULT_RECOVER_RESULT' as const,
          ok: false as const,
          error: err instanceof Error ? err.message : 'Recovery failed',
        }))

    case 'PASSWORD_ENCRYPT':
      return encryptWithPassword(message.password, message.plaintext)
        .then((blob) => ({
          type: 'PASSWORD_ENCRYPT_RESULT' as const,
          ok: true as const,
          blob,
        }))
        .catch((err: unknown) => ({
          type: 'PASSWORD_ENCRYPT_RESULT' as const,
          ok: false as const,
          error: err instanceof Error ? err.message : 'Encrypt failed',
        }))

    case 'API_PROXY':
      return apiFetch(message.path, {
        method: message.method ?? (message.body ? 'POST' : 'GET'),
        body: message.body !== undefined ? JSON.stringify(message.body) : undefined,
        auth: message.auth !== false,
      })
        .then((data) => ({
          type: 'API_PROXY_RESULT' as const,
          ok: true as const,
          data,
        }))
        .catch((err: unknown) => {
          if (err instanceof ApiError) {
            return {
              type: 'API_PROXY_RESULT' as const,
              ok: false as const,
              status: err.status,
              error: err.message,
              body: err.body,
            }
          }
          return {
            type: 'API_PROXY_RESULT' as const,
            ok: false as const,
            status: 0,
            error: err instanceof Error ? err.message : 'Network error',
          }
        })

    case 'GET_LOGINS_FOR_DOMAIN':
      return getLoginsForDomain(message.domain).then((logins) => ({
        type: 'GET_LOGINS_FOR_DOMAIN_RESULT' as const,
        logins,
      }))

    case 'SAVE_CAPTURED_LOGIN':
      return saveCapturedLogin(message).then((result) =>
        result.ok
          ? {
              type: 'SAVE_CAPTURED_LOGIN_RESULT' as const,
              ok: true as const,
              id: result.id,
            }
          : {
              type: 'SAVE_CAPTURED_LOGIN_RESULT' as const,
              ok: false as const,
              error: result.error,
            },
      )

    case 'AUTOFILL_ALLOWED':
      return ensureSessionRestored().then(async (status) => {
        const allowed = await isAutofillAllowed(message.domain)
        return {
          type: 'AUTOFILL_ALLOWED_RESULT' as const,
          allowed,
          unlocked: status === 'unlocked',
        }
      })

    default: {
      return {
        type: 'VAULT_UNLOCK_RESULT',
        ok: false,
        error: 'Unknown message type',
      }
    }
  }
}
