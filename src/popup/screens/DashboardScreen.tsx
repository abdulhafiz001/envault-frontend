import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileText,
  Folder,
  FolderPlus,
  KeyRound,
  Plus,
  Search,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useMemo, type ElementType } from 'react'
import { Button, Card } from '@/shared/components/ui'
import { findReusedPasswords, isWeakPassword } from '@/shared/lib/password'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'

export function DashboardScreen() {
  const account = useAuthStore((s) => s.account)
  const go = useNavStore((s) => s.go)
  const setSearch = useNavStore((s) => s.setSearch)
  const search = useNavStore((s) => s.search)
  const logins = useVaultDataStore((s) => s.logins)
  const notes = useVaultDataStore((s) => s.notes)
  const projects = useVaultDataStore((s) => s.projects)
  const shares = useVaultDataStore((s) => s.shares)
  const activity = useVaultDataStore((s) => s.activity)

  const weakIds = useMemo(
    () => new Set(logins.filter((l) => isWeakPassword(l.secret.password)).map((l) => l.id)),
    [logins],
  )
  const reusedIds = useMemo(
    () =>
      findReusedPasswords(
        logins.map((l) => ({ id: l.id, password: l.secret.password })),
      ),
    [logins],
  )
  const totalWarnings = weakIds.size + reusedIds.size
  const activeShares = shares.filter((s) => s.status === 'pending').length

  return (
    <div className="animate-fade-up space-y-5">
      {/* Header Greeting */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)]">
            Hello{account?.name ? `, ${account.name}` : ''}
          </h2>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Your zero-knowledge vault at a glance.
          </p>
        </div>
      </div>

      {/* Enhanced Search Input */}
      <div className="relative flex items-center group">
        <Search
          size={16}
          className="absolute left-3.5 text-[var(--color-ink-muted)] group-focus-within:text-[var(--color-accent)] transition-colors pointer-events-none"
        />
        <input
          className="w-full h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] pl-10 pr-9 text-xs outline-none transition-all placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20"
          placeholder="Search passwords, notes, projects…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && search.trim()) go('passwords')
          }}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-3 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors p-1"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Grid Stats */}
      <div className="grid grid-cols-2 gap-2.5">
        <Stat
          icon={KeyRound}
          label="Vault Items"
          value={logins.length + notes.length}
          subLabel={`${logins.length} logins · ${notes.length} notes`}
        />
        <Stat
          icon={Folder}
          label="Projects"
          value={projects.length}
        />
        <Stat
          icon={Share2}
          label="Active Shares"
          value={activeShares}
        />
        <Stat
          icon={ShieldAlert}
          label="Security Alerts"
          value={totalWarnings}
          warn={totalWarnings > 0}
        />
      </div>

      {/* Password Health Banner */}
      {totalWarnings > 0 && (
        <Card
          className="group relative overflow-hidden border-[var(--color-warn)]/30 bg-[var(--color-warn)]/5 p-3.5 transition-colors hover:bg-[var(--color-warn)]/10 cursor-pointer"
          onClick={() => go('passwords')}
        >
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-warn)]/10 p-2 text-[var(--color-warn)]">
              <AlertTriangle size={18} />
            </div>
            <div className="flex-1 space-y-0.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  Password health issues
                </p>
                <ArrowRight
                  size={14}
                  className="text-[var(--color-ink-muted)] transition-transform group-hover:translate-x-0.5"
                />
              </div>
              <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed">
                <span className="font-medium text-[var(--color-ink)]">{weakIds.size}</span> weak and{' '}
                <span className="font-medium text-[var(--color-ink)]">{reusedIds.size}</span> reused passwords detected. Tap to review.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="secondary"
          className="h-10 text-xs gap-1.5 font-medium shadow-xs hover:border-[var(--color-accent)]/30 active:scale-[0.98] transition-transform"
          onClick={() => go('password-new')}
        >
          <Plus size={14} className="text-[var(--color-accent)]" /> Login
        </Button>
        <Button
          variant="secondary"
          className="h-10 text-xs gap-1.5 font-medium shadow-xs hover:border-[var(--color-accent)]/30 active:scale-[0.98] transition-transform"
          onClick={() => go('note-new')}
        >
          <FileText size={14} className="text-[var(--color-accent)]" /> Note
        </Button>
        <Button
          variant="secondary"
          className="h-10 text-xs gap-1.5 font-medium shadow-xs hover:border-[var(--color-accent)]/30 active:scale-[0.98] transition-transform"
          onClick={() => go('projects')}
        >
          <FolderPlus size={14} className="text-[var(--color-accent)]" /> Project
        </Button>
      </div>

      {/* Activity Timeline */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
            Recent activity
          </h3>
          {activity.length > 0 && (
            <span className="text-[10px] text-[var(--color-ink-muted)]">
              Last {Math.min(activity.length, 6)} entries
            </span>
          )}
        </div>

        {activity.length === 0 ? (
          <Card className="flex flex-col items-center justify-center p-6 text-center">
            <Clock size={24} className="mb-2 text-[var(--color-ink-muted)] opacity-50" />
            <p className="text-xs font-medium text-[var(--color-ink)]">No activity logged yet</p>
            <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
              Create a password or note to start populating your feed.
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {activity.slice(0, 6).map((a) => (
              <div
                key={a.id}
                className="group flex items-center justify-between rounded-xl border border-[var(--color-border)]/70 bg-[var(--color-surface-elevated)] p-3 transition-all hover:border-[var(--color-accent)]/30"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-2 w-2 rounded-full bg-[var(--color-accent)]" />
                  <div>
                    <p className="text-xs font-medium text-[var(--color-ink)]">{a.label}</p>
                    <p className="text-[10px] text-[var(--color-ink-muted)]">
                      {new Date(a.at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <button
        type="button"
        className="mt-2 flex w-full items-center justify-center gap-1.5 py-2 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-accent)] transition-colors group"
        onClick={() => go('passwords')}
      >
        <KeyRound size={14} />
        Browse full vault inventory
        <ArrowRight size={12} className="transition-transform group-hover:translate-x-1" />
      </button>
    </div>
  )
}

function Stat({
  icon: Icon,
  label,
  value,
  subLabel,
  warn,
}: {
  icon: ElementType
  label: string
  value: number
  subLabel?: string
  warn?: boolean
}) {
  return (
    <Card className={`relative overflow-hidden p-3.5 transition-all ${warn ? 'border-[var(--color-warn)]/40 bg-[var(--color-warn)]/5' : ''}`}>
      <div className="flex items-start justify-between">
        <span className="text-[11px] font-medium text-[var(--color-ink-muted)]">{label}</span>
        <Icon
          size={16}
          className={warn ? 'text-[var(--color-warn)]' : 'text-[var(--color-ink-muted)] opacity-60'}
        />
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={`text-2xl font-bold tracking-tight ${warn ? 'text-[var(--color-warn)]' : 'text-[var(--color-ink)]'}`}>
          {value}
        </span>
      </div>
      {subLabel && (
        <p className="mt-1 text-[10px] text-[var(--color-ink-muted)] truncate">
          {subLabel}
        </p>
      )}
    </Card>
  )
}