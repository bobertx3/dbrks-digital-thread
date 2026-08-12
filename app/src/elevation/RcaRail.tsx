/**
 * The RCA agent reasoning, streamed step by step while the thread above
 * highlights the stages under investigation. When the last step lands, the
 * conclusion card appears: root cause, confidence, evidence count, and the
 * recommended action — which a human still dispositions.
 */
import type { Rca } from '../data/types'

export function RcaRail({ rca, visible, running }: { rca: Rca; visible: number; running: boolean }) {
  const done = visible >= rca.steps.length
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      {/* reasoning stepper */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#f2725e] pulse-dot" />
          <span className="font-mono text-[11px] tracking-[0.14em] text-[#f2725e]">
            RCA AGENT — INVESTIGATING
          </span>
        </div>
        <ol className="space-y-0">
          {rca.steps.slice(0, visible).map((s, i) => {
            const isLast = i === visible - 1
            return (
              <li key={s.n} className="fade-up flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-bold ${
                      s.culprit
                        ? 'border-[#f2725e] bg-[#f2725e] text-[#0a1017]'
                        : 'border-[#284056] bg-[#0b1622] text-[#9db0c2]'
                    }`}
                  >
                    {s.n}
                  </span>
                  {i < rca.steps.length - 1 && <span className="my-1 w-px flex-1 bg-[#1c2b3a]" />}
                </div>
                <div className={`pb-4 ${isLast && running ? 'opacity-100' : ''}`}>
                  <div className={`text-[13px] font-semibold ${s.culprit ? 'text-[#f2725e]' : 'text-[#dbe4ec]'}`}>
                    {s.title}
                    {isLast && running && <span className="ml-2 font-mono text-[11px] text-[#6f899e]">···</span>}
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[#9db0c2]">{s.detail}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      {/* conclusion */}
      {done && (
        <div className="fade-up flex flex-col gap-3 rounded-[10px] border border-[#f2725e]/40 bg-[#f2725e]/[0.06] p-4">
          <div className="font-mono text-[10px] tracking-[0.14em] text-[#f2725e]">PROBABLE ROOT CAUSE</div>
          <p className="text-[13px] leading-snug text-[#dbe4ec]">{rca.root_cause}</p>

          <div className="grid grid-cols-2 gap-3 border-t border-[#f2725e]/20 pt-3">
            <div>
              <div className="font-mono text-[9.5px] tracking-[0.12em] text-[#6f899e]">CONFIDENCE</div>
              <div className="font-mono text-[24px] font-semibold leading-none text-[#4fd1c5]">
                {Math.round(rca.confidence * 100)}%
              </div>
            </div>
            <div>
              <div className="font-mono text-[9.5px] tracking-[0.12em] text-[#6f899e]">EVIDENCE</div>
              <div className="mt-1 text-[12.5px] leading-tight text-[#dbe4ec]">
                {rca.evidence_count} signals
                <br />
                <span className="text-[#6f899e]">across {rca.systems} systems</span>
              </div>
            </div>
          </div>

          <div className="border-t border-[#f2725e]/20 pt-3">
            <div className="font-mono text-[9.5px] tracking-[0.12em] text-[#6f899e]">
              RECOMMENDED ACTION
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#dbe4ec]">{rca.recommended_action}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button className="rounded-[6px] bg-[#f2725e] px-3 py-1.5 font-mono text-[10.5px] font-bold tracking-[0.08em] text-[#0a1017]">
                CREATE WORK ORDER
              </button>
              <button className="rounded-[6px] border border-[#284056] px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] text-[#9db0c2]">
                ROUTE TO QA
              </button>
            </div>
            <p className="mt-2 font-mono text-[10px] leading-relaxed text-[#4a5f73]">
              Agent recommends · a named human dispositions · written to agent_actions
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
