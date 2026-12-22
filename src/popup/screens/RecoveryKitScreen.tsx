import { Check, Download } from 'lucide-react'
import { useState } from 'react'
import { Button, Card } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'

export function RecoveryKitScreen() {
  const recoveryCode = useAuthStore((s) => s.recoveryCode)
  const acknowledgeRecovery = useAuthStore((s) => s.acknowledgeRecovery)
  const [saved, setSaved] = useState(false)

  function downloadCard() {
    if (!recoveryCode) return
    const body = [
      'ENVAULT RECOVERY KIT',
      '====================',
      '',
      'Keep this offline. Anyone with this code can restore vault access.',
      '',
      `Recovery code: ${recoveryCode}`,
      `Created: ${new Date().toISOString()}`,
      '',
      'This is not your account password or master password.',
    ].join('\n')

    const blob = new Blob([body], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'envault-recovery-kit.txt'
    a.click()
    URL.revokeObjectURL(url)
    setSaved(true)
  }

  return (
    <div className="animate-fade-up space-y-3">
      <div>
        <h2 className="text-base font-semibold">Save your recovery kit</h2>
        <p className="text-sm text-[var(--color-ink-muted)]">
          Download or write this down before continuing. You will not see it
          again in this flow.
        </p>
      </div>

      <Card className="space-y-2 border-dashed bg-[#fbfcfb]">
        <p className="text-xs uppercase tracking-wide text-[var(--color-ink-muted)]">
          Recovery code
        </p>
        <p className="break-all font-mono text-sm font-semibold tracking-wide">
          {recoveryCode}
        </p>
      </Card>

      <Button variant="secondary" className="w-full" onClick={downloadCard}>
        <Download size={16} />
        Download recovery card
      </Button>

      <label className="flex items-start gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
        />
        <span>I have saved my recovery kit somewhere safe (offline).</span>
      </label>

      <Button
        className="w-full"
        disabled={!saved}
        onClick={acknowledgeRecovery}
      >
        <Check size={16} className={saved ? 'animate-pulse-check' : ''} />
        Continue to unlock
      </Button>
    </div>
  )
}
