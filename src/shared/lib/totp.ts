import * as OTPAuth from 'otpauth'

export function generateTotpCode(secret: string): {
  code: string
  remaining: number
} {
  const totp = new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(secret.replace(/\s+/g, '').toUpperCase()),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  })
  const code = totp.generate()
  const remaining = 30 - (Math.floor(Date.now() / 1000) % 30)
  return { code, remaining }
}
