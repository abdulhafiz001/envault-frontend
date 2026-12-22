import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, Lock } from 'lucide-react'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { useVaultStore } from '@/shared/store/vaultStore'

export function UnlockScreen() {
  const vaultMeta = useAuthStore((s) => s.vaultMeta)
  const setScreen = useAuthStore((s) => s.setScreen)
  const unlock = useVaultStore((s) => s.unlock)
  const busy = useVaultStore((s) => s.busy)
  const hydrate = useVaultDataStore((s) => s.hydrate)
  const go = useNavStore((s) => s.go)
  const autoLockMinutes = usePrefsStore((s) => s.autoLockMinutes)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const canRecover =
    Boolean(vaultMeta?.hasRecoveryKit) ||
    Boolean(vaultMeta?.recoveryKitWrappedKey)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!vaultMeta) {
      setError('No vault metadata found. Set a master password first.')
      return
    }

    const result = await unlock({
      masterPassword: password,
      saltB64: vaultMeta.saltB64,
      wrappedVaultKeyB64: vaultMeta.wrappedVaultKeyB64,
      autoLockMs: Math.max(1, autoLockMinutes) * 60 * 1000,
    })

    if (!result.ok) {
      setError(result.error ?? 'Unlock failed')
      return
    }

    await hydrate()
    go('dashboard')
    setScreen('home')
  }

  return (
    <form
      className="animate-fade-up space-y-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)] border border-[var(--color-accent-soft)]">
          <Lock size={22} />
        </div>
        <h2 className="text-lg font-bold tracking-tight">Unlock vault</h2>
        <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed max-w-xs mx-auto">
          Enter your master password to decrypt your vault key locally in
          memory.
        </p>
      </div>

      <div className="space-y-4">
        <Field label="Master password">
          <div className="relative flex items-center">
            <KeyRound
              size={16}
              className="absolute left-3.5 text-[var(--color-ink-muted)] pointer-events-none"
            />
            <Input
              type={showPassword ? 'text' : 'password'}
              className="pl-10 pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>

        {error ? (
          <div className="rounded-lg bg-[var(--color-danger)]/10 p-2.5 text-xs font-medium text-[var(--color-danger)] border border-[var(--color-danger)]/20">
            {error}
          </div>
        ) : null}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Unlocking…' : 'Unlock'}
        </Button>

        {canRecover ? (
          <button
            type="button"
            className="w-full text-center text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-accent)] transition-colors"
            onClick={() => setScreen('recover-master')}
          >
            Forgot master password? Use recovery kit
          </button>
        ) : (
          <p className="text-center text-[10px] text-[var(--color-ink-muted)] leading-relaxed">
            No recovery kit on file — master password cannot be reset from this
            device.
          </p>
        )}
      </div>
    </form>
  )
}
