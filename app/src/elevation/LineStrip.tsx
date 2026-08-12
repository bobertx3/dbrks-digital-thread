/**
 * The manufacturing line, elevation view: six instrumented stations left to
 * right, resin receipt through tray seal. Each carries a live telemetry value
 * coloured by station status, and its IoT sensor count.
 */
import { useEffect, useState } from 'react'

import type { LineStation } from '../data/types'
import { MachineGlyph } from './MachineGlyph'
import { STATUS } from './palette'

/**
 * Continuous process readings tick live around their current value; the resin
 * IV at receiving is a per-lot CoA lab value, so it stays static.
 */
function useLive(base: string, live: boolean): string {
  const [v, setV] = useState(base)
  useEffect(() => {
    setV(base)
    const n0 = Number(base)
    if (!live || Number.isNaN(n0)) return
    const decimals = base.includes('.') ? base.split('.')[1].length : 0
    const id = window.setInterval(() => {
      const drift = n0 * (Math.random() - 0.5) * 0.008
      setV((n0 + drift).toFixed(decimals))
    }, 1600)
    return () => window.clearInterval(id)
  }, [base, live])
  return v
}

/** Plain-English gloss of each station's headline unit, for non-experts. */
const METRIC_GLOSS: Record<string, string> = {
  receiving: 'dL/g — resin thickness (flow resistance). Too low = brittle, too high = stiff.',
  extrusion: 'm/min — how fast the filament is drawn.',
  barbing: 'µm — barb cut depth, in millionths of a metre.',
  weld: 'min — how long the loop weld is held.',
  vision: 'N — force in newtons to pull the knot apart.',
  pack: '°C — tray-seal temperature.',
}

/** The three sensors on each station — 18 in total, shown on hover. */
const SENSOR_NAMES: Record<string, string[]> = {
  receiving: ['Intrinsic viscosity', 'Moisture', 'Dock temp'],
  extrusion: ['Filament diameter', 'Line tension', 'Line speed'],
  barbing: ['Barb depth', 'Spindle vibration', 'Blade temp'],
  weld: ['Weld dwell', 'Weld temp', 'Bond force'],
  vision: ['Knot-pull tensile', 'Vision defects', 'Sample rate'],
  pack: ['Seal temp', 'Seal integrity', 'Leak test'],
}

function StationCard({ s, last }: { s: LineStation; last: boolean }) {
  const st = STATUS[s.status]
  // Receiving IV is a per-lot lab value (static); process readings tick live.
  const value = useLive(s.value, s.id !== 'receiving')
  return (
    <div className={`flex-1 px-4 py-3 ${last ? '' : 'border-r border-[#1c2b3a]'}`}>
      {/* header */}
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f2725e] font-mono text-[11px] font-bold text-[#0a1017]">
          {s.n}
        </span>
        <span className="font-mono text-[10px] tracking-[0.14em] text-[#4a5f73]">
          STEP {String(s.n).padStart(2, '0')} OF 06
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${st.dot} pulse-dot`} />
          <span className={`font-mono text-[10px] tracking-[0.14em] ${st.text}`}>{st.label}</span>
        </span>
      </div>

      <MachineGlyph station={s} />

      {/* readout */}
      <div className="mt-1">
        <div className="text-[15px] font-semibold text-[#dbe4ec]">{s.name}</div>
        <div className="text-[11.5px] text-[#6f899e]">{s.detail}</div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className={`font-mono text-[22px] font-semibold leading-none ${st.value}`}>
            {value}
          </span>
          <span className="font-mono text-[12px] text-[#6f899e]">{s.unit}</span>
          <span className="ml-auto font-mono text-[10.5px] text-[#4a5f73]">
            {s.sensors} sensors
          </span>
        </div>
        <div className="mt-1.5 text-[10px] leading-snug text-[#5a7288]">{METRIC_GLOSS[s.id]}</div>
      </div>
    </div>
  )
}

export function LineStrip({ stations }: { stations: LineStation[] }) {
  return (
    <div>
      <div className="mb-1.5 text-right font-mono text-[10px] tracking-[0.14em] text-[#4a5f73]">
        MATERIAL FLOW →
      </div>
      <div className="overflow-hidden rounded-[10px] border border-[#1c2b3a] bg-[#0e1a26]">
        {/* sensor-ingest rail */}
        <div className="relative flex items-center justify-between overflow-hidden border-b border-[#152232] bg-[#0b1622] px-4 py-1.5 font-mono text-[10px] tracking-[0.12em]">
          {/* slow sheen travelling along the rail line */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px">
            <div className="flow-slow h-full w-1/4 bg-gradient-to-r from-transparent via-[#4fd1c5] to-transparent" />
          </div>
          <span className="text-[#4a5f73]">
            SENSOR INGEST ·{' '}
            <span className="group relative cursor-help text-[#6f899e] underline decoration-dotted underline-offset-2">
              18 SENSORS
              <span className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-[540px] grid-cols-3 gap-x-5 gap-y-2 rounded-[8px] border border-[#284056] bg-[#0b1622] p-3.5 text-left shadow-xl group-hover:grid">
                {stations.map((s) => (
                  <span key={s.id} className="block">
                    <span className="block text-[10.5px] tracking-[0.06em] text-[#9db0c2]">
                      {s.name}
                    </span>
                    {(SENSOR_NAMES[s.id] ?? []).map((n) => (
                      <span key={n} className="block text-[10px] tracking-normal text-[#4a5f73]">
                        · {n}
                      </span>
                    ))}
                  </span>
                ))}
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#4fd1c5]">
            → ZEROBUS → UNITY CATALOG
            <span className="h-1.5 w-1.5 rounded-full bg-[#4fd1c5] pulse-dot" />
          </span>
        </div>

        <div className="thin-scroll overflow-x-auto">
          <div className="flex min-w-[1000px] items-stretch">
            {stations.map((s, i) => (
              <StationCard key={s.id} s={s} last={i === stations.length - 1} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
