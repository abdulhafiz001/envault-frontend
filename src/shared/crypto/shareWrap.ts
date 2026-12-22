import { base64ToBytes, bytesToBase64, randomBytes } from './bytes'
import { decryptString, encryptString } from './aes'

/**
 * Password-wrap a share payload with PBKDF2 + AES-GCM.
 * Runs in the popup (has `window`) — not the service worker.
 * Must stay compatible with the public /share/{token} page decryptor.
 */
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

export async function encryptSharePayload(
  password: string,
  plaintext: string,
): Promise<string> {
  const { key, saltB64 } = await deriveShareKey(password)
  const packed = await encryptString(key, plaintext)
  return JSON.stringify({ v: 1, kdf: 'pbkdf2', salt: saltB64, packed })
}

export async function decryptSharePayload(
  password: string,
  blob: string,
): Promise<string> {
  const parsed = JSON.parse(blob) as { salt: string; packed: string }
  const { key } = await deriveShareKey(password, parsed.salt)
  return decryptString(key, parsed.packed)
}
