export interface ApiUser {
  id: string
  name: string
  email: string
  email_verified?: boolean
  email_verified_at?: string | null
  has_vault_setup: boolean
  master_key_hint?: string | null
}

export interface ApiWorkspace {
  id: string
  name: string
  type: string
}

export interface ApiVaultMeta {
  master_key_salt: string | null
  vault_key_wrapped: string | null
  recovery_kit_wrapped_key?: string | null
  master_key_hint?: string | null
  has_recovery_kit: boolean
  recovery_kit_created_at?: string | null
}

export interface ApiVaultItem {
  id: string
  workspace_id: string
  type: string
  name: string
  description?: string | null
  domain?: string | null
  username?: string | null
  ciphertext: string
  iv: string
  tags?: string[]
  favorite?: boolean
  last_used_at?: string | null
  created_at: string
  updated_at: string
}

export interface ApiProject {
  id: string
  workspace_id: string
  name: string
  description?: string | null
  env_files_count?: number
  created_at: string
  updated_at: string
  env_files?: ApiEnvFile[]
}

export interface ApiEnvFile {
  id: string
  project_id: string
  name: string
  created_at: string
  updated_at: string
  versions?: ApiEnvVersion[]
}

export interface ApiEnvVersion {
  id: string
  env_file_id: string
  ciphertext: string
  iv: string
  version_number: number
  created_at: string
}

export interface ApiShare {
  id: string
  public_token: string
  shareable_type: string
  shareable_id: string
  recipient_email: string
  has_secret_code: boolean
  expires_at: string | null
  revoked_at: string | null
  status: string
  created_at: string
}

export function noteTypeToApi(type: string): string {
  switch (type) {
    case 'secret_key':
      return 'key'
    case 'recovery_phrase':
      return 'phrase'
    case 'api_token':
      return 'api_token'
    case 'custom':
      return 'custom'
    default:
      return 'note'
  }
}

export function apiTypeToNoteType(
  type: string,
): 'secret_key' | 'recovery_phrase' | 'note' | 'api_token' | 'custom' {
  switch (type) {
    case 'key':
      return 'secret_key'
    case 'phrase':
      return 'recovery_phrase'
    case 'api_token':
      return 'api_token'
    case 'custom':
      return 'custom'
    default:
      return 'note'
  }
}
