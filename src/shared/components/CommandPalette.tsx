import { FileText, Folder, KeyRound, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'

export function CommandPalette() {
  const open = useNavStore((s) => s.commandOpen)
  const setCommandOpen = useNavStore((s) => s.setCommandOpen)
  const go = useNavStore((s) => s.go)
  const logins = useVaultDataStore((s) => s.logins)
  const notes = useVaultDataStore((s) => s.notes)
  const projects = useVaultDataStore((s) => s.projects)
  const [q, setQ] = useState('')

  function close() {
    setCommandOpen(false)
    setQ('')
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen(!open)
      }
      if (e.key === 'Escape') {
        setCommandOpen(false)
        setQ('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setCommandOpen])

  const results = useMemo(() => {
    const query = q.trim().toLowerCase()
    const items = [
      ...logins.map((l) => ({
        id: l.id,
        kind: 'Login' as const,
        label: l.name,
        sub: [l.domain, l.secret.username].filter(Boolean).join(' · '),
        searchText: `${l.name} ${l.domain} ${l.secret.username}`.toLowerCase(),
        route: 'password-detail' as const,
      })),
      ...notes.map((n) => ({
        id: n.id,
        kind: 'Note' as const,
        label: n.name,
        sub: n.noteType.replaceAll('_', ' '),
        searchText: `${n.name} ${n.noteType}`.toLowerCase(),
        route: 'note-detail' as const,
      })),
      ...projects.map((p) => {
        const envNames = p.files.map((f) => f.filename).join(' ')
        return {
          id: p.id,
          kind: 'Project' as const,
          label: p.name,
          sub:
            p.files.length > 0
              ? `${p.files.length} .env file${p.files.length === 1 ? '' : 's'}`
              : 'Project',
          searchText: `${p.name} ${envNames}`.toLowerCase(),
          route: 'project-detail' as const,
        }
      }),
    ]
    if (!query) return items.slice(0, 8)
    return items.filter((i) => i.searchText.includes(query)).slice(0, 12)
  }, [q, logins, notes, projects])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-14"
      onClick={close}
    >
      <div
        className="animate-fade-up w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-3 py-2.5">
          <Search
            size={16}
            className="shrink-0 text-[var(--color-ink-muted)]"
          />
          <input
            autoFocus
            className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[var(--color-ink-muted)]"
            placeholder="Search logins, notes, projects…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="Clear search"
              className="rounded-full p-1 text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]"
            >
              <X size={14} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]"
          >
            Cancel
          </button>
        </div>

        <ul className="max-h-64 overflow-y-auto p-1.5">
          {results.map((r) => {
            const Icon =
              r.kind === 'Login'
                ? KeyRound
                : r.kind === 'Note'
                  ? FileText
                  : Folder
            return (
              <li key={`${r.route}-${r.id}`}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-[var(--color-accent-soft)]"
                  onClick={() => {
                    go(r.route, r.id)
                    close()
                  }}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-[var(--color-accent)]">
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {r.label}
                    </span>
                    <span className="block truncate text-xs text-[var(--color-ink-muted)]">
                      {r.sub}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ink-muted)]">
                    {r.kind}
                  </span>
                </button>
              </li>
            )
          })}
          {!results.length ? (
            <li className="px-3 py-5 text-center text-xs text-[var(--color-ink-muted)]">
              {q.trim()
                ? 'No matching logins, notes, or projects'
                : 'Your vault is empty — add a login, note, or project'}
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  )
}
