import { argon2id } from 'hash-wasm'
import { base64ToBytes, bytesToBase64, randomBytes } from './bytes'

/** Argon2id params — interactive unlock, still reasonably strong. */
const ARGON2 = {
  parallelism: 1,
  memorySize: 19_456, // KiB (~19 MiB) — safe for extension SW
  iterations: 2,
  hashLength: 32,
} as const

const PBKDF2_ITERATIONS = 600_000

export type KdfAlgo = 'argon2id' | 'pbkdf2'

export interface DerivedKeyMaterial {
  key: CryptoKey
  saltB64: string
  algo: KdfAlgo
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    raw as BufferSource,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey'],
  )
}

async function deriveWithArgon2(
  password: string,
  salt: Uint8Array,
): Promise<Uint8Array> {
  const hashHex = await argon2id({
    password,
    salt,
    parallelism: ARGON2.parallelism,
    iterations: ARGON2.iterations,
    memorySize: ARGON2.memorySize,
    hashLength: ARGON2.hashLength,
    outputType: 'hex',
  })
  const out = new Uint8Array(ARGON2.hashLength)
  for (let i = 0; i < ARGON2.hashLength; i++) {
    out[i] = Number.parseInt(hashHex.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

async function deriveWithPbkdf2(
  password: string,
  salt: Uint8Array,
): Promise<Uint8Array> {
  const enc = new TextEncoder()
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  )
  return new Uint8Array(bits)
}

/**
 * Derive an AES-256-GCM key from the master password.
 * Prefers Argon2id; falls back to PBKDF2 if WASM KDF fails.
 */
export async function deriveMasterKey(
  masterPassword: string,
  saltB64?: string,
): Promise<DerivedKeyMaterial> {
  const salt = saltB64 ? base64ToBytes(saltB64) : randomBytes(16)

  try {
    const raw = await deriveWithArgon2(masterPassword, salt)
    return {
      key: await importAesKey(raw),
      saltB64: bytesToBase64(salt),
      algo: 'argon2id',
    }
  } catch {
    const raw = await deriveWithPbkdf2(masterPassword, salt)
    return {
      key: await importAesKey(raw),
      saltB64: bytesToBase64(salt),
      algo: 'pbkdf2',
    }
  }
}
