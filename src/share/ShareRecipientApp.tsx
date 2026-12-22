import { useMemo, useState } from 'react'
import { Button, Card, Field, Input } from '@/shared/components/ui'
import { copyWithAutoClear } from '@/shared/lib/clipboard'

interface StoredShare {
  id: string
  itemName: string
  recipientEmail: string
  hasSecretCode: boolean
  secretCode: string | null
  plaintext: string
  wrapToken: string
  expiresAt: string | null
  viewOnce: boolean
  status: string
}

function parseShareHash(): { shareId: string; wrapToken: string } {
  const raw = location.hash.replace(/^#/, '')
  const body = raw.startsWith('share/') ? raw.slice('share/'.length) : raw
  const [id, token] = body.split('.')
  return { shareId: id ?? '', wrapToken: token ?? '' }
}

export function ShareRecipientApp() {
  const initial = useMemo(() => parseShareHash(), [])
  const [shareId] = useState(initial.shareId)
  const [wrapToken] = useState(initial.wrapToken)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [payload, setPayload] = useState<StoredShare | null>(null)

  async function unlock() {
    setError('')
    if (!shareId) {
      setError('Invalid share link.')
      return
    }
    const stored = await chrome.storage.local.get(`envault.share.${shareId}`)
    const share = stored[`envault.share.${shareId}`] as StoredShare | undefined
    if (!share) {
      setError(
        'Share not found on this device (local demo requires the same browser profile).',
      )
      return
    }
    if (share.wrapToken !== wrapToken) {
      setError('Invalid or tampered share link.')
      return
    }
    if (share.status === 'revoked') {
      setError('This share was revoked.')
      return
    }
    if (share.expiresAt && new Date(share.expiresAt).getTime() < Date.now()) {
      setError('This share has expired.')
      return
    }
    if (email.trim().toLowerCase() !== share.recipientEmail.toLowerCase()) {
      setError('Email does not match the intended recipient.')
      return
    }
    if (share.hasSecretCode && code !== share.secretCode) {
      setError('Incorrect secret code.')
      return
    }
    setPayload(share)
    if (share.viewOnce) {
      await chrome.storage.local.set({
        [`envault.share.${shareId}`]: {
          ...share,
          status: 'viewed',
          plaintext: '',
        },
      })
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface)] px-4 py-10 text-[var(--color-ink)]">
      <div className="mx-auto max-w-lg space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--color-ink-muted)]">
            Envault
          </p>
          <h1 className="text-2xl font-semibold">Shared secret</h1>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Confirm your email to view the shared item.
          </p>
        </div>

        {!payload ? (
          <Card className="space-y-3">
            <Field label="Your email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Secret code (if required)">
              <Input value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            {error ? (
              <p className="text-xs text-[var(--color-danger)]">{error}</p>
            ) : null}
            <Button className="w-full" onClick={() => void unlock()}>
              View shared content
            </Button>
          </Card>
        ) : (
          <Card className="space-y-3">
            {payload.expiresAt ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                This link expires at{' '}
                {new Date(payload.expiresAt).toLocaleString()}
              </p>
            ) : (
              <p className="rounded-lg bg-[var(--color-accent-soft)] px-3 py-2 text-xs text-[var(--color-accent)]">
                This link does not expire
              </p>
            )}
            <div>
              <p className="text-xs text-[var(--color-ink-muted)]">Item</p>
              <p className="font-semibold">{payload.itemName}</p>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--color-surface)] p-3 text-sm">
              {payload.plaintext}
            </pre>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={() => void copyWithAutoClear(payload.plaintext)}
              >
                Copy
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  const blob = new Blob([payload.plaintext], {
                    type: 'text/plain',
                  })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `${payload.itemName}.txt`
                  a.click()
                  URL.revokeObjectURL(url)
                }}
              >
                Download
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
