/** Typed chrome.runtime message protocol between all extension contexts. */

export type VaultStatus = 'locked' | 'unlocked'

export type PingMessage = { type: 'PING' }
export type PongMessage = { type: 'PONG'; at: number }

export type VaultStatusRequest = { type: 'VAULT_STATUS' }
export type VaultStatusResponse = {
  type: 'VAULT_STATUS_RESULT'
  status: VaultStatus
  autoLockAt: number | null
}

export type VaultUnlockRequest = {
  type: 'VAULT_UNLOCK'
  masterPassword: string
  saltB64?: string
  wrappedVaultKeyB64?: string
  /** How long to stay unlocked (ms). Default 24h. */
  autoLockMs?: number
}

export type VaultUnlockResponse =
  | {
      type: 'VAULT_UNLOCK_RESULT'
      ok: true
      saltB64: string
      wrappedVaultKeyB64: string
      status: 'unlocked'
      autoLockAt: number | null
    }
  | {
      type: 'VAULT_UNLOCK_RESULT'
      ok: false
      error: string
    }

export type VaultLockRequest = { type: 'VAULT_LOCK' }
export type VaultLockResponse = {
  type: 'VAULT_LOCK_RESULT'
  status: 'locked'
}

export type VaultEncryptRequest = {
  type: 'VAULT_ENCRYPT'
  plaintext: string
}

export type VaultEncryptResponse =
  | {
      type: 'VAULT_ENCRYPT_RESULT'
      ok: true
      ciphertext: string
      iv: string
    }
  | { type: 'VAULT_ENCRYPT_RESULT'; ok: false; error: string }

export type VaultDecryptRequest = {
  type: 'VAULT_DECRYPT'
  ciphertext: string
  iv: string
}

export type VaultDecryptResponse =
  | { type: 'VAULT_DECRYPT_RESULT'; ok: true; plaintext: string }
  | { type: 'VAULT_DECRYPT_RESULT'; ok: false; error: string }

export type VaultWrapRecoveryRequest = {
  type: 'VAULT_WRAP_RECOVERY'
  recoveryCode: string
}

export type VaultWrapRecoveryResponse =
  | {
      type: 'VAULT_WRAP_RECOVERY_RESULT'
      ok: true
      recoveryKitWrappedKey: string
    }
  | { type: 'VAULT_WRAP_RECOVERY_RESULT'; ok: false; error: string }

export type VaultRecoverRequest = {
  type: 'VAULT_RECOVER'
  recoveryCode: string
  recoveryKitWrappedKey: string
  newMasterPassword: string
  autoLockMs?: number
}

export type VaultRecoverResponse =
  | {
      type: 'VAULT_RECOVER_RESULT'
      ok: true
      saltB64: string
      wrappedVaultKeyB64: string
      recoveryKitWrappedKey: string
      status: 'unlocked'
      autoLockAt: number | null
    }
  | { type: 'VAULT_RECOVER_RESULT'; ok: false; error: string }

export type ApiProxyRequest = {
  type: 'API_PROXY'
  path: string
  method?: string
  body?: unknown
  auth?: boolean
}

export type ApiProxyResponse =
  | { type: 'API_PROXY_RESULT'; ok: true; data: unknown }
  | { type: 'API_PROXY_RESULT'; ok: false; status: number; error: string; body?: unknown }

export type GetLoginsForDomainRequest = {
  type: 'GET_LOGINS_FOR_DOMAIN'
  domain: string
}

export type GetLoginsForDomainResponse = {
  type: 'GET_LOGINS_FOR_DOMAIN_RESULT'
  logins: {
    id: string
    name: string
    domain: string
    username: string
    password: string
  }[]
}

export type SaveCapturedLoginRequest = {
  type: 'SAVE_CAPTURED_LOGIN'
  domain: string
  username: string
  password: string
}

export type SaveCapturedLoginResponse =
  | { type: 'SAVE_CAPTURED_LOGIN_RESULT'; ok: true; id: string }
  | { type: 'SAVE_CAPTURED_LOGIN_RESULT'; ok: false; error: string }

/** Content → SW: stash credentials before navigation tears down the page */
export type CaptureLoginSeenRequest = {
  type: 'CAPTURE_LOGIN_SEEN'
  domain: string
  username: string
  password: string
  captureUrl?: string
}

export type CaptureLoginSeenResponse = {
  type: 'CAPTURE_LOGIN_SEEN_RESULT'
  ok: boolean
}

export type ClearPendingCaptureRequest = {
  type: 'CLEAR_PENDING_CAPTURE'
}

export type ClearPendingCaptureResponse = {
  type: 'CLEAR_PENDING_CAPTURE_RESULT'
  ok: true
}

/** Content → SW: pull any pending captured login for this tab */
export type GetPendingCaptureRequest = {
  type: 'GET_PENDING_CAPTURE'
  url: string
}

export type GetPendingCaptureResponse = {
  type: 'GET_PENDING_CAPTURE_RESULT'
  pending: {
    domain: string
    username: string
    password: string
    sticky?: boolean
    mode?: 'save' | 'update'
  } | null
  unlocked: boolean
}

/** Content → SW: mark that prompt has been shown at least once */
export type MarkCaptureShownRequest = {
  type: 'MARK_CAPTURE_SHOWN'
}

export type MarkCaptureShownResponse = {
  type: 'MARK_CAPTURE_SHOWN_RESULT'
  ok: true
}

/** SW → content: show save UI after dashboard has settled */
export type ShowSavePromptMessage = {
  type: 'SHOW_SAVE_PROMPT'
  domain: string
  username: string
  password: string
  unlocked?: boolean
  mode?: 'save' | 'update'
}

export type AutofillAllowedRequest = {
  type: 'AUTOFILL_ALLOWED'
  domain: string
}

export type AutofillAllowedResponse = {
  type: 'AUTOFILL_ALLOWED_RESULT'
  allowed: boolean
  unlocked: boolean
}

export type PasswordEncryptRequest = {
  type: 'PASSWORD_ENCRYPT'
  password: string
  plaintext: string
}

export type PasswordEncryptResponse =
  | { type: 'PASSWORD_ENCRYPT_RESULT'; ok: true; blob: string }
  | { type: 'PASSWORD_ENCRYPT_RESULT'; ok: false; error: string }

export type ExtensionRequest =
  | PingMessage
  | VaultStatusRequest
  | VaultUnlockRequest
  | VaultLockRequest
  | VaultEncryptRequest
  | VaultDecryptRequest
  | VaultWrapRecoveryRequest
  | VaultRecoverRequest
  | PasswordEncryptRequest
  | ApiProxyRequest
  | GetLoginsForDomainRequest
  | SaveCapturedLoginRequest
  | CaptureLoginSeenRequest
  | ClearPendingCaptureRequest
  | GetPendingCaptureRequest
  | MarkCaptureShownRequest
  | AutofillAllowedRequest

export type ExtensionResponse =
  | PongMessage
  | VaultStatusResponse
  | VaultUnlockResponse
  | VaultLockResponse
  | VaultEncryptResponse
  | VaultDecryptResponse
  | VaultWrapRecoveryResponse
  | VaultRecoverResponse
  | PasswordEncryptResponse
  | ApiProxyResponse
  | GetLoginsForDomainResponse
  | SaveCapturedLoginResponse
  | CaptureLoginSeenResponse
  | ClearPendingCaptureResponse
  | GetPendingCaptureResponse
  | MarkCaptureShownResponse
  | AutofillAllowedResponse
