import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react'
import { clsx } from 'clsx'
import { scorePassword } from '@/shared/lib/password'

export function Button({
  className,
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
}) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' &&
          'bg-[var(--color-accent)] text-white shadow-xs hover:brightness-110',
        variant === 'secondary' &&
          'border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)]',
        variant === 'ghost' &&
          'text-[var(--color-ink-muted)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]',
        variant === 'danger' && 'bg-[var(--color-danger)] text-white',
        className,
      )}
      {...props}
    />
  )
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        'w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-2.5 text-sm outline-none transition-all duration-150 placeholder:text-[var(--color-ink-muted)]/75 focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20',
        className,
      )}
      {...props}
    />
  )
}

export function Label({
  children,
  htmlFor,
}: {
  children: ReactNode
  htmlFor?: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block pl-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-ink-muted)]"
    >
      {children}
    </label>
  )
}

export function Field({
  label,
  children,
  hint,
  error,
}: {
  label: string
  children: ReactNode
  hint?: string
  error?: string
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
      {hint && !error ? (
        <p className="pl-1 text-xs text-[var(--color-ink-muted)]">{hint}</p>
      ) : null}
      {error ? (
        <p className="pl-1 text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function Card({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode
}) {
  return (
    <div
      className={clsx(
        'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 shadow-xs',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function PasswordStrength({ password }: { password: string }) {
  const score = scorePassword(password)
  const labels = ['Too weak', 'Weak', 'Fair', 'Strong', 'Excellent']
  const colors = [
    'bg-[var(--color-danger)]',
    'bg-[var(--color-warn)]',
    'bg-amber-400',
    'bg-[var(--color-accent)]',
    'bg-emerald-600',
  ]

  return (
    <div className="space-y-1 px-0.5">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={clsx(
              'h-1.5 flex-1 rounded-full transition-colors duration-200',
              i <= score ? colors[score] : 'bg-[var(--color-border)]',
            )}
          />
        ))}
      </div>
      <p className="text-[11px] text-[var(--color-ink-muted)]">
        {password ? labels[score] : 'Enter at least 8 characters'}
      </p>
    </div>
  )
}
