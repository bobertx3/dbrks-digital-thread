/**
 * Agent — one end-to-end proactive run per product: the Quality Agent (sutures)
 * or the Supply Chain Agent (robots). Both share the same Unity Catalog data.
 *
 *   Detect → Trace → Assess → Decide → a person approves → Act → Outcome
 *
 * Always live: "Run the agent" streams the real agent (Model Serving) through the app backend; each tool call and the
 * answer render as they arrive. If the backend or the endpoint can't be reached, an error card says so and the
 * button tries again (there is no scripted fallback).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { AGENT_INFO, type AgentInfo, type AgentStep, type Tone3 } from '../medtech/data'
import { parseToolOutput, saveDecision, streamAgent, type HistoryItem, type LiveCall, type LiveEvent } from '../medtech/live'
import { ConversationPane, ConversationRail, ConversationSidebar } from './Conversations'
import { useStore } from '../medtech/store'
import { Panel, TOOL_LABEL, ToolPill } from '../medtech/ui'

type Phase = 'idle' | 'running' | 'review' | 'executing' | 'done'

const TONE_TXT: Record<Tone3, string> = { bad: 'text-accent', warn: 'text-warn', good: 'text-good' }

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

function AgentInfoCard({ info }: { info: AgentInfo }) {
  return (
    <Panel>
      <div className="flex items-center justify-between gap-2">
        <span className="lbl">About this agent</span>
        <span className="rounded-full border border-good/50 bg-good-tint px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-good">live</span>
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
        console.warn('Agent endpoint unavailable:', err)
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
      setPhase('running')
      return
    }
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
    if (phase !== 'running') return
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
      setPhase('idle') // nothing came back: show the error card; the button runs it again
    }
  }, [phase, shown, events, stream, STEPS.length])

  const start = () => {
    resetRun()
    setRevealed(0)
    setPhase('running')
    // first click uses the run already under way; "Run again" (or a failed attempt) starts a fresh one
    if (phase !== 'idle' || stream === 'idle' || stream === 'failed') begin()
    setShown(0)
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
      <div data-tour="agent-main" className="min-w-0 space-y-4">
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
              </div>
              <p className="mt-1 text-[13.5px] text-ink-muted">
                Proactive · {run.subtitle} · run for <span className="font-mono text-ink">{run.insight}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {phase === 'running' && (
                <span className="flex items-center gap-2 text-[13px] text-info">
                  <span className="pulse-dot h-2 w-2 rounded-full bg-info" /> {`${info.name} is working…`}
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
                {phase === 'idle' ? (stream === 'failed' ? 'Try again' : 'Run the agent') : 'Run again'}
              </button>
            </div>
          </div>

        </Panel>


        <div className="relative space-y-4 before:absolute before:bottom-4 before:left-[13px] before:top-2 before:w-[2px] before:bg-line">
          {calls.map((c, i) => <LiveStepCard key={c.id + i} call={c} agent={info.name} n={i + 1} />)}
          {phase === 'running' && calls.length === 0 && (
            <div className="relative pl-10">
              <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-info bg-surface">
                <span className="pulse-dot h-2 w-2 rounded-full bg-info" />
              </span>
              <div className="rounded-card border border-dashed border-info/40 bg-info/[0.04] px-4 py-3 text-[13px] text-ink-muted">
                <span className="font-semibold text-ink">{info.name}</span> is planning with {info.model} via Unity AI Gateway…
              </div>
            </div>
          )}
          {answer && (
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
          {followUps.map((f, k) => (
              <FollowUpTurn
                key={k}
                f={f}
                agent={info.name}
                start={calls.length + followUps.slice(0, k).reduce((n, p) => n + fold(p.events).calls.length, 0)}
              />
            ))}
          {stream === 'failed' && phase !== 'done' && (
            <div className="rounded-card border border-warn/50 bg-warn-tint px-4 py-3 text-[13px] text-ink-muted">
              <div className="font-semibold text-ink">Couldn’t reach {info.name}</div>
              The app backend or the agent serving endpoint didn’t respond. Check that both are deployed and running, then try again.
            </div>
          )}
        </div>

        {phase === 'review' && history.length > 0 && (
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
                    decide(false)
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
                    decide(true)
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
        <AgentInfoCard info={info} />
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
