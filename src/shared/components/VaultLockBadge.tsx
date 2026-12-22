import { Lock, Unlock } from 'lucide-react'
import type { VaultStatus } from '@/shared/types/messages'

export function VaultLockBadge({ status }: { status: VaultStatus }) {
  const unlocked = status === 'unlocked'
  return (
    <div
      className={
        unlocked
          ? 'inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-soft)] px-2 py-1 text-xs font-medium text-[var(--color-accent)]'
          : 'inline-flex items-center gap-1.5 rounded-full bg-stone-200 px-2 py-1 text-xs font-medium text-stone-600'
      }
      title={unlocked ? 'Vault unlocked' : 'Vault locked'}
    >
      {unlocked ? <Unlock size={12} /> : <Lock size={12} />}
      {unlocked ? 'Unlocked' : 'Locked'}
    </div>
  )
}
