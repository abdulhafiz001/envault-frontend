import { useState } from 'react'
import { API_ORIGIN } from '@/shared/api/config'
import { useAuthStore } from '@/shared/store/authStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { VAULT_LOCKED_ERROR } from '@/shared/store/vaultStore'
import type { ShareExpiry } from '@/shared/types/vault'
import { Button, Field, Input } from './ui'

export function ShareModal({
  itemKind,
  itemId,
  itemName,
  plaintext,
  onClose,
}: {
  itemKind: 'login' | 'note' | 'env'
  itemId: string
  itemName: string
  plaintext: string
  onClose: () => void
}) {
  const createShare = useVaultDataStore((s) => s.createShare)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const defaultExpiry = usePrefsStore((s) => s.defaultShareExpiry)
  const [email, setEmail] = useState('')
  const [useCode, setUseCode] = useState(false)
  const [code, setCode] = useState('')
  const [expiry, setExpiry] = useState<ShareExpiry>(defaultExpiry)
  const [viewOnce, setViewOnce] = useState(false)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onShare() {
    if (!email.trim()) {
      setError('Recipient email is required.')
      return
    }
    if (useCode && code.trim().length < 4) {
      setError('Secret code must be at least 4 characters.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const share = await createShare({
        itemKind,
        itemId,
        itemName,
        recipientEmail: email.trim(),
        secretCode: useCode ? code.trim() : undefined,
        expiry,
        viewOnce,
        plaintext,
      })
      // Email link is enough for no-code shares (key released after email verify).
      setLink(`${API_ORIGIN}/share/${share.wrapToken}`)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not create share'
      if (message === VAULT_LOCKED_ERROR) {
        clearMemory()
        setScreen('unlock')
        onClose()
        return
      }
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3">
      <div className="animate-fade-up w-full max-w-sm space-y-3 rounded-xl bg-[var(--color-surface-elevated)] p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Share “{itemName}”</h3>
          <button
            type="button"
            className="text-xs text-[var(--color-ink-muted)]"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {!link ? (
          <>
            <Field label="Recipient email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={useCode}
                onChange={(e) => setUseCode(e.target.checked)}
              />
              Require secret code
            </label>
            {useCode ? (
              <Field label="Secret code">
                <Input value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
            ) : null}
            <Field label="Expiry">
              <select
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value as ShareExpiry)}
              >
                <option value="1h">1 hour</option>
                <option value="1d">1 day</option>
                <option value="7d">7 days</option>
                <option value="never">Never</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={viewOnce}
                onChange={(e) => setViewOnce(e.target.checked)}
              />
              View once
            </label>
            {error ? (
              <p className="text-xs text-[var(--color-danger)]">{error}</p>
            ) : null}
            <Button
              className="w-full"
              disabled={busy}
              onClick={() => void onShare()}
            >
              {busy ? 'Creating…' : 'Create share link'}
            </Button>
          </>
        ) : (
          <>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Share created. An invite email was sent to{' '}
              <strong>{email.trim()}</strong>.
              {useCode
                ? ' They must confirm their email and enter the secret code you set.'
                : ' They only need to confirm their email — no secret code required.'}
            </p>
            <textarea
              className="h-24 w-full rounded-lg border border-[var(--color-border)] p-2 text-xs"
              readOnly
              value={link}
            />
            <Button
              className="w-full"
              onClick={() => void navigator.clipboard.writeText(link)}
            >
              Copy link
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
