import {
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { ShareModal } from '@/shared/components/ShareModal'
import { Button, Card, Field, Input } from '@/shared/components/ui'
import { copyWithAutoClear } from '@/shared/lib/clipboard'
import { faviconUrl } from '@/shared/lib/domain'
import { generateTotpCode } from '@/shared/lib/totp'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'

export function PasswordDetailScreen() {
  const id = useNavStore((s) => s.selectedId)
  const go = useNavStore((s) => s.go)
  const login = useVaultDataStore((s) => s.logins.find((l) => l.id === id))
  const deleteLogin = useVaultDataStore((s) => s.deleteLogin)
  const upsertLogin = useVaultDataStore((s) => s.upsertLogin)
  const ttl = usePrefsStore((s) => s.clipboardClearSeconds) * 1000
  const [reveal, setReveal] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [error, setError] = useState('')
  const [totp, setTotp] = useState<{ code: string; remaining: number } | null>(
    null,
  )
  const [copied, setCopied] = useState(false)

  const [name, setName] = useState('')
  const [domain, setDomain] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!login) return
    setName(login.name)
    setDomain(login.domain)
    setUsername(login.secret.username)
    setPassword(login.secret.password)
    setNotes(login.secret.notes ?? '')
  }, [login?.id, login?.updatedAt])

  useEffect(() => {
    if (!login?.secret.totpSecret) {
      setTotp(null)
      return
    }
    const tick = () => {
      try {
        setTotp(generateTotpCode(login.secret.totpSecret!))
      } catch {
        setTotp(null)
      }
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [login?.secret.totpSecret])

  if (!login) {
    return (
      <p className="text-sm text-[var(--color-ink-muted)]">
        Login not found.{' '}
        <button
          type="button"
          className="underline"
          onClick={() => go('passwords')}
        >
          Back
        </button>
      </p>
    )
  }

  async function copy(text: string) {
    await copyWithAutoClear(text, ttl)
    setCopied(true)
    setTimeout(() => setCopied(false), 800)
  }

  async function saveEdit() {
    if (!login) return
    const current = login
    setError('')
    setBusy(true)
    try {
      await upsertLogin({
        id: current.id,
        name: name.trim() || domain.trim(),
        domain: domain.trim(),
        secret: {
          username: username.trim(),
          password,
          notes: notes.trim() || undefined,
          totpSecret: current.secret.totpSecret,
          passwordHistory: current.secret.passwordHistory,
        },
      })
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update login')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="animate-fade-up space-y-3">
      <button
        type="button"
        className="text-xs text-[var(--color-ink-muted)] underline"
        onClick={() => go('passwords')}
      >
        ← Back to logins
      </button>

      <div className="flex items-center gap-3">
        <img
          src={faviconUrl(login.domain)}
          alt=""
          width={28}
          height={28}
          className="rounded"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">{login.name}</h2>
          <p className="text-xs text-[var(--color-ink-muted)]">{login.domain}</p>
        </div>
        <Button
          variant="ghost"
          title="Edit"
          onClick={() => {
            setEditing((v) => !v)
            setError('')
          }}
        >
          <Pencil size={14} />
        </Button>
      </div>

      {editing ? (
        <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Domain">
            <Input value={domain} onChange={(e) => setDomain(e.target.value)} />
          </Field>
          <Field label="Username">
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </Field>
          <Field label="Password">
            <Input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Notes">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {error ? (
            <p className="text-xs text-[var(--color-danger)]">{error}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="flex-1"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={busy}
              onClick={() => void saveEdit()}
            >
              {busy ? 'Saving…' : 'Update'}
            </Button>
          </div>
        </div>
      ) : (
        <Card className="space-y-3 text-sm">
          <Row
            label="Username"
            value={login.secret.username || '—'}
            onCopy={() => void copy(login.secret.username)}
          />
          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
              <span>Password</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setReveal((v) => !v)}>
                  {reveal ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => void copy(login.secret.password)}
                >
                  <Copy size={14} />
                </button>
              </div>
            </div>
            <p className="font-mono text-sm">
              {reveal ? login.secret.password : '••••••••••••'}
            </p>
          </div>
          {totp ? (
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
                <span>Authenticator code</span>
                <span>{totp.remaining}s</span>
              </div>
              <button
                type="button"
                className="font-mono text-lg font-semibold tracking-widest text-[var(--color-accent)]"
                onClick={() => void copy(totp.code)}
              >
                {totp.code}
              </button>
            </div>
          ) : null}
          {login.secret.notes ? (
            <div>
              <p className="mb-1 text-xs text-[var(--color-ink-muted)]">Notes</p>
              <p>{login.secret.notes}</p>
            </div>
          ) : null}
        </Card>
      )}

      {copied ? (
        <p className="animate-pulse-check text-xs text-[var(--color-accent)]">
          Copied · clears from clipboard automatically
        </p>
      ) : null}

      {error && !editing ? (
        <p className="text-xs text-[var(--color-danger)]">{error}</p>
      ) : null}

      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => setShareOpen(true)}
        >
          <Share2 size={14} /> Share
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 size={14} /> Delete
        </Button>
      </div>

      {shareOpen ? (
        <ShareModal
          itemKind="login"
          itemId={login.id}
          itemName={login.name}
          plaintext={JSON.stringify({
            domain: login.domain,
            username: login.secret.username,
            password: login.secret.password,
          })}
          onClose={() => setShareOpen(false)}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title="Delete this login?"
          body={
            <>
              This permanently deletes <strong>{login.name}</strong> (
              {login.domain}). This cannot be undone.
            </>
          }
          confirmLabel="Delete"
          busy={deleteBusy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            void (async () => {
              setDeleteBusy(true)
              try {
                await deleteLogin(login.id)
                setConfirmDelete(false)
                go('passwords')
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : 'Could not delete login',
                )
                setConfirmDelete(false)
              } finally {
                setDeleteBusy(false)
              }
            })()
          }}
        />
      ) : null}
    </div>
  )
}

function Row({
  label,
  value,
  onCopy,
}: {
  label: string
  value: string
  onCopy: () => void
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
        <span>{label}</span>
        <button type="button" onClick={onCopy}>
          <Copy size={14} />
        </button>
      </div>
      <p className="break-all">{value}</p>
    </div>
  )
}
