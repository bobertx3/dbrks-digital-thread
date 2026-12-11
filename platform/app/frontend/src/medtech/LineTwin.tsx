/**
 * Simplified digital twin of a suture line — six instrumented stations on a
 * moving conveyor. Flat machine silhouettes (not 3-D fidelity): the point is
 * "every station is instrumented, streaming, and checked against spec."
 * Shown on the Overview when the Make stage is selected.
 */
import { useState } from 'react'
import { cx } from '../ui'
import { ZerobusStream } from './ZerobusStream'
import { Icon } from '../shell/Icon'
import { LINE_TWIN, type Glyph, type StationStatus, type TwinStation } from './data'

const HEX: Record<StationStatus, string> = { running: '#4cc38a', watch: '#f0b652', alarm: '#eb4a33' }
const LABEL: Record<StationStatus, string> = { running: 'Running', watch: 'Watch', alarm: 'Out of spec' }
const BODY = '#31454f'
const EDGE = '#4a6270'

/** Sensor dot positions per glyph, in the 120 × 80 viewBox. */
const SENSORS: Record<Glyph, [number, number][]> = {
  hopper: [[42, 18], [60, 34], [52, 62]],
  extruder: [[30, 36], [62, 28], [92, 42]],
  rotary: [[60, 14], [84, 44], [40, 54]],
  welder: [[40, 30], [80, 30], [60, 60]],
  vision: [[60, 20], [36, 58], [84, 58]],
  tray: [[30, 34], [90, 34], [60, 60]],
}

function Machine({ glyph, hot }: { glyph: Glyph; hot: string }) {
  const g = { fill: BODY, stroke: EDGE, strokeWidth: 1.4, strokeLinejoin: 'round' as const }
  switch (glyph) {
    case 'hopper':
      return (
        <>
          <path d="M24 10 L78 10 L66 42 L36 42 Z" {...g} />
          <rect x="40" y="42" width="22" height="26" rx="2" {...g} />
          <circle cx="44" cy="22" r="2.4" fill={hot} />
          <circle cx="56" cy="18" r="2.4" fill={hot} />
        </>
      )
    case 'extruder':
      return (
        <>
          <rect x="18" y="28" width="74" height="22" rx="11" {...g} />
          {[36, 52, 68].map((x) => (
            <rect key={x} x={x} y="25" width="4" height="28" rx="1.5" fill={hot} opacity={0.85} />
          ))}
          <rect x="92" y="33" width="12" height="12" rx="2" {...g} />
        </>
      )
    case 'rotary':
      return (
        <>
          <circle cx="60" cy="34" r="22" {...g} />
          <circle cx="60" cy="34" r="5" fill={hot} />
          {Array.from({ length: 6 }, (_, k) => {
            const a = (k / 6) * Math.PI * 2
            return <line key={k} x1={60} y1={34} x2={60 + Math.cos(a) * 19} y2={34 + Math.sin(a) * 19} stroke={EDGE} strokeWidth={1.4} />
          })}
          <rect x="44" y="58" width="32" height="12" rx="2" {...g} />
        </>
      )
    case 'welder':
      return (
        <>
          <rect x="22" y="16" width="30" height="30" rx="3" {...g} />
          <rect x="68" y="16" width="30" height="30" rx="3" {...g} />
          <path d="M60 18 L56 30 L63 30 L58 44" stroke={hot} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <rect x="36" y="54" width="48" height="10" rx="2" {...g} />
        </>
      )
    case 'vision':
      return (
        <>
          <rect x="40" y="8" width="40" height="28" rx="3" {...g} />
          <circle cx="60" cy="22" r="7" fill="none" stroke={hot} strokeWidth={2} />
          <line x1="60" y1="36" x2="60" y2="52" stroke={EDGE} strokeWidth={2} />
          <rect x="24" y="52" width="72" height="12" rx="2" {...g} />
        </>
      )
    case 'tray':
      return (
        <>
          <rect x="16" y="24" width="88" height="26" rx="3" {...g} />
          {[26, 42, 58, 74, 90].map((x) => (
            <rect key={x} x={x - 5} y="29" width="10" height="16" rx="1.5" fill="#263740" stroke={EDGE} />
          ))}
          <rect x="34" y="54" width="52" height="10" rx="2" {...g} />
        </>
      )
  }
}

export function Station({ s }: { s: TwinStation }) {
  const hot = HEX[s.status]
  const bad = s.status !== 'running'
  return (
    <div
      className={cx('relative flex min-w-0 flex-col rounded-[12px] border bg-surface-sunken p-3 transition-opacity', bad ? '' : 'border-line', !s.agent && 'opacity-55')}
      style={bad ? { borderColor: `${hot}99`, boxShadow: `0 0 0 1px ${hot}33` } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full text-[10.5px] font-bold text-[#1f2e37]"
          style={{ background: hot }}
        >
          {s.n}
        </span>
        <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-wide" style={{ color: hot }}>
          <span className={cx('h-1.5 w-1.5 rounded-full', s.status === 'alarm' && 'pulse-dot')} style={{ background: hot }} />
          {LABEL[s.status]}
        </span>
      </div>

      <svg viewBox="0 0 120 80" className="mx-auto mt-1 h-[74px] w-full max-w-[150px]" aria-hidden>
        <Machine glyph={s.glyph} hot={hot} />
        {SENSORS[s.glyph].map(([x, y], k) => (
          <g key={k}>
            {s.status === 'alarm' && (
              <circle cx={x} cy={y} r={3} fill="none" stroke={hot} className="ping" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${k * 0.6}s` }} />
            )}
            <circle cx={x} cy={y} r={2.6} fill={k === 0 && bad ? hot : '#7aaae6'} stroke="#1f2e37" strokeWidth={1} />
          </g>
        ))}
      </svg>

      <div className="mt-1 text-[13.5px] font-semibold leading-tight text-ink">{s.name}</div>
      <div className="mt-0.5 truncate text-[11px] text-ink-muted" title={s.detail}>
        {s.detail}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="font-mono text-[20px] font-semibold leading-none" style={{ color: bad ? hot : undefined }}>
          {s.value}
        </span>
        <span className="text-[11px] text-ink-muted">{s.unit}</span>
      </div>
      <div className="mt-0.5 text-[11px] text-ink-muted">
        {s.metric} · spec {s.spec}
      </div>
      {s.agent && (
        <div
          className={cx(
            'mt-2.5 rounded-md border px-2 py-1.5',
            s.agent.role === 'cause' ? 'border-accent bg-accent text-white' : 'border-accent-border bg-accent-tint text-ink',
          )}
        >
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider">{s.agent.role === 'cause' ? '◆ Root cause' : '↳ Effect'}</div>
          <div className="mt-0.5 text-[11.5px] leading-snug">{s.agent.note}</div>
        </div>
      )}
    </div>
  )
}

export function LineTwin() {
  const [view, setView] = useState<'line' | 'stream'>('line')
  return (
    <div className="rounded-[12px] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11.5px] tracking-wide text-accent">Digital twin</span>
          <span className="text-[13px] text-ink">{LINE_TWIN.line}</span>
          <div role="tablist" data-tour="twin-toggle" className="flex rounded-full border border-line bg-surface-sunken p-0.5">
            {(
              [
                ['line', 'Line view'],
                ['stream', 'Live telemetry · Zerobus'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                onClick={() => setView(id)}
                className={cx(
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors',
                  view === id ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink',
                )}
              >
                {id === 'stream' && <span className={cx('h-1.5 w-1.5 rounded-full', view === id ? 'bg-white' : 'pulse-dot bg-[#4fd1a5]')} />}
                {label}
              </button>
            ))}
          </div>
        </div>
        <span className="font-mono text-[11px] text-ink-muted">
          now running {LINE_TWIN.lot} · {LINE_TWIN.product}
        </span>
      </div>

      {view === 'stream' ? (
        <ZerobusStream />
      ) : (
      <>
      {/* what the agent concluded, in station order */}
      <div data-tour="twin-trace" className="mt-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-accent-border bg-accent-tint px-3 py-2">
        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
          <Icon name="brain" size={14} /> Quality Agent traced it:
        </span>
        {[
          { t: 'Storage humidity 64%', s: 'trigger' },
          { t: '① Resin viscosity 1.38', s: 'root cause' },
          { t: '③ Barb depth 128.7 µm', s: 'effect' },
          { t: '⑤ Tensile strength 19.0 N', s: 'effect' },
        ].map((c, k) => (
          <span key={c.t} className="flex items-center gap-2">
            {k > 0 && <Icon name="arrow" size={13} />}
            <span className={cx('rounded-full border px-2.5 py-0.5 text-[12px] font-semibold', k === 1 ? 'border-accent bg-accent text-white' : 'border-accent-border bg-surface text-ink')}>
              {c.t} <span className={cx('font-normal', k === 1 ? 'text-white/80' : 'text-ink-muted')}>· {c.s}</span>
            </span>
          </span>
        ))}
      </div>

      {/* conveyor + sensor ingest rail */}
      <div className="relative mt-3">
        <div className="grid grid-cols-6 gap-2.5">
          {LINE_TWIN.stations.map((s) => (
            <Station key={s.n} s={s} />
          ))}
        </div>
        <div className="relative mt-3 h-[3px] overflow-hidden rounded-full bg-line">
          {[0, 0.9, 1.8].map((d) => (
            <span key={d} className="flow-x top-[-2.5px] h-2 w-2 rounded-full bg-accent" style={{ animationDelay: `${d}s` }} />
          ))}
        </div>
        <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-ink-muted">
          <span>material flow →</span>
          <span>18 line + 4 storage sensors → Zerobus Ingest → Unity Catalog</span>
        </div>
      </div>

      {/* room conditions (IoT) */}
      <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
        {LINE_TWIN.ambient.map((a) => (
          <span key={a.label} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-[11.5px] text-ink-muted">
            <span className={cx('h-1.5 w-1.5 rounded-full', a.ok ? 'bg-good' : 'bg-accent')} />
            {a.label} <span className="font-mono text-ink">{a.value}</span>
            {a.spec && <span>· spec {a.spec}</span>}
          </span>
        ))}
      </div>
      </>
      )}
    </div>
  )
}
