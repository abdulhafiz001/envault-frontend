import { Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { VaultLockBadge } from '@/shared/components/VaultLockBadge'
import { Card } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultStore } from '@/shared/store/vaultStore'
import { ShareRecipientApp } from '@/share/ShareRecipientApp'

export default function App() {
  const account = useAuthStore((s) => s.account)
  const workspace = useAuthStore((s) => s.workspace)
  const status = useVaultStore((s) => s.status)
  const refreshStatus = useVaultStore((s) => s.refreshStatus)
  const applyTheme = usePrefsStore((s) => s.applyTheme)
  const [hash, setHash] = useState(location.hash)

  useEffect(() => {
    applyTheme()
    void refreshStatus()
    const onHash = () => setHash(location.hash)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [applyTheme, refreshStatus])

  if (hash.startsWith('#share/')) {
    return <ShareRecipientApp />
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface)] px-6 py-10 text-[var(--color-ink)]">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--color-ink-muted)]">
              Envault
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold">
              <Settings size={22} />
              Options
            </h1>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Full-tab workspace for denser flows. Day-to-day vault work lives in
              the toolbar popup.
            </p>
          </div>
          <VaultLockBadge status={status} />
        </header>

        <Card className="space-y-2 text-sm">
          <p>
            <span className="text-[var(--color-ink-muted)]">Signed in as</span>{' '}
            {account?.email ?? 'not signed in'}
          </p>
          <p>
            <span className="text-[var(--color-ink-muted)]">Workspace</span>{' '}
            {workspace?.name ?? '—'}{' '}
            <span className="font-mono text-xs">
              {workspace?.workspaceId ?? ''}
            </span>
          </p>
          <p className="text-[var(--color-ink-muted)]">
            Share recipient links open here with{' '}
            <code className="text-xs">#share/&lt;id&gt;.&lt;token&gt;</code>.
          </p>
        </Card>
      </div>
    </div>
  )
}
