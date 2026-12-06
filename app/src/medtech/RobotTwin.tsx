/**
 * Bottava assembly twin — two views of the same thread:
 *   · Assembly line (Plant 07, Cork): six build stations; station 2 is where the
 *     recalled VX-40 motors (Lot-552) went in.
 *   · Robot 17 (default): table-mounted arms with clickable component hotspots
 *     (pattern from the robot predictive-maintenance demo), arm 3 flagged.
 * MOCK data: medtech/data.ts ROBOT_TWIN.
 */
import { useState } from 'react'
import { cx } from '../ui'
import { Station } from './LineTwin'
import { ROBOT_TWIN, type RobotPart, type StationStatus } from './data'

const HEX: Record<StationStatus, string> = { running: '#4cc38a', watch: '#f0b652', alarm: '#eb4a33' }
const BODY = '#31454f'
const EDGE = '#4a6270'

/** Table-mounted robot: four arms clamped to the operating-table rail, all reaching in over the patient. */
const ARMS: { id: string; d: string; tip: [number, number]; tool: [number, number] }[] = [
  // mount on the rail → shoulder → elbow (motor) → wrist, then the instrument to the patient
  { id: 'arm1', d: 'M 62 178 L 52 122 L 96 92 L 132 126', tip: [132, 126], tool: [186, 152] },
  { id: 'cam', d: 'M 148 178 L 134 112 L 164 62 L 186 82', tip: [186, 82], tool: [197, 146] },
  { id: 'arm2', d: 'M 252 178 L 266 112 L 234 60 L 214 82', tip: [214, 82], tool: [204, 146] },
  { id: 'arm3', d: 'M 338 178 L 350 122 L 310 88 L 272 124', tip: [272, 124], tool: [216, 152] },
]

function Cart({ parts, sel, onSel }: { parts: RobotPart[]; sel: string; onSel: (id: string) => void }) {
  const g = { fill: BODY, stroke: EDGE, strokeWidth: 1.6, strokeLinejoin: 'round' as const }
  return (
    <svg viewBox="0 0 400 300" className="h-[340px] w-full" aria-label="Robot 17">
      {/* operating table: pedestal, base, frame, mattress sections */}
      <rect x="130" y="262" width="140" height="14" rx="5" {...g} />
      <rect x="178" y="190" width="44" height="74" rx="4" {...g} />
      <rect x="40" y="172" width="320" height="14" rx="4" {...g} />
      {[46, 150, 254].map((x) => (
        <rect key={x} x={x} y="161" width="100" height="11" rx="4" fill="#26363f" stroke={EDGE} strokeWidth="1.2" />
      ))}
      {/* patient site */}
      <ellipse cx="203" cy="157" rx="18" ry="6" fill="#7d5a55" opacity="0.8" />
      <text x="44" y="292" fontSize="10" fill="#5b6b74" className="font-mono">operating table · arms on the rail</text>

      {/* arms */}
      {ARMS.map((a) => {
        const flagged = parts.find((p) => p.id === a.id)?.status === 'alarm'
        const stroke = flagged ? HEX.alarm : EDGE
        const [mx] = a.d.split(' ').slice(1, 2).map(Number)
        return (
          <g key={a.id}>
            <rect x={mx - 9} y="176" width="18" height="12" rx="3" {...g} />
            <path d={a.d} fill="none" stroke={BODY} strokeWidth={a.id === 'cam' ? 9 : 11} strokeLinecap="round" strokeLinejoin="round" />
            <path d={a.d} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <line x1={a.tip[0]} y1={a.tip[1]} x2={a.tool[0]} y2={a.tool[1]} stroke={flagged ? HEX.alarm : '#98a8b0'} strokeWidth="2" strokeLinecap="round" />
          </g>
        )
      })}

      {/* hotspots */}
      {parts.map((p) => {
        const c = HEX[p.status]
        const on = sel === p.id
        return (
          <g key={p.id} className="cursor-pointer" onClick={() => onSel(p.id)}>
            {p.status === 'alarm' && <circle cx={p.x} cy={p.y} r="10" fill="none" stroke={c} className="ping" style={{ transformOrigin: `${p.x}px ${p.y}px` }} />}
            <circle cx={p.x} cy={p.y} r={on ? 9 : 7} fill={c} stroke={on ? '#f7f5f0' : '#1f2e37'} strokeWidth="2" />
            {p.status === 'alarm' ? (
              // flagged part: label parked in the empty top-right corner, with a leader line
              <g>
                <line x1={p.x} y1={p.y - 9} x2={p.x + 10} y2={44} stroke={c} strokeWidth="1.4" />
                <rect x={Math.min(p.x - 78, 214)} y={22} width="180" height="22" rx="11" fill={c} />
                <text x={Math.min(p.x - 78, 214) + 90} y={37} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff">
                  {`${p.name.split(' · ')[0]} · Lot-552 · recalled`}
                </text>
              </g>
            ) : on ? (
              <g transform={`translate(${p.x + (p.x > 200 ? -150 : 14)} ${p.y + 12})`}>
                <rect width="136" height="22" rx="11" fill="#22333c" stroke="#4a6270" />
                <text x="68" y="15" textAnchor="middle" fontSize="11" fontWeight="600" fill="#f7f5f0">
                  {p.name}
                </text>
              </g>
            ) : null}
          </g>
        )
      })}
    </svg>
  )
}

export function RobotTwin() {
  const [view, setView] = useState<'line' | 'robot'>('robot')
  const [sel, setSel] = useState('arm3')
  const T = ROBOT_TWIN
  const picked = T.parts.find((p) => p.id === sel) ?? T.parts[0]

  return (
    <div className="rounded-[12px] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11.5px] tracking-wide text-accent">Digital twin</span>
          <span className="text-[13px] text-ink">{T.line}</span>
          <div role="tablist" data-tour="twin-toggle" className="flex rounded-full border border-line bg-surface-sunken p-0.5">
            {(
              [
                ['robot', 'Robot 17 · components'],
                ['line', 'Assembly line'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                onClick={() => setView(id)}
                className={cx(
                  'rounded-full px-3 py-1 text-[12px] font-semibold transition-colors',
                  view === id ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <span className="font-mono text-[11px] text-ink-muted">{T.unit}</span>
      </div>

      {view === 'line' ? (
        <div className="relative mt-3">
          <div className="grid grid-cols-6 gap-2.5">
            {T.stations.map((s) => (
              <Station key={s.n} s={s} />
            ))}
          </div>
          <div className="relative mt-3 h-[3px] overflow-hidden rounded-full bg-line">
            {[0, 0.9, 1.8].map((d) => (
              <span key={d} className="flow-x top-[-2.5px] h-2 w-2 rounded-full bg-accent" style={{ animationDelay: `${d}s` }} />
            ))}
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-ink-muted">
            <span>build flow →</span>
            <span>19 station sensors + build records (MES) → Lakeflow → Unity Catalog</span>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="rounded-tile border border-line bg-surface-sunken px-2">
            <Cart parts={T.parts} sel={sel} onSel={setSel} />
          </div>
          <div className="space-y-2">
            <div className={cx('rounded-tile border px-4 py-3', picked.status === 'alarm' ? 'border-accent bg-accent-tint' : 'border-line bg-surface-sunken')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-semibold text-ink">{picked.name}</span>
                <span className="font-mono text-[10.5px] uppercase tracking-wide" style={{ color: HEX[picked.status] }}>
                  {picked.status === 'alarm' ? 'Recalled' : picked.status === 'watch' ? 'Watch' : 'OK'}
                </span>
              </div>
              <div className="mt-0.5 text-[13px] text-ink-muted">{picked.detail}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {T.parts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSel(p.id)}
                  className={cx(
                    'flex items-center gap-2 rounded-tile border px-3 py-2 text-left text-[12.5px] transition-colors',
                    sel === p.id ? 'border-ink/40 bg-surface' : 'border-line bg-surface-sunken hover:border-ink/25',
                  )}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HEX[p.status] }} />
                  <span className="truncate text-ink">{p.name}</span>
                </button>
              ))}
            </div>
            <p className="px-1 text-[11.5px] leading-snug text-ink-muted">Click a hotspot or a part. Each part is a row in device_components, linked to its supplier lot.</p>
          </div>
        </div>
      )}
    </div>
  )
}
