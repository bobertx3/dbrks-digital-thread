/**
 * The "telemetry" view of the digital twin — raw sensor events streaming off
 * the line into Databricks. Every station's sensors emit readings that land in
 * a Zerobus stream and a Unity Catalog table; the console shows them arriving
 * live, coloured by whether the actual is in spec.
 *
 * Illustrative: fixed height (matches the LINE view), scrolls internally, and
 * capped so it never grows the page. Same data as the LINE view, different lens.
 */
import { useEffect, useRef, useState } from 'react'

import type { LineStation, StationStatus } from '../data/types'
import { STATUS } from './palette'

interface Reading {
  id: string
  time: string
  station: string
  sensor: string
  metric: string
  value: string
  unit: string
  status: StationStatus
}

const MAX_ROWS = 40

let SEQ = 0

/** Jitter a numeric reading a touch, preserving its decimal places. */
function jitter(value: string): string {
  const n = Number(value)
  if (Number.isNaN(n)) return value
  const decimals = value.includes('.') ? value.split('.')[1].length : 0
  const drift = n * (Math.random() - 0.5) * 0.01
  return (n + drift).toFixed(decimals)
}

function ms(): string {
  return String(Math.floor(Math.random() * 1000)).padStart(3, '0')
}

function uid(): string {
  SEQ += 1
  return `t${SEQ}-${Math.random().toString(36).slice(2, 8)}`
}

export function TelemetryStream({
  stations,
  clock,
}: {
  stations: LineStation[]
  clock: string
}) {
  const [rows, setRows] = useState<Reading[]>([])
  const clockRef = useRef(clock)
  clockRef.current = clock

  useEffect(() => {
    let i = 0
    const emit = () => {
      const s = stations[i % stations.length]
      const sensor = `S${(i % 3) + 1}`
      i += 1
      setRows((prev) =>
        [
          {
            id: uid(),
            time: `${clockRef.current.slice(0, 8)}.${ms()}`,
            station: s.name,
            sensor,
            metric: s.metric,
            value: jitter(s.value),
            unit: s.unit,
            status: s.status as StationStatus,
          },
          ...prev,
        ].slice(0, MAX_ROWS),
      )
    }
    for (let k = 0; k < 10; k++) emit()
    const handle = window.setInterval(emit, 450)
    return () => window.clearInterval(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stations])

  return (
    <div className="flex h-[312px] flex-col overflow-hidden rounded-[10px] border border-[#1c2b3a] bg-[#0b1220]">
      {/* header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#152232] px-4 py-2 font-mono text-[10px] tracking-[0.12em]">
        <span className="inline-flex items-center gap-2 text-[#4fd1c5]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#4fd1c5] pulse-dot" />
          STREAMING · ~18 MSG/S
        </span>
        <span className="text-[#4a5f73]">
          zerobus → <span className="text-[#6f899e]">bldemos.digital_thread.sensor_events</span>
        </span>
      </div>

      {/* live log — scrolls internally, never resizes the panel */}
      <div className="thin-scroll flex-1 overflow-y-auto px-4 py-2 font-mono text-[12px] leading-[1.85]">
        {rows.map((r) => {
          const st = STATUS[r.status]
          return (
            <div key={r.id} className="flex items-center gap-3 whitespace-nowrap">
              <span className="text-[#4a5f73]">{r.time}</span>
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${st.dot}`} />
              <span className="w-[150px] shrink-0 text-[#9db0c2]">
                {r.station} · {r.sensor}
              </span>
              <span className="w-[110px] shrink-0 text-[#6f899e]">{r.metric}</span>
              <span className={`w-[78px] shrink-0 text-right ${st.value}`}>{r.value}</span>
              <span className="w-[46px] shrink-0 text-[#6f899e]">{r.unit}</span>
              <span className={`text-[10.5px] tracking-[0.1em] ${st.text}`}>{st.label}</span>
              <span className="ml-auto text-[10px] text-[#3a4b5c]">→ ingested</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
