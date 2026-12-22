export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(20)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i]! % alphabet.length]
    if ((i + 1) % 5 === 0 && i !== bytes.length - 1) out += '-'
  }
  return out
}

export function isStrongEnough(password: string): boolean {
  return (
    password.length >= 10 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password)
  )
}

export function scorePassword(password: string): number {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  return Math.min(4, score)
}

export function isWeakPassword(password: string): boolean {
  return scorePassword(password) < 3
}

export function findReusedPasswords(
  entries: { id: string; password: string }[],
): Set<string> {
  const counts = new Map<string, number>()
  for (const e of entries) {
    if (!e.password) continue
    counts.set(e.password, (counts.get(e.password) ?? 0) + 1)
  }
  const reused = new Set<string>()
  for (const e of entries) {
    if ((counts.get(e.password) ?? 0) > 1) reused.add(e.id)
  }
  return reused
}
