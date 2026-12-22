import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { VaultLockBadge } from './VaultLockBadge'
import type { VaultStatus } from '@/shared/types/messages'
import { useNavStore } from '@/shared/store/navStore'

export function AppShell({
  title,
  status,
  children,
  bottom,
  showNav = false,
}: {
  title: string
  status: VaultStatus
  children: ReactNode
  bottom?: ReactNode
  showNav?: boolean
}) {
  const setCommandOpen = useNavStore((s) => s.setCommandOpen)

  return (
    <div className="flex h-[560px] w-[380px] flex-col bg-[var(--color-surface)] text-[var(--color-ink)]">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-ink-muted)]">
            Envault
          </p>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          {showNav ? (
            <button
              type="button"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-accent-soft)]"
              title="Search (Ctrl/Cmd+K)"
              onClick={() => setCommandOpen(true)}
            >
              <Search size={16} />
            </button>
          ) : null}
          <VaultLockBadge status={status} />
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto p-3">{children}</main>
      {bottom}
    </div>
  )
}
