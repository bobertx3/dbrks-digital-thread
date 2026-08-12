/**
 * Lineage — the fourth facet of the thread: which materials, equipment, and lots
 * were involved. Two reads:
 *   1. Material genealogy — resin lot → this lot → downstream (sterilization,
 *      shipment, or nonconformance), with the sibling lots the resin also fed.
 *   2. Equipment blast radius — for each machine this lot ran on, the other lots
 *      it also touched, coloured by their QC state. This is what makes a single
 *      worn cutter or bad resin lot traceable across the whole population.
 */
import type { LotThread } from '../data/types'

function statusCls(status: string): string {
  if (status === 'failed' || status === 'at-risk') return 'border-[#f2725e]/50 text-[#f2725e]'
  if (status === 'hold') return 'border-[#e6ab4b]/55 text-[#e6ab4b]'
  if (status === 'passed' || status === 'released') return 'border-[#4fd1c5]/50 text-[#4fd1c5]'
  return 'border-[#284056] text-[#6f899e]'
}

function Arrow() {
  return <span className="self-center font-mono text-[14px] text-[#2c4459]">→</span>
}

export function LineageView({ thread }: { thread: LotThread }) {
  const l = thread.lineage
  return (
    <div className="fade-up">
      <div className="mb-3 font-mono text-[11px] tracking-[0.14em] text-[#4fd1c5]">
        LINEAGE · <span className="text-[#9db0c2]">materials, equipment &amp; lots involved</span>
      </div>

      {/* Material genealogy */}
      <div className="mb-2 font-mono text-[9.5px] tracking-[0.12em] text-[#4a5f73]">
        MATERIAL GENEALOGY
      </div>
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="min-w-[178px] rounded-[8px] border border-[#1c2b3a] bg-[#0b1622] px-3 py-2.5">
          <div className="font-mono text-[9px] tracking-[0.1em] text-[#4a5f73]">MATERIAL</div>
          <div className="mt-1 font-mono text-[13px] text-[#dbe4ec]">{l.material.resin_lot}</div>
          <div className="text-[11px] text-[#6f899e]">{l.material.supplier}</div>
          {l.material.siblings.length > 0 && (
            <div className="mt-1.5 border-t border-[#132030] pt-1.5 font-mono text-[10px] text-[#6f899e]">
              also fed: {l.material.siblings.join(' · ')}
            </div>
          )}
        </div>

        <Arrow />

        <div className="min-w-[150px] rounded-[8px] border border-[#f2725e]/50 bg-[#f2725e]/[0.06] px-3 py-2.5">
          <div className="font-mono text-[9px] tracking-[0.1em] text-[#4a5f73]">THIS LOT</div>
          <div className="mt-1 font-mono text-[13px] font-semibold text-[#dbe4ec]">{thread.lot_id}</div>
          <div className="text-[11px] text-[#6f899e]">{thread.product}</div>
        </div>

        <Arrow />

        <div className="flex flex-col gap-2">
          {l.downstream.map((d) => (
            <div
              key={d.label + d.id}
              className="min-w-[196px] rounded-[8px] border border-[#1c2b3a] bg-[#0b1622] px-3 py-2"
            >
              <div className="font-mono text-[9px] tracking-[0.1em] text-[#4a5f73]">
                {d.label.toUpperCase()}
              </div>
              <div className="mt-0.5 font-mono text-[12.5px] text-[#dbe4ec]">{d.id}</div>
              <div className="text-[10.5px] text-[#6f899e]">{d.status}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Equipment blast radius */}
      <div className="mb-2 mt-4 font-mono text-[9.5px] tracking-[0.12em] text-[#4a5f73]">
        EQUIPMENT · BLAST RADIUS
      </div>
      <div className="space-y-1.5">
        {l.equipment.map((e) => (
          <div
            key={e.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] border border-[#1c2b3a] bg-[#0b1622] px-3 py-2"
          >
            <span className="w-[152px] shrink-0 font-mono text-[12px] text-[#dbe4ec]">{e.id}</span>
            <span className="w-[96px] shrink-0 font-mono text-[10.5px] text-[#6f899e]">{e.role}</span>
            {e.also_ran.length > 0 ? (
              <span className="flex flex-wrap items-center gap-2 text-[11px] text-[#6f899e]">
                also ran
                {e.also_ran.map((r) => (
                  <span
                    key={r.lot}
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] ${statusCls(r.status)}`}
                  >
                    {r.lot} · {r.status.replace('-', ' ').toUpperCase()}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-[11px] text-[#4a5f73]">no other lots this shift</span>
            )}
          </div>
        ))}
      </div>

      <p className="mt-3 max-w-[95ch] text-[11.5px] leading-snug text-[#6f899e]">
        One resin lot feeds many suture lots, and one machine touches many lots — so a deviation has a
        traceable blast radius. Here the barbing cutter that flagged this lot also ran a held lot, and
        the welder also ran a failed one.
      </p>
    </div>
  )
}
