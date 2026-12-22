import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, ApiClientError } from '@/shared/api/client'
import type { ApiUser, ApiVaultMeta, ApiWorkspace } from '@/shared/api/types'
import {
  clearSession,
  getSession,
  setSession,
  setStoredUser,
  setVaultMeta as persistVaultMeta,
  type StoredVaultMeta,
} from '@/shared/storage/authStorage'
import type {
  AccountProfile,
  AuthScreen,
  VaultMeta,
  WorkspaceRef,
} from '@/shared/types/auth'

interface AuthState {
  hasSeenWelcome: boolean
  account: AccountProfile | null
  vaultMeta: VaultMeta | null
  workspace: WorkspaceRef | null
  screen: AuthScreen
  recoveryCode: string | null
  recoveryAcknowledged: boolean
  authBusy: boolean
  authError: string | null

  setScreen: (screen: AuthScreen) => void
  completeWelcome: () => void
  registerAccount: (input: {
    name: string
    email: string
    password: string
    passwordConfirmation: string
  }) => Promise<boolean>
  verifyEmailCode: (code: string) => Promise<boolean>
  resendVerificationCode: () => Promise<boolean>
  loginAccount: (email: string, password: string) => Promise<boolean>
  requestPasswordReset: (email: string) => Promise<boolean>
  resetAccountPassword: (input: {
    email: string
    code: string
    password: string
    passwordConfirmation: string
  }) => Promise<boolean>
  logoutAccount: () => Promise<void>
  setVaultMeta: (meta: VaultMeta) => void
  syncVaultSetup: (input: {
    saltB64: string
    wrappedVaultKeyB64: string
    recoveryKitWrappedKey: string
  }) => Promise<boolean>
  syncVaultRecover: (input: {
    saltB64: string
    wrappedVaultKeyB64: string
    recoveryKitWrappedKey: string
  }) => Promise<boolean>
  setRecoveryCode: (code: string) => void
  acknowledgeRecovery: () => void
  hydrateFromStorage: () => Promise<void>
  resolveInitialScreen: (vaultUnlocked: boolean) => AuthScreen
}

function toWorkspace(ws: ApiWorkspace): WorkspaceRef {
  return {
    workspaceId: ws.id,
    name: ws.name,
    type: ws.type,
  }
}

function toVaultMeta(v: ApiVaultMeta | null | undefined): VaultMeta | null {
  if (!v?.master_key_salt || !v.vault_key_wrapped) return null
  return {
    saltB64: v.master_key_salt,
    wrappedVaultKeyB64: v.vault_key_wrapped,
    recoveryKitWrappedKey: v.recovery_kit_wrapped_key ?? null,
    hasRecoveryKit:
      v.has_recovery_kit || Boolean(v.recovery_kit_wrapped_key),
  }
}

function toStoredVault(meta: VaultMeta): StoredVaultMeta {
  return {
    master_key_salt: meta.saltB64,
    vault_key_wrapped: meta.wrappedVaultKeyB64,
    recovery_kit_wrapped_key: meta.recoveryKitWrappedKey ?? null,
    has_recovery_kit: Boolean(
      meta.hasRecoveryKit || meta.recoveryKitWrappedKey,
    ),
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      hasSeenWelcome: false,
      account: null,
      vaultMeta: null,
      workspace: null,
      screen: 'welcome',
      recoveryCode: null,
      recoveryAcknowledged: false,
      authBusy: false,
      authError: null,

      setScreen: (screen) => set({ screen, authError: null }),

      completeWelcome: () =>
        set({
          hasSeenWelcome: true,
          screen: get().account ? 'login' : 'register',
        }),

      hydrateFromStorage: async () => {
        const session = await getSession()
        if (!session.token || !session.user) return
        set({
          account: {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
            emailVerified: session.user.email_verified,
            hasVaultSetup: session.user.has_vault_setup,
          },
          workspace: session.workspace
            ? {
                workspaceId: session.workspace.id,
                name: session.workspace.name,
                type: session.workspace.type,
              }
            : null,
          vaultMeta: session.vault
            ? toVaultMeta({
                master_key_salt: session.vault.master_key_salt,
                vault_key_wrapped: session.vault.vault_key_wrapped,
                recovery_kit_wrapped_key:
                  session.vault.recovery_kit_wrapped_key ?? null,
                has_recovery_kit: session.vault.has_recovery_kit,
                master_key_hint: session.vault.master_key_hint,
              })
            : null,
        })
      },

      registerAccount: async ({
        name,
        email,
        password,
        passwordConfirmation,
      }) => {
        set({ authBusy: true, authError: null })
        try {
          const res = await api<{
            token: string
            verification_required?: boolean
            user: ApiUser
            workspace: ApiWorkspace
          }>('/register', {
            method: 'POST',
            auth: false,
            body: {
              name,
              email,
              password,
              password_confirmation: passwordConfirmation,
              device_label: 'Envault Extension',
            },
          })

          const needsVerify =
            Boolean(res.verification_required) ||
            res.user.email_verified === false

          await setSession({
            token: res.token,
            user: res.user,
            workspace: res.workspace,
            vault: null,
          })

          set({
            authBusy: false,
            account: {
              id: res.user.id,
              name: res.user.name,
              email: res.user.email,
              emailVerified: !needsVerify,
              hasVaultSetup: false,
            },
            workspace: toWorkspace(res.workspace),
            vaultMeta: null,
            screen: needsVerify ? 'verify-email' : 'set-master',
          })
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError || err instanceof Error
              ? err.message
              : 'Registration failed'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      verifyEmailCode: async (code) => {
        set({ authBusy: true, authError: null })
        try {
          const res = await api<{
            message: string
            user: ApiUser
          }>('/email/verify', {
            method: 'POST',
            body: { code: code.trim() },
          })

          await setStoredUser({
            id: res.user.id,
            name: res.user.name,
            email: res.user.email,
            email_verified: true,
            has_vault_setup: res.user.has_vault_setup,
            master_key_hint: res.user.master_key_hint,
          })

          const hasVault = Boolean(get().vaultMeta)
          set({
            authBusy: false,
            account: {
              id: res.user.id,
              name: res.user.name,
              email: res.user.email,
              emailVerified: true,
              hasVaultSetup: res.user.has_vault_setup,
            },
            screen: hasVault ? 'unlock' : 'set-master',
          })
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError || err instanceof Error
              ? err.message
              : 'Invalid or expired verification code'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      resendVerificationCode: async () => {
        set({ authBusy: true, authError: null })
        try {
          await api('/email/resend', {
            method: 'POST',
          })
          set({ authBusy: false })
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError || err instanceof Error
              ? err.message
              : 'Could not resend verification code'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      loginAccount: async (email, password) => {
        set({ authBusy: true, authError: null })
        try {
          const res = await api<{
            token: string
            user: ApiUser
            workspace: ApiWorkspace
            vault: ApiVaultMeta
          }>('/login', {
            method: 'POST',
            auth: false,
            body: {
              email,
              password,
              device_label: 'Envault Extension',
            },
          })

          const vaultMeta = toVaultMeta(res.vault)
          const needsVerify =
            !vaultMeta && res.user.email_verified === false

          await setSession({
            token: res.token,
            user: res.user,
            workspace: res.workspace,
            vault: res.vault,
          })

          set({
            authBusy: false,
            account: {
              id: res.user.id,
              name: res.user.name,
              email: res.user.email,
              emailVerified: res.user.email_verified,
              hasVaultSetup: res.user.has_vault_setup,
            },
            workspace: toWorkspace(res.workspace),
            vaultMeta,
            screen: needsVerify
              ? 'verify-email'
              : vaultMeta
                ? 'unlock'
                : 'set-master',
            recoveryAcknowledged: true,
          })
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError || err instanceof Error
              ? err.message
              : 'Login failed'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      requestPasswordReset: async (email) => {
        set({ authBusy: true, authError: null })
        try {
          await api('/forgot-password', {
            method: 'POST',
            auth: false,
            body: { email: email.trim().toLowerCase() },
          })
          set({ authBusy: false })
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError || err instanceof Error
              ? err.message
              : 'Could not send reset code'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      resetAccountPassword: async ({
        email,
        code,
        password,
        passwordConfirmation,
      }) => {
        set({ authBusy: true, authError: null })
        try {
          await api('/reset-password', {
            method: 'POST',
            auth: false,
            body: {
              email: email.trim().toLowerCase(),
              code: code.trim(),
              password,
              password_confirmation: passwordConfirmation,
            },
          })
          set({ authBusy: false })
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError || err instanceof Error
              ? err.message
              : 'Could not reset password'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      logoutAccount: async () => {
        try {
          await api('/logout', { method: 'POST' })
        } catch {
          // ignore
        }
        await clearSession()
        set({
          account: null,
          vaultMeta: null,
          workspace: null,
          recoveryCode: null,
          recoveryAcknowledged: false,
          screen: 'login',
        })
      },

      setVaultMeta: (meta) => {
        set({ vaultMeta: meta })
        void persistVaultMeta(toStoredVault(meta))
      },

      syncVaultSetup: async ({
        saltB64,
        wrappedVaultKeyB64,
        recoveryKitWrappedKey,
      }) => {
        set({ authBusy: true, authError: null })
        try {
          const res = await api<{ vault: ApiVaultMeta }>('/vault/setup', {
            method: 'POST',
            body: {
              master_key_salt: saltB64,
              vault_key_wrapped: wrappedVaultKeyB64,
              recovery_kit_wrapped_key: recoveryKitWrappedKey,
            },
          })
          const meta = toVaultMeta(res.vault)
          if (meta) {
            set({ vaultMeta: meta, authBusy: false })
            await persistVaultMeta(toStoredVault(meta))
          } else {
            set({ authBusy: false })
          }
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError
              ? err.message
              : 'Vault setup failed'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      syncVaultRecover: async ({
        saltB64,
        wrappedVaultKeyB64,
        recoveryKitWrappedKey,
      }) => {
        set({ authBusy: true, authError: null })
        try {
          const res = await api<{ vault: ApiVaultMeta }>('/vault/recover', {
            method: 'POST',
            body: {
              master_key_salt: saltB64,
              vault_key_wrapped: wrappedVaultKeyB64,
              recovery_kit_wrapped_key: recoveryKitWrappedKey,
            },
          })
          const meta = toVaultMeta(res.vault)
          if (meta) {
            set({ vaultMeta: meta, authBusy: false })
            await persistVaultMeta(toStoredVault(meta))
          } else {
            set({ authBusy: false })
          }
          return true
        } catch (err) {
          const message =
            err instanceof ApiClientError
              ? err.message
              : 'Vault recovery failed'
          set({ authBusy: false, authError: message })
          return false
        }
      },

      setRecoveryCode: (code) =>
        set({ recoveryCode: code, recoveryAcknowledged: false }),

      acknowledgeRecovery: () =>
        set({ recoveryAcknowledged: true, screen: 'unlock' }),

      resolveInitialScreen: (vaultUnlocked) => {
        const state = get()
        if (!state.hasSeenWelcome) return 'welcome'
        if (!state.account) return 'register'
        if (!state.vaultMeta && state.account.emailVerified === false) {
          return 'verify-email'
        }
        if (!state.vaultMeta) return 'set-master'
        if (!state.recoveryAcknowledged && state.recoveryCode) {
          return 'recovery-kit'
        }
        if (!vaultUnlocked) return 'unlock'
        return 'home'
      },
    }),
    {
      name: 'envault-auth-ui',
      partialize: (s) => ({
        hasSeenWelcome: s.hasSeenWelcome,
        recoveryCode: s.recoveryCode,
        recoveryAcknowledged: s.recoveryAcknowledged,
      }),
    },
  ),
)
