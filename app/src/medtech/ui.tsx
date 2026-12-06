/** Small shared pieces for the MedTech tabs (light theme, design tokens). */
import type { ReactNode } from 'react'
import { cx } from '../ui'
import type { AgentStep, Severity, StageId } from './data'
import { STAGES } from './data'

export const SEV: Record<Severity, { label: string; cls: string; dot: string }> = {
  critical: { label: 'Critical', cls: 'border-accent-border bg-accent-tint text-accent', dot: 'bg-accent' },
  warning: { label: 'Warning', cls: 'border-warn-border bg-warn-tint text-warn', dot: 'bg-warn' },
  info: { label: 'Info', cls: 'border-info/30 bg-info/10 text-info', dot: 'bg-info' },
  ok: { label: 'OK', cls: 'border-good/30 bg-good-tint text-good', dot: 'bg-good' },
}

export function SevBadge({ s }: { s: Severity }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold', SEV[s].cls)}>
      <span className={cx('h-1.5 w-1.5 rounded-full', SEV[s].dot)} />
      {SEV[s].label}
    </span>
  )
}

export function StageChip({ id }: { id: StageId }) {
  const s = STAGES.find((x) => x.id === id)!
  return (
    <span
      className="rounded-full border px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide"
      style={{ color: s.color, borderColor: `${s.color}55`, background: `${s.color}12` }}
    >
      {s.verb}
    </span>
  )
}

export function Panel({
  title,
  right,
  children,
  className,
}: {
  title?: ReactNode
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cx('rounded-card border border-line bg-surface p-5 shadow-sm', className)}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

/** Agent Flow colour coding (bx3 convention). */
export const TOOL_COLORS: Record<AgentStep['toolType'] | 'orchestrator' | 'sub-agent', string> = {
  orchestrator: '#eab308',
  'sub-agent': '#3b82f6',
  'custom-tool': '#22c55e',
  'uc-function': '#a855f7',
  'vector-search': '#ec4899',
  genie: '#14b8a6',
  mcp: '#38bdf8',
}

export const TOOL_LABEL: Record<AgentStep['toolType'], string> = {
  'custom-tool': 'Custom tool',
  'uc-function': 'Unity Catalog function',
  'vector-search': 'Vector Search',
  genie: 'Genie',
  mcp: 'MCP · Unity AI Gateway',
}

export function ToolPill({ type, name }: { type: AgentStep['toolType']; name: string }) {
  const c = TOOL_COLORS[type]
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px]"
      style={{ color: c, borderColor: `${c}66`, background: `${c}14` }}
    >
      {name}
    </span>
  )
}

export function MockBadge() {
  return (
    <span className="rounded-full border border-dashed border-warn/60 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-warn">
      mock
    </span>
  )
}

/** Open a demo-bar modal from anywhere (App listens). */
export const openModal = (id: string) => window.dispatchEvent(new CustomEvent('open-modal', { detail: id }))
