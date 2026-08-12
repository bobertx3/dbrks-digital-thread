/**
 * Schematic elevation-view machines. Not a 3-D twin — deliberately flat
 * silhouettes, one recognizable shape per operation, with IoT sensor dots that
 * pulse in the station's status colour. The point is "every station is
 * instrumented and streaming," not mechanical fidelity.
 */
import type { ReactNode } from 'react'
import type { LineStation, StationStatus } from '../data/types'
import { HEX, SENSOR_HEX } from './palette'

const BODY = '#13273b'
const BODY_2 = '#0f2032'
const EDGE = '#2c4459'

type Pt = { x: number; y: number }

/** Sensor positions per glyph, in the 200×140 viewBox. */
const SENSORS: Record<LineStation['glyph'], Pt[]> = {
  hopper: [{ x: 60, y: 34 }, { x: 96, y: 60 }, { x: 78, y: 104 }],
  extruder: [{ x: 52, y: 58 }, { x: 104, y: 46 }, { x: 150, y: 70 }],
  rotary: [{ x: 100, y: 30 }, { x: 138, y: 74 }, { x: 74, y: 98 }],
  welder: [{ x: 72, y: 52 }, { x: 128, y: 52 }, { x: 100, y: 100 }],
  vision: [{ x: 100, y: 40 }, { x: 60, y: 96 }, { x: 140, y: 96 }],
  tray: [{ x: 54, y: 60 }, { x: 146, y: 60 }, { x: 100, y: 104 }],
}

function Body({ children }: { children: ReactNode }) {
  return (
    <g stroke={EDGE} strokeWidth={1.6} strokeLinejoin="round">
      {children}
    </g>
  )
}

function Shape({ glyph, hot }: { glyph: LineStation['glyph']; hot: string }) {
  switch (glyph) {
    case 'hopper':
      return (
        <Body>
          <path d="M34 20 L110 20 L92 66 L52 66 Z" fill={BODY} />
          <circle cx="60" cy="34" r="3" fill={hot} stroke="none" />
          <circle cx="80" cy="30" r="3" fill={hot} stroke="none" />
          <circle cx="72" cy="44" r="3" fill={hot} stroke="none" />
          <rect x="56" y="66" width="32" height="46" rx="3" fill={BODY_2} />
        </Body>
      )
    case 'extruder':
      return (
        <Body>
          <rect x="34" y="52" width="118" height="34" rx="17" fill={BODY} />
          <rect x="60" y="48" width="6" height="42" rx="2" fill={hot} stroke="none" />
          <rect x="88" y="48" width="6" height="42" rx="2" fill={hot} stroke="none" />
          <rect x="116" y="48" width="6" height="42" rx="2" fill={hot} stroke="none" />
          <path d="M152 60 L172 60 L172 78 L152 78 Z" fill={BODY_2} />
        </Body>
      )
    case 'rotary':
      return (
        <Body>
          <rect x="70" y="82" width="60" height="30" rx="3" fill={BODY_2} />
          <circle cx="100" cy="60" r="34" fill={BODY} />
          <circle cx="100" cy="60" r="34" fill="none" stroke={hot} strokeWidth={2} />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2
            return (
              <line
                key={i}
                x1={100 + Math.cos(a) * 30}
                y1={60 + Math.sin(a) * 30}
                x2={100 + Math.cos(a) * 36}
                y2={60 + Math.sin(a) * 36}
                stroke={hot}
                strokeWidth={1.6}
              />
            )
          })}
          <circle cx="100" cy="60" r="5" fill={EDGE} stroke="none" />
        </Body>
      )
    case 'welder':
      return (
        <Body>
          <rect x="46" y="44" width="42" height="44" rx="3" fill={BODY} />
          <rect x="112" y="44" width="42" height="44" rx="3" fill={BODY} />
          <path d="M100 48 L96 62 L102 62 L98 78" fill="none" stroke={hot} strokeWidth={2} />
          <rect x="60" y="100" width="80" height="12" rx="3" fill={BODY_2} />
        </Body>
      )
    case 'vision':
      return (
        <Body>
          <rect x="66" y="24" width="68" height="46" rx="4" fill={BODY} />
          <circle cx="100" cy="47" r="12" fill="none" stroke={hot} strokeWidth={2} />
          <circle cx="100" cy="47" r="3" fill={hot} stroke="none" />
          <rect x="96" y="70" width="8" height="18" fill={BODY_2} />
          <rect x="40" y="100" width="120" height="12" rx="3" fill={BODY_2} />
        </Body>
      )
    case 'tray':
      return (
        <Body>
          <rect x="38" y="70" width="124" height="20" rx="3" fill={BODY_2} />
          {Array.from({ length: 5 }).map((_, i) => (
            <rect key={i} x={46 + i * 23} y={46} width="18" height="24" rx="2" fill={BODY} />
          ))}
        </Body>
      )
  }
}

export function MachineGlyph({ station }: { station: LineStation }) {
  const hot = SENSOR_HEX[station.status as StationStatus]
  return (
    <svg viewBox="0 0 200 140" className="h-[124px] w-full" aria-hidden>
      {/* material-flow baseline — packets stream left → right */}
      <line x1="0" y1="124" x2="200" y2="124" stroke={HEX.borderStrong} strokeWidth={1.4} />
      <path d="M92 120 l8 4 l-8 4 Z" fill={HEX.coral} opacity={0.7} />
      {[0, 1, 2].map((i) => (
        <circle key={`f${i}`} cy={124} r={2.2} fill={HEX.coral}>
          <animate attributeName="cx" values="0;200" dur="2.4s" begin={`${i * 0.8}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;1;1;0" dur="2.4s" begin={`${i * 0.8}s`} repeatCount="indefinite" />
        </circle>
      ))}

      <Shape glyph={station.glyph} hot={hot} />

      {/* IoT sensors — a blinking core + fast ping so it clearly reads as live */}
      {SENSORS[station.glyph].map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={4.6} fill={hot}>
            <animate
              attributeName="opacity"
              values="1;0.25;1"
              dur="1.1s"
              begin={`${i * 0.3}s`}
              repeatCount="indefinite"
            />
          </circle>
          <circle cx={p.x} cy={p.y} r={4.6} fill="none" stroke={hot} strokeWidth={1.7}>
            <animate
              attributeName="r"
              values="4;13"
              dur="1.6s"
              begin={`${i * 0.4}s`}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0.9;0"
              dur="1.6s"
              begin={`${i * 0.4}s`}
              repeatCount="indefinite"
            />
          </circle>
        </g>
      ))}
    </svg>
  )
}
