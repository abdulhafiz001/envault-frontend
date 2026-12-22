import { create } from 'zustand'
import { sendMessage } from '@/shared/messaging/client'
import type {
  VaultDecryptResponse,
  VaultEncryptResponse,
  VaultStatus,
  VaultStatusResponse,
  VaultUnlockResponse,
  VaultRecoverResponse,
  VaultWrapRecoveryResponse,
} from '@/shared/types/messages'

export const VAULT_LOCKED_ERROR = 'VAULT_LOCKED'

interface VaultUiState {
  status: VaultStatus
  autoLockAt: number | null
  busy: boolean
  lastError: string | null

  refreshStatus: () => Promise<VaultStatus>
  /** Ask the service worker — source of truth. Marks UI locked if SW has no key. */
  ensureUnlocked: () => Promise<void>
  markLocked: () => void
  unlock: (opts: {
    masterPassword: string
    saltB64?: string
    wrappedVaultKeyB64?: string
    autoLockMs?: number
  }) => Promise<{
    ok: boolean
    saltB64?: string
    wrappedVaultKeyB64?: string
    error?: string
  }>
  lock: () => Promise<void>
  encrypt: (plaintext: string) => Promise<{ ciphertext: string; iv: string }>
  decrypt: (ciphertext: string, iv: string) => Promise<string>
  wrapRecovery: (recoveryCode: string) => Promise<string>
  recoverWithCode: (opts: {
    recoveryCode: string
    recoveryKitWrappedKey: string
    newMasterPassword: string
    autoLockMs?: number
  }) => Promise<{
    ok: boolean
    saltB64?: string
    wrappedVaultKeyB64?: string
    recoveryKitWrappedKey?: string
    error?: string
  }>
}

function isLockedError(message: string | undefined): boolean {
  if (!message) return false
  return /vault is locked|VAULT_LOCKED/i.test(message)
}

export const useVaultStore = create<VaultUiState>((set, get) => ({
  status: 'locked',
  autoLockAt: null,
  busy: false,
  lastError: null,

  refreshStatus: async () => {
    try {
      const res = await sendMessage<VaultStatusResponse>({ type: 'VAULT_STATUS' })
      if (!res || res.type !== 'VAULT_STATUS_RESULT') {
        set({ status: 'locked', autoLockAt: null })
        return 'locked'
      }
      set({ status: res.status, autoLockAt: res.autoLockAt })
      return res.status
    } catch {
      set({ status: 'locked', autoLockAt: null })
      return 'locked'
    }
  },

  markLocked: () => {
    set({ status: 'locked', autoLockAt: null })
  },

  ensureUnlocked: async () => {
    const status = await get().refreshStatus()
    if (status !== 'unlocked') {
      set({ status: 'locked', autoLockAt: null })
      throw new Error(VAULT_LOCKED_ERROR)
    }
  },

  unlock: async ({
    masterPassword,
    saltB64,
    wrappedVaultKeyB64,
    autoLockMs,
  }) => {
    set({ busy: true, lastError: null })
    try {
      const res = await sendMessage<VaultUnlockResponse>({
        type: 'VAULT_UNLOCK',
        masterPassword,
        saltB64,
        wrappedVaultKeyB64,
        autoLockMs,
      })

      if (!res?.ok) {
        set({
          busy: false,
          lastError: res && 'error' in res ? res.error : 'Unlock failed',
          status: 'locked',
        })
        return {
          ok: false,
          error: res && 'error' in res ? res.error : 'Unlock failed',
        }
      }

      set({
        busy: false,
        status: 'unlocked',
        autoLockAt: res.autoLockAt ?? null,
        lastError: null,
      })
      return {
        ok: true,
        saltB64: res.saltB64,
        wrappedVaultKeyB64: res.wrappedVaultKeyB64,
      }
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unlock failed'
      set({ busy: false, lastError: error, status: 'locked' })
      return { ok: false, error }
    }
  },

  lock: async () => {
    try {
      await sendMessage({ type: 'VAULT_LOCK' })
    } catch {
      // still mark locked locally
    }
    set({ status: 'locked', autoLockAt: null })
  },

  encrypt: async (plaintext) => {
    await get().ensureUnlocked()
    const res = await sendMessage<VaultEncryptResponse>({
      type: 'VAULT_ENCRYPT',
      plaintext,
    })
    if (!res || res.type !== 'VAULT_ENCRYPT_RESULT') {
      throw new Error('Background worker did not respond. Reload the extension.')
    }
    if (!res.ok) {
      if (isLockedError(res.error)) {
        get().markLocked()
        throw new Error(VAULT_LOCKED_ERROR)
      }
      throw new Error(res.error ?? 'Encrypt failed')
    }
    return { ciphertext: res.ciphertext, iv: res.iv }
  },

  decrypt: async (ciphertext, iv) => {
    await get().ensureUnlocked()
    const res = await sendMessage<VaultDecryptResponse>({
      type: 'VAULT_DECRYPT',
      ciphertext,
      iv,
    })
    if (!res || res.type !== 'VAULT_DECRYPT_RESULT') {
      throw new Error('Background worker did not respond. Reload the extension.')
    }
    if (!res.ok) {
      if (isLockedError(res.error)) {
        get().markLocked()
        throw new Error(VAULT_LOCKED_ERROR)
      }
      throw new Error(res.error ?? 'Decrypt failed')
    }
    return res.plaintext
  },

  wrapRecovery: async (recoveryCode) => {
    await get().ensureUnlocked()
    const res = await sendMessage<VaultWrapRecoveryResponse>({
      type: 'VAULT_WRAP_RECOVERY',
      recoveryCode,
    })
    if (!res.ok) throw new Error(res.error ?? 'Recovery wrap failed')
    return res.recoveryKitWrappedKey
  },

  recoverWithCode: async ({
    recoveryCode,
    recoveryKitWrappedKey,
    newMasterPassword,
    autoLockMs,
  }) => {
    set({ busy: true, lastError: null })
    try {
      const res = await sendMessage<VaultRecoverResponse>({
        type: 'VAULT_RECOVER',
        recoveryCode,
        recoveryKitWrappedKey,
        newMasterPassword,
        autoLockMs,
      })
      if (!res?.ok) {
        set({
          busy: false,
          lastError: res && 'error' in res ? res.error : 'Recovery failed',
          status: 'locked',
        })
        return {
          ok: false,
          error: res && 'error' in res ? res.error : 'Recovery failed',
        }
      }
      set({
        busy: false,
        status: 'unlocked',
        autoLockAt: res.autoLockAt ?? null,
        lastError: null,
      })
      return {
        ok: true,
        saltB64: res.saltB64,
        wrappedVaultKeyB64: res.wrappedVaultKeyB64,
        recoveryKitWrappedKey: res.recoveryKitWrappedKey,
      }
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Recovery failed'
      set({ busy: false, lastError: error, status: 'locked' })
      return { ok: false, error }
    }
  },
}))
