import { Download, Eye, Plus, Share2, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { ShareModal } from '@/shared/components/ShareModal'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { VAULT_LOCKED_ERROR } from '@/shared/store/vaultStore'

type PendingDelete =
  | { kind: 'project' }
  | { kind: 'file'; fileId: string; filename: string }

export function ProjectDetailScreen() {
  const id = useNavStore((s) => s.selectedId)
  const go = useNavStore((s) => s.go)
  const project = useVaultDataStore((s) => s.projects.find((p) => p.id === id))
  const addEnvVersion = useVaultDataStore((s) => s.addEnvVersion)
  const deleteEnvFile = useVaultDataStore((s) => s.deleteEnvFile)
  const deleteProject = useVaultDataStore((s) => s.deleteProject)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const [adding, setAdding] = useState(false)
  const [filename, setFilename] = useState('.env')
  const [content, setContent] = useState('API_KEY=\nDATABASE_URL=\n')
  const [shareFileId, setShareFileId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  if (!project) {
    return (
      <p className="text-sm text-[var(--color-ink-muted)]">
        Project not found.{' '}
        <button
          type="button"
          className="underline"
          onClick={() => go('projects')}
        >
          Back
        </button>
      </p>
    )
  }

  const shareFile = project.files.find((f) => f.id === shareFileId)

  async function saveVersion() {
    if (!filename.trim()) {
      setError('Filename is required.')
      return
    }
    setError('')
    setBusy(true)
    try {
      await addEnvVersion(project!.id, filename.trim(), content)
      setAdding(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save .env'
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

  async function confirmDelete() {
    if (!pendingDelete || !project) return
    setDeleteBusy(true)
    setError('')
    try {
      if (pendingDelete.kind === 'project') {
        await deleteProject(project.id)
        setPendingDelete(null)
        go('projects')
        return
      }
      await deleteEnvFile(project.id, pendingDelete.fileId)
      setPendingDelete(null)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : pendingDelete.kind === 'project'
            ? 'Could not delete project'
            : 'Could not delete file',
      )
      setPendingDelete(null)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="animate-fade-up space-y-3">
      <button
        type="button"
        className="text-xs text-[var(--color-ink-muted)] underline"
        onClick={() => go('projects')}
      >
        ← Projects
      </button>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{project.name}</h2>
          <p className="text-xs text-[var(--color-ink-muted)]">
            {project.description || 'Env vault'}
          </p>
        </div>
        <Button
          variant="ghost"
          title="Delete project"
          onClick={() => setPendingDelete({ kind: 'project' })}
        >
          <Trash2 size={14} />
        </Button>
      </div>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          setAdding(true)
          setError('')
        }}
      >
        <Plus size={14} /> Add file / version
      </Button>

      {adding ? (
        <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
          <Field label="Filename">
            <Input
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
            />
          </Field>
          <Field label="Contents">
            <textarea
              className="h-28 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 font-mono text-xs"
              value={content}
              onChange={(e) => setContent(e.target.value)}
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
              onClick={() => setAdding(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={busy}
              onClick={() => void saveVersion()}
            >
              {busy ? 'Saving…' : 'Save version'}
            </Button>
          </div>
        </div>
      ) : error ? (
        <p className="text-xs text-[var(--color-danger)]">{error}</p>
      ) : null}

      <ul className="space-y-1.5">
        {project.files.map((file) => (
          <li
            key={file.id}
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">{file.filename}</p>
                <p className="text-[10px] text-[var(--color-ink-muted)]">
                  {file.versions.length} version
                  {file.versions.length === 1 ? '' : 's'} ·{' '}
                  {new Date(file.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-1">
                <IconBtn
                  title="View"
                  onClick={() => go('env-viewer', project.id, file.id)}
                >
                  <Eye size={14} />
                </IconBtn>
                <IconBtn title="Share" onClick={() => setShareFileId(file.id)}>
                  <Share2 size={14} />
                </IconBtn>
                <IconBtn
                  title="Download"
                  onClick={() => {
                    const latest = file.versions[0]
                    if (!latest) return
                    const blob = new Blob([latest.content], {
                      type: 'text/plain',
                    })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = file.filename
                    a.click()
                    URL.revokeObjectURL(url)
                  }}
                >
                  <Download size={14} />
                </IconBtn>
                <IconBtn
                  title="Delete"
                  onClick={() =>
                    setPendingDelete({
                      kind: 'file',
                      fileId: file.id,
                      filename: file.filename,
                    })
                  }
                >
                  <Trash2 size={14} />
                </IconBtn>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {shareFile ? (
        <ShareModal
          itemKind="env"
          itemId={shareFile.id}
          itemName={`${project.name}/${shareFile.filename}`}
          plaintext={shareFile.versions[0]?.content ?? ''}
          onClose={() => setShareFileId(null)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title={
            pendingDelete.kind === 'project'
              ? 'Delete this project?'
              : 'Delete this file?'
          }
          body={
            pendingDelete.kind === 'project' ? (
              <>
                This permanently deletes <strong>{project.name}</strong> and all
                of its .env files/versions. This cannot be undone.
              </>
            ) : (
              <>
                This permanently deletes{' '}
                <strong>{pendingDelete.filename}</strong> and all of its
                versions. This cannot be undone.
              </>
            )
          }
          confirmLabel="Delete"
          busy={deleteBusy}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </div>
  )
}

function IconBtn({
  children,
  onClick,
  title,
}: {
  children: ReactNode
  onClick: () => void
  title: string
}) {
  return (
    <button
      type="button"
      title={title}
      className="rounded-md p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]"
      onClick={onClick}
    >
      {children}
    </button>
  )
}
