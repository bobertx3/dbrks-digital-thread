/**
 * Architecture — the platform components drawn as one wired diagram:
 * sources → ingest → Unity Catalog → agent tools → agents, with Unity AI Gateway
 * across the top, MLflow along the bottom, and the app on the right.
 * Laid out on a fixed 1280×664 canvas and scaled to fit the modal.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../shell/Icon'
import { Modal } from './Modal'
import { cx } from '../ui'
import { FQ } from '../medtech/data'

const W = 1280
const H = 676

type Tone = 'src' | 'ingest' | 'uc' | 'tool' | 'agent' | 'lake' | 'model'
const TONE: Record<Tone, { box: string; sub: string; icon: string }> = {
  src: { box: 'border-line bg-surface', sub: 'text-ink-muted', icon: 'text-ink-muted' },
  ingest: { box: 'border-accent-border/70 bg-surface', sub: 'text-accent', icon: 'text-accent' },
  uc: { box: 'border-info/45 bg-surface', sub: 'text-info', icon: 'text-info' },
  tool: { box: 'border-warn/45 bg-surface', sub: 'text-warn', icon: 'text-warn' },
  agent: { box: 'border-accent bg-accent-tint shadow-[0_0_24px_rgba(235,74,51,0.25)]', sub: 'text-accent', icon: 'text-accent' },
  lake: { box: 'border-good/50 bg-surface', sub: 'text-good', icon: 'text-good' },
  model: { box: 'border-[#a855f7]/50 bg-surface', sub: 'text-[#c084fc]', icon: 'text-[#c084fc]' },
}

interface N { x: number; y: number; w: number; h: number }
const NODES = {
  out: { x: 0, y: 56, w: 190, h: 56 },
  erp: { x: 0, y: 172, w: 190, h: 56 },
  sup: { x: 0, y: 240, w: 190, h: 56 },
  hosp: { x: 0, y: 336, w: 190, h: 56 },
  sens: { x: 0, y: 464, w: 190, h: 56 },
  lf: { x: 234, y: 196, w: 168, h: 60 },
  ds: { x: 234, y: 332, w: 168, h: 60 },
  zb: { x: 234, y: 460, w: 168, h: 60 },
  tab: { x: 448, y: 196, w: 176, h: 56 },
  onto: { x: 448, y: 262, w: 176, h: 194 },
  vs: { x: 448, y: 464, w: 176, h: 34 },
  web: { x: 690, y: 56, w: 156, h: 56 },
  rb: { x: 690, y: 196, w: 156, h: 56 },
  lb: { x: 690, y: 280, w: 156, h: 56 },
  genie: { x: 690, y: 346, w: 156, h: 60 },
  cu: { x: 690, y: 424, w: 156, h: 70 },
  g1: { x: 1080, y: 486, w: 200, h: 56 },
  models: { x: 876, y: 50, w: 150, h: 76 },
  agent: { x: 876, y: 212, w: 150, h: 172 },
  lake: { x: 876, y: 410, w: 150, h: 158 },
} satisfies Record<string, N>
type Id = keyof typeof NODES

const R = (id: Id) => [NODES[id].x + NODES[id].w, NODES[id].y + NODES[id].h / 2] as const
const L = (id: Id) => [NODES[id].x, NODES[id].y + NODES[id].h / 2] as const

/** Elbow from a to b, turning at x = mx. */
function elbow(a: readonly [number, number], b: readonly [number, number], mx: number) {
  return `M${a[0]} ${a[1]} H${mx} V${b[1]} H${b[0]}`
}

// Solid = batch / governed reads; dashed + moving = live stream or a governed call out.
type Key = Id | 'app'
const EDGES: { from: Key; to: Key; d: string; live?: boolean; tone?: string; both?: boolean }[] = [
  { from: 'out', to: 'web', d: elbow(R('out'), L('web'), 420), live: true, tone: '#7aaae6' },
  { from: 'erp', to: 'lf', d: elbow(R('erp'), L('lf'), 212) },
  { from: 'sup', to: 'lf', d: elbow(R('sup'), L('lf'), 212) },
  { from: 'hosp', to: 'ds', d: elbow(R('hosp'), L('ds'), 212) },
  { from: 'sens', to: 'zb', d: elbow(R('sens'), L('zb'), 212), live: true, tone: '#4fd1a5' },
  { from: 'lf', to: 'tab', d: elbow(R('lf'), L('tab'), 420) },
  { from: 'ds', to: 'tab', d: elbow(R('ds'), L('tab'), 420) },
  // Zerobus lands streaming data straight in the medallion tables
  { from: 'zb', to: 'tab', d: elbow(R('zb'), L('tab'), 420), live: true, tone: '#4fd1a5' },
  { from: 'tab', to: 'rb', d: elbow(R('tab'), L('rb'), 656) },
  { from: 'tab', to: 'lb', d: elbow(R('tab'), L('lb'), 656) },
  // every tool reaches the agents across the tools frame (one drawn wire)
  ...(['web', 'rb', 'lb', 'cu'] as const).map((t) => ({ from: t, to: 'agent' as Key, d: 'M850 315 H872', both: true })),
  { from: 'models', to: 'agent', d: 'M951 130 V208', both: true },
  { from: 'agent', to: 'lake', d: 'M951 388 V406', both: true },
  { from: 'agent', to: 'app', d: 'M1030 315 H1076', both: true },
  // Genie reads the ontology; people reach it from the app (Ask Genie) and from Genie One, over the Genie API / MCP.
  // Deliberately not on the agents' tool wire: the Supply Chain and Quality agents don't call it.
  { from: 'onto', to: 'genie', d: 'M624 376 H686' },
  { from: 'genie', to: 'app', d: 'M846 376 H866 V586 H1046 V418 H1076', both: true, live: true, tone: '#f0b652' },
  { from: 'genie', to: 'g1', d: 'M846 376 H866 V586 H1046 V514 H1076', both: true, live: true, tone: '#f0b652' },
]

/** Everything upstream and downstream of one box: the nodes and the wires between them. */
function lineage(id: Key) {
  const nodes = new Set<Key>([id])
  const edges = new Set<number>()
  const walk = (cur: Key, dir: 'up' | 'down') =>
    EDGES.forEach((e, i) => {
      const [here, next] = dir === 'down' ? [e.from, e.to] : [e.to, e.from]
      if (here !== cur || edges.has(i)) return
      edges.add(i)
      nodes.add(next)
      walk(next, dir)
    })
  walk(id, 'up')
  walk(id, 'down')
  return { nodes, edges }
}

const Hi = createContext<{ lit: Set<Key> | null; hover: (id: Key | null) => void }>({ lit: null, hover: () => {} })

/** Hover handlers + glow/dim classes for one box. */
function useHi(id: Key) {
  const { lit, hover } = useContext(Hi)
  return {
    on: { onMouseEnter: () => hover(id), onMouseLeave: () => hover(null) },
    cls: lit ? (lit.has(id) ? 'ring-2 ring-accent shadow-[0_0_20px_rgba(235,74,51,0.45)]' : 'opacity-25') : '',
  }
}

/** Dims while something is highlighted (frames' contents that aren't on the graph). */
function useDim() {
  return useContext(Hi).lit ? 'opacity-25' : ''
}

function Node({ id, tone, icon, t, s, lines, children }: { id: Id; tone: Tone; icon: string; t: string; s?: string; lines?: string[]; children?: ReactNode }) {
  const n = NODES[id]
  const c = TONE[tone]
  const hi = useHi(id)
  return (
    <div
      {...hi.on}
      className={cx('absolute flex cursor-default items-center gap-2 rounded-tile border px-2.5 transition-all duration-200', c.box, hi.cls)}
      style={{ left: n.x, top: n.y, width: n.w, height: n.h }}
    >
      <Icon name={icon} size={17} className={cx('shrink-0', c.icon)} />
      <div className="min-w-0">
        <div className="truncate text-[13px] font-semibold leading-tight text-ink">{t}</div>
        {s && <div className={cx('mt-0.5 font-mono text-[9.5px] font-semibold uppercase leading-tight tracking-wider', c.sub)}>{s}</div>}
        {lines?.map((l) => (
          <div key={l} className="font-mono text-[10px] leading-tight text-ink-muted">{l}</div>
        ))}
        {children}
      </div>
    </div>
  )
}

function Frame({ x, y, w, h, label, cls, labelCls, tour }: { x: number; y: number; w: number; h: number; label: string; cls: string; labelCls: string; tour?: string }) {
  return (
    <div data-tour={tour} className={cx('absolute rounded-card border', cls)} style={{ left: x, top: y, width: w, height: h }}>
      <div className={cx('absolute left-3 top-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]', labelCls)}>{label}</div>
    </div>
  )
}

/** Small shield on a governed path (Unity AI Gateway checks every call). */
function Guard({ x, y, edge }: { x: number; y: number; edge: number }) {
  const lit = useContext(Hi).lit
  const on = !lit || (lit.has(EDGES[edge].from) && lit.has(EDGES[edge].to))
  return (
    <span
      className={cx('absolute grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-accent bg-surface text-accent transition-opacity duration-200', !on && 'opacity-25')}
      style={{ left: x, top: y }}
    >
      <Icon name="shield" size={12} />
    </span>
  )
}

/** Lakebase under the agents: work orders, plus Agent Memory (session store used; dreamer + memory store not). */
function LakebasePanel() {
  const hi = useHi('lake')
  const n = NODES.lake
  const row = 'flex h-[24px] items-center rounded-[6px] border px-2 text-[11px] font-semibold text-ink'
  return (
    <div
      {...hi.on}
      className={cx('absolute flex cursor-default flex-col rounded-tile border border-good/50 bg-surface px-2 py-2 transition-all duration-200', hi.cls)}
      style={{ left: n.x, top: n.y, width: n.w, height: n.h }}
    >
      <div className="flex items-center gap-1.5 px-0.5">
        <Icon name="database" size={14} className="text-good" />
        <span className="text-[12.5px] font-semibold text-ink">Lakebase</span>
      </div>
      <div className={cx(row, 'mt-1.5 border-good/40')}>Work orders</div>
      <div className="mt-2 px-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#f472b6]">Agent Memory</div>
      <div className={cx(row, 'mt-1 border-[#ec4899]/50 bg-[#ec4899]/[0.08]')}>Session store</div>
      <div className="mt-1 flex items-center gap-1.5 rounded-[6px] border border-dashed border-[#ec4899]/60 bg-[#ec4899]/[0.06] px-2 py-[3px]" title="Dreamer pipeline: turns sessions into lasting memories (not used in this demo)">
        <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full border border-[#ec4899]/60">
          <Icon name="moon" size={9} className="text-[#f472b6]" />
        </span>
        <span className="text-[10.5px] font-semibold text-[#f9a8d4]">Dreamer pipeline</span>
      </div>
      <div className={cx(row, 'whitespace-nowrap border-dashed border-line text-ink-muted opacity-50')} title="Memory store: not used in this demo">
        Memory store
      </div>
    </div>
  )
}

/** Genie Ontology: modeled knowledge (defined, governed, certified in UC) + learned knowledge (snippets Genie extracts and maintains). */
function OntologyPanel() {
  const hi = useHi('onto')
  const n = NODES.onto
  const chip = 'rounded-[5px] border px-1.5 py-[2px] text-[10px] font-semibold leading-none text-ink'
  const row = (label: string, note: string, items: string[], cls: string) => (
    <div className="mt-1.5">
      <div className="font-mono text-[8.5px] font-semibold uppercase leading-tight tracking-wider text-info" title={note}>
        {label}
      </div>
      <div className="text-[9px] leading-tight text-ink-muted">{note}</div>
      <div className="mt-1 flex flex-wrap gap-1">
        {items.map((t) => (
          <span key={t} className={cx(chip, cls)}>{t}</span>
        ))}
      </div>
    </div>
  )
  return (
    <div
      {...hi.on}
      className={cx('absolute cursor-default rounded-tile border border-info/45 bg-surface px-2.5 py-2 transition-all duration-200', hi.cls)}
      style={{ left: n.x, top: n.y, width: n.w, height: n.h }}
    >
      <div className="flex items-center gap-1.5">
        <Icon name="brain" size={15} className="shrink-0 text-info" />
        <span className="text-[13px] font-semibold leading-tight text-ink">Genie Ontology</span>
      </div>
      {row('Modeled knowledge', 'defined, governed & certified in UC', ['Metric views', 'Domains', 'Pages', 'Certification'], 'border-info/50')}
      {row('Learned knowledge', 'auto-extracted from assets & usage', ['Metric views', 'Dashboards', 'SQL queries', 'Genie Agents'], 'border-dashed border-info/50 bg-info/[0.06]')}
    </div>
  )
}

/** The app on the right: front end -> backend -> the agents and Genie it calls. No use-case specifics. */
function AppPanel() {
  const hi = useHi('app')
  const layer = (t: string, sub: string) => (
    <div className="rounded-tile border border-line bg-surface-sunken px-2.5 py-2">
      <div className="text-[12px] font-semibold text-ink">{t}</div>
      <div className="font-mono text-[9px] uppercase tracking-wider text-ink-muted">{sub}</div>
    </div>
  )
  const down = <div className="text-center text-[12px] leading-none text-ink-muted" aria-hidden>↓</div>
  return (
    <div {...hi.on} className={cx('absolute flex flex-col gap-1.5 rounded-[22px] border border-line bg-surface p-3 transition-all duration-200', hi.cls)} style={{ left: 1080, top: 190, width: 200, height: 250 }}>
      <div className="flex items-center gap-1.5 border-b border-line pb-2 text-[11.5px] font-semibold text-ink">
        <Icon name="architecture" size={13} className="text-accent" /> Databricks App
      </div>
      {layer('Front end', 'chat · approvals')}
      {down}
      {layer('Backend API', 'runs as the user')}
      {down}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-tile border border-accent/50 bg-accent-tint px-2 py-1.5 text-center text-[11px] font-semibold text-ink">Agents</div>
        <div className="rounded-tile border border-warn/50 px-2 py-1.5 text-center text-[11px] font-semibold text-ink">Genie</div>
      </div>
    </div>
  )
}

const GUARD_OUT = EDGES.findIndex((e) => e.from === 'out')
const GUARD_MODELS = EDGES.findIndex((e) => e.from === 'models')

function Canvas() {
  const [hovered, setHovered] = useState<Key | null>(null)
  const graph = useMemo(() => (hovered ? lineage(hovered) : null), [hovered])
  const ctx = useMemo(() => ({ lit: graph?.nodes ?? null, hover: setHovered }), [graph])
  return (
    <Hi.Provider value={ctx}>
      <CanvasBody litEdges={graph?.edges ?? null} />
    </Hi.Provider>
  )
}

function CanvasBody({ litEdges }: { litEdges: Set<number> | null }) {
  const dim = useDim()
  const lit = useContext(Hi).lit
  const genieDim = lit && !lit.has('genie') ? 'opacity-25' : ''
  const agent = useHi('agent')
  return (
    <div className="relative" style={{ width: W, height: H }}>
      {/* section frames */}
      <div className="absolute font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted" style={{ left: 0, top: 28 }}>Sources</div>
      <Frame x={222} y={0} w={830} h={H} label="Databricks" cls="border-line bg-surface-sunken/60" labelCls="text-accent" />
      <Frame x={238} y={36} w={798} h={104} label="Unity AI Gateway · governed models + MCP" cls="border-accent/60 bg-accent/[0.05] shadow-[0_0_30px_rgba(235,74,51,0.12)]" labelCls="text-accent" />
      {/* walkthrough spotlight: the gateway frame plus its capability callouts */}
      <div data-tour="arch-gateway" className="pointer-events-none absolute" style={{ left: 232, top: 30, width: 1048, height: 116 }} />
      <Frame x={438} y={160} w={196} h={380} label="Unity Catalog" tour="arch-uc" cls="border-info/40 bg-info/[0.04]" labelCls="text-info" />
      <Frame x={674} y={12} w={188} h={540} label="Agent tools" cls="border-dashed border-line" labelCls="text-ink-muted" />

      {/* wires */}
      <svg className="pointer-events-none absolute inset-0" width={W} height={H} aria-hidden>
        <defs>
          <marker id="arch-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="#8a96a8" />
          </marker>
          <marker id="arch-arrow-lit" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="#eb4a33" />
          </marker>
        </defs>
        {/* lit wires draw last so they sit on top of shared segments */}
        {EDGES.map((e, i) => ({ e, i, on: !!litEdges?.has(i) }))
          .sort((a, b) => Number(a.on) - Number(b.on))
          .map(({ e, i, on }) => {
            const m = on ? 'url(#arch-arrow-lit)' : 'url(#arch-arrow)'
            return (
              <path
                key={i}
                d={e.d}
                fill="none"
                stroke={on ? '#eb4a33' : (e.tone ?? '#5b6678')}
                strokeWidth={on ? 2.2 : 1.6}
                opacity={litEdges && !on ? 0.2 : 1}
                className={cx('transition-opacity duration-200', e.live && 'dash-flow')}
                markerEnd={m}
                markerStart={e.both ? m : undefined}
              />
            )
          })}
      </svg>
      <Guard x={590} y={84} edge={GUARD_OUT} />
      {/* what the gateway enforces on every model and MCP call */}
      {/* gateway capabilities: callouts hanging off its right edge */}
      <div className={cx('absolute flex flex-col justify-between transition-opacity duration-200', dim)} style={{ left: 1036, top: 42, width: 244, height: 92 }}>
        {[
          ['Cost controls', 'budgets · rate limits', 'target'],
          ['Policies', 'guardrails · permissions', 'shield'],
          ['Observability', 'usage · inference tables', 'activity'],
        ].map(([t, s, icon]) => (
          <div key={t} className="flex items-center">
            <span className="h-1.5 w-1.5 shrink-0 -translate-x-1/2 rounded-full bg-accent" />
            <span className="w-7 shrink-0 border-t border-dashed border-accent/70" />
            <Icon name={icon} size={13} className="ml-1.5 shrink-0 text-accent" />
            <div className="ml-1.5 min-w-0">
              <div className="text-[11.5px] font-semibold leading-tight text-ink">{t}</div>
              <div className="whitespace-nowrap font-mono text-[8.5px] uppercase leading-tight tracking-wider text-ink-muted">{s}</div>
            </div>
          </div>
        ))}
      </div>
      <Guard x={951} y={164} edge={GUARD_MODELS} />

      {/* sources */}
      <Node id="out" tone="src" icon="compass" t="Outside world" s="freight news · web" />
      <Node id="erp" tone="src" icon="stack" t="Enterprise systems" s="ERP · MES · QMS" />
      <Node id="sup" tone="src" icon="layers" t="Suppliers" s="material lots · CoA" />
      <Node id="hosp" tone="src" icon="target" t="Hospital partners" s="inventory · OR schedules" />
      <Node id="sens" tone="src" icon="activity" t="Plant & robot sensors" s="telemetry · humidity" />

      {/* ingest */}
      <Node id="lf" tone="ingest" icon="arrow" t="Lakeflow Connect" s="managed connectors" />
      <Node id="ds" tone="ingest" icon="git-branch" t="Delta Sharing" s="partner tables" />
      <Node id="zb" tone="ingest" icon="activity" t="Zerobus Ingest" s="stream" />

      {/* Unity Catalog */}
      <Node id="tab" tone="uc" icon="database" t="Medallion tables" s="bronze → gold" />
      <OntologyPanel />
      <Node id="vs" tone="uc" icon="book" t="Vector Search" s="quality SOPs" />
      <div
        className={cx('absolute rounded-full border border-info/40 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-info transition-opacity', dim)}
        style={{ left: 470, top: 510 }}
      >
        lineage · end to end
      </div>

      {/* tools */}
      <Node id="web" tone="tool" icon="compass" t="web_search" s="MCP service" />
      <Node id="rb" tone="tool" icon="shield" t="recall_briefing" s="UC function" />
      <Node id="lb" tone="tool" icon="shield" t="lot_briefing" s="UC function" />
      <Node id="genie" tone="tool" icon="sparkles" t="Genie agent" s="Genie API · MCP" lines={['people only']} />
      <Node id="cu" tone="tool" icon="wrench" t="Custom tools" s="Python" lines={['simulate_options', 'check_weather']} />

      {/* models, agents, memory */}
      <Node id="models" tone="model" icon="sparkles" t="Models" s="model services" lines={['GPT-5.4', 'Gemini 3.8 Flash']} />
      <div
        {...agent.on}
        className={cx('absolute flex cursor-default flex-col items-center justify-center rounded-card border px-3 text-center transition-all duration-200', TONE.agent.box, agent.cls)}
        style={{ left: NODES.agent.x, top: NODES.agent.y, width: NODES.agent.w, height: NODES.agent.h }}
      >
        <Icon name="brain" size={30} className="text-accent" />
        <div className="mt-2 text-[17px] font-semibold text-ink">Agents</div>
        <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-accent">Model Serving</div>
        <div className="mt-3 space-y-1 text-[11px] leading-snug text-ink-muted">
          <div>Supply Chain Agent</div>
          <div>Quality Agent</div>
        </div>
        <div className="mt-2 font-mono text-[9.5px] text-ink-muted">LangChain</div>
      </div>
      <LakebasePanel />

      {/* MLflow */}
      <div className={cx('absolute flex items-center justify-center gap-3 rounded-tile border border-info/40 bg-info/[0.06] transition-opacity duration-200', dim)} style={{ left: 238, top: 612, width: 798, height: 44 }}>
        <Icon name="activity" size={16} className="text-info" />
        <span className="text-[14px] font-semibold text-ink">MLflow</span>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-info">traces every run · evaluation</span>
      </div>

      <AppPanel />
      <div className="absolute text-center font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted" style={{ left: 1080, top: 452, width: 200 }}>
        people approve
      </div>
      <Node id="g1" tone="tool" icon="sparkles" t="Genie One" s="ask any data question" />
      <div
        className={cx('absolute rounded-full border border-warn/50 bg-surface px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-warn transition-opacity', genieDim)}
        style={{ left: 900, top: 577 }}
      >
        Genie API · MCP
      </div>
    </div>
  )
}

export function ArchitectureModal({ onClose }: { onClose: () => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / W)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <Modal
      title="Architecture"
      tagline={`Raw material to patient, all on Databricks · ${FQ}`}
      path="Sources → Unity Catalog (one governed thread) → agents via Unity AI Gateway → people approve in the app"
      tour="architecture"
      onClose={onClose}
      footer="ERP enterprise resource planning · MES manufacturing execution system · QMS quality management system · CoA certificate of analysis · OR operating room · MCP Model Context Protocol · UC Unity Catalog · SOP standard operating procedure"
    >
      <div ref={wrap} className="w-full" style={{ height: H * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: W }}>
          <Canvas />
        </div>
      </div>
    </Modal>
  )
}
