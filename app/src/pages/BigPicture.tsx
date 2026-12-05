/**
 * Big picture — the landing page. Product-neutral: two products, two agents,
 * one governed thread in Unity Catalog. Open findings link into each product.
 */
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { PRODUCTS, STAGES, type ProductId } from '../medtech/data'
import { useStore } from '../medtech/store'
import { openModal } from '../medtech/ui'

const OUTCOME: Record<ProductId, string> = {
  threadafix: 'Smart manufacturing',
  bottova: 'End-to-end supply chain visibility',
}

// What each stage of the thread connects, across every product.
const STAGE_SOURCES: Record<string, string> = {
  supply: 'Suppliers, component lots, recalls (SAP)',
  make: 'Build records, line sensors (MES)',
  move: 'Shipments, freight, service centers',
  use: 'Installed devices, surgery schedules',
  quality: 'Complaints, recalls, field actions',
}

// Why it's fast to build: each Databricks piece replaces a system you'd otherwise stitch in.
const PLATFORM = [
  { name: 'Lakeflow Connect + Zerobus', does: 'SAP and manufacturing execution system (MES) data, plus live line sensors, land straight in Delta tables', instead: 'custom ETL pipelines and a message bus', color: '#4fd1a5' },
  { name: 'Unity Catalog', does: 'One set of permissions and lineage for data, tools and models', instead: 'access control per system', color: '#7aaae6' },
  { name: 'Agent Bricks', does: 'Both agents built on open-source frameworks like LangChain, deployed to Databricks Model Serving', instead: 'standing up your own agent hosting', color: '#eb4a33' },
  { name: 'Unity AI Gateway + MLflow', does: 'Every model and tool call governed and traced', instead: 'a separate LLM proxy and observability', color: '#c084fc' },
  { name: 'Genie', does: 'Plain-English questions, answered in SQL', instead: 'a BI request queue', color: '#f0b652' },
  { name: 'Apps + Lakebase', does: 'This app and its work orders, on the same platform', instead: 'separate hosting and a Postgres to sync', color: '#4cc38a' },
]

export function BigPicture() {
  const { setProduct, go, approvedFor } = useStore()
  const open = PRODUCTS.filter((p) => !approvedFor[p.id as ProductId]).length
  const allDone = open === 0
  const done = PRODUCTS.filter((p) => approvedFor[p.id as ProductId])
  // one product resolved → its own result; both → the combined week
  const RESULT: Record<ProductId, { head: string; value: string; kpis: { l: string; v: string; was?: string; note?: string }[] }> = {
    bottova: {
      head: 'Robot 17 fixed before its first surgery — ',
      value: '$950K protected for $9K.',
      kpis: [
        { l: 'Surgeries cancelled', v: '0', was: '38' },
        { l: 'Replacement motor', v: '2 days', was: '36 days' },
        { l: 'Robots affected', v: '1', note: 'of 31 in service' },
        { l: 'Value protected', v: '$950K', note: 'for $9K' },
      ],
    },
    threadafix: {
      head: 'Line 3 paused before weak sutures shipped — ',
      value: '$3.1M recall avoided for $31K.',
      kpis: [
        { l: 'Weak sutures shipped', v: '0', was: '2,400' },
        { l: 'Time to root cause', v: '12 min', was: 'weeks' },
        { l: 'Scrap avoided', v: '$72K', note: 'next 3 lots' },
        { l: 'Recall cost avoided', v: '$3.1M', note: 'for $31K' },
      ],
    },
  }
  const single = done.length === 1 ? RESULT[done[0].id as ProductId] : null
  const walk = (p: ProductId) => {
    setProduct(p)
    go('overview')
  }

  return (
    <div className="space-y-5">
      <section className="rounded-card border border-line bg-surface px-8 pb-7 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="kicker">Command Center</span>
            <h1 className="mt-3 text-[36px] font-semibold leading-tight tracking-tight text-ink">Digital Thread Command Center</h1>
            <p className="mt-1 text-[15px] text-ink-muted">Every product, every stage, on one governed thread.</p>
          </div>
          {/* live status */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { l: 'Products', v: String(PRODUCTS.length), tone: 'text-ink' },
              { l: 'Agents watching', v: '2', tone: 'text-good', live: true },
              { l: 'Open findings', v: String(open), tone: open ? 'text-accent' : 'text-good' },
              { l: 'Last scan', v: '2 min ago', tone: 'text-ink' },
            ].map((k) => (
              <div key={k.l} className="rounded-tile border border-line bg-surface-sunken px-4 py-2">
                <div className="flex items-center gap-1.5 text-[11.5px] text-ink-muted">
                  {k.live && <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-good" />}
                  {k.l}
                </div>
                <div className={cx('font-mono text-[18px] font-semibold', k.tone)}>{k.v}</div>
              </div>
            ))}
          </div>
        </div>

        {/* the finale: what the two agents delivered, once both plans are approved */}
        <div
          data-tour="home-results"
          className={cx(
            'mt-6 rounded-card border p-5 transition-colors',
            done.length ? 'border-good/50 bg-good-tint' : 'border-2 border-warn/70 bg-warn-tint',
          )}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className={cx('flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.14em]', done.length ? 'text-good' : 'font-semibold text-warn')}>
              {!done.length && <span className="rounded bg-warn px-1.5 py-px text-[11px] font-bold tracking-[0.12em] text-[#1f2e37]">⚠ ALERT</span>}
              {allDone ? 'This week, on one governed thread' : single ? `Resolved on one governed thread${open ? ` · ${open} finding${open === 1 ? '' : 's'} still open` : ''}` : `${open} finding${open === 1 ? '' : 's'} awaiting review`}
            </div>
            {done.length > 0 && <div className="text-[12.5px] text-ink-muted">Two agents · one platform · a person approved every action</div>}
          </div>
          {allDone ? (
            <>
              <div className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-ink">
                Every surgery stays on schedule — <span className="text-good">$4.05M protected for $40K.</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                  { l: 'Weak sutures shipped', v: '0', was: '2,400', note: '' },
                  { l: 'Surgeries cancelled', v: '0', was: '38', note: '' },
                  { l: 'Time to root cause', v: '12 min', was: 'weeks', note: '' },
                  { l: 'Replacement motor', v: '2 days', was: '36 days', note: '' },
                  { l: 'Value protected', v: '$4.05M', note: 'for $40K' },
                ].map((k) => (
                  <div key={k.l} className="rounded-tile border border-good/40 bg-surface px-4 py-3">
                    <div className="text-[12px] text-ink-muted">{k.l}</div>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold leading-none text-good">{k.v}</span>
                      {k.was ? (
                        <span className="text-[12.5px] text-ink-muted line-through decoration-accent/60">{k.was}</span>
                      ) : (
                        <span className="text-[12.5px] text-ink-muted">{k.note}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : single ? (
            <>
              <div className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-ink">
                {single.head}
                <span className="text-good">{single.value}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {single.kpis.map((k) => (
                  <div key={k.l} className="rounded-tile border border-good/40 bg-surface px-4 py-3">
                    <div className="text-[12px] text-ink-muted">{k.l}</div>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold leading-none text-good">{k.v}</span>
                      {k.was ? (
                        <span className="text-[12.5px] text-ink-muted line-through decoration-accent/60">{k.was}</span>
                      ) : (
                        <span className="text-[12.5px] text-ink-muted">{k.note}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-1.5 text-[17px] font-medium text-ink">Each agent has a fix ready. A person reviews and approves it below.</div>
          )}
        </div>

        {/* the big picture: five stages across, one thread per product */}
        <div data-tour="home-products" className="mt-6 rounded-card border border-line bg-surface-sunken p-5">
          <div className="grid grid-cols-[250px_repeat(5,minmax(0,1fr))] gap-x-3">
            <div className="flex items-end pb-2">
              <span className="lbl">One thread, every stage</span>
            </div>
            {STAGES.map((st) => (
              <div key={st.id} className="rounded-tile border border-line bg-surface px-3.5 py-3" style={{ borderTop: `3px solid ${st.color}` }}>
                <div className="text-[12px] font-bold uppercase tracking-[0.08em]" style={{ color: st.color }}>
                  {st.name}
                </div>
                <div className="mt-1 text-[12.5px] leading-snug text-ink-muted">{STAGE_SOURCES[st.id]}</div>
              </div>
            ))}

            {PRODUCTS.map((p) => {
              const pid = p.id as ProductId
              const ok = approvedFor[pid]
              const flagged = p.stages[p.knot]
              return (
                <div key={p.id} className="contents">
                  {/* product */}
                  <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-accent-border bg-accent-tint text-accent">
                      <Icon name={p.id === 'bottova' ? 'activity' : 'git-branch'} size={22} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[19px] font-semibold leading-tight text-ink">{p.name}</div>
                      <div className="truncate text-[12px] text-ink-muted">{OUTCOME[pid]}</div>
                    </div>
                  </div>
                  {/* its thread across the five stages */}
                  <div className="relative col-span-5 mt-4 border-t border-line pt-4">
                    <div className="relative h-[92px]">
                      <div className={cx('absolute inset-x-0 top-[62px] h-[3px] overflow-hidden rounded-full', ok ? 'bg-good/50' : 'thread-pulse bg-accent')}>
                        {!ok && [0, 0.9, 1.8].map((d) => <span key={d} className="flow-x top-[-2.5px] h-2 w-2 rounded-full bg-accent" style={{ animationDelay: `${d}s` }} />)}
                      </div>
                      {p.stages.map((st, i) => {
                        const hit = i === p.knot
                        const left = `${((i + 0.5) / p.stages.length) * 100}%`
                        return (
                          <span key={st.id} className="absolute top-[63.5px] -translate-x-1/2 -translate-y-1/2" style={{ left }}>
                            {hit && !ok && <span className="ping absolute inset-[-10px] rounded-full border-2 border-accent" />}
                            <span
                              className={cx('relative block rounded-full border-[3px] border-surface-sunken', hit ? 'h-5 w-5' : 'h-3.5 w-3.5')}
                              style={{ background: hit ? (ok ? '#4cc38a' : '#eb4a33') : st.color }}
                            />
                          </span>
                        )
                      })}
                      {/* the callout, above the flagged stage */}
                      <span
                        className={cx(
                          'absolute top-0 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-md border px-2 py-1 text-[12.5px] font-semibold shadow-lg',
                          ok ? 'border-good/60 bg-good-tint text-good' : 'border-warn bg-warn text-[#1f2e37]',
                        )}
                        style={{ left: `${Math.min(Math.max(((p.knot + 0.5) / p.stages.length) * 100, 22), 80)}%` }}
                      >
                        <span className={cx('rounded px-1.5 py-px font-mono text-[10.5px] font-bold tracking-[0.12em]', ok ? 'bg-good text-[#1f2e37]' : 'bg-[#1f2e37] text-warn')}>
                          {ok ? '✓ RESOLVED' : `⚠ ${flagged.name.toUpperCase()}`}
                        </span>
                        {ok ? p.resolvedKnotLabel : p.knotLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-[12.5px] text-ink-muted">
                        <Icon name="brain" size={13} /> <span className="font-semibold text-ink">{p.run.agent}</span> {ok ? 'resolved it' : 'found it'}
                      </span>
                      <button
                        type="button"
                        data-tour={`walk-${p.id}`}
                        onClick={() => walk(pid)}
                        className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1.5 text-[13.5px] font-semibold text-white hover:opacity-90"
                      >
                        {ok ? 'View resolution' : 'Review finding'} <Icon name="arrow" size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* shared foundation */}
      <section data-tour="home-foundation" className="rounded-card border border-info/40 bg-info/[0.06] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="lbl">Why it was fast to build</span>
            <h2 className="mt-1 text-[22px] font-semibold tracking-tight text-ink">One platform. Nothing to stitch together.</h2>
            <p className="mt-1 text-[13.5px] text-ink-muted">Both agents, the data and this app share one governed foundation — every piece below is something you didn’t have to integrate.</p>
          </div>
          <button
            type="button"
            data-tour="open-graph"
            onClick={() => openModal('graph')}
            className="inline-flex items-center gap-2 rounded-full border border-info/50 px-4 py-1.5 text-[13.5px] font-semibold text-info hover:bg-info/10"
          >
            <Icon name="git-branch" size={14} /> View knowledge graph
          </button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {PLATFORM.map((f) => (
            <div key={f.name} className="flex flex-col rounded-tile border border-line bg-surface px-4 py-3">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted">Databricks</div>
              <div className="mt-0.5 text-[16px] font-semibold leading-tight" style={{ color: f.color }}>
                {f.name}
              </div>
              <div className="mt-1 flex-1 text-[13px] leading-snug text-ink">{f.does}</div>
              <div className="mt-2 border-t border-line pt-2 text-[12px] text-ink-muted">
                instead of <span className="line-through decoration-accent/60">{f.instead}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
