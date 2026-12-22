export type NoteType =
  | 'secret_key'
  | 'recovery_phrase'
  | 'note'
  | 'api_token'
  | 'custom'

export type ShareExpiry = '1h' | '1d' | '7d' | 'never'
export type ShareStatus = 'pending' | 'viewed' | 'expired' | 'revoked'

export interface ActivityEvent {
  id: string
  at: string
  kind: string
  label: string
  itemId?: string
}

export interface LoginSecret {
  username: string
  password: string
  notes?: string
  totpSecret?: string
  passwordHistory?: { password: string; changedAt: string }[]
}

export interface LoginItem {
  id: string
  workspaceId: string
  kind: 'login'
  name: string
  domain: string
  description?: string
  lastUsedAt?: string
  updatedAt: string
  createdAt: string
  secret: LoginSecret
}

export interface NoteSecret {
  content: string
}

export interface NoteItem {
  id: string
  workspaceId: string
  kind: 'note'
  name: string
  description?: string
  noteType: NoteType
  tags: string[]
  updatedAt: string
  createdAt: string
  secret: NoteSecret
}

export interface EnvVersion {
  id: string
  filename: string
  content: string
  createdAt: string
  label?: string
}

export interface EnvFileRecord {
  id: string
  filename: string
  updatedAt: string
  versions: EnvVersion[]
}

export interface ProjectItem {
  id: string
  workspaceId: string
  kind: 'project'
  name: string
  description?: string
  solo: boolean
  updatedAt: string
  createdAt: string
  files: EnvFileRecord[]
}

export interface ShareRecord {
  id: string
  workspaceId: string
  itemKind: 'login' | 'note' | 'env'
  itemId: string
  itemName: string
  recipientEmail: string
  hasSecretCode: boolean
  secretCodeHash?: string
  expiry: ShareExpiry
  expiresAt: string | null
  viewOnce: boolean
  status: ShareStatus
  /** Public share token (path param). */
  wrapToken: string
  /** Fragment key when no secret code was set (never sent to server). */
  fragmentKey?: string
  ciphertextB64: string
  createdAt: string
  viewedAt?: string
}

export type VaultEntity = LoginItem | NoteItem | ProjectItem

export interface VaultSnapshot {
  logins: LoginItem[]
  notes: NoteItem[]
  projects: ProjectItem[]
  shares: ShareRecord[]
  activity: ActivityEvent[]
  autofillExceptions: string[]
}
