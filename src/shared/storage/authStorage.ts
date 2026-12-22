const TOKEN_KEY = 'envault.auth.token'
const USER_KEY = 'envault.auth.user'
const WORKSPACE_KEY = 'envault.auth.workspace'
const VAULT_META_KEY = 'envault.auth.vaultMeta'

export interface StoredUser {
  id: string
  name: string
  email: string
  email_verified?: boolean
  has_vault_setup: boolean
  master_key_hint?: string | null
}

export interface StoredWorkspace {
  id: string
  name: string
  type: string
}

export interface StoredVaultMeta {
  master_key_salt: string | null
  vault_key_wrapped: string | null
  recovery_kit_wrapped_key?: string | null
  master_key_hint?: string | null
  has_recovery_kit: boolean
}

export async function getToken(): Promise<string | null> {
  const data = await chrome.storage.local.get(TOKEN_KEY)
  return (data[TOKEN_KEY] as string | undefined) ?? null
}

export async function setToken(token: string | null): Promise<void> {
  if (!token) {
    await chrome.storage.local.remove(TOKEN_KEY)
    return
  }
  await chrome.storage.local.set({ [TOKEN_KEY]: token })
}

export async function setSession(payload: {
  token: string
  user: StoredUser
  workspace: StoredWorkspace
  vault?: StoredVaultMeta | null
}): Promise<void> {
  await chrome.storage.local.set({
    [TOKEN_KEY]: payload.token,
    [USER_KEY]: payload.user,
    [WORKSPACE_KEY]: payload.workspace,
    [VAULT_META_KEY]: payload.vault ?? null,
  })
}

export async function getSession(): Promise<{
  token: string | null
  user: StoredUser | null
  workspace: StoredWorkspace | null
  vault: StoredVaultMeta | null
}> {
  const data = await chrome.storage.local.get([
    TOKEN_KEY,
    USER_KEY,
    WORKSPACE_KEY,
    VAULT_META_KEY,
  ])
  return {
    token: (data[TOKEN_KEY] as string | undefined) ?? null,
    user: (data[USER_KEY] as StoredUser | undefined) ?? null,
    workspace: (data[WORKSPACE_KEY] as StoredWorkspace | undefined) ?? null,
    vault: (data[VAULT_META_KEY] as StoredVaultMeta | undefined) ?? null,
  }
}

export async function clearSession(): Promise<void> {
  await chrome.storage.local.remove([
    TOKEN_KEY,
    USER_KEY,
    WORKSPACE_KEY,
    VAULT_META_KEY,
  ])
}

export async function setVaultMeta(vault: StoredVaultMeta): Promise<void> {
  await chrome.storage.local.set({ [VAULT_META_KEY]: vault })
}

export async function setStoredUser(user: StoredUser): Promise<void> {
  await chrome.storage.local.set({ [USER_KEY]: user })
}
