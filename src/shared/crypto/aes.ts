import { base64ToBytes, bytesToBase64, concatBytes, randomBytes } from './bytes'

const IV_LENGTH = 12

export interface EncryptedPayload {
  ciphertext: string
  iv: string
}

/**
 * Encrypt plaintext with AES-256-GCM.
 * Returns separate ciphertext + iv for API storage.
 */
export async function encryptPayload(
  key: CryptoKey,
  plaintext: string,
): Promise<EncryptedPayload> {
  const iv = randomBytes(IV_LENGTH)
  const encoded = new TextEncoder().encode(plaintext)
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded,
  )
  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    iv: bytesToBase64(iv),
  }
}

export async function decryptPayload(
  key: CryptoKey,
  ciphertextB64: string,
  ivB64: string,
): Promise<string> {
  const iv = base64ToBytes(ivB64)
  const data = base64ToBytes(ciphertextB64)
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    data as BufferSource,
  )
  return new TextDecoder().decode(plainBuf)
}

/**
 * Packed format (base64): iv(12) || ciphertext+tag
 * Used for wrapping vault keys (opaque blobs on the server).
 */
export async function encryptString(
  key: CryptoKey,
  plaintext: string,
): Promise<string> {
  const { ciphertext, iv } = await encryptPayload(key, plaintext)
  return bytesToBase64(
    concatBytes(base64ToBytes(iv), base64ToBytes(ciphertext)),
  )
}

export async function decryptString(
  key: CryptoKey,
  packedB64: string,
): Promise<string> {
  const packed = base64ToBytes(packedB64)
  if (packed.length < IV_LENGTH + 16) {
    throw new Error('Ciphertext too short')
  }
  const iv = packed.slice(0, IV_LENGTH)
  const data = packed.slice(IV_LENGTH)
  return decryptPayload(key, bytesToBase64(data), bytesToBase64(iv))
}

export async function generateVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
}

export async function wrapVaultKey(
  masterKey: CryptoKey,
  vaultKey: CryptoKey,
): Promise<string> {
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', vaultKey))
  return encryptString(masterKey, bytesToBase64(raw))
}

export async function unwrapVaultKey(
  masterKey: CryptoKey,
  wrappedVaultKeyB64: string,
): Promise<CryptoKey> {
  const rawB64 = await decryptString(masterKey, wrappedVaultKeyB64)
  const raw = base64ToBytes(rawB64)
  return crypto.subtle.importKey(
    'raw',
    raw as BufferSource,
    { name: 'AES-GCM', length: 256 },
    true, // extractable — needed for local unlock-session persistence
    ['encrypt', 'decrypt'],
  )
}
