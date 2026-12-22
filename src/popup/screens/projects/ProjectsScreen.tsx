import { Folder, Plus } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/shared/components/EmptyState'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { VAULT_LOCKED_ERROR } from '@/shared/store/vaultStore'

export function ProjectsScreen() {
  const projects = useVaultDataStore((s) => s.projects)
  const upsertProject = useVaultDataStore((s) => s.upsertProject)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const go = useNavStore((s) => s.go)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function create() {
    if (!name.trim()) {
      setError('Project name is required.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const p = await upsertProject({
        name: name.trim(),
        description: description.trim() || undefined,
      })
      setCreating(false)
      setName('')
      setDescription('')
      go('project-detail', p.id)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not create project'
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

  if (!projects.length && !creating) {
    return (
      <EmptyState
        icon={Folder}
        title="No projects yet"
        body="Create a project to version and share .env files."
        actionLabel="New project"
        onAction={() => setCreating(true)}
      />
    )
  }

  return (
    <div className="animate-fade-up space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--color-ink-muted)]">
          {projects.length} project{projects.length === 1 ? '' : 's'}
        </p>
        <Button variant="ghost" onClick={() => setCreating(true)}>
          <Plus size={14} /> New
        </Button>
      </div>

      {creating ? (
        <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
          <Field label="Name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My API"
              autoFocus
            />
          </Field>
          <Field label="Description">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          {error ? (
            <p className="text-xs text-[var(--color-danger)]">{error}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="flex-1"
              disabled={busy}
              onClick={() => {
                setCreating(false)
                setError('')
              }}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={busy}
              onClick={() => void create()}
            >
              {busy ? 'Creating…' : 'Create'}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-2">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3 text-left hover:border-[var(--color-accent)]"
            onClick={() => go('project-detail', p.id)}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">{p.name}</p>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  {p.description || 'No description'}
                </p>
              </div>
              <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] text-[var(--color-accent)]">
                {p.solo ? 'Solo' : 'Team'}
              </span>
            </div>
            <p className="mt-2 text-[10px] text-[var(--color-ink-muted)]">
              {p.files.length} file{p.files.length === 1 ? '' : 's'} · updated{' '}
              {new Date(p.updatedAt).toLocaleDateString()}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}
