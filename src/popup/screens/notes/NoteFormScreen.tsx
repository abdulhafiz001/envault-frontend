import { useState, type FormEvent } from 'react'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { VAULT_LOCKED_ERROR } from '@/shared/store/vaultStore'
import type { NoteType } from '@/shared/types/vault'

export function NoteFormScreen() {
  const upsertNote = useVaultDataStore((s) => s.upsertNote)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const go = useNavStore((s) => s.go)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [noteType, setNoteType] = useState<NoteType>('note')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !content.trim()) {
      setError('Title and content are required.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const item = await upsertNote({
        name: name.trim(),
        description: description.trim() || undefined,
        noteType,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        secret: { content },
      })
      go('note-detail', item.id)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save note'
      if (message === VAULT_LOCKED_ERROR) {
        clearMemory()
        setScreen('unlock')
        return
      }
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="animate-fade-up space-y-3"
      onSubmit={(e) => void onSubmit(e)}
    >
      <Field label="Title">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </Field>
      <Field label="Description">
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label="Type">
        <select
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm"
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
          className="h-28 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-2 text-sm"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
      </Field>
      <Field label="Tags" hint="Comma-separated">
        <Input value={tags} onChange={(e) => setTags(e.target.value)} />
      </Field>
      {error ? (
        <p className="text-xs text-[var(--color-danger)]">{error}</p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="ghost"
          className="flex-1"
          onClick={() => go('notes')}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
