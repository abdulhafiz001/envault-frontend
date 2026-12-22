import { Copy, Eye, EyeOff, Pencil, Share2, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { ShareModal } from '@/shared/components/ShareModal'
import { Button, Card, Field, Input } from '@/shared/components/ui'
import { copyWithAutoClear } from '@/shared/lib/clipboard'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import type { NoteType } from '@/shared/types/vault'

export function NoteDetailScreen() {
  const id = useNavStore((s) => s.selectedId)
  const go = useNavStore((s) => s.go)
  const note = useVaultDataStore((s) => s.notes.find((n) => n.id === id))
  const deleteNote = useVaultDataStore((s) => s.deleteNote)
  const upsertNote = useVaultDataStore((s) => s.upsertNote)
  const ttl = usePrefsStore((s) => s.clipboardClearSeconds) * 1000
  const [reveal, setReveal] = useState(note?.noteType === 'note')
  const [shareOpen, setShareOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [error, setError] = useState('')

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [noteType, setNoteType] = useState<NoteType>('note')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState('')

  useEffect(() => {
    if (!note) return
    setName(note.name)
    setDescription(note.description ?? '')
    setNoteType(note.noteType)
    setContent(note.secret.content)
    setTags(note.tags.join(', '))
  }, [note?.id, note?.updatedAt])

  if (!note) {
    return (
      <p className="text-sm text-[var(--color-ink-muted)]">
        Note not found.{' '}
        <button type="button" className="underline" onClick={() => go('notes')}>
          Back
        </button>
      </p>
    )
  }

  const secretType = note.noteType !== 'note'

  async function saveEdit() {
    if (!note) return
    const current = note
    setError('')
    setBusy(true)
    try {
      await upsertNote({
        id: current.id,
        name: name.trim(),
        description: description.trim() || undefined,
        noteType,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        secret: { content },
      })
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update note')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="animate-fade-up space-y-3">
      <button
        type="button"
        className="text-xs text-[var(--color-ink-muted)] underline"
        onClick={() => go('notes')}
      >
        ← Notes
      </button>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{note.name}</h2>
          <p className="text-xs text-[var(--color-ink-muted)]">
            {note.description || note.noteType.replace('_', ' ')}
          </p>
          {note.tags.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {note.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] text-[var(--color-accent)]"
                >
                  {t}
                </span>
              ))}
            </div>
          ) : null}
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
          <Field label="Title">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Description">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label="Type">
            <select
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm"
              value={noteType}
              onChange={(e) => setNoteType(e.target.value as NoteType)}
            >
              <option value="note">Note</option>
              <option value="secret_key">Secret Key</option>
              <option value="recovery_phrase">Recovery Phrase</option>
              <option value="api_token">API Token</option>
              <option value="custom">Custom</option>
            </select>
          </Field>
          <Field label="Content">
            <textarea
              className="h-28 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-sm"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </Field>
          <Field label="Tags">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} />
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
        <Card className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
            <span>Content</span>
            <div className="flex gap-2">
              {secretType ? (
                <button type="button" onClick={() => setReveal((v) => !v)}>
                  {reveal ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void copyWithAutoClear(note.secret.content, ttl)}
              >
                <Copy size={14} />
              </button>
            </div>
          </div>
          <pre className="whitespace-pre-wrap break-all text-sm">
            {reveal || !secretType ? note.secret.content : '••••••••••••••••'}
          </pre>
        </Card>
      )}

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
          itemKind="note"
          itemId={note.id}
          itemName={note.name}
          plaintext={note.secret.content}
          onClose={() => setShareOpen(false)}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title="Delete this note?"
          body={
            <>
              This permanently deletes <strong>{note.name}</strong>. This cannot
              be undone.
            </>
          }
          confirmLabel="Delete"
          busy={deleteBusy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            void (async () => {
              setDeleteBusy(true)
              try {
                await deleteNote(note.id)
                setConfirmDelete(false)
                go('notes')
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : 'Could not delete note',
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
