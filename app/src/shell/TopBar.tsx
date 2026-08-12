import { useState } from 'react'
import { Icon } from './Icon'
import { PERSONAS, type Persona } from './nav'
import { cx } from '../ui'

function Pill({
  icon,
  children,
  onClick,
  tone = 'plain',
}: {
  icon?: string
  children: React.ReactNode
  onClick?: () => void
  tone?: 'plain' | 'accent' | 'good'
}) {
  const v = {
    plain: 'border-line text-ink hover:bg-surface-sunken',
    accent: 'border-accent-border text-accent hover:bg-accent-tint',
    good: 'border-good/35 text-good',
  }[tone]
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'inline-flex h-[34px] items-center gap-2 rounded-full border px-3.5 text-[13.5px] transition-colors',
        v,
        !onClick && 'cursor-default',
      )}
    >
      {tone === 'good' ? (
        <span className="h-1.5 w-1.5 rounded-full bg-good pulse-dot" />
      ) : (
        icon && <Icon name={icon} size={16} />
      )}
      {children}
    </button>
  )
}

export function TopBar({
  persona,
  onPersona,
  dark,
  onToggleDark,
  onArchitecture,
  onStack,
}: {
  persona: Persona
  onPersona: (p: Persona) => void
  dark: boolean
  onToggleDark: () => void
  onArchitecture: () => void
  onStack: () => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <header className="flex h-[68px] shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-6">
      {/* Catalog . schema — provenance in mono, always */}
      <div className="flex min-w-0 items-center gap-2 text-ink-muted">
        <Icon name="database" size={17} className="shrink-0" />
        <span className="truncate font-mono text-[14px]">
          bldemos.<span className="font-semibold text-ink">digital_thread</span>
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Pill icon="architecture" tone="accent" onClick={onArchitecture}>
          Architecture
        </Pill>
        <Pill icon="stack" onClick={onStack}>
          Data &amp; AI Stack
        </Pill>
        <Pill tone="good">Agent live</Pill>

        {/* Persona switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-[34px] items-center gap-2 rounded-full border border-line px-3.5 text-[13.5px] text-ink transition-colors hover:bg-surface-sunken"
          >
            <Icon name="compass" size={16} />
            {persona}
            <Icon name="chevron" size={14} />
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 z-20 mt-1.5 w-56 overflow-hidden rounded-tile border border-line bg-surface py-1 shadow-lg">
                {PERSONAS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      onPersona(p)
                      setOpen(false)
                    }}
                    className={cx(
                      'flex w-full items-center gap-2 px-3.5 py-2 text-left text-[13.5px]',
                      p === persona
                        ? 'bg-accent-tint font-medium text-accent'
                        : 'text-ink hover:bg-surface-sunken',
                    )}
                  >
                    {p === persona && <Icon name="check" size={14} />}
                    <span className={p === persona ? '' : 'pl-[22px]'}>{p}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-[34px] w-[34px] items-center justify-center rounded-tile border border-line text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
        >
          <Icon name={dark ? 'sun' : 'moon'} size={16} />
        </button>
      </div>
    </header>
  )
}
