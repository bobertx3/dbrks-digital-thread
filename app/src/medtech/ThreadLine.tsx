/**
 * The thread — a hand-drawn-feeling coral line that waves through N evenly
 * spaced points and ties a single loop ("knot") at one of them. The knot marks
 * where the agent found something. Draws itself in, then a data packet rides it.
 *
 * Geometry lives in a 1000 × H viewBox; nodes are positioned in % so HTML
 * overlays (labels, buttons) line up with the path at any width.
 */
import { useId, type ReactNode } from 'react'

export const VB_W = 1000

export function nodeXY(i: number, n: number, h: number) {
  const x = (VB_W / n) * (i + 0.5)
  const wob = [0, -10, 8, -6, 10, -4]
  const y = h * 0.62 + wob[i % wob.length]
  return { x, y }
}

function buildPath(n: number, h: number, knot: number | null) {
  const pts = Array.from({ length: n }, (_, i) => nodeXY(i, n, h))
  const step = VB_W / n
  const lead = { x: 0, y: pts[0].y + 6 }
  let d = `M ${lead.x} ${lead.y} C ${step * 0.25} ${lead.y} ${pts[0].x - step * 0.25} ${pts[0].y} ${pts[0].x} ${pts[0].y}`
  pts.forEach((p, i) => {
    let from = p
    if (i === knot) {
      // a loop that rises up-right, curls back over the node, and exits right
      const { x, y } = p
      const r = Math.min(step * 0.22, h * 0.32)
      d += ` C ${x + r * 0.6} ${y - r * 0.1} ${x + r * 1.5} ${y - r * 0.9} ${x + r * 0.9} ${y - r * 1.45}`
      d += ` C ${x + r * 0.4} ${y - r * 1.85} ${x - r * 0.75} ${y - r * 1.5} ${x - r * 0.35} ${y - r * 0.8}`
      d += ` C ${x - r * 0.05} ${y - r * 0.3} ${x + r * 0.9} ${y + r * 0.15} ${x + r * 1.6} ${y + r * 0.1}`
      from = { x: x + r * 1.6, y: y + r * 0.1 }
    }
    const next = pts[i + 1] ?? { x: VB_W, y: p.y - 8 }
    const dy = i % 2 ? 22 : -22
    const span = next.x - from.x
    d += ` C ${from.x + span * 0.4} ${from.y + dy} ${next.x - span * 0.4} ${next.y - dy} ${next.x} ${next.y}`
  })
  return d
}

export function ThreadLine({
  n,
  knot = null,
  height = 150,
  knotTone = 'bad',
  packet = true,
  children,
}: {
  n: number
  knot?: number | null
  height?: number
  knotTone?: 'bad' | 'good' | 'warn'
  packet?: boolean
  /** HTML overlays, absolutely positioned via nodeStyle(). */
  children?: ReactNode
}) {
  const id = useId().replace(/:/g, '')
  const d = buildPath(n, height, knot)
  const k = knot != null ? nodeXY(knot, n, height) : null
  const tone = { bad: '#eb4a33', good: '#4cc38a', warn: '#f0b652' }[knotTone]

  return (
    <div className="relative w-full" style={{ aspectRatio: `${VB_W} / ${height}` }}>
      <svg viewBox={`0 0 ${VB_W} ${height}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <filter id={`glow-${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <path d={d} fill="none" stroke="#eb4a33" strokeOpacity={0.25} strokeWidth={9} filter={`url(#glow-${id})`} />
        <path
          id={`thread-${id}`}
          key={d}
          d={d}
          fill="none"
          stroke="#eb4a33"
          strokeWidth={3.5}
          strokeLinecap="round"
          pathLength={1}
          className="thread-draw"
        />
        {k && (
          <circle cx={k.x} cy={k.y} r={16} fill="none" stroke={tone} strokeWidth={2} className="knot-ping" style={{ transformOrigin: `${k.x}px ${k.y}px` }} />
        )}
        {packet && (
          <circle r={4.5} fill="#f7f5f0" opacity={0}>
            <set attributeName="opacity" to="1" begin="1.4s" />
            <animateMotion dur="6s" repeatCount="indefinite" begin="1.4s">
              <mpath href={`#thread-${id}`} />
            </animateMotion>
          </circle>
        )}
      </svg>
      {children}
    </div>
  )
}

/** Absolute-position an overlay centered on node i. */
export function nodeStyle(i: number, n: number, height: number) {
  const { x, y } = nodeXY(i, n, height)
  return { left: `${(x / VB_W) * 100}%`, top: `${(y / height) * 100}%` }
}
