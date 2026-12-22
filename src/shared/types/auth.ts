export type AuthScreen =
  | 'welcome'
  | 'register'
  | 'verify-email'
  | 'login'
  | 'forgot-password'
  | 'set-master'
  | 'recovery-kit'
  | 'recover-master'
  | 'unlock'
  | 'home'

export interface AccountProfile {
  id?: string
  name: string
  email: string
  emailVerified?: boolean
  hasVaultSetup?: boolean
}

export interface VaultMeta {
  saltB64: string
  wrappedVaultKeyB64: string
  recoveryKitWrappedKey?: string | null
  kdfHint?: string
  hasRecoveryKit?: boolean
}

export interface WorkspaceRef {
  workspaceId: string
  name: string
  type?: string
}
