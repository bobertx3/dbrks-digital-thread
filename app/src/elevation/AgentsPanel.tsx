/**
 * Agents panel — the proactive half of the thread. Four agents run on their own
 * and stream findings into the activity feed. Selecting a lot scopes them;
 * hitting RUN opens a scoped run whose result is appended to the feed.
 *
 * Every message is a recommendation or a draft for a human to disposition — the
 * agents never release, hold, or reject a lot on their own.
 */
import { useState } from 'react'
import type { Agent, AgentEvent, ThreadLot } from '../data/types'
import { AGENT_KIND, AGENT_KIND_BAR, pfailText } from './palette'

/** Off-the-line lots can't be pre-checked; the pre-check agent shows N/A. */
const OFF_LINE = new Set(['failed', 'released', 'hold', 'awaiting-qc'])

function scopedMessage(agent: Agent, lot: ThreadLot | null): string {
  switch (agent.kind) {
    case 'PRE-CHECK':
      return lot
        ? `${lot.lot_id} pre-run assessment complete — predicted P(fail) ${pfailText(lot.pfail)}. Recommends weld dwell ≤ 45 min, inside the validated range; no change control.`
        : 'Pre-run assessment queued for the next lot entering the line.'
    case 'RCA':
      return lot
        ? `${lot.lot_id} — SHAP attributes the ${pfailText(lot.pfail)} risk to low resin IV (CMA) and cutter wear (CPP). Draft deviation ready for QA review.`
        : 'Swept lots with a QC result — no new nonconformances since 14:44. Nothing to draft.'
    case 'SUPPLY CHAIN':
      return 'Swept 42 resin lots against the narrowed IV window; 3 flagged for re-test. Buyer notified, PO-88219 drafted.'
    case 'COMMISSIONING':
      return 'Scanned the plant mesh — no new OTLP devices since 14:19. TENSILE-07 still pending activation as a Zerobus producer.'
    default:
      return 'Scoped run complete.'
  }
}

function AgentRow({
  agent,
  lot,
  running,
  onRun,
}: {
  agent: Agent
  lot: ThreadLot | null
  running: boolean
  onRun: () => void
}) {
  const na = agent.kind === 'PRE-CHECK' && lot != null && OFF_LINE.has(lot.qc)
  return (
    <div className="flex items-center gap-3 rounded-[8px] border border-[#1c2b3a] bg-[#0b1622] px-3 py-2.5">
      <span className={`h-8 w-1 shrink-0 rounded-full ${AGENT_KIND_BAR[agent.kind] ?? 'bg-[#4fd1c5]'}`} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold text-[#dbe4ec]">{agent.name}</div>
        <div className="truncate font-mono text-[10.5px] text-[#6f899e]">
          {na ? 'Lot already off the line' : agent.scope} · ran {agent.ran_at}
        </div>
      </div>
      {na ? (
        <span className="shrink-0 rounded-[6px] border border-[#1c2b3a] px-3 py-1.5 font-mono text-[10.5px] tracking-[0.1em] text-[#3a4b5c]">
          N/A
        </span>
      ) : (
        <button
          type="button"
          onClick={onRun}
          disabled={running}
          className="shrink-0 rounded-[6px] bg-[#f2725e] px-3.5 py-1.5 font-mono text-[10.5px] font-bold tracking-[0.1em] text-[#0a1017] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {running ? '···' : 'RUN'}
        </button>
      )}
    </div>
  )
}

export function AgentsPanel({
  agents,
  activity,
  footer,
  mode,
  selectedLot,
  clock,
  onRunRca,
}: {
  agents: Agent[]
  activity: AgentEvent[]
  footer: string
  mode: string
  selectedLot: ThreadLot | null
  clock: string
  /** Fired when the RCA agent runs, so the thread panel can animate. */
  onRunRca?: () => void
}) {
  const [events, setEvents] = useState<AgentEvent[]>(activity)
  const [running, setRunning] = useState<string | null>(null)

  const run = (agent: Agent) => {
    if (agent.id === 'rca') onRunRca?.()
    setRunning(agent.id)
    window.setTimeout(() => {
      setEvents((prev) => [
        { time: clock.slice(0, 8), kind: agent.kind, text: scopedMessage(agent, selectedLot) },
        ...prev,
      ])
      setRunning(null)
    }, 1300)
  }

  return (
    <div className="flex flex-col rounded-[10px] border border-[#1c2b3a] bg-[#0e1a26]">
      <div className="flex items-center justify-between gap-2 border-b border-[#1c2b3a] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#4a5f73]">③ RCA &amp; AGENTS</span>
          <span className="text-[15px] font-semibold text-[#dbe4ec]">Agents</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4fd1c5] pulse-dot" />
            <span className="font-mono text-[10px] tracking-[0.14em] text-[#4fd1c5]">{mode}</span>
          </span>
        </div>
        {selectedLot && (
          <span className="font-mono text-[10.5px] tracking-[0.1em] text-[#6f899e]">
            {selectedLot.lot_id} · {selectedLot.qc.replace('-', ' ').toUpperCase()}
          </span>
        )}
      </div>

      <div className="grid gap-x-6 gap-y-3 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* agents */}
        <div className="space-y-2">
          {agents.map((a) => (
            <AgentRow
              key={a.id}
              agent={a}
              lot={selectedLot}
              running={running === a.id}
              onRun={() => run(a)}
            />
          ))}
          <p className="pt-1 text-[11.5px] leading-snug text-[#6f899e]">{footer}</p>
        </div>

        {/* activity feed */}
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.12em] text-[#4a5f73]">
              AGENT ACTIVITY · ALL LOTS
            </span>
            <span className="font-mono text-[10px] tracking-[0.12em] text-[#4fd1c5]">
              {events.length} EVENTS · LIVE
            </span>
          </div>
          <div className="thin-scroll mt-2 max-h-[210px] space-y-2.5 overflow-y-auto pr-1">
            {events.map((e, i) => (
              <div key={`${e.time}-${i}`} className="fade-up flex gap-2.5">
                <span className={`mt-1 h-3 w-0.5 shrink-0 rounded-full ${AGENT_KIND_BAR[e.kind] ?? 'bg-[#4fd1c5]'}`} />
                <div className="min-w-0">
                  <span className="font-mono text-[10.5px] text-[#6f899e]">{e.time}</span>{' '}
                  <span className={`font-mono text-[10.5px] tracking-[0.08em] ${AGENT_KIND[e.kind] ?? 'text-[#4fd1c5]'}`}>
                    {e.kind}
                  </span>
                  <p className="text-[12px] leading-snug text-[#9db0c2]">{e.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
