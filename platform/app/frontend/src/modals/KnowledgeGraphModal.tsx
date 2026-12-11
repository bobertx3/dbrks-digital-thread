/**
 * Knowledge graph — every connection behind one product's digital thread,
 * drawn as a live force-directed graph (react-force-graph-2d). Nodes are rows
 * in Unity Catalog tables; edges are lineage. Coral = the agent's path, green =
 * the fix. Pull a node and let go — it bounces back.
 * MOCK: hand-authored graph per product (medtech/graphData.ts).
 */
import { lazy, Suspense, useMemo, useState } from 'react'
import { Modal } from './Modal'
import { cx } from '../ui'
import { FQ, STAGES, type ProductId } from '../medtech/data'
import { C, GRAPHS, KIND_COLOR } from '../medtech/graphData'

// loaded on open so the graph library stays out of the main bundle
const ForceGraphView = lazy(() => import('./graphs/ForceGraphView'))

export function KnowledgeGraphModal({ initial, onClose }: { initial: ProductId; onClose: () => void }) {
  const [pid, setPid] = useState<ProductId>(initial)
  const [sel, setSel] = useState<string | null>(null)
  const g = GRAPHS[pid]
  const byId = useMemo(() => Object.fromEntries(g.nodes.map((n) => [n.id, n])), [g])
  const picked = sel ? byId[sel] : null

  const switchTo = (p: ProductId) => {
    setPid(p)
    setSel(null)
  }

  return (
    <Modal
      title="Knowledge Graph"
      tagline="Every connection in the digital thread"
      path="Each node is a row in a Unity Catalog table · each edge is lineage · coral = the path the agent followed · green = the fix"
      tour="knowledge-graph"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex rounded-full border border-line bg-surface-sunken p-1">
          {(['bottova', 'threadafix'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={pid === p}
              onClick={() => switchTo(p)}
              className={cx(
                'rounded-full px-4 py-1.5 text-[13.5px] font-semibold transition-colors',
                pid === p ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink',
              )}
            >
              {p === 'threadafix' ? 'Threadafix Sutures' : 'Bottava Robot'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-ink-muted">
          {STAGES.map((s) => (
            <span key={s.id} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /> {s.name}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: KIND_COLOR.signal }} /> Outside signal
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed" style={{ borderColor: C.agent }} /> Agent tool call
          </span>
        </div>
      </div>

      <div key={pid} className="fade-up relative mt-3 overflow-hidden rounded-card border border-line bg-surface-sunken" style={{ height: 'calc(100vh - 340px)', minHeight: 380 }}>
        <Suspense fallback={<div className="grid h-full place-items-center text-[13px] text-ink-muted">Loading graph…</div>}>
          <ForceGraphView pid={pid} sel={sel} onSelect={setSel} />
        </Suspense>
        <span className="pointer-events-none absolute bottom-2 left-3 font-mono text-[11px] text-ink-muted">pull a node and let go — it bounces back · scroll to zoom</span>
      </div>

      {/* details / governance strip */}
      <div className="mt-3 flex min-h-[58px] flex-wrap items-center justify-between gap-3 rounded-card border border-info/40 bg-info/[0.07] px-4 py-3">
        {picked ? (
          <>
            <div>
              <div className="text-[15px] font-semibold text-ink">{picked.label}</div>
              <div className="text-[12.5px] text-ink-muted">
                connected to{' '}
                {g.edges
                  .filter((e) => e.from === picked.id || e.to === picked.id)
                  .map((e) => byId[e.from === picked.id ? e.to : e.from].label)
                  .join(' · ')}
              </div>
            </div>
            <span className="font-mono text-[12.5px] text-info">
              {picked.table.includes('·') || picked.table.startsWith('external') ? picked.table : `${FQ}.${picked.table}`}
            </span>
          </>
        ) : (
          <>
            <div className="text-[14px] text-ink">
              <span className="font-semibold text-info">Unity Catalog</span> governs every node and edge — the{' '}
              <span className="font-semibold">{g.agent}</span> and the{' '}
              <span className="font-semibold">{pid === 'threadafix' ? 'Supply Chain Agent' : 'Quality Agent'}</span> read the same graph, with the same
              permissions.
            </div>
            <span className="text-[12.5px] text-ink-muted">Hover a node to light up its connections · click for its table</span>
          </>
        )}
      </div>
    </Modal>
  )
}
