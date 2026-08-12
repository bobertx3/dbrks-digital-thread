/**
 * UI primitives — the component vocabulary from STYLE_GUIDE.md.
 * Every page composes from these; no page invents its own tile or card.
 */
import type { ReactNode } from 'react'
import type { Tone } from '../data/types'

// ── Tone → class maps ─────────────────────────────────────────────────────────
const TONE_TEXT: Record<Tone, string> = {
  ink: 'text-ink',
  accent: 'text-accent',
  good: 'text-good',
  info: 'text-info',
  warn: 'text-warn',
  bad: 'text-accent',
}

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

// ── KPI tile ──────────────────────────────────────────────────────────────────
export function KpiTile({
  label,
  value,
  caption,
  tone = 'ink',
  emphasis = false,
}: {
  label: string
  value: string
  caption?: string
  tone?: Tone
  emphasis?: boolean
}) {
  return (
    <div
      className={cx(
        'rounded-tile border px-5 py-4',
        emphasis ? 'bg-accent-tint border-accent-border' : 'bg-surface border-line',
      )}
    >
      <div className="lbl">{label}</div>
      <div
        className={cx(
          'mt-2 text-[2.1rem] font-semibold leading-none tracking-tight',
          emphasis ? 'text-accent' : TONE_TEXT[tone],
        )}
      >
        {value}
      </div>
      {caption && <div className="mt-2 text-[12.5px] text-ink-muted">{caption}</div>}
    </div>
  )
}

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({
  title,
  subtitle,
  badge,
  sunken = false,
  className,
  children,
}: {
  title?: string
  subtitle?: string
  badge?: ReactNode
  sunken?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={cx(
        'rounded-card border border-line p-5',
        sunken ? 'bg-surface-sunken' : 'bg-surface',
        className,
      )}
    >
      {(title || badge) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            {title && <h2 className="text-[17px] font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-1 text-[13.5px] leading-snug text-ink-muted">{subtitle}</p>}
          </div>
          {badge && <div className="shrink-0">{badge}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

// ── Mono badge — provenance, always ───────────────────────────────────────────
export function MonoBadge({ children, tone = 'ink' }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={cx(
        'rounded-md border border-line bg-surface-sunken px-2.5 py-1 font-mono text-[11.5px]',
        TONE_TEXT[tone],
      )}
    >
      {children}
    </span>
  )
}

// ── Chip ──────────────────────────────────────────────────────────────────────
const CHIP: Record<Tone, string> = {
  ink: 'bg-surface-sunken text-ink border-line',
  accent: 'bg-accent-tint text-accent border-accent-border',
  good: 'bg-good-tint text-good border-good/25',
  info: 'bg-info/10 text-info border-info/25',
  warn: 'bg-warn-tint text-warn border-warn-border',
  bad: 'bg-accent-tint text-accent border-accent-border',
}

export function Chip({
  children,
  tone = 'ink',
  dot = false,
}: {
  children: ReactNode
  tone?: Tone
  dot?: boolean
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-medium',
        CHIP[tone],
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current pulse-dot" />}
      {children}
    </span>
  )
}

// ── Segmented toggle ──────────────────────────────────────────────────────────
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div>
      {label && <div className="lbl mb-1.5">{label}</div>}
      <div className="inline-flex rounded-full border border-line p-0.5">
        {options.map((o) => {
          const active = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={cx(
                'rounded-full px-3 py-1 text-[13px] transition-colors',
                active
                  ? 'border border-accent-border bg-surface font-medium text-accent'
                  : 'border border-transparent text-ink hover:text-accent',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Callout — with inline jargon glossing ─────────────────────────────────────
export function Callout({
  tone = 'warn',
  term,
  gloss,
  className,
  children,
}: {
  tone?: Tone
  /** The jargon term, underlined. */
  term?: string
  /** Its plain-English meaning, rendered italic after an em dash. */
  gloss?: string
  className?: string
  children?: ReactNode
}) {
  const map: Record<string, string> = {
    warn: 'border-warn-border bg-warn-tint',
    good: 'border-good/30 bg-good-tint',
    accent: 'border-accent-border bg-accent-tint',
    info: 'border-info/25 bg-info/5',
    ink: 'border-line bg-surface-sunken',
    bad: 'border-accent-border bg-accent-tint',
  }
  return (
    <div
      className={cx(
        'rounded-tile border p-3.5 text-[13px] leading-relaxed text-ink',
        map[tone],
        className,
      )}
    >
      {term && (
        <>
          <span className="underline decoration-dotted underline-offset-2">{term}</span>
          {gloss && (
            <span className="text-ink-muted">
              {' '}
              — <em>{gloss}</em>.{' '}
            </span>
          )}
        </>
      )}
      {children}
    </div>
  )
}

// ── Required states ───────────────────────────────────────────────────────────
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-md bg-surface-sunken', className)} />
}

export function SkeletonKpiRow({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-tile border border-line p-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-8 w-24" />
          <Skeleton className="mt-3 h-3 w-28" />
        </div>
      ))}
    </div>
  )
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line px-6 py-12 text-center">
      <p className="text-[14px] font-medium text-ink">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-[13px] text-ink-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, what }: { error: Error; what: string }) {
  return (
    <div className="rounded-card border border-accent-border bg-accent-tint px-4 py-3">
      <p className="text-[13.5px] font-medium text-accent">Could not load {what}</p>
      <p className="mt-1 font-mono text-[12px] text-ink-muted">{error.message}</p>
    </div>
  )
}

// ── Buttons ───────────────────────────────────────────────────────────────────
export function Button({
  children,
  onClick,
  variant = 'outline',
  full = false,
  disabled = false,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'outline' | 'solid' | 'ghost'
  full?: boolean
  disabled?: boolean
}) {
  const v = {
    outline: 'border-accent-border text-accent hover:bg-accent-tint',
    solid: 'border-accent bg-accent text-white hover:opacity-90',
    ghost: 'border-transparent text-ink-muted hover:text-accent',
  }[variant]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-tile border px-4 py-2 text-[13.5px] font-medium transition-colors',
        v,
        full && 'w-full',
        disabled && 'cursor-not-allowed opacity-45',
      )}
    >
      {children}
    </button>
  )
}

// ── Page header ───────────────────────────────────────────────────────────────
export function PageHeader({
  title,
  subtitle,
  badge,
}: {
  title: string
  subtitle?: string
  badge?: ReactNode
}) {
  return (
    <header className="mb-6 flex items-start justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-[30px] font-semibold leading-tight tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-ink-muted">{subtitle}</p>}
      </div>
      {badge && <div className="shrink-0 pt-2">{badge}</div>}
    </header>
  )
}

// ── Synthetic-data disclaimer — required on modals ────────────────────────────
export function DemoFooter({ client = 'J&J MedTech · One Digital Thread' }: { client?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-3 text-[12px] text-ink-muted">
      <em>
        Demo data — synthetic. No real product, patient, or manufacturing data. Every capability
        shown maps to a shipping Databricks feature.
      </em>
      <span>{client}</span>
    </div>
  )
}
