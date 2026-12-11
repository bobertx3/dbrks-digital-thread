/** Prototype C — react-force-graph-2d (canvas + d3-force; particles flow along the agent's path). */
import { useEffect, useMemo, useRef, useState } from 'react'
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d'
import { C, GRAPHS, type GEdge, type GNode } from '../../medtech/graphData'
import { edgeColor, nodeColor, nodeSize, ringColor, type GraphViewProps } from './shared'

type FNode = GNode & { x?: number; y?: number }
type FLink = GEdge & { source: string | FNode; target: string | FNode }

const idOf = (v: string | FNode) => (typeof v === 'string' ? v : v.id)

export default function ForceGraphView({ pid, sel, onSelect }: GraphViewProps) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 800, h: 500 })
  const [hover, setHover] = useState<string | null>(null)
  const fg = useRef<ForceGraphMethods | undefined>(undefined)
  const fitted = useRef(false)

  // spread it out: stronger repulsion, longer links
  useEffect(() => {
    const f = fg.current
    if (!f) return
    f.d3Force('charge')?.strength(-380)
    // springy links so a pulled node drags its neighbours along
    f.d3Force('link')?.distance(80).strength(0.9)
    f.d3ReheatSimulation()
  }, [pid])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const data = useMemo(() => {
    const g = GRAPHS[pid]
    // seed positions from the stage layout so the sim settles left → right
    return {
      nodes: g.nodes.map((n) => ({ ...n, x: (n.x - 590) * 0.9, y: (n.y - 300) * 0.9 })) as FNode[],
      links: g.edges.map((e) => ({ ...e, source: e.from, target: e.to })) as FLink[],
    }
  }, [pid])

  const focus = hover ?? sel
  const near = useMemo(() => {
    if (!focus) return null
    const s = new Set([focus])
    GRAPHS[pid].edges.forEach((e) => {
      if (e.from === focus) s.add(e.to)
      if (e.to === focus) s.add(e.from)
    })
    return s
  }, [focus, pid])

  return (
    <div ref={box} className="absolute inset-0">
      <ForceGraph2D
        key={pid}
        ref={fg}
        onEngineStop={() => {
          // fit once on first settle — not after every drag
          if (fitted.current) return
          fitted.current = true
          fg.current?.zoomToFit(500, 50)
        }}
        // pull a node and let go: it springs back and bounces into place
        onNodeDragEnd={(n) => {
          const node = n as FNode & { fx?: number; fy?: number }
          node.fx = undefined
          node.fy = undefined
          fg.current?.d3ReheatSimulation()
        }}
        width={size.w}
        height={size.h}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        cooldownTicks={300}
        d3AlphaDecay={0.018}
        d3VelocityDecay={0.16}
        linkColor={(l) => {
          const lk = l as FLink
          const lit = !near || (near.has(idOf(lk.source)) && near.has(idOf(lk.target)))
          return lit ? edgeColor(lk) : 'rgba(125,143,152,0.12)'
        }}
        linkWidth={(l) => ((l as FLink).hot ? 2.6 : 1.2)}
        linkLineDash={(l) => ((l as FLink).agent ? [4, 4] : null)}
        linkCurvature={0.18}
        linkDirectionalArrowLength={6}
        linkDirectionalArrowRelPos={0.92}
        linkDirectionalParticles={(l) => ((l as FLink).hot || (l as FLink).good ? 3 : 0)}
        linkDirectionalParticleWidth={3}
        linkDirectionalParticleSpeed={0.006}
        linkDirectionalParticleColor={(l) => ((l as FLink).good ? C.green : C.coral)}
        onNodeHover={(n) => setHover(n ? (n as FNode).id : null)}
        onNodeClick={(n) => onSelect((n as FNode).id)}
        onBackgroundClick={() => onSelect(null)}
        nodeCanvasObject={(n, ctx, scale) => {
          const node = n as FNode
          // sizes in screen pixels so nodes and labels stay readable at any zoom
          const r = ((nodeSize(node) * 1.25) / scale) * (node.id === hover ? 1.35 : 1)
          const lit = !near || near.has(node.id)
          ctx.globalAlpha = lit ? 1 : 0.18
          const ring = ringColor(node)
          if (ring) {
            ctx.beginPath()
            ctx.arc(node.x!, node.y!, r + 4 / scale, 0, 2 * Math.PI)
            ctx.fillStyle = ring + '55'
            ctx.fill()
          }
          ctx.beginPath()
          ctx.arc(node.x!, node.y!, r, 0, 2 * Math.PI)
          ctx.fillStyle = nodeColor(node)
          ctx.fill()
          if (node.id === sel) {
            ctx.lineWidth = 2 / scale
            ctx.strokeStyle = '#f7f5f0'
            ctx.stroke()
          }
          const fs = 12.5 / scale
          ctx.font = `600 ${fs}px DM Sans, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'top'
          ctx.fillStyle = '#f7f5f0'
          ctx.fillText(node.label, node.x!, node.y! + r + 3 / scale)
          if (scale > 1.6) {
            ctx.font = `${fs * 0.85}px DM Sans, sans-serif`
            ctx.fillStyle = '#98a8b0'
            ctx.fillText(node.sub, node.x!, node.y! + r + 4 + fs)
          }
          ctx.globalAlpha = 1
        }}
        nodePointerAreaPaint={(n, color, ctx) => {
          const node = n as FNode
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.arc(node.x!, node.y!, (nodeSize(node) * 1.25 + 4) / Math.max(fg.current?.zoom() ?? 1, 0.1), 0, 2 * Math.PI)
          ctx.fill()
        }}
      />
    </div>
  )
}
