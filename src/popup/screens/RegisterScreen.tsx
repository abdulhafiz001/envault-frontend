import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react'
import { Button, Field, Input, PasswordStrength } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'

export function RegisterScreen() {
  const registerAccount = useAuthStore((s) => s.registerAccount)
  const setScreen = useAuthStore((s) => s.setScreen)
  const authBusy = useAuthStore((s) => s.authBusy)
  const authError = useAuthStore((s) => s.authError)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')

  const passwordsEntered = password.length > 0 && confirmPassword.length > 0
  const passwordsMatch = passwordsEntered && password === confirmPassword
  const passwordsMismatch = passwordsEntered && password !== confirmPassword

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError(
        'Name, email, and an 8+ character account password are required.',
      )
      return
    }
    if (password !== confirmPassword) {
      setError('Account passwords do not match.')
      return
    }
    setError('')
    const ok = await registerAccount({
      name: name.trim(),
      email: email.trim(),
      password,
      passwordConfirmation: confirmPassword,
    })
    if (!ok) {
      const latestError = useAuthStore.getState().authError
      setError(latestError || 'Registration failed')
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
            Create your vault
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            This login is separate from your master password. Secrets stay
            encrypted on your device — the server never sees them.
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 shadow-xs space-y-3.5">
          <Field label="Name">
            <div className="relative flex items-center">
              <User
                size={16}
                className="pointer-events-none absolute left-3.5 text-[var(--color-ink-muted)]"
              />
              <Input
                className="pl-10"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </div>
          </Field>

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
                autoComplete="email"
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
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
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
            <div className="pt-1.5">
              <PasswordStrength password={password} />
            </div>
          </Field>

          <Field
            label="Confirm password"
            error={passwordsMismatch ? 'Passwords do not match' : undefined}
          >
            <div className="relative flex items-center">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3.5 text-[var(--color-ink-muted)]"
              />
              <Input
                type={showConfirm ? 'text' : 'password'}
                className="pl-10 pr-10"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3.5 rounded-full p-0.5 text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-ink)]"
                tabIndex={-1}
                aria-label={
                  showConfirm
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                }
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwordsMatch ? (
              <p className="mt-1 flex items-center gap-1 pl-1 text-[11px] font-medium text-[var(--color-accent)]">
                <Check size={12} /> Passwords match
              </p>
            ) : null}
          </Field>

          {(error || authError) && (
            <div className="rounded-2xl border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/10 px-3 py-2.5 text-xs font-medium text-[var(--color-danger)]">
              {error || authError}
            </div>
          )}

          <Button type="submit" className="mt-1 w-full" disabled={authBusy}>
            {authBusy ? 'Creating account…' : 'Create account'}
          </Button>
        </div>
      </div>

      <button
        type="button"
        className="group mt-auto inline-flex items-center justify-center gap-1.5 pb-1 pt-2 text-center text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-accent)]"
        onClick={() => setScreen('login')}
      >
        Already have an account?{' '}
        <span className="font-semibold underline group-hover:no-underline">
          Log in
        </span>
        <ArrowRight
          size={14}
          className="transition-transform group-hover:translate-x-0.5"
        />
      </button>
    </form>
  )
}
