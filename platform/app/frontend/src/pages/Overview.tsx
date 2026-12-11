/**
 * Overview — the Digital Thread big picture, one product at a time.
 *
 * The thread line ties five stages together (raw material → post-market); the
 * knot marks today's critical finding. Click any stage and the panel below
 * tells its story: why it matters, the numbers, what the agent found, and what
 * it did. Unity Catalog + Unity AI Gateway sit underneath as the foundation.
 */
import { useEffect, useState } from 'react'
import { ThreadLine, nodeStyle } from '../medtech/ThreadLine'
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { FQ, type StageId } from '../medtech/data'
import { LineTwin } from '../medtech/LineTwin'
import { RobotTwin } from '../medtech/RobotTwin'
import { BottovaNetwork } from './BottovaNetwork'
import { Network } from './Network'
import { useStore } from '../medtech/store'
import { Panel, SEV, SevBadge, openModal } from '../medtech/ui'

const TH = 120
/** short stage names for the thread points */
const SHORT: Record<string, string> = { supply: 'Supply', make: 'Make', move: 'Move', use: 'Use', quality: 'Quality' }

const FACT_TONE = { bad: 'text-accent', warn: 'text-warn', good: 'text-good' }

export function Overview() {
  const { go, watchRun, focusLot, approved, ran, product } = useStore()
  // open on the stage where the agent found the problem (Quality for Bottava, Make for Threadafix)
  const flaggedStage = product.stages[product.knot].id
  const [sel, setSel] = useState<StageId>(flaggedStage)
  useEffect(() => setSel(flaggedStage), [flaggedStage])
  // other pages can open a stage, e.g. the Agent tab's "See it on the map" → Move
  useEffect(() => {
    const on = (e: Event) => setSel((e as CustomEvent<typeof sel>).detail)
    window.addEventListener('open-stage', on)
    return () => window.removeEventListener('open-stage', on)
  }, [])
  // follow one lot (or robot) along the thread — the flagged one by default
  const units = product.units
  const [unitIdx, setUnitIdx] = useState(0)
  useEffect(() => {
    const i = units.findIndex((u) => u.lot === focusLot)
    setUnitIdx(i >= 0 ? i : 0)
  }, [focusLot, units])
  const unit = units[unitIdx] ?? units[0]
  const flagged = unitIdx === 0
  const record = unit.stops.find((st) => st.stage === sel)

  const stages = product.stages
  const idx = stages.findIndex((s) => s.id === sel)
  const stage = stages[idx]
  const story = product.stories[sel]
  const why = product.why[sel]
  const resolved = approved && !!why.resolved
  const sev = resolved ? 'ok' : story.severity
  // Make opens the product's digital twin (suture line or robot assembly) instead of the number tiles.
  const showMap = sel === 'move'
  // the twin (Make) and the map (Distribution) tell the story, so they replace the fact tiles
  const showTwin = sel === 'make' || showMap

  return (
    <div className="space-y-5">
      <Panel className="px-7 pt-5">
        <div key={product.id} className="fade-up flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-[14px] border border-accent-border bg-accent-tint text-accent">
              <Icon name={product.id === 'bottova' ? 'activity' : 'git-branch'} size={28} />
            </span>
            <div className="min-w-0">
              <span className="font-mono text-[11.5px] tracking-wide text-accent">The Digital Thread</span>
              <h1 className="text-[40px] font-semibold leading-[1.05] tracking-tight text-ink">{product.name}</h1>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="lbl">{product.id === 'bottova' ? 'Follow a robot' : 'Follow a lot'}</span>
              <div role="radiogroup" className="flex rounded-full border border-line bg-surface-sunken p-0.5">
                {units.map((u, i) => (
                  <button
                    key={u.lot}
                    type="button"
                    role="radio"
                    aria-checked={i === unitIdx}
                    onClick={() => setUnitIdx(i)}
                    className={cx(
                      'flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold transition-colors',
                      i === unitIdx ? 'bg-surface text-ink shadow' : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    <span className={cx('h-1.5 w-1.5 rounded-full', u.tone === 'good' ? 'bg-good' : approved ? 'bg-good' : 'bg-accent')} />
                    <span className="font-mono">{u.lot}</span>
                    <span className="font-normal text-ink-muted">· {u.tone === 'good' ? 'healthy' : approved ? 'resolved' : u.badge.toLowerCase()}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11.5px] text-ink-muted">
                <Icon name="database" size={12} className="mr-1 inline -translate-y-px" />
                {FQ}
              </span>
              <button
                type="button"
                onClick={() => openModal('graph')}
                className="inline-flex items-center gap-1.5 rounded-full border border-info/50 px-3 py-1 text-[12.5px] font-semibold text-info hover:bg-info/10"
              >
                <Icon name="git-branch" size={13} /> View knowledge graph
              </button>
            </div>
          </div>
        </div>
        <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-ink-muted">
          {product.tagline} <span className="text-ink">Click any stage to see what the agents found.</span>
        </p>

        <div data-tour="thread-zone" className="pt-9">
        <div className="mt-2" data-tour="thread">
          <ThreadLine key={`${product.id}-${unit.lot}`} n={stages.length} knot={flagged ? product.knot : null} height={TH} knotTone={approved ? 'good' : 'bad'}>
            {stages.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSel(s.id)}
                aria-label={`${s.verb} · ${s.name}`}
                style={{ ...nodeStyle(i, stages.length, TH), background: s.color }}
                className={cx(
                  'absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface transition-transform hover:scale-150',
                  sel === s.id && 'scale-150 ring-2 ring-ink',
                )}
              />
            ))}
            {/* stage name under each point */}
            {stages.map((s, i) => (
              <span
                key={`lbl-${s.id}`}
                style={{ ...nodeStyle(i, stages.length, TH), color: s.color }}
                className={cx(
                  'pointer-events-none absolute -translate-x-1/2 translate-y-[14px] whitespace-nowrap font-mono text-[11.5px] uppercase tracking-[0.12em]',
                  sel === s.id ? 'font-bold' : 'opacity-80',
                )}
              >
                {SHORT[s.id] ?? s.name}
              </span>
            ))}
            {flagged && (
            <span
              style={nodeStyle(product.knot, stages.length, TH)}
              className={cx(
                'pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-[calc(100%+96px)] items-center gap-2 whitespace-nowrap rounded-md border px-2 py-1 text-[12.5px] font-semibold shadow-lg',
                approved ? 'border-good/60 bg-good-tint text-good' : 'border-warn bg-warn text-[#1f2e37]',
              )}
            >
              <span
                className={cx(
                  'rounded px-1.5 py-px font-mono text-[10.5px] font-bold tracking-[0.12em]',
                  approved ? 'bg-good text-[#1f2e37]' : 'bg-[#1f2e37] text-warn',
                )}
              >
                {approved ? '✓ RESOLVED' : '⚠ ALERT'}
              </span>
              {approved && product.resolvedKnotLabel ? product.resolvedKnotLabel : product.knotLabel}
            </span>
            )}
          </ThreadLine>
        </div>

        {/* stage cards — clickable */}
        <div className="-mt-2 grid grid-cols-5 gap-3">
          {stages.map((s) => {
            const active = s.id === sel
            const r = approved && !!product.why[s.id].resolved
            return (
              <button
                key={s.id}
                type="button"
                data-tour={`stage-${s.id}`}
                onClick={() => setSel(s.id)}
                className={cx(
                  'flex min-w-0 flex-col rounded-[14px] border p-4 text-left transition-all',
                  active ? 'bg-surface shadow-lg -translate-y-1' : 'border-line bg-surface-sunken opacity-75 hover:opacity-100',
                )}
                style={{ borderTop: `3px solid ${s.color}`, borderColor: active ? s.color : undefined }}
              >
                <div className="text-[12px] font-bold uppercase tracking-[0.08em]" style={{ color: s.color }}>
                  {s.verb} · {s.name}
                </div>
                <div className="mt-3 w-full space-y-2">
                  {s.datasets.map((d) => (
                    <div
                      key={d.label}
                      title={`${FQ}.${d.table}`}
                      className="flex items-baseline justify-between gap-2 rounded-full border border-line bg-surface-sunken px-3.5 py-2"
                    >
                      <span className="truncate text-[14px] font-medium text-ink">{d.label}</span>
                      <span className="text-[15px] font-semibold tabular-nums" style={{ color: s.color }}>
                        {d.count}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex-1" />
                {s.signal && (
                  <div
                    className={cx(
                      'mt-3 flex w-full items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11.5px] font-medium',
                      SEV[r ? 'ok' : s.signal.severity].cls,
                    )}
                  >
                    <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', SEV[r ? 'ok' : s.signal.severity].dot, !r && s.signal.severity === 'critical' && 'pulse-dot')} />
                    <span className="truncate">{r ? `Resolved · ${s.signal.text}` : s.signal.text}</span>
                  </div>
                )}
              </button>
            )
          })}
        </div>
        </div>

        {/* the selected stage's story — caret points at its card */}
        <div className="relative mt-4">
          <span
            className="absolute -top-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-l border-t bg-surface transition-[left] duration-300"
            style={{ left: `${((idx + 0.5) / stages.length) * 100}%`, borderColor: stage.color }}
          />
          <section key={`${product.id}-${sel}`} className="fade-up rounded-card border bg-surface p-6" style={{ borderColor: stage.color }}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-bold uppercase tracking-[0.1em]" style={{ color: stage.color }}>
                {stage.verb} · {stage.name}
              </span>
              {resolved ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-good/30 bg-good-tint px-2 py-0.5 text-[11px] font-semibold text-good">
                  <Icon name="check" size={11} /> Resolved
                </span>
              ) : (
                <SevBadge s={sev} />
              )}
            </div>
            <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-ink">
              {resolved && story.resolvedHeadline ? story.resolvedHeadline : story.headline}
            </h2>

            {/* WHY IT MATTERS — the line to remember */}
            <div
              data-tour="why"
              className={cx(
                'mt-4 rounded-[12px] border-l-[5px] px-5 py-4',
                resolved ? 'border-good bg-good-tint' : 'border-accent bg-accent-tint',
              )}
            >
              <div className={cx('font-mono text-[12px] font-medium uppercase tracking-[0.14em]', resolved ? 'text-good' : 'text-accent')}>
                Why it matters
              </div>
              <p className="mt-1.5 text-[21px] font-medium leading-snug text-ink">{resolved ? why.resolved : why.now}</p>
            </div>

            {showMap && (
              <div className="mt-4" data-tour="move-map">
                {product.id === 'bottova' ? <BottovaNetwork embedded /> : <Network embedded />}
              </div>
            )}

            {sel === 'make' && (
              <>
                {/* the twin */}
                <div className="mt-4" data-tour="make-twin">
                  {product.id === 'bottova' ? <RobotTwin /> : <LineTwin />}
                </div>
              </>
            )}

            <div className={cx('mt-5 grid gap-6', !showTwin && 'lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]')}>
              {/* the numbers (hidden when the twin tells the story) */}
              <div className={cx('grid grid-cols-2 gap-3 self-start', showTwin && 'hidden')}>
                {story.facts.map((f) => (
                  <div key={f.label} className="rounded-tile border border-line bg-surface-sunken px-4 py-3">
                    <div className="text-[11.5px] text-ink-muted">{f.label}</div>
                    <div className={cx('mt-1 text-[20px] font-semibold leading-tight', f.tone ? FACT_TONE[f.tone] : 'text-ink')}>
                      {f.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* what the agent found / did */}
              <div className={cx(showTwin ? 'grid gap-6 lg:grid-cols-[1fr_1fr_auto] lg:items-start' : 'space-y-4')}>
                {ran ? (
                <>
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11.5px] tracking-wide text-info">
                    <Icon name="sparkles" size={14} /> What the agent found · {story.foundBy}
                  </div>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink">{story.found}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {story.tools.map((t) => (
                      <span key={t} className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className={cx('flex items-center gap-2 font-mono text-[11.5px] tracking-wide', resolved ? 'text-good' : 'text-warn')}>
                    <Icon name={resolved ? 'check' : 'wrench'} size={14} /> {resolved ? 'What it did' : 'What it recommends'}
                  </div>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink">
                    {resolved && story.resolvedAction ? story.resolvedAction : story.action}
                  </p>
                  <div className="mt-1.5 font-mono text-[11.5px] text-ink-muted">Work order · {story.wo.join(' · ')}</div>
                </div>
                </>
                ) : (
                  <div data-tour="run-callout" className="rounded-tile border border-dashed border-info/50 bg-info/[0.05] px-4 py-3">
                    <div className="flex items-center gap-2 font-mono text-[11.5px] tracking-wide text-info">
                      <Icon name="sparkles" size={14} /> {story.foundBy}
                    </div>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink">Run the agent to see what it finds and what it recommends.</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {story.links.map((l, i) => (
                      <button
                        key={l.label}
                        type="button"
                        onClick={() => {
                          if (l.stage) {
                            // the map lives in the Distribution stage on this page
                            setSel(l.stage)
                            return document.querySelector('[data-tour="thread"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                          }
                          if (!l.lot) return l.tab === 'agent' ? watchRun() : go(l.tab)
                          // already on the Overview: switch the thread to that lot and scroll up to it
                          setUnitIdx(Math.max(0, units.findIndex((u) => u.lot === l.lot)))
                          document.querySelector('[data-tour="thread"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                        }}
                        className={cx(
                          'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-90',
                          i === 0 ? 'bg-accent text-white' : 'border border-line font-medium text-ink',
                        )}
                      >
                        {l.label} <Icon name="arrow" size={13} />
                      </button>
                    ))}
                </div>
              </div>
            </div>

            {/* where this stage's data lives */}
            {record && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-3 font-mono text-[11.5px] text-ink-muted">
                <Icon name="database" size={12} /> {FQ}.{record.table}
              </div>
            )}
          </section>
        </div>

      </Panel>

    </div>
  )
}
