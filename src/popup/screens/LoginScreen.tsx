import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'

export function LoginScreen() {
  const loginAccount = useAuthStore((s) => s.loginAccount)
  const setScreen = useAuthStore((s) => s.setScreen)
  const authBusy = useAuthStore((s) => s.authBusy)
  const authError = useAuthStore((s) => s.authError)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const ok = await loginAccount(email.trim(), password)
    if (!ok) {
      const latest = useAuthStore.getState().authError
      setError(latest || 'Invalid email or account password.')
    }
  }

  return (
    <form
      className="animate-fade-up flex min-h-full flex-col justify-between space-y-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <div className="space-y-4">
        <div className="auth-hero rounded-3xl p-5 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-accent)]">
            <ShieldCheck size={12} />
            Envault
          </span>
          <h2 className="font-display mt-3 text-2xl font-bold leading-tight tracking-tight">
            Welcome back
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Sign in with your account password, then unlock the vault with your
            master password.
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 shadow-xs space-y-3.5">
          <Field label="Email">
            <div className="relative flex items-center">
              <Mail
                size={16}
                className="pointer-events-none absolute left-3.5 text-[var(--color-ink-muted)]"
              />
              <Input
                type="email"
                className="pl-10"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </Field>

          <Field label="Account password">
            <div className="relative flex items-center">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3.5 text-[var(--color-ink-muted)]"
              />
              <Input
                type={showPassword ? 'text' : 'password'}
                className="pl-10 pr-10"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 rounded-full p-0.5 text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-ink)]"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>

          <div className="-mt-1 flex justify-end">
            <button
              type="button"
              className="text-xs font-medium text-[var(--color-accent)] hover:underline"
              onClick={() => setScreen('forgot-password')}
            >
              Forgot password?
            </button>
          </div>

          {(error || authError) && (
            <div className="rounded-2xl border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/10 px-3 py-2.5 text-xs font-medium text-[var(--color-danger)]">
              {error || authError}
            </div>
          )}

          <Button type="submit" className="mt-1 w-full" disabled={authBusy}>
            {authBusy ? 'Signing in…' : 'Log in'}
          </Button>
        </div>
      </div>

      <button
        type="button"
        className="group mt-auto inline-flex items-center justify-center gap-1.5 pb-1 pt-2 text-center text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-accent)]"
        onClick={() => setScreen('register')}
      >
        Need an account?{' '}
        <span className="font-semibold underline group-hover:no-underline">
          Register
        </span>
        <ArrowRight
          size={14}
          className="transition-transform group-hover:translate-x-0.5"
        />
      </button>
    </form>
  )
}
