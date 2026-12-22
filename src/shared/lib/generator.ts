export interface GeneratorOptions {
  length?: number
  upper?: boolean
  lower?: boolean
  digits?: boolean
  symbols?: boolean
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const DIGITS = '23456789'
const SYMBOLS = '!@#$%^&*-_=+'

export function generatePassword(opts: GeneratorOptions = {}): string {
  const length = opts.length ?? 20
  const pools: string[] = []
  if (opts.upper !== false) pools.push(UPPER)
  if (opts.lower !== false) pools.push(LOWER)
  if (opts.digits !== false) pools.push(DIGITS)
  if (opts.symbols !== false) pools.push(SYMBOLS)
  if (!pools.length) pools.push(LOWER)

  const all = pools.join('')
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)

  // Guarantee at least one from each selected pool
  const chars: string[] = pools.map((pool, i) => {
    const b = bytes[i] ?? 0
    return pool[b % pool.length]!
  })

  for (let i = chars.length; i < length; i++) {
    chars.push(all[bytes[i]! % all.length]!)
  }

  // Fisher–Yates
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[i]! % (i + 1)
    ;[chars[i], chars[j]] = [chars[j]!, chars[i]!]
  }
  return chars.join('')
}
