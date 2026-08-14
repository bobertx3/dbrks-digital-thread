/**
 * Digital Thread · <lot> — the centrepiece.
 *
 * A lot's journey unfolds left to right across the six process stages. Each
 * node carries its headline signal; clicking one opens the evidence connected
 * to that step (Material · Machine · Recipe · Environment · Operator · Sensors ·
 * Quality). "Run RCA" streams the agent's reasoning while the thread highlights
 * the stages under investigation; "Compare to good lot" shows only what changed.
 *
 * The RCA replay lives here so the RCA agent's RUN button (elsewhere) can drive
 * it by bumping `rcaSignal`.
 */
import { Fragment, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'

import type { LotThread, ThreadNode, ThreadStage } from '../data/types'
import { Icon } from '../shell/Icon'
import { FLAG, OUTCOME } from './palette'
import { RcaRail } from './RcaRail'
import { CompareTable } from './CompareTable'

// The lineage view pulls in ECharts (Sankey); load it only when opened so it
// stays out of the initial bundle.
const LineageView = lazy(() =>
  import('./LineageView').then((m) => ({ default: m.LineageView })),
)

type View = 'node' | 'rca' | 'compare' | 'lineage'

const SPEC_VERDICT: Record<ThreadNode['status'], string> = {
  ok: 'IN SPEC',
  watch: 'MARGINAL',
  alarm: 'OUT OF SPEC',
}

// ── Evidence detail for the focused node ────────────────────────────────────────
function NodeDetail({ node, stage }: { node: ThreadNode; stage: ThreadStage }) {
  const h = node.headline
  const f = FLAG[node.status]
  return (
    <div className="fade-up">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-[11px] tracking-[0.14em] text-[#dbe4ec]">
          {stage.name.toUpperCase()}
        </span>
        <span className="font-mono text-[11px] text-[#6f899e]">{node.time}</span>
      </div>

      {/* spec vs actual — the backbone of the thread */}
      <div className={`mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-[8px] border bg-[#0b1622] px-3.5 py-2.5 ${f.border}`}>
        <span className="font-mono text-[10.5px] tracking-[0.1em] text-[#6f899e]">{h.label}</span>
        <span className="font-mono text-[12px]">
          <span className="text-[#4a5f73]">SPEC </span>
          <span className="text-[#9db0c2]">{h.spec} {h.unit}</span>
        </span>
        <span className="font-mono text-[12px] text-[#2c4459]">→</span>
        <span className="font-mono text-[12px]">
          <span className="text-[#4a5f73]">ACTUAL </span>
          <span className={`font-semibold ${f.text}`}>{h.value} {h.unit}</span>
        </span>
        <span className={`ml-auto rounded-full border px-2 py-0.5 font-mono text-[9.5px] tracking-[0.1em] ${f.border} ${f.text}`}>
          {SPEC_VERDICT[node.status]}
          {node.status !== 'ok' && ' ⚠'}
        </span>
      </div>

      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {node.evidence.map((g) => (
          <div key={g.group}>
            <div className="mb-1 font-mono text-[9.5px] tracking-[0.12em] text-[#4a5f73]">
              {g.group.toUpperCase()}
            </div>
            <dl className="space-y-1">
              {g.items.map((it) => (
                <div key={it.label} className="flex items-start justify-between gap-3">
                  <dt className="min-w-0 text-[12px] text-[#6f899e]">
                    {it.label}
                    {it.spec && (
                      <span className="block font-mono text-[10px] text-[#3a4b5c]">spec {it.spec}</span>
                    )}
                  </dt>
                  <dd
                    className={`shrink-0 text-right font-mono text-[12px] ${
                      it.flag && it.flag !== 'ok' ? FLAG[it.flag].text : 'text-[#dbe4ec]'
                    }`}
                  >
                    {it.value}
                    {it.flag && it.flag !== 'ok' && ' ⚠'}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── One node in the chronology ──────────────────────────────────────────────────
function ChronoNode({
  node,
  stage,
  index,
  emphasis,
  onClick,
}: {
  node: ThreadNode
  stage: ThreadStage
  index: number
  emphasis: 'culprit' | 'active' | 'trace' | 'focus' | 'dim' | 'none'
  onClick: () => void
}) {
  const f = FLAG[node.status]
  const warn = node.headline.flag !== 'ok'
  const ring =
    emphasis === 'culprit'
      ? 'border-[#f2725e] ring-2 ring-[#f2725e]/50'
      : emphasis === 'active'
        ? 'border-[#f2725e] ring-2 ring-[#f2725e]/30 pulse-dot'
        : emphasis === 'trace'
          ? 'border-[#4fd1c5]/60'
          : emphasis === 'focus'
            ? 'border-[#284056] ring-2 ring-[#4fd1c5]/25'
            : 'border-[#1c2b3a]'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative min-w-0 flex-1 rounded-[9px] border bg-[#0b1622] px-2.5 py-2.5 text-left transition-all ${ring} ${
        emphasis === 'dim' ? 'opacity-40' : 'opacity-100'
      }`}
    >
      {emphasis === 'culprit' && (
        <span className="absolute -top-2 left-2.5 rounded-full bg-[#f2725e] px-2 py-0.5 font-mono text-[8.5px] font-bold tracking-[0.1em] text-[#0a1017]">
          ROOT CAUSE
        </span>
      )}
      <div className="flex items-center gap-1.5 overflow-hidden">
        <Icon name={stage.icon} size={13} className={`shrink-0 ${f.text}`} />
        <span className="truncate font-mono text-[9px] tracking-[0.06em] text-[#4a5f73]">
          {String(index + 1).padStart(2, '0')} · {stage.name.toUpperCase()}
        </span>
        <span className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full ${f.dot}`} />
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className={`font-mono text-[16px] font-semibold leading-none ${f.text}`}>
          {node.headline.value}
        </span>
        <span className="font-mono text-[10px] text-[#6f899e]">{node.headline.unit}</span>
        {warn && <Icon name="alert" size={12} className={`ml-auto shrink-0 ${f.text}`} />}
      </div>
      <div className="mt-1 truncate text-[10px] text-[#6f899e]">{node.headline.label}</div>
      <div className="mt-0.5 truncate font-mono text-[9px] text-[#4a5f73]">
        spec {node.headline.spec}
      </div>
    </button>
  )
}

// ── The panel ────────────────────────────────────────────────────────────────
export function Thread({
  thread,
  stages,
  rcaSignal = 0,
}: {
  thread: LotThread
  stages: ThreadStage[]
  /** Bump to trigger the RCA replay from elsewhere; the panel's own RUN RCA works regardless. */
  rcaSignal?: number
}) {
  const byStage = (id: string) => thread.nodes.find((n) => n.stage === id)
  const firstFlagged = thread.nodes.find((n) => n.status !== 'ok') ?? thread.nodes[0]

  const [view, setView] = useState<View>('node')
  const [focused, setFocused] = useState(firstFlagged?.stage ?? stages[0].id)
  const [visible, setVisible] = useState(0)
  const [running, setRunning] = useState(false)
  const timers = useRef<number[]>([])

  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }, [])

  // Reset whenever the selected lot changes.
  useEffect(() => {
    clear()
    setView('node')
    setVisible(0)
    setRunning(false)
    setFocused(firstFlagged?.stage ?? stages[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.lot_id])

  const runRca = useCallback(() => {
    if (!thread.rca) return
    clear()
    setView('rca')
    setVisible(0)
    setRunning(true)
    let elapsed = 0
    thread.rca.steps.forEach((_, i) => {
      elapsed += i === 0 ? 500 : 1100
      const id = window.setTimeout(() => {
        setVisible(i + 1)
        if (i === thread.rca!.steps.length - 1) setRunning(false)
      }, elapsed)
      timers.current.push(id)
    })
  }, [thread.rca, clear])

  // The RCA agent's RUN button drives us by bumping rcaSignal.
  useEffect(() => {
    if (rcaSignal > 0 && thread.rca) runRca()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rcaSignal])

  useEffect(() => clear, [clear])

  // Chronology emphasis for the active RCA step.
  const activeStep = view === 'rca' && visible > 0 ? thread.rca?.steps[visible - 1] : undefined
  const traceSet = new Set(activeStep?.trace ?? [])
  const culpritStage = view === 'rca' && !running ? thread.rca?.steps.find((s) => s.culprit)?.focus : null

  const emphasisFor = (stageId: string) => {
    if (view === 'rca') {
      if (culpritStage === stageId) return 'culprit' as const
      if (activeStep?.focus === stageId) return 'active' as const
      if (traceSet.has(stageId)) return 'trace' as const
      if (activeStep?.focus || traceSet.size) return 'dim' as const
      return 'none' as const
    }
    return focused === stageId ? ('focus' as const) : ('none' as const)
  }

  const out = OUTCOME[thread.outcome]
  const focusedNode = byStage(focused)
  const focusedStage = stages.find((s) => s.id === focused)

  return (
    <div className="flex flex-col rounded-[10px] border border-[#24485a] border-t-2 border-t-[#4fd1c5]/50 bg-[#0c1e2c] shadow-[0_10px_40px_-24px_rgba(79,209,197,0.35)]">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1b3444] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#4a5f73]">
            ② DIGITAL THREAD
          </span>
          <h2 className="text-[16px] font-semibold text-[#dbe4ec]">
            Digital Thread · <span className="font-mono">{thread.lot_id}</span>
          </h2>
          <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] ${out.border} ${out.text}`}>
            {out.label}
          </span>
          <span className="font-mono text-[11px] text-[#6f899e]">
            {thread.product} · resin {thread.resin_lot}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              clear()
              setRunning(false)
              setView((v) => (v === 'lineage' ? 'node' : 'lineage'))
            }}
            className={`rounded-[6px] border px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] transition-colors ${
              view === 'lineage'
                ? 'border-[#4fd1c5]/60 text-[#4fd1c5]'
                : 'border-[#284056] text-[#9db0c2] hover:bg-white/[0.04]'
            }`}
          >
            LINEAGE
          </button>
          {thread.compare && (
            <button
              type="button"
              onClick={() => {
                clear()
                setRunning(false)
                setView((v) => (v === 'compare' ? 'node' : 'compare'))
              }}
              className={`rounded-[6px] border px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] transition-colors ${
                view === 'compare'
                  ? 'border-[#4fd1c5]/60 text-[#4fd1c5]'
                  : 'border-[#284056] text-[#9db0c2] hover:bg-white/[0.04]'
              }`}
            >
              COMPARE TO GOOD LOT
            </button>
          )}
          <button
            type="button"
            onClick={runRca}
            disabled={!thread.rca}
            title={thread.rca ? '' : 'RCA runs on lots with a QC result'}
            className={`rounded-[6px] px-3.5 py-1.5 font-mono text-[10.5px] font-bold tracking-[0.08em] transition-opacity ${
              thread.rca
                ? 'bg-[#f2725e] text-[#0a1017] hover:opacity-90'
                : 'cursor-not-allowed border border-[#1c2b3a] text-[#3a4b5c]'
            }`}
          >
            RUN RCA
          </button>
        </div>
      </div>

      {/* spec-vs-actual framing */}
      <div className="flex items-center gap-2 border-b border-[#132030] px-4 py-2 font-mono text-[10px] tracking-[0.06em] text-[#4a5f73]">
        <span className="text-[#6f899e]">SPEC → ACTUAL</span>
        <span className="text-[#2c4459]">·</span>
        <span>the thread carries each stage&rsquo;s specification and its recorded actual; the deviation is the signal</span>
      </div>

      {/* chronology — sized to fit the panel; no horizontal scroll */}
      <div className="px-4 pt-4">
        <div className="flex items-stretch gap-1">
          {stages.map((stage, i) => {
            const node = byStage(stage.id)
            if (!node) return null
            return (
              <Fragment key={stage.id}>
                <ChronoNode
                  node={node}
                  stage={stage}
                  index={i}
                  emphasis={emphasisFor(stage.id)}
                  onClick={() => {
                    clear()
                    setRunning(false)
                    setView('node')
                    setFocused(stage.id)
                  }}
                />
                <span className="shrink-0 self-center font-mono text-[11px] text-[#2c4459]">→</span>
              </Fragment>
            )
          })}
          {/* terminus — observed OUTCOME for finished lots, PREDICTED for in-process */}
          {(() => {
            const observed = thread.outcome === 'passed' || thread.outcome === 'failed'
            return (
              <div className={`flex w-[86px] shrink-0 flex-col justify-center rounded-[9px] border px-2.5 py-2.5 ${out.border}`}>
                <div className="font-mono text-[9.5px] tracking-[0.1em] text-[#4a5f73]">
                  {observed ? 'OUTCOME' : 'PREDICTED'}
                </div>
                <div className={`mt-1.5 font-mono text-[16px] font-semibold leading-none ${out.text}`}>
                  {observed ? out.label : thread.pfail != null ? `${(thread.pfail * 100).toFixed(1)}%` : out.label}
                </div>
                <div className="mt-1 text-[10.5px] text-[#6f899e]">
                  {observed
                    ? thread.outcome === 'passed'
                      ? 'released · final QC'
                      : 'confirmed nonconformance'
                    : 'predicted P(fail)'}
                </div>
              </div>
            )
          })()}
        </div>
      </div>

      {/* lower panel */}
      <div className="border-t border-[#1c2b3a] px-4 py-4">
        {view === 'lineage' ? (
          <Suspense
            fallback={
              <div className="fade-up py-10 text-center font-mono text-[11px] tracking-[0.1em] text-[#4a5f73]">
                LOADING LINEAGE…
              </div>
            }
          >
            <LineageView thread={thread} stages={stages} />
          </Suspense>
        ) : view === 'compare' && thread.compare ? (
          <CompareTable compare={thread.compare} failedLot={thread.lot_id} />
        ) : view === 'rca' && thread.rca ? (
          <RcaRail rca={thread.rca} visible={visible} running={running} />
        ) : focusedNode && focusedStage ? (
          <NodeDetail node={focusedNode} stage={focusedStage} />
        ) : null}
      </div>
    </div>
  )
}
