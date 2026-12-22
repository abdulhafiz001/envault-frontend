import { useState } from 'react'
import { Share2 } from 'lucide-react'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { EmptyState } from '@/shared/components/EmptyState'
import { Button, Card } from '@/shared/components/ui'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'

export function SharesScreen() {
  const shares = useVaultDataStore((s) => s.shares)
  const revokeShare = useVaultDataStore((s) => s.revokeShare)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pending = shares.find((s) => s.id === revokeId)

  if (!shares.length) {
    return (
      <EmptyState
        icon={Share2}
        title="No shares yet"
        body="Share a login, note, or .env from its detail view."
      />
    )
  }

  return (
    <div className="animate-fade-up space-y-2">
      {shares.map((share) => (
        <Card key={share.id} className="space-y-2 text-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-medium">{share.itemName}</p>
              <p className="text-xs text-[var(--color-ink-muted)]">
                → {share.recipientEmail}
              </p>
            </div>
            <StatusBadge status={share.status} />
          </div>
          <p className="text-[10px] text-[var(--color-ink-muted)]">
            Expiry:{' '}
            {share.expiresAt
              ? new Date(share.expiresAt).toLocaleString()
              : 'never'}
            {share.viewOnce ? ' · view once' : ''}
            {share.hasSecretCode ? ' · code required' : ''}
          </p>
          {share.status === 'pending' ? (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setRevokeId(share.id)}
            >
              Revoke
            </Button>
          ) : null}
        </Card>
      ))}

      {pending ? (
        <ConfirmDialog
          title="Revoke this share?"
          body={
            <>
              Recipients will no longer be able to open{' '}
              <strong>{pending.itemName}</strong> via the share link.
            </>
          }
          confirmLabel="Revoke"
          busy={busy}
          onCancel={() => setRevokeId(null)}
          onConfirm={() => {
            void (async () => {
              setBusy(true)
              try {
                await revokeShare(pending.id)
                setRevokeId(null)
              } finally {
                setBusy(false)
              }
            })()
          }}
        />
      ) : null}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === 'pending'
      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
      : status === 'viewed'
        ? 'bg-sky-100 text-sky-800'
        : status === 'revoked'
          ? 'bg-stone-200 text-stone-600'
          : 'bg-amber-100 text-amber-800'
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${color}`}
    >
      {status}
    </span>
  )
}
