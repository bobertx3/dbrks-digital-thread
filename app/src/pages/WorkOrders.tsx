/**
 * Work Orders — the agent's write-back surface: rows live in Lakebase Postgres (medtech.work_orders in the
 * medtech-digital-thread project), read and written through the app backend. Falls back to memory without it.
 */
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { LAKEBASE, type WoStatus } from '../medtech/data'
import { useStore } from '../medtech/store'
import { MockBadge, Panel } from '../medtech/ui'

const STATUS: Record<WoStatus, string> = {
  Proposed: 'border-warn-border bg-warn-tint text-warn',
  Approved: 'border-info/30 bg-info/10 text-info',
  'In progress': 'border-[#a855f7]/30 bg-[#a855f7]/10 text-[#c084fc]',
  Done: 'border-good/30 bg-good-tint text-good',
}

export function WorkOrders() {
  const { workOrders: all, advance, approved, go, product, woStore } = useStore()
  const workOrders = all.filter((w) => w.product === product.id)
  const counts = (['Proposed', 'Approved', 'In progress', 'Done'] as WoStatus[]).map((s) => ({
    s,
    n: workOrders.filter((w) => w.status === s).length,
  }))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {counts.map(({ s, n }) => (
          <div key={s} className="rounded-tile border border-line bg-surface px-5 py-4 shadow-sm">
            <div className="lbl">{s}</div>
            <div className="mt-2 text-[28px] font-semibold leading-none text-ink">{n}</div>
          </div>
        ))}
      </div>

      <Panel
        title={
          <span className="flex items-center gap-2">
            Work orders{' '}
            {woStore === 'lakebase' ? (
              <span className="rounded-full border border-good/50 bg-good-tint px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-good">live · Lakebase</span>
            ) : (
              <MockBadge />
            )}
          </span>
        }
        right={
          <span className="font-mono text-[12px] text-ink-muted">
            <Icon name="database" size={13} className="mr-1 inline -translate-y-px" />
            Lakebase · {LAKEBASE}.work_orders
          </span>
        }
      >
        {!approved && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-dashed border-line px-3 py-2 text-[12.5px] text-ink-muted">
            The {product.run.agent} has {product.run.plan.length} work orders drafted for {product.run.insight}, awaiting approval.
            <button type="button" onClick={() => go('agent')} className="shrink-0 font-medium text-accent hover:underline">
              Review on Agent tab →
            </button>
          </div>
        )}
        <div className="overflow-x-auto" data-tour="wo-table">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3 font-medium">WO</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Title</th>
                <th className="py-2 pr-3 font-medium">Owner</th>
                <th className="py-2 pr-3 font-medium">Source</th>
                <th className="py-2 pr-3 font-medium">Created</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {workOrders.map((w) => (
                <tr key={w.wo} className={cx('border-b border-line last:border-0', w.insight === product.run.insight && 'fade-up bg-good-tint/40')}>
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-ink-muted">{w.wo}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3">{w.type}</td>
                  <td className="py-2.5 pr-3 font-medium text-ink">{w.title}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-ink-muted">{w.owner}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    {w.source === 'agent' ? (
                      <span className="inline-flex items-center gap-1 text-info">
                        <Icon name="sparkles" size={13} /> Agent{w.insight ? ` · ${w.insight}` : ''}
                      </span>
                    ) : (
                      <span className="text-ink-muted">Human</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-ink-muted">{w.created}</td>
                  <td className="py-2.5 pr-3">
                    <span className={cx('whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold', STATUS[w.status])}>
                      {w.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {w.status !== 'Done' && (
                      <button
                        type="button"
                        onClick={() => advance(w.wo)}
                        className="whitespace-nowrap rounded-full border border-line px-2.5 py-0.5 text-[11.5px] text-ink hover:bg-surface-sunken"
                      >
                        Advance →
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
