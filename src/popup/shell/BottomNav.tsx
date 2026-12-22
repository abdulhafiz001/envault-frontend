import {
  Ellipsis,
  FileKey2,
  Folder,
  Home,
  KeyRound,
  Lock,
  Settings,
  Share2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore, type AppRoute } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { useVaultStore } from '@/shared/store/vaultStore'

const PRIMARY: { route: AppRoute; label: string; icon: typeof Home }[] = [
  { route: 'dashboard', label: 'Home', icon: Home },
  { route: 'passwords', label: 'Logins', icon: KeyRound },
  { route: 'projects', label: 'Env', icon: Folder },
  { route: 'notes', label: 'Notes', icon: FileKey2 },
]

export function BottomNav() {
  const route = useNavStore((s) => s.route)
  const go = useNavStore((s) => s.go)
  const lock = useVaultStore((s) => s.lock)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const [moreOpen, setMoreOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const active =
    route.startsWith('password')
      ? 'passwords'
      : route.startsWith('project') || route === 'env-viewer'
        ? 'projects'
        : route.startsWith('note')
          ? 'notes'
          : route === 'shares' || route === 'settings'
            ? 'more'
            : route

  useEffect(() => {
    if (!moreOpen) return
    function onDoc(e: MouseEvent) {
      if (!panelRef.current?.contains(e.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [moreOpen])

  async function lockVault() {
    setMoreOpen(false)
    clearMemory()
    await lock()
    setScreen('unlock')
  }

  return (
    <div className="relative shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
      {moreOpen ? (
        <div
          ref={panelRef}
          className="absolute bottom-full left-2 right-2 mb-2 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] shadow-lg animate-fade-up"
        >
          <button
            type="button"
            className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-[var(--color-accent-soft)]"
            onClick={() => {
              setMoreOpen(false)
              go('shares')
            }}
          >
            <Share2 size={16} className="text-[var(--color-accent)]" />
            Shares
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-[var(--color-accent-soft)]"
            onClick={() => {
              setMoreOpen(false)
              go('settings')
            }}
          >
            <Settings size={16} className="text-[var(--color-accent)]" />
            Settings
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-3 border-t border-[var(--color-border)] px-3 py-2.5 text-left text-sm hover:bg-[var(--color-accent-soft)]"
            onClick={() => void lockVault()}
          >
            <Lock size={16} className="text-[var(--color-ink-muted)]" />
            Lock vault
          </button>
        </div>
      ) : null}

      <nav className="grid grid-cols-5 px-1 py-1">
        {PRIMARY.map(({ route: r, label, icon: Icon }) => {
          const isActive = active === r
          return (
            <button
              key={r}
              type="button"
              onClick={() => {
                setMoreOpen(false)
                go(r)
              }}
              className={
                isActive
                  ? 'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium text-[var(--color-accent)]'
                  : 'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] text-[var(--color-ink-muted)] hover:bg-[var(--color-accent-soft)]'
              }
            >
              <Icon size={16} />
              {label}
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className={
            active === 'more' || moreOpen
              ? 'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium text-[var(--color-accent)]'
              : 'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] text-[var(--color-ink-muted)] hover:bg-[var(--color-accent-soft)]'
          }
        >
          <Ellipsis size={16} />
          More
        </button>
      </nav>
    </div>
  )
}
