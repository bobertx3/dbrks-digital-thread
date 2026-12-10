/**
 * Agent — one end-to-end proactive run per product: the Quality Agent (sutures)
 * or the Supply Chain Agent (robots). Both share the same Unity Catalog data.
 *
 *   Detect → Trace → Assess → Decide → a person approves → Act → Outcome
 *
 * LIVE: "Watch the agent work" streams the real agent (Model Serving) through the app backend; each tool
 * call and the answer render as they arrive. If the backend can't be reached (e.g. `npm run dev` with no
 * backend), it falls back to the scripted replay from the product's Scenario (medtech/data.ts).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { AGENT_INFO, STAGES, type AgentInfo, type AgentStep, type StepOut, type Tone3 } from '../medtech/data'
import { parseToolOutput, saveDecision, streamAgent, type HistoryItem, type LiveCall, type LiveEvent } from '../medtech/live'
import { ConversationPane, ConversationRail, ConversationSidebar } from './Conversations'
import { useStore } from '../medtech/store'
import { MockBadge, Panel, TOOL_LABEL, ToolPill } from '../medtech/ui'

type Phase = 'idle' | 'running' | 'review' | 'executing' | 'done'

const TONE_TXT: Record<Tone3, string> = { bad: 'text-accent', warn: 'text-warn', good: 'text-good' }
const TONE_ROW: Record<Tone3, string> = { bad: 'bg-accent-tint/50', warn: 'bg-warn-tint/50', good: 'bg-good-tint/40' }

// ── Tool-output renderers ────────────────────────────────────────────────────
function Out({ out }: { out: StepOut }): ReactNode {
  switch (out.kind) {
    case 'news':
      return (
        <div className="space-y-2">
          {out.items.map((n, i) => (
            <div key={n.headline} className={cx('rounded-lg border px-3 py-2.5', i === 0 ? 'border-accent-border bg-accent-tint/60' : 'border-line', n.relevance < 0.5 && 'opacity-55')}>
              <div className="flex items-center justify-between gap-3 text-[11px] text-ink-muted">
                <span>
                  {n.source} · {n.time}
                </span>
                <span className="flex items-center gap-1.5 font-mono">
                  relevance
                  <span className="inline-block h-1.5 w-14 overflow-hidden rounded-full bg-line">
                    <span className={cx('block h-full', n.relevance > 0.8 ? 'bg-accent' : 'bg-ink-muted')} style={{ width: `${n.relevance * 100}%` }} />
                  </span>
                  {n.relevance.toFixed(2)}
                </span>
              </div>
              <div className="mt-1 text-[13.5px] font-semibold text-ink">{n.headline}</div>
              <div className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">{n.snippet}</div>
            </div>
          ))}
        </div>
      )
    case 'lineage':
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {out.nodes.map((n, i) => {
            const s = STAGES.find((x) => x.id === n.stage)!
            return (
              <div key={n.node} className="flex items-center gap-1.5">
                <div className="rounded-lg border bg-surface px-3 py-2" style={{ borderColor: `${s.color}66`, borderTop: `3px solid ${s.color}` }}>
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: s.color }}>
                    {s.verb}
                  </div>
                  <div className="text-[12.5px] font-semibold text-ink">{n.node}</div>
                  <div className="text-[11px] text-ink-muted">{n.meta}</div>
                </div>
                {i < out.nodes.length - 1 && <Icon name="arrow" size={15} className="text-ink-muted" />}
              </div>
            )
          })}
        </div>
      )
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-ink-muted">
                {out.columns.map((c) => (
                  <th key={c} className="py-1.5 pr-3 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {out.rows.map((r) => (
                <tr key={r.cells.join('|')} className={cx('border-b border-line last:border-0', r.tone && TONE_ROW[r.tone])}>
                  {r.cells.map((c, i) => (
                    <td key={i} className={cx('py-2 pr-3', i === 0 ? 'font-medium text-ink' : 'text-ink', i === r.cells.length - 1 && r.tone && `font-semibold ${TONE_TXT[r.tone]}`)}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {out.note && <div className="mt-2 font-mono text-[11px] text-ink-muted">{out.note}</div>}
        </div>
      )
    case 'stations':
      return (
        <div className="grid gap-2 sm:grid-cols-3">
          {out.stations.map((s) => {
            const c = { alarm: '#eb4a33', watch: '#f0b652', running: '#4cc38a' }[s.status]
            return (
              <div key={s.name} className="rounded-lg border bg-surface-sunken px-3 py-2" style={{ borderColor: `${c}88` }}>
                <div className="text-[11.5px] text-ink-muted">{s.name}</div>
                <div className="mt-0.5 font-mono text-[18px] font-semibold" style={{ color: c }}>
                  {s.value}
                </div>
                <div className="text-[11px] text-ink-muted">spec {s.spec}</div>
              </div>
            )
          })}
        </div>
      )
    case 'demand':
      return (
        <div className="space-y-3">
          {out.rows.map((h) => (
            <div key={h.name} className="grid items-center gap-3 sm:grid-cols-[220px_minmax(0,1fr)_120px]">
              <div>
                <div className="text-[13px] font-medium text-ink">{h.name}</div>
                <div className="text-[11px] text-ink-muted">{h.sub}</div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                  <span className="w-[92px] shrink-0">Hospital sees</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full bg-ink-muted/60" style={{ width: `${(h.system / 10) * 100}%` }} />
                  </span>
                  <span className="w-10 text-right font-mono">{h.system.toFixed(1)}d</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-accent">
                  <span className="w-[92px] shrink-0">Thread-sensed</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full bg-accent" style={{ width: `${(h.sensed / 10) * 100}%` }} />
                  </span>
                  <span className="w-10 text-right font-mono font-semibold">{h.sensed.toFixed(1)}d</span>
                </div>
              </div>
              <div className="text-right font-mono text-[12px] text-accent">−{(h.system - h.sensed).toFixed(1)} days hidden</div>
            </div>
          ))}
          {out.chart && (
            <div className="rounded-md border border-line bg-surface-sunken px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-muted">
                <span>{out.chart.label}</span>
                <span className="font-mono">{out.chart.source}</span>
              </div>
              <div className="flex items-end gap-2">
                {out.chart.bars.map((c, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1">
                    <div className="w-full rounded-t bg-accent/80" style={{ height: `${c * 10}px` }} />
                    <span className="text-[10.5px] text-ink-muted">{i === 0 ? 'Tomorrow' : `+${i + 1} days`}</span>
                  </div>
                ))}
                <div className="flex flex-1 flex-col items-center gap-1 opacity-70">
                  <div className="w-full rounded-t border border-dashed border-ink-muted" style={{ height: '12px' }} />
                  <span className="text-[10.5px] text-ink-muted">typical</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )
    case 'weather':
      return (
        <div>
          <div className="mb-2.5 flex items-center gap-2 rounded-md border border-accent-border bg-accent-tint px-3 py-2 text-[12.5px] font-medium text-accent">
            <Icon name="alert" size={15} /> {out.city} — {out.alert}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {out.days.map((d) => (
              <div key={d.day} className={cx('rounded-lg border px-1 py-2 text-center', d.alert ? 'border-accent-border bg-accent-tint/70' : 'border-line')}>
                <div className="text-[11px] text-ink-muted">{d.day}</div>
                <div className="my-0.5 text-[20px]">{d.icon}</div>
                <div className="text-[12px] font-semibold tabular-nums text-ink">
                  {d.hi}° <span className="font-normal text-ink-muted">{d.lo}°</span>
                </div>
                <div className={cx('mt-0.5 truncate text-[10.5px]', d.alert ? 'font-medium text-accent' : 'text-ink-muted')}>{d.cond}</div>
              </div>
            ))}
          </div>
          <div className="mt-1.5 text-right font-mono text-[10px] text-ink-muted">source: Open-Meteo forecast API</div>
        </div>
      )
    case 'lanes': {
      const max = Math.max(...out.lanes.map((l) => l.days))
      const C = { avoided: '#eb4a33', delayed: '#f0b652', clear: '#4cc38a' }
      const L = { avoided: 'Avoided', delayed: 'Delayed', clear: 'Clear' }
      return (
        <div className="space-y-2.5">
          {out.lanes.map((l) => (
            <div key={l.name} className="grid items-center gap-3 sm:grid-cols-[260px_minmax(0,1fr)_90px]">
              <div>
                <div className="text-[13px] font-medium text-ink">{l.name}</div>
                <div className="text-[11px] text-ink-muted">{l.note}</div>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-line">
                <span
                  className={cx('block h-full', l.status === 'avoided' && 'opacity-40')}
                  style={{ width: `${(l.days / max) * 100}%`, background: C[l.status], backgroundImage: l.status === 'avoided' ? 'repeating-linear-gradient(45deg, transparent 0 4px, rgba(0,0,0,.35) 4px 8px)' : undefined }}
                />
              </div>
              <div className="text-right">
                <div className="font-mono text-[13px] font-semibold" style={{ color: C[l.status] }}>
                  {l.days} days
                </div>
                <div className="text-[10.5px] uppercase tracking-wide" style={{ color: C[l.status] }}>
                  {L[l.status]}
                </div>
              </div>
            </div>
          ))}
        </div>
      )
    }
    case 'options':
      return (
        <div className="grid gap-2.5 md:grid-cols-3">
          {out.options.map((o) => (
            <div key={o.id} className={cx('relative rounded-lg border p-3', o.recommended ? 'border-good/50 bg-good-tint ring-1 ring-good/30' : 'border-line')}>
              {o.recommended && (
                <span className="absolute -top-2 right-2 rounded-full bg-good px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Recommended</span>
              )}
              <div className="text-[13px] font-semibold text-ink">
                {o.id}. {o.name}
              </div>
              <div className="mt-1 min-h-[40px] text-[11.5px] leading-relaxed text-ink-muted">{o.detail}</div>
              <div className="mt-2 grid grid-cols-3 gap-1 border-t border-line pt-2 text-center">
                {o.stats.map((st) => (
                  <div key={st.label}>
                    <div className="text-[10px] uppercase text-ink-muted">{st.label}</div>
                    <div className={cx('text-[13px] font-semibold tabular-nums', st.tone ? TONE_TXT[st.tone] : 'text-ink')}>{st.value}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )
    case 'plan':
      return (
        <div className="space-y-1.5">
          {out.actions.map((p) => (
            <div key={p.wo} className="flex items-start gap-3 rounded-lg border border-line px-3 py-2">
              <span className="mt-0.5 font-mono text-[11px] text-ink-muted">{p.wo}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium text-ink">{p.title}</div>
                <div className="text-[11px] text-ink-muted">
                  {p.type} · {p.owner} · due {p.target} · {p.system}
                </div>
              </div>
            </div>
          ))}
        </div>
      )
  }
}

const PHASE_COLOR: Record<AgentStep['phase'], string> = {
  Detect: '#eb4a33',
  Trace: '#7aaae6',
  Assess: '#f0b652',
  Decide: '#4fd1a5',
}

function StepCard({ step, n }: { step: AgentStep; n: number }) {
  const [showArgs, setShowArgs] = useState(false)
  return (
    <div className="fade-up relative pl-10">
      <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: PHASE_COLOR[step.phase] }}>
        {n}
      </span>
      <div className="rounded-card border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: PHASE_COLOR[step.phase] }}>
            {step.phase}
          </span>
          <span className="text-[13px] font-semibold text-ink">{step.agent}</span>
          <span className="text-ink-muted">→</span>
          <ToolPill type={step.toolType} name={step.tool} />
          <span className="text-[11px] text-ink-muted">{TOOL_LABEL[step.toolType]}</span>
          <button type="button" onClick={() => setShowArgs((s) => !s)} className="ml-auto font-mono text-[10.5px] text-ink-muted hover:text-ink">
            {showArgs ? '▾ args' : '▸ args'} · {(step.ms / 1000).toFixed(1)}s
          </button>
        </div>
        {showArgs && (
          <pre className="mt-2 overflow-x-auto rounded-md bg-surface-sunken px-3 py-2 font-mono text-[11px] text-ink-muted">{JSON.stringify(step.args, null, 2)}</pre>
        )}
        <p className="mt-2 text-[12.5px] italic text-ink-muted">“{step.thought}”</p>
        <div className="mt-3">
          <Out out={step.out} />
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-md bg-surface-sunken px-3 py-2 text-[12.5px] font-medium text-ink">
          <Icon name="sparkles" size={14} className="mt-0.5 shrink-0 text-info" />
          {step.finding}
        </div>
      </div>
    </div>
  )
}

// ── Live run ─────────────────────────────────────────────────────────────────
const UC_FNS = new Set(['recall_briefing', 'lot_briefing', 'get_surgeries', 'get_spare_inventory', 'check_line_spec', 'plant_sensors', 'trace_lineage', 'get_open_quality_events'])
const liveType = (name: string): AgentStep['toolType'] => (UC_FNS.has(name) ? 'uc-function' : name === 'web_search' ? 'mcp' : 'custom-tool')

function LiveOutput({ out }: { out: string }) {
  const p = parseToolOutput(out)
  if ('columns' in p)
    return (
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-line bg-surface-sunken">
              {p.columns.map((c) => (
                <th key={c} className="whitespace-nowrap px-3 py-1.5 text-left font-mono text-[10.5px] font-medium text-ink-muted">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r, i) => (
              <tr key={i} className={cx('border-b border-line last:border-0', /OUT OF SPEC|Recalled|Affected/.test(r.join(' ')) && 'bg-accent-tint/40')}>
                {r.map((c, j) => (
                  <td key={j} className="px-3 py-1.5 align-top text-ink">{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  return <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-surface-sunken px-3 py-2 font-mono text-[11px] leading-relaxed text-ink-muted">{p.text}</pre>
}

function LiveStepCard({ call, agent, n }: { call: LiveCall; agent: string; n: number }) {
  const type = liveType(call.name)
  const [toggled, setOpen] = useState<boolean | null>(null)
  // tables (UC function results) open by default; text and JSON stay collapsed
  const open = toggled ?? (call.output != null && 'columns' in parseToolOutput(call.output))
  return (
    <div className="fade-up relative pl-10">
      <span className={cx('absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold text-white', call.output == null ? 'bg-info' : 'bg-good')}>
        {call.output == null ? <span className="pulse-dot h-2 w-2 rounded-full bg-white" /> : n}
      </span>
      <div className="rounded-card border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-ink">{agent}</span>
          <span className="text-ink-muted">→</span>
          <ToolPill type={type} name={call.name} />
          <span className="text-[11px] text-ink-muted">{TOOL_LABEL[type]}</span>
          <span className="font-mono text-[10.5px] text-ink-muted">{Object.keys(call.args).length ? JSON.stringify(call.args) : '()'}</span>
          <button type="button" onClick={() => setOpen(!open)} className="ml-auto font-mono text-[10.5px] text-ink-muted hover:text-ink">
            {call.output == null ? 'running…' : `${open ? '▾' : '▸'} result${call.ms != null ? ` · ${(call.ms / 1000).toFixed(1)}s` : ''}`}
          </button>
        </div>
        {open && call.output != null && (
          <div className="mt-3">
            <LiveOutput out={call.output} />
          </div>
        )}
      </div>
    </div>
  )
}

function AgentInfoCard({ info, live }: { info: AgentInfo; live: boolean | null }) {
  return (
    <Panel>
      <div className="flex items-center justify-between gap-2">
        <span className="lbl">About this agent</span>
        {live === true ? (
          <span className="rounded-full border border-good/50 bg-good-tint px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-good">live</span>
        ) : live === false ? (
          <MockBadge />
        ) : null}
      </div>
      <div className="mt-2 text-[16px] font-semibold text-ink">{info.name}</div>
      <div className="mt-2 rounded-tile border border-line bg-surface-sunken px-3 py-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[14px] font-semibold text-ink">{info.model}</span>
          <span className="text-[11px] text-ink-muted">{info.modelTier}</span>
        </div>
        <p className="mt-1 text-[12.5px] leading-snug text-ink-muted">{info.why}</p>
      </div>
      <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">Registered in Unity Catalog</div>
      <ul className="mt-1 space-y-1">
        {info.assets.map((a) => (
          <li key={a.name} className="flex items-baseline justify-between gap-2 text-[11.5px]">
            <span className="shrink-0 text-ink-muted">{a.kind}</span>
            <span className="truncate font-mono text-ink" title={a.name}>{a.name.replace(/^bldemos\.medtech_digital_thread\./, '')}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {info.tools.map((t) => (
          <ToolPill key={t.name} type={t.type} name={t.name} />
        ))}
      </div>
    </Panel>
  )
}

function Answer({ text }: { text: string }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const bold = (t: string) => t.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') ? <strong key={i} className="text-ink">{x.slice(2, -2)}</strong> : x))
  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed text-ink">
      {lines.map((l, i) =>
        /^[-•*] /.test(l) ? (
          <div key={i} className="flex gap-2 pl-1"><span className="text-accent">•</span><span>{bold(l.replace(/^[-•*] /, ''))}</span></div>
        ) : l.startsWith('Recommended') ? (
          <div key={i} className="mt-2 rounded-md border border-good/40 bg-good-tint px-3 py-2 font-medium">{bold(l)}</div>
        ) : (
          <p key={i} className={i === 0 ? 'text-[15px] font-semibold' : ''}>{bold(l)}</p>
        ),
      )}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: Tone3 | 'muted' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
      <span className="text-[12.5px] text-ink-muted">{label}</span>
      <span className={cx('text-right text-[14.5px] font-semibold tabular-nums transition-colors', tone === 'muted' ? 'text-ink-muted' : tone && TONE_TXT[tone])}>{value}</span>
    </div>
  )
}

/** Streamed events → tool calls (with results and timings), the answer, run time and the turn's history items. */
function fold(events: LiveEvent[]) {
  const calls: LiveCall[] = []
  let answer = ''
  let runMs: number | null = null
  let items: HistoryItem[] = []
  let sessionId: string | null = null
  for (const e of events) {
    if (e.type === 'call') calls.push({ id: e.id, name: e.name, args: e.args, startedAt: e.t ?? 0 })
    else if (e.type === 'output') {
      const c = calls.find((x) => x.id === e.id)
      if (c) {
        c.output = e.output
        if (e.t != null) c.ms = e.t - c.startedAt
      }
    } else if (e.type === 'delta') answer += e.text
    else if (e.type === 'text') answer = e.text
    else if (e.type === 'items') items = e.items
    else if (e.type === 'session') sessionId = e.id
    else if (e.type === 'done') runMs = e.ms
  }
  return { calls, answer, runMs, items, sessionId }
}

/** A question asked while the plan waits for approval; the agent answers in the same conversation. */
interface FollowUp {
  q: string
  events: LiveEvent[]
  status: 'streaming' | 'done' | 'failed'
}

function FollowUpTurn({ f, agent, start }: { f: FollowUp; agent: string; start: number }) {
  const { calls, answer } = fold(f.events)
  return (
    <>
      <div className="fade-up relative pl-10">
        <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-line bg-surface text-[11px] font-bold text-ink-muted">Q</span>
        <div className="rounded-card border border-line bg-surface-sunken px-4 py-2.5 text-[13.5px] font-medium text-ink">{f.q}</div>
      </div>
      {calls.map((c, i) => (
        <LiveStepCard key={c.id + i} call={c} agent={agent} n={start + i + 1} />
      ))}
      {answer ? (
        <div data-tour="followup-answer" className="fade-up relative pl-10">
          <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white">
            <Icon name="sparkles" size={14} />
          </span>
          <div className="rounded-card border border-accent-border bg-surface p-4 shadow-sm">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-accent">Answer · {agent}</div>
            <Answer text={answer} />
          </div>
        </div>
      ) : f.status === 'streaming' ? (
        <div className="relative pl-10">
          <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-info bg-surface">
            <span className="pulse-dot h-2 w-2 rounded-full bg-info" />
          </span>
          <div className="rounded-card border border-dashed border-info/40 bg-info/[0.04] px-4 py-3 text-[13px] text-ink-muted">
            <span className="font-semibold text-ink">{agent}</span> is thinking…
          </div>
        </div>
      ) : null}
      {f.status === 'failed' && !answer && (
        <div className="relative pl-10 text-[12.5px] text-warn">Couldn’t reach the agent. Ask again.</div>
      )}
    </>
  )
}

function AskBox({ suggestions, asked, busy, onAsk }: { suggestions: string[]; asked: string[]; busy: boolean; onAsk: (q: string) => void }) {
  const [text, setText] = useState('')
  const left = suggestions.filter((s) => !asked.includes(s))
  return (
    <div data-tour="ask" className="fade-up rounded-card border border-accent-border bg-surface p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-accent">Ask before you approve</div>
      <p className="mt-1 text-[12.5px] text-ink-muted">The agent explains its plan. To change the plan, reject it and run the agent again.</p>
      {left.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {left.map((s, k) => (
            <button
              key={s}
              type="button"
              data-tour={k === 0 ? 'ask-first' : undefined}
              disabled={busy}
              onClick={() => onAsk(s)}
              className="rounded-full border border-accent-border bg-surface px-3 py-1.5 text-[12.5px] font-medium text-accent hover:bg-surface-sunken disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim() || busy) return
          onAsk(text)
          setText('')
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask the agent a question…"
          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-[13.5px] text-ink outline-none placeholder:text-ink-muted focus:border-accent"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[13.5px] font-semibold text-white hover:opacity-90 disabled:opacity-40"
        >
          <Icon name="arrow" size={14} /> Ask
        </button>
      </form>
    </div>
  )
}

export function AgentRun() {
  const { approved, approvePlan, resetRun, go, product, takeRunRequest, markRan } = useStore()
  const run = product.run
  const STEPS = run.steps
  const [phase, setPhase] = useState<Phase>(approved ? 'done' : 'idle')
  const [revealed, setRevealed] = useState(approved ? STEPS.length : 0)
  const info = AGENT_INFO[product.id]
  const [mode, setMode] = useState<'live' | 'replay' | null>(null)
  // live run: events are buffered as they stream (the run starts when the tab opens) and revealed at a natural pace
  const [events, setEvents] = useState<LiveEvent[]>([])
  const [shown, setShown] = useState(0)
  const [stream, setStream] = useState<'idle' | 'streaming' | 'done' | 'failed'>('idle')
  const abort = useRef<AbortController | null>(null)
  const runEnd = useRef<HTMLDivElement | null>(null)
  // explain-only follow-ups while the plan waits for approval (the browser holds the conversation)
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  // chat-style sidebar of past conversations; `viewing` = a past conversation shown instead of the run
  const [historyOpen, setHistoryOpen] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  const askAbort = useRef<AbortController | null>(null)
  const clearFollowUps = () => {
    askAbort.current?.abort()
    setFollowUps([])
  }

  const begin = () => {
    abort.current?.abort()
    clearFollowUps()
    const ac = new AbortController()
    abort.current = ac
    setEvents([])
    setShown(0)
    setStream('streaming')
    let got = false
    streamAgent(
      info.live,
      info.question,
      (e) => {
        if (e.type === 'error') throw new Error(e.message)
        got = true
        setEvents((x) => [...x, e])
      },
      ac.signal,
    )
      .then(() => !ac.signal.aborted && setStream('done'))
      .catch((err) => {
        if (ac.signal.aborted) return
        console.warn('Live agent unavailable, using the scripted replay:', err)
        setStream(got ? 'done' : 'failed')
      })
  }

  // what has been revealed so far
  const { calls, answer, runMs } = useMemo(() => fold(events.slice(0, shown)), [events, shown])
  // the run's conversation (Agent Memory session); arrives before the first tool call
  const { sessionId } = useMemo(() => fold(events), [events])
  const decide = (approved: boolean) =>
    saveDecision(info.live, sessionId, approved, `The ${info.approver} ${approved ? 'approved' : 'rejected'} the plan to ${info.plan}.`)

  // the conversation so far: the run, then each answered follow-up
  const history = useMemo(
    () => [...fold(events).items, ...followUps.flatMap((f) => fold(f.events).items)],
    [events, followUps],
  )
  const asking = followUps.some((f) => f.status === 'streaming')

  const ask = (text: string) => {
    const q = text.trim()
    if (!q || asking) return
    const ac = new AbortController()
    askAbort.current = ac
    const idx = followUps.length
    const update = (fn: (f: FollowUp) => FollowUp) => setFollowUps((all) => all.map((f, i) => (i === idx ? fn(f) : f)))
    setFollowUps((all) => [...all, { q, events: [], status: 'streaming' }])
    streamAgent(
      info.live,
      q,
      (e) => {
        if (e.type === 'error') throw new Error(e.message)
        update((f) => ({ ...f, events: [...f.events, e] }))
      },
      ac.signal,
      { sessionId, history },
    )
      .then(() => !ac.signal.aborted && update((f) => ({ ...f, status: 'done' })))
      .catch((err) => {
        if (ac.signal.aborted) return
        console.warn('Follow-up failed:', err)
        update((f) => ({ ...f, status: 'failed' }))
      })
  }

  // Switching product resets the view to that product's state.
  useEffect(() => {
    setViewing(null)
    // "Watch the agent run" (Overview): start the run as the tab opens, a fresh one if this plan was approved
    if (takeRunRequest()) {
      if (approved) resetRun()
      begin()
      setRevealed(0)
      setShown(0)
      setMode('live')
      setPhase('running')
      return
    }
    setMode(null)
    setPhase(approved ? 'done' : 'idle')
    if (!approved) begin()
    else {
      abort.current?.abort()
      clearFollowUps()
    }
    setRevealed(approved ? STEPS.length : 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id])

  // the run reached the approval gate: the Overview can now show what the agent found and recommends
  useEffect(() => {
    if (phase === 'review') markRan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // Reveal steps one at a time; each "thinks" for its own duration.
  useEffect(() => {
    if (phase !== 'running' || mode !== 'replay') return
    if (revealed >= STEPS.length) {
      setPhase('review')
      return
    }
    const id = window.setTimeout(() => setRevealed((r) => r + 1), STEPS[revealed].ms)
    return () => window.clearTimeout(id)
  }, [phase, revealed, STEPS, mode])

  useEffect(() => {
    if (phase !== 'executing') return
    const id = window.setTimeout(() => {
      approvePlan()
      setPhase('done')
    }, 1800)
    return () => window.clearTimeout(id)
  }, [phase, approvePlan])

  useEffect(() => {
    // follow the newest step, not the page bottom (the sidebar makes the page taller than the run)
    if (phase !== 'running' && phase !== 'executing' && !asking) return
    const el = runEnd.current
    if (!el) return
    const bottom = el.getBoundingClientRect().bottom
    if (bottom > window.innerHeight - 24) window.scrollBy({ top: bottom - window.innerHeight + 24, behavior: 'smooth' })
  }, [revealed, phase, calls.length, answer, asking, followUps])

  // reveal buffered events: tool calls and results at a readable pace, answer words quickly
  useEffect(() => {
    if (mode !== 'live' || phase !== 'running') return
    if (shown < events.length) {
      const e = events[shown]
      const ms = e.type === 'delta' ? 18 : e.type === 'call' ? 350 : e.type === 'output' ? 450 : 50
      const id = window.setTimeout(() => setShown((n) => n + 1), ms)
      return () => window.clearTimeout(id)
    }
    if (stream === 'done') {
      setRevealed(STEPS.length)
      setPhase('review')
    } else if (stream === 'failed' && events.length === 0) {
      setMode('replay')
      setRevealed(0)
    }
  }, [mode, phase, shown, events, stream, STEPS.length])

  const start = () => {
    resetRun()
    setRevealed(0)
    setPhase('running')
    if (stream === 'failed') {
      setMode('replay')
      return
    }
    // first click uses the run already under way; "Replay run" starts a fresh one
    if (phase !== 'idle' || stream === 'idle') begin()
    setShown(0)
    setMode('live')
  }

  const done = phase === 'done'

  return (
    <div className="flex items-start gap-5">
      {historyOpen ? (
        <ConversationSidebar
          agent={info.live}
          name={info.name}
          current={sessionId}
          selected={viewing}
          refreshKey={`${sessionId}|${stream}|${followUps.length}|${asking}|${phase}`}
          onSelect={setViewing}
          onClose={() => {
            setHistoryOpen(false)
            setViewing(null)
          }}
        />
      ) : (
        <ConversationRail onOpen={() => setHistoryOpen(true)} />
      )}
    <div className="grid min-w-0 flex-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        {viewing && viewing !== sessionId ? (
          <ConversationPane agent={info.live} id={viewing} onBack={() => setViewing(null)} />
        ) : (
        <>
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[20px] font-semibold tracking-tight text-ink">{run.agent}</h1>
                <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-muted">{product.name}</span>
                {mode === 'replay' && <MockBadge />}
              </div>
              <p className="mt-1 text-[13.5px] text-ink-muted">
                Proactive · {run.subtitle} · run for <span className="font-mono text-ink">{run.insight}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {phase === 'running' && (
                <span className="flex items-center gap-2 text-[13px] text-info">
                  <span className="pulse-dot h-2 w-2 rounded-full bg-info" /> {mode === 'live' ? `${info.name} is working (live)…` : `${STEPS[revealed]?.agent ?? 'Agent'} is working…`}
                </span>
              )}
              <button
                type="button"
                data-tour="run"
                onClick={start}
                disabled={phase === 'running' || phase === 'executing'}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <Icon name="play" size={14} />
                {phase === 'idle' ? 'Watch the agent work' : 'Replay run'}
              </button>
            </div>
          </div>

        </Panel>


        <div className="relative space-y-4 before:absolute before:bottom-4 before:left-[13px] before:top-2 before:w-[2px] before:bg-line">
          {mode === 'live' &&
            calls.map((c, i) => <LiveStepCard key={c.id + i} call={c} agent={info.name} n={i + 1} />)}
          {mode === 'live' && phase === 'running' && calls.length === 0 && (
            <div className="relative pl-10">
              <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-info bg-surface">
                <span className="pulse-dot h-2 w-2 rounded-full bg-info" />
              </span>
              <div className="rounded-card border border-dashed border-info/40 bg-info/[0.04] px-4 py-3 text-[13px] text-ink-muted">
                <span className="font-semibold text-ink">{info.name}</span> is planning with {info.model} via Unity AI Gateway…
              </div>
            </div>
          )}
          {mode === 'live' && answer && (
            <div className="fade-up relative pl-10">
              <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white">
                <Icon name="sparkles" size={14} />
              </span>
              <div className="rounded-card border border-accent-border bg-surface p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent">Finding · {info.name}</span>
                  {runMs != null && <span className="font-mono text-[10.5px] text-ink-muted">{(runMs / 1000).toFixed(1)}s end to end · {calls.length} tool calls</span>}
                </div>
                <Answer text={answer} />
              </div>
            </div>
          )}
          {mode === 'live' &&
            followUps.map((f, k) => (
              <FollowUpTurn
                key={k}
                f={f}
                agent={info.name}
                start={calls.length + followUps.slice(0, k).reduce((n, p) => n + fold(p.events).calls.length, 0)}
              />
            ))}
          {mode !== 'live' && STEPS.slice(0, revealed).map((s, i) => (
            <StepCard key={s.id} step={s} n={i + 1} />
          ))}
          {mode === 'replay' && phase === 'running' && STEPS[revealed] && (
            <div className="relative pl-10">
              <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-info bg-surface">
                <span className="pulse-dot h-2 w-2 rounded-full bg-info" />
              </span>
              <div className="flex items-center gap-2 rounded-card border border-dashed border-info/40 bg-info/[0.04] px-4 py-3 text-[13px] text-ink-muted">
                <span className="font-semibold text-ink">{STEPS[revealed].agent}</span> calling
                <ToolPill type={STEPS[revealed].toolType} name={STEPS[revealed].tool} />
                <span className="text-[11px]">via Unity AI Gateway…</span>
              </div>
            </div>
          )}
        </div>

        {phase === 'review' && mode === 'live' && history.length > 0 && (
          <AskBox suggestions={info.followUps} asked={followUps.map((f) => f.q)} busy={asking} onAsk={ask} />
        )}

        {phase === 'review' && (
          <div data-tour="approve-gate" className="fade-up rounded-card border-2 border-warn/50 bg-warn-tint p-5">
            <div className="flex flex-col gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-warn">Approval required</div>
                <div className="mt-1 text-[16px] font-semibold text-ink">{run.approval.title}</div>
                <p className="mt-1 text-[13px] text-ink-muted">{run.approval.body}</p>
                <div className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">When you approve</div>
                <ol className="mt-1.5 grid gap-2 md:grid-cols-2">
                  {run.approval.effects.map((e, k) => (
                    <li key={e.t} className="flex gap-2.5 rounded-tile border border-line bg-surface/70 px-3 py-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-warn/20 font-mono text-[11px] font-semibold text-warn">{k + 1}</span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink">{e.t}</span>
                        <span className="block text-[12.5px] leading-snug text-ink-muted">{e.s}</span>
                        <span className="mt-0.5 block font-mono text-[10.5px] text-info">{e.sys}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'live') decide(false)
                    clearFollowUps()
                    setPhase('idle')
                  }}
                  className="rounded-full border border-line bg-surface px-4 py-2 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">
                  Reject
                </button>
                <button
                  type="button"
                  data-tour="approve"
                  onClick={() => {
                    if (mode === 'live') decide(true)
                    setPhase('executing')
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-good px-5 py-2 text-[13.5px] font-semibold text-white hover:opacity-90"
                >
                  <Icon name="check" size={15} /> Approve &amp; execute
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'executing' && (
          <div className="fade-up rounded-card border border-info/40 bg-info/[0.05] p-5">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
              <span className="pulse-dot h-2 w-2 rounded-full bg-info" /> Executing plan…
            </div>
            <div className="mt-2 space-y-1 font-mono text-[11.5px] text-ink-muted">
              {run.exec.map((l) => (
                <div key={l}>{l}</div>
              ))}
            </div>
          </div>
        )}

        {done && (
          <div data-tour="outcome" className="fade-up rounded-card border-2 border-good/40 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-good text-white">
                <Icon name="check" size={15} />
              </span>
              <h2 className="text-[18px] font-semibold text-ink">Outcome</h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {run.outcome.tiles.map((t) => (
                <div key={t.label} className={cx('rounded-tile border p-4', t.tone === 'good' && !t.before ? 'border-good/30 bg-good-tint' : 'border-line')}>
                  <div className="lbl">{t.label}</div>
                  <div className="mt-2 flex items-baseline gap-2">
                    {t.before && (
                      <>
                        <span className="text-[20px] font-semibold text-ink-muted line-through decoration-accent/70">{t.before}</span>
                        <Icon name="arrow" size={15} className="text-ink-muted" />
                      </>
                    )}
                    <span className={cx('text-[28px] font-semibold leading-none', t.tone === 'good' ? 'text-good' : t.tone === 'info' ? 'text-info' : 'text-ink')}>{t.value}</span>
                  </div>
                  {t.sub && <div className="mt-1 text-[11.5px] text-ink-muted">{t.sub}</div>}
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-3">
              {run.outcome.timeline.map((t) => (
                <div key={t.t} className="text-[12px]">
                  <span className="font-mono text-ink-muted">{t.t}</span> <span className="text-ink">{t.e}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                data-tour="see-map"
                onClick={() => {
                  go('overview')
                  window.setTimeout(() => window.dispatchEvent(new CustomEvent('open-stage', { detail: 'move' })), 80)
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-white hover:opacity-90"
              >
                <Icon name="compass" size={13} /> {product.id === 'bottova' ? 'See the motor’s route on the map' : 'See the rerouted shipments on the map'} · Move
              </button>
              <button type="button" onClick={() => go('work-orders')} className="inline-flex items-center gap-1 rounded-full border border-accent-border px-4 py-1.5 text-[13px] font-medium text-accent hover:bg-accent-tint">
                View work orders in Lakebase <Icon name="arrow" size={13} />
              </button>
              <button type="button" onClick={() => go('overview')} className="rounded-full border border-line px-4 py-1.5 text-[13px] font-medium text-ink hover:bg-surface-sunken">
                Back to overview
              </button>
            </div>
          </div>
        )}
        <div ref={runEnd} />
        </>
        )}
      </div>

      <aside className="space-y-3 xl:sticky xl:top-[120px] xl:self-start">
        <AgentInfoCard info={info} live={mode === 'live' ? true : mode === 'replay' ? false : null} />
        <Panel title="Situation">
          {run.situation.map((r) => {
            const shown = revealed > r.at
            const v = done && r.done ? r.done : r
            return <Stat key={r.label} label={r.label} value={shown ? v.value : '—'} tone={shown ? v.tone : 'muted'} />
          })}
          <Stat
            label="Status"
            value={{ idle: 'Flagged', running: 'Investigating', review: 'Awaiting approval', executing: 'Executing', done: 'Resolved' }[phase]}
            tone={done ? 'good' : phase === 'review' ? 'bad' : 'muted'}
          />
        </Panel>
        <div className="mt-3 rounded-tile border border-line bg-surface-sunken px-4 py-3 text-[11.5px] leading-relaxed text-ink-muted">
          Every tool call routes through <span className="font-medium text-ink">Unity AI Gateway</span> and is traced in{' '}
          <span className="font-medium text-ink">MLflow</span>. Data access is governed by <span className="font-medium text-ink">Unity Catalog</span> permissions.
        </div>
      </aside>
    </div>
    </div>
  )
}
