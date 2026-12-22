let clearTimer: ReturnType<typeof setTimeout> | null = null

/** Copy text and auto-clear clipboard after `ttlMs` (default 30s). */
export async function copyWithAutoClear(
  text: string,
  ttlMs = 30_000,
): Promise<void> {
  await navigator.clipboard.writeText(text)
  if (clearTimer) clearTimeout(clearTimer)
  clearTimer = setTimeout(() => {
    void navigator.clipboard.writeText('').catch(() => undefined)
    clearTimer = null
  }, ttlMs)
}
