/**
 * Live telemetry tab of the line twin — a MOCK of Line 3 sensor events landing
 * in a Delta table through Zerobus Ingest (gRPC straight into Unity Catalog,
 * no message bus). Events are generated in the browser on a timer.
 */
import { useEffect, useRef, useState } from 'react'
import { cx } from '../ui'
import { FQ } from './data'

interface Sensor {
  id: string
  station: string
  metric: string
  unit: string
  base: number
  noise: number
  digits: number
  ok: (v: number) => boolean
}

const SENSORS: Sensor[] = [
  { id: 'RS-HUM-01', station: 'Resin storage', metric: 'humidity', unit: '% RH', base: 63.8, noise: 0.8, digits: 1, ok: (v) => v <= 40 },
  { id: 'RS-TMP-01', station: 'Resin storage', metric: 'temperature', unit: '°C', base: 27.4, noise: 0.3, digits: 1, ok: (v) => v <= 30 },
  { id: 'L3-S1-VIS', station: '1 · Resin receiving', metric: 'viscosity', unit: 'dL/g', base: 1.38, noise: 0.01, digits: 2, ok: (v) => v >= 1.52 && v <= 1.68 },
  { id: 'L3-S2-SPD', station: '2 · Extrusion & draw', metric: 'line_speed', unit: 'm/min', base: 42.3, noise: 0.4, digits: 1, ok: (v) => v >= 40 && v <= 44 },
  { id: 'L3-S2-TMP', station: '2 · Extrusion & draw', metric: 'die_temp', unit: '°C', base: 231.5, noise: 0.6, digits: 1, ok: (v) => v >= 228 && v <= 235 },
  { id: 'L3-S3-BRB', station: '3 · Barbing', metric: 'barb_depth', unit: 'µm', base: 128.7, noise: 1.4, digits: 1, ok: (v) => v >= 108 && v <= 116 },
  { id: 'L3-S4-DWL', station: '4 · Loop welding', metric: 'weld_dwell', unit: 's', base: 3.45, noise: 0.03, digits: 2, ok: (v) => v >= 3.2 && v <= 3.6 },
  { id: 'L3-S5-TEN', station: '5 · Vision & tensile', metric: 'tensile_strength', unit: 'N', base: 19.0, noise: 0.5, digits: 1, ok: (v) => v >= 22 },
  { id: 'L3-S6-SEAL', station: '6 · Tray seal & pack', metric: 'seal_temp', unit: '°C', base: 156.2, noise: 0.5, digits: 1, ok: (v) => v >= 150 && v <= 160 },
]

interface Event {
  seq: number
  t: string
  s: Sensor
  v: number
  ok: boolean
}

const TABLE = `${FQ}.line_telemetry_bronze`
const N_POINTS = 48

const jitter = (s: Sensor) => +(s.base + (Math.random() * 2 - 1) * s.noise).toFixed(s.digits)
const clock = (d: Date) => d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0')

function Spark({ title, unit, data, limit, limitLabel, lo, hi }: { title: string; unit: string; data: number[]; limit: number; limitLabel: string; lo: number; hi: number }) {
  const w = 300
  const h = 70
  const y = (v: number) => h - ((v - lo) / (hi - lo)) * h
  const pts = data.map((v, i) => `${(i / (N_POINTS - 1)) * w},${y(v).toFixed(1)}`).join(' ')
  const last = data[data.length - 1]
  return (
    <div className="rounded-tile border border-line bg-surface-sunken px-3 py-2.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] text-ink-muted">{title}</span>
        <span className="font-mono text-[15px] font-semibold text-accent">
          {last} <span className="text-[11px] font-normal text-ink-muted">{unit}</span>
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="mt-1.5 h-[70px] w-full">
        <line x1={0} x2={w} y1={y(limit)} y2={y(limit)} stroke="#4cc38a" strokeDasharray="4 4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <text x={4} y={y(limit) - 4} fontSize={10} fill="#4cc38a" className="font-mono">
          {limitLabel}
        </text>
        <polyline points={pts} fill="none" stroke="#eb4a33" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export function ZerobusStream() {
  const [events, setEvents] = useState<Event[]>([])
  const [paused, setPaused] = useState(false)
  const [rows, setRows] = useState(1_284_410)
  const [eps, setEps] = useState(312)
  const [ack, setAck] = useState(38)
  const [hum, setHum] = useState<number[]>(() => Array.from({ length: N_POINTS }, (_, i) => (i < 10 ? 36 + Math.random() : 63 + Math.random() * 1.5)))
  const [barb, setBarb] = useState<number[]>(() => Array.from({ length: N_POINTS }, (_, i) => (i < 14 ? 112 + Math.random() * 2 : 127 + Math.random() * 3)))
  const seq = useRef(0)

  useEffect(() => {
    if (paused) return
    const id = window.setInterval(() => {
      const now = new Date()
      const batch: Event[] = Array.from({ length: 1 + Math.floor(Math.random() * 2) }, (_, k) => {
        const s = SENSORS[Math.floor(Math.random() * SENSORS.length)]
        const v = jitter(s)
        seq.current += 1
        return { seq: seq.current, t: clock(new Date(now.getTime() - k * 37)), s, v, ok: s.ok(v) }
      })
      setEvents((e) => [...batch, ...e].slice(0, 9))
      setRows((r) => r + 280 + Math.floor(Math.random() * 70))
      setEps(296 + Math.floor(Math.random() * 34))
      setAck(31 + Math.floor(Math.random() * 16))
      setHum((d) => [...d.slice(1), jitter(SENSORS[0])])
      setBarb((d) => [...d.slice(1), jitter(SENSORS[5])])
    }, 650)
    return () => window.clearInterval(id)
  }, [paused])

  return (
    <div className="mt-3 space-y-3">
      {/* ingest path */}
      <div className="flex flex-wrap items-stretch gap-2">
        {[
          { t: '22 sensors', s: 'Line 3 stations + resin storage', cls: 'border-line bg-surface-sunken' },
          { t: 'Zerobus Ingest', s: 'gRPC · no message bus · acked writes', cls: 'border-[#4fd1a5]/45 bg-[#4fd1a5]/[0.07]' },
          { t: 'line_telemetry_bronze', s: 'Delta table · append-only', cls: 'border-info/45 bg-info/[0.08]' },
          { t: 'Unity Catalog', s: 'governed · lineage → silver / gold · agents read it', cls: 'border-info/45 bg-info/[0.08]' },
        ].map((b, i) => (
          <div key={b.t} className="flex flex-1 items-center gap-2">
            {i > 0 && (
              <div className="relative h-[2px] w-8 shrink-0 overflow-hidden bg-line">
                {!paused && <span className="flow-x top-[-3px] h-2 w-2 rounded-full bg-[#4fd1a5]" />}
              </div>
            )}
            <div className={cx('flex-1 rounded-tile border px-3 py-2', b.cls)}>
              <div className={cx('text-[13px] font-semibold text-ink', i === 2 && 'font-mono text-[12px]')}>{b.t}</div>
              <div className="text-[11px] leading-snug text-ink-muted">{b.s}</div>
            </div>
          </div>
        ))}
      </div>

      {/* counters */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { l: 'Events / second', v: eps.toLocaleString() },
          { l: 'Rows landed today', v: rows.toLocaleString() },
          { l: 'Ack latency (p50)', v: `${ack} ms` },
          { l: 'Out-of-spec sensors', v: '4 of 22', bad: true },
        ].map((k) => (
          <div key={k.l} className="rounded-tile border border-line bg-surface-sunken px-3 py-2">
            <div className="text-[11.5px] text-ink-muted">{k.l}</div>
            <div className={cx('mt-0.5 font-mono text-[18px] font-semibold tabular-nums', k.bad ? 'text-accent' : 'text-ink')}>{k.v}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* the stream */}
        <div className="overflow-hidden rounded-tile border border-line">
          <div className="flex items-center justify-between border-b border-line bg-surface-sunken px-3 py-1.5">
            <span className="flex items-center gap-2 font-mono text-[11px] text-ink-muted">
              <span className={cx('h-2 w-2 rounded-full', paused ? 'bg-ink-muted' : 'pulse-dot bg-[#4fd1a5]')} />
              {paused ? 'paused' : 'streaming'} → {TABLE}
            </span>
            <button type="button" onClick={() => setPaused((p) => !p)} className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-ink-muted hover:text-ink">
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
          <table className="w-full border-collapse font-mono text-[11.5px]">
            <thead>
              <tr className="border-b border-line text-left text-[10.5px] uppercase tracking-wide text-ink-muted">
                <th className="px-3 py-1.5 font-medium">event_time</th>
                <th className="px-2 py-1.5 font-medium">sensor_id</th>
                <th className="px-2 py-1.5 font-medium">station</th>
                <th className="px-2 py-1.5 font-medium">metric</th>
                <th className="px-2 py-1.5 text-right font-medium">value</th>
                <th className="px-3 py-1.5 font-medium">status</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.seq} className={cx('fade-up border-b border-line/60 last:border-0', !e.ok && 'bg-accent-tint/60')}>
                  <td className="px-3 py-1 text-ink-muted">{e.t}</td>
                  <td className="px-2 py-1 text-ink">{e.s.id}</td>
                  <td className="px-2 py-1 font-sans text-[12px] text-ink-muted">{e.s.station}</td>
                  <td className="px-2 py-1 text-ink-muted">{e.s.metric}</td>
                  <td className={cx('px-2 py-1 text-right tabular-nums', e.ok ? 'text-ink' : 'font-semibold text-accent')}>
                    {e.v} <span className="text-ink-muted">{e.s.unit}</span>
                  </td>
                  <td className={cx('px-3 py-1', e.ok ? 'text-good' : 'text-accent')}>{e.ok ? 'in spec' : 'OUT OF SPEC'}</td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center font-sans text-[12.5px] text-ink-muted">
                    Opening stream…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* the two signals that matter */}
        <div className="space-y-2">
          <Spark title="Resin storage humidity" unit="% RH" data={hum} limit={40} limitLabel="limit 40%" lo={30} hi={70} />
          <Spark title="Barb depth · station 3" unit="µm" data={barb} limit={116} limitLabel="max 116 µm" lo={104} hi={134} />
          <p className="px-1 text-[11.5px] leading-snug text-ink-muted">
            Humidity jumped when the dehumidifier tripped — barb depth followed. Same table, same timestamps: the Quality Agent joins them in one query.
          </p>
        </div>
      </div>
    </div>
  )
}
