import {
  decryptPayload,
  decryptString,
  encryptPayload,
  encryptString,
  generateVaultKey,
  unwrapVaultKey,
  wrapVaultKey,
  type EncryptedPayload,
} from '@/shared/crypto/aes'
import { base64ToBytes, bytesToBase64, randomBytes } from '@/shared/crypto/bytes'
import { deriveMasterKey } from '@/shared/crypto/kdf'
import type { VaultStatus } from '@/shared/types/messages'

const SESSION_STORAGE_KEY = 'envault.vault.session.v1'
/** Default unlock lifetime: 24 hours */
export const DEFAULT_AUTO_LOCK_MS = 24 * 60 * 60 * 1000

interface PersistedVaultSession {
  keyB64: string
  expiresAt: number
}

/** In-memory vault key — restored from local session after SW restarts. */
let vaultKey: CryptoKey | null = null
let autoLockAt: number | null = null
let restorePromise: Promise<void> | null = null

export function getVaultStatus(): VaultStatus {
  return vaultKey ? 'unlocked' : 'locked'
}

export function getAutoLockAt(): number | null {
  return autoLockAt
}

export async function lockVault(): Promise<void> {
  vaultKey = null
  autoLockAt = null
  await chrome.storage.local.remove(SESSION_STORAGE_KEY)
}

export function touchAutoLock(durationMs = DEFAULT_AUTO_LOCK_MS): number {
  autoLockAt = Date.now() + durationMs
  return autoLockAt
}

async function persistSession(key: CryptoKey, expiresAt: number): Promise<void> {
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key))
  const session: PersistedVaultSession = {
    keyB64: bytesToBase64(raw),
    expiresAt,
  }
  await chrome.storage.local.set({ [SESSION_STORAGE_KEY]: session })
}

async function restoreSessionFromStorage(): Promise<boolean> {
  const data = await chrome.storage.local.get(SESSION_STORAGE_KEY)
  const session = data[SESSION_STORAGE_KEY] as PersistedVaultSession | undefined
  if (!session?.keyB64 || !session.expiresAt) return false

  if (Date.now() >= session.expiresAt) {
    await chrome.storage.local.remove(SESSION_STORAGE_KEY)
    vaultKey = null
    autoLockAt = null
    return false
  }

  try {
    const raw = base64ToBytes(session.keyB64)
    vaultKey = await crypto.subtle.importKey(
      'raw',
      raw as BufferSource,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt'],
    )
    autoLockAt = session.expiresAt
    return true
  } catch {
    await chrome.storage.local.remove(SESSION_STORAGE_KEY)
    vaultKey = null
    autoLockAt = null
    return false
  }
}

/** Restore persisted unlock session if the SW was killed. Safe to call often. */
export async function ensureSessionRestored(): Promise<VaultStatus> {
  if (vaultKey) {
    if (autoLockAt && Date.now() >= autoLockAt) {
      await lockVault()
      return 'locked'
    }
    return 'unlocked'
  }

  if (!restorePromise) {
    restorePromise = restoreSessionFromStorage().then(() => undefined)
  }
  try {
    await restorePromise
  } finally {
    restorePromise = null
  }

  if (vaultKey && autoLockAt && Date.now() >= autoLockAt) {
    await lockVault()
    return 'locked'
  }
  return vaultKey ? 'unlocked' : 'locked'
}

export async function unlockVault(opts: {
  masterPassword: string
  saltB64?: string
  wrappedVaultKeyB64?: string
  autoLockMs?: number
}): Promise<{
  saltB64: string
  wrappedVaultKeyB64: string
  autoLockAt: number
}> {
  const { key: masterKey, saltB64 } = await deriveMasterKey(
    opts.masterPassword,
    opts.saltB64,
  )

  let nextVaultKey: CryptoKey
  let wrappedVaultKeyB64: string

  if (opts.wrappedVaultKeyB64) {
    try {
      nextVaultKey = await unwrapVaultKey(masterKey, opts.wrappedVaultKeyB64)
      wrappedVaultKeyB64 = opts.wrappedVaultKeyB64
    } catch {
      throw new Error('Invalid master password')
    }
  } else {
    nextVaultKey = await generateVaultKey()
    wrappedVaultKeyB64 = await wrapVaultKey(masterKey, nextVaultKey)
  }

  vaultKey = nextVaultKey
  const duration = opts.autoLockMs ?? DEFAULT_AUTO_LOCK_MS
  const until = touchAutoLock(duration)
  await persistSession(nextVaultKey, until)

  return { saltB64, wrappedVaultKeyB64, autoLockAt: until }
}

async function requireVaultKey(): Promise<CryptoKey> {
  await ensureSessionRestored()
  if (!vaultKey) {
    throw new Error('Vault is locked')
  }
  return vaultKey
}

export async function encryptWithVault(
  plaintext: string,
): Promise<EncryptedPayload> {
  return encryptPayload(await requireVaultKey(), plaintext)
}

export async function decryptWithVault(
  ciphertext: string,
  iv: string,
): Promise<string> {
  return decryptPayload(await requireVaultKey(), ciphertext, iv)
}

/** Wrap the in-memory vault key with a recovery-code-derived key. */
export async function wrapVaultKeyForRecovery(recoveryCode: string): Promise<{
  recoveryKitWrappedKey: string
}> {
  const key = await requireVaultKey()
  const { key: recoveryKey, saltB64 } = await deriveMasterKey(recoveryCode)
  const wrapped = await wrapVaultKey(recoveryKey, key)
  return {
    recoveryKitWrappedKey: JSON.stringify({
      salt: saltB64,
      wrapped,
    }),
  }
}

/**
 * Restore vault access from a recovery kit, then wrap with a new master password.
 * Does not talk to the API — caller persists the new wraps.
 */
export async function recoverVaultWithCode(opts: {
  recoveryCode: string
  recoveryKitWrappedKey: string
  newMasterPassword: string
  autoLockMs?: number
}): Promise<{
  saltB64: string
  wrappedVaultKeyB64: string
  recoveryKitWrappedKey: string
  autoLockAt: number
}> {
  let kit: { salt: string; wrapped: string }
  try {
    kit = JSON.parse(opts.recoveryKitWrappedKey) as {
      salt: string
      wrapped: string
    }
  } catch {
    throw new Error('Invalid recovery kit data')
  }
  if (!kit.salt || !kit.wrapped) {
    throw new Error('Invalid recovery kit data')
  }

  let recoveredKey: CryptoKey
  try {
    const { key: recoveryKey } = await deriveMasterKey(
      opts.recoveryCode.trim(),
      kit.salt,
    )
    recoveredKey = await unwrapVaultKey(recoveryKey, kit.wrapped)
  } catch {
    throw new Error('Invalid recovery code')
  }

  const { key: masterKey, saltB64 } = await deriveMasterKey(
    opts.newMasterPassword,
  )
  const wrappedVaultKeyB64 = await wrapVaultKey(masterKey, recoveredKey)

  // Re-wrap with the same recovery code so the kit still works after reset
  const { key: recoveryKey2, saltB64: recoverySalt } = await deriveMasterKey(
    opts.recoveryCode.trim(),
  )
  const recoveryWrapped = await wrapVaultKey(recoveryKey2, recoveredKey)
  const recoveryKitWrappedKey = JSON.stringify({
    salt: recoverySalt,
    wrapped: recoveryWrapped,
  })

  vaultKey = recoveredKey
  const duration = opts.autoLockMs ?? DEFAULT_AUTO_LOCK_MS
  const until = touchAutoLock(duration)
  await persistSession(recoveredKey, until)

  return {
    saltB64,
    wrappedVaultKeyB64,
    recoveryKitWrappedKey,
    autoLockAt: until,
  }
}

/** PBKDF2 (WebCrypto) — share blobs must decrypt in the web recipient page too. */
async function deriveShareKey(
  password: string,
  saltB64?: string,
): Promise<{ key: CryptoKey; saltB64: string }> {
  const salt = saltB64 ? base64ToBytes(saltB64) : randomBytes(16)
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 310_000,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  )
  const key = await crypto.subtle.importKey(
    'raw',
    bits,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { key, saltB64: bytesToBase64(salt) }
}

/** Encrypt arbitrary plaintext with a password-derived key (share codes). */
export async function encryptWithPassword(
  password: string,
  plaintext: string,
): Promise<string> {
  const { key, saltB64 } = await deriveShareKey(password)
  const packed = await encryptString(key, plaintext)
  return JSON.stringify({ v: 1, kdf: 'pbkdf2', salt: saltB64, packed })
}

export async function decryptWithPassword(
  password: string,
  blob: string,
): Promise<string> {
  const parsed = JSON.parse(blob) as { salt: string; packed: string }
  const { key } = await deriveShareKey(password, parsed.salt)
  return decryptString(key, parsed.packed)
}
