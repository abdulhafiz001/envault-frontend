import {
  CreditCard,
  FileText,
  Key,
  Plus,
  Shield,
} from 'lucide-react'
import { useMemo } from 'react'
import { EmptyState } from '@/shared/components/EmptyState'
import { Button } from '@/shared/components/ui'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import type { NoteType } from '@/shared/types/vault'

const ICONS: Record<NoteType, typeof Key> = {
  secret_key: Key,
  recovery_phrase: Shield,
  note: FileText,
  api_token: CreditCard,
  custom: FileText,
}

export function NotesScreen() {
  const notes = useVaultDataStore((s) => s.notes)
  const go = useNavStore((s) => s.go)
  const search = useNavStore((s) => s.search)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return notes
    return notes.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.description?.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }, [notes, search])

  if (!notes.length) {
    return (
      <EmptyState
        icon={FileText}
        title="No secure notes yet"
        body="Store recovery phrases, API tokens, and private notes."
        actionLabel="Save note"
        onAction={() => go('note-new')}
      />
    )
  }

  return (
    <div className="animate-fade-up space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--color-ink-muted)]">
          {filtered.length} item{filtered.length === 1 ? '' : 's'}
        </p>
        <Button variant="ghost" onClick={() => go('note-new')}>
          <Plus size={14} /> Add
        </Button>
      </div>
      <ul className="space-y-1.5">
        {filtered.map((note) => {
          const Icon = ICONS[note.noteType]
          return (
            <li key={note.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2.5 text-left hover:border-[var(--color-accent)]"
                onClick={() => go('note-detail', note.id)}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  <Icon size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{note.name}</p>
                  <p className="truncate text-xs text-[var(--color-ink-muted)]">
                    {note.description || note.noteType.replace('_', ' ')}
                  </p>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
