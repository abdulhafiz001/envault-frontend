import { AlertTriangle, KeyRound, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { EmptyState } from '@/shared/components/EmptyState'
import { Button } from '@/shared/components/ui'
import { faviconUrl } from '@/shared/lib/domain'
import { findReusedPasswords, isWeakPassword } from '@/shared/lib/password'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'

export function PasswordsScreen() {
  const logins = useVaultDataStore((s) => s.logins)
  const go = useNavStore((s) => s.go)
  const search = useNavStore((s) => s.search)

  const reused = useMemo(
    () =>
      findReusedPasswords(
        logins.map((l) => ({ id: l.id, password: l.secret.password })),
      ),
    [logins],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = [...logins].sort((a, b) => a.domain.localeCompare(b.domain))
    if (!q) return list
    return list.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.domain.toLowerCase().includes(q) ||
        l.secret.username.toLowerCase().includes(q),
    )
  }, [logins, search])

  if (!logins.length) {
    return (
      <EmptyState
        icon={KeyRound}
        title="No passwords saved yet"
        body="Capture a login in the browser or add one manually."
        actionLabel="Add password"
        onAction={() => go('password-new')}
      />
    )
  }

  return (
    <div className="animate-fade-up space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--color-ink-muted)]">
          {filtered.length} login{filtered.length === 1 ? '' : 's'}
        </p>
        <Button variant="ghost" onClick={() => go('password-new')}>
          <Plus size={14} /> Add
        </Button>
      </div>
      <ul className="space-y-1.5">
        {filtered.map((login) => {
          const weak = isWeakPassword(login.secret.password)
          const reusedFlag = reused.has(login.id)
          return (
            <li key={login.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2.5 text-left hover:border-[var(--color-accent)]"
                onClick={() => go('password-detail', login.id)}
              >
                <img
                  src={faviconUrl(login.domain)}
                  alt=""
                  width={20}
                  height={20}
                  className="rounded"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{login.name}</p>
                  <p className="truncate text-xs text-[var(--color-ink-muted)]">
                    {login.secret.username || login.domain}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {weak || reusedFlag ? (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[var(--color-warn)]">
                      <AlertTriangle size={10} />
                      {weak ? 'weak' : 'reused'}
                    </span>
                  ) : null}
                  <span className="text-[10px] text-[var(--color-ink-muted)]">
                    {login.lastUsedAt
                      ? new Date(login.lastUsedAt).toLocaleDateString()
                      : 'never used'}
                  </span>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
