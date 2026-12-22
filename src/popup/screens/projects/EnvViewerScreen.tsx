import { Copy, Download, Eye, EyeOff, Pencil } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Card, Field, Input } from '@/shared/components/ui'
import { copyWithAutoClear } from '@/shared/lib/clipboard'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { VAULT_LOCKED_ERROR } from '@/shared/store/vaultStore'

export function EnvViewerScreen() {
  const projectId = useNavStore((s) => s.selectedId)
  const fileId = useNavStore((s) => s.secondaryId)
  const go = useNavStore((s) => s.go)
  const project = useVaultDataStore((s) =>
    s.projects.find((p) => p.id === projectId),
  )
  const file = project?.files.find((f) => f.id === fileId)
  const addEnvVersion = useVaultDataStore((s) => s.addEnvVersion)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const ttl = usePrefsStore((s) => s.clipboardClearSeconds) * 1000
  const [revealAll, setRevealAll] = useState(false)
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [versionIdx, setVersionIdx] = useState(0)
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState('')
  const [editName, setEditName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const version = file?.versions[versionIdx]
  const lines = useMemo(
    () => parseEnv(version?.content ?? ''),
    [version?.content],
  )

  if (!project || !file || !version) {
    return (
      <p className="text-sm text-[var(--color-ink-muted)]">
        File not found.{' '}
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

  const currentProject = project
  const currentFile = file
  const currentVersion = version

  function startEdit() {
    setEditName(currentFile.filename)
    setEditContent(
      currentFile.versions[0]?.content ?? currentVersion.content,
    )
    setEditing(true)
    setError('')
  }

  async function saveEdit() {
    setError('')
    setBusy(true)
    try {
      await addEnvVersion(
        currentProject.id,
        editName.trim() || currentFile.filename,
        editContent,
      )
      setEditing(false)
      setVersionIdx(0)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not save .env version'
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
    <div className="animate-fade-up space-y-3">
      <button
        type="button"
        className="text-xs text-[var(--color-ink-muted)] underline"
        onClick={() => go('project-detail', project.id)}
      >
        ← {project.name}
      </button>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{file.filename}</h2>
        {!editing ? (
          <select
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-1 text-xs"
            value={versionIdx}
            onChange={(e) => setVersionIdx(Number(e.target.value))}
          >
            {file.versions.map((v, i) => (
              <option key={v.id} value={i}>
                {i === 0 ? 'Latest' : `v-${file.versions.length - i}`} ·{' '}
                {new Date(v.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {editing ? (
        <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
          <Field label="Filename">
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </Field>
          <Field label="Contents">
            <textarea
              className="h-40 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 font-mono text-xs"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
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
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={busy}
              onClick={() => void saveEdit()}
            >
              {busy ? 'Saving…' : 'Save as new version'}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => startEdit()}
            >
              <Pencil size={14} /> Edit
            </Button>
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                if (!revealAll && !confirm('Reveal all secret values?')) return
                setRevealAll((v) => !v)
              }}
            >
              {revealAll ? <EyeOff size={14} /> : <Eye size={14} />}
              {revealAll ? 'Mask' : 'Reveal'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void copyWithAutoClear(version.content, ttl)}
            >
              <Copy size={14} />
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const blob = new Blob([version.content], { type: 'text/plain' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = file.filename
                a.click()
                URL.revokeObjectURL(url)
              }}
            >
              <Download size={14} />
            </Button>
          </div>

          {versionIdx > 0 && file.versions[0] ? (
            <Card className="space-y-1 text-xs">
              <p className="font-medium">Diff vs latest</p>
              <pre className="overflow-x-auto whitespace-pre-wrap text-[10px] text-[var(--color-ink-muted)]">
                {simpleDiff(version.content, file.versions[0].content)}
              </pre>
            </Card>
          ) : null}

          <Card className="space-y-1 font-mono text-xs">
            {lines.map((line, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-[var(--color-accent)]">{line.key}</span>
                <span>=</span>
                <button
                  type="button"
                  className="min-w-0 flex-1 break-all text-left"
                  onClick={() =>
                    setRevealed((prev) => {
                      const next = new Set(prev)
                      if (next.has(i)) next.delete(i)
                      else next.add(i)
                      return next
                    })
                  }
                >
                  {revealAll || revealed.has(i) ? line.value : '••••••'}
                </button>
                <button
                  type="button"
                  className="text-[var(--color-ink-muted)]"
                  onClick={() => void copyWithAutoClear(line.value, ttl)}
                >
                  <Copy size={12} />
                </button>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}

function parseEnv(content: string): { key: string; value: string }[] {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const eq = line.indexOf('=')
      if (eq === -1) return { key: line, value: '' }
      return { key: line.slice(0, eq), value: line.slice(eq + 1) }
    })
}

function simpleDiff(a: string, b: string): string {
  const aLines = new Set(a.split('\n'))
  const bLines = new Set(b.split('\n'))
  const removed = [...aLines].filter((l) => !bLines.has(l)).map((l) => `- ${l}`)
  const added = [...bLines].filter((l) => !aLines.has(l)).map((l) => `+ ${l}`)
  return [...removed, ...added].join('\n') || '(identical)'
}
