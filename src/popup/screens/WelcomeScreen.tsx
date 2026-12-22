import { FileKey2, KeyRound, Share2, Sparkles, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Button, Card } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'

const SLIDES = [
  {
    icon: KeyRound,
    badge: 'Autofill & Capture',
    title: 'Save passwords seamlessly',
    body: 'Capture credentials automatically while browsing and autofill them anywhere with a single click.',
  },
  {
    icon: Share2,
    badge: 'Encrypted Sharing',
    title: 'Share secrets securely',
    body: 'Pass sensitive links guarded by self-destruct timers, view limits, and optional passphrase protection.',
  },
  {
    icon: FileKey2,
    badge: 'Developer First',
    title: 'Never lose an .env again',
    body: 'Version and sync team environment variables within a zero-knowledge, end-to-end encrypted vault.',
  },
] as const

export function WelcomeScreen() {
  const completeWelcome = useAuthStore((s) => s.completeWelcome)
  const [index, setIndex] = useState(0)
  const slide = SLIDES[index]!
  const Icon = slide.icon

  return (
    <div className="animate-fade-up flex min-h-full flex-col justify-between space-y-6">
      {/* Feature Card */}
      <Card className="relative overflow-hidden space-y-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-6 text-center shadow-xs">
        
        {/* Glow Accent Circle behind Icon */}
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] shadow-inner">
          <div className="absolute inset-0 rounded-2xl bg-[var(--color-accent)]/10 blur-md pointer-events-none" />
          <Icon size={28} className="relative z-10 transition-transform duration-300 scale-105" />
        </div>

        {/* Text Content */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--color-accent)] bg-[var(--color-accent-soft)] px-2.5 py-0.5 rounded-full">
            <Sparkles size={10} />
            {slide.badge}
          </span>
          <h2 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            {slide.title}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--color-ink-muted)] max-w-xs mx-auto">
            {slide.body}
          </p>
        </div>

        {/* Carousel Pagination Dots */}
        <div className="flex justify-center items-center gap-2 pt-2">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === index
                  ? 'w-6 bg-[var(--color-accent)] shadow-xs'
                  : 'w-2 bg-[var(--color-border)] hover:bg-[var(--color-ink-muted)]/40'
              }`}
            />
          ))}
        </div>
      </Card>

      {/* Action Buttons */}
      <div className="space-y-2">
        <div className="flex gap-3">
          <Button
            variant="ghost"
            className="flex-1 h-11 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            onClick={completeWelcome}
          >
            Skip intro
          </Button>
          
          {index < SLIDES.length - 1 ? (
            <Button
              className="flex-1 h-11 text-xs font-medium gap-1 shadow-sm active:scale-[0.99] transition-transform"
              onClick={() => setIndex((i) => i + 1)}
            >
              Next
              <ChevronRight size={14} />
            </Button>
          ) : (
            <Button
              className="flex-1 h-11 text-xs font-semibold gap-1 shadow-sm active:scale-[0.99] transition-transform bg-[var(--color-accent)]"
              onClick={completeWelcome}
            >
              Get started
              <ChevronRight size={14} />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}