/**
 * Conversations (Agent tab): this agent's conversation history, laid out like a chat app.
 *   ConversationSidebar  slides out on the left: every conversation, newest first, with its decision
 *   ConversationPane     a past conversation in the main column: questions, tools, answers, the decision
 * Each agent run is one session in an Agent Memory session store (Beta, managed, on Lakebase). Read-only:
 * follow-ups are asked on the Agent tab. Labeled by product, so every presenter sees the same history.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from '../shell/Icon'
import type { AgentStep } from '../medtech/data'
import { ago, fetchConversation, fetchConversations, type ConversationSummary, type HistoryItem, type LiveAgentId } from '../medtech/live'
import { ToolPill } from '../medtech/ui'

const UC_FNS = new Set(['recall_briefing', 'lot_briefing', 'get_surgeries', 'get_spare_inventory', 'check_line_spec', 'plant_sensors', 'trace_lineage', 'get_open_quality_events'])
const toolType = (name: string): AgentStep['toolType'] => (UC_FNS.has(name) ? 'uc-function' : name === 'web_search' ? 'mcp' : 'custom-tool')
const short = (name: unknown) => String(name ?? '').split('__').pop() ?? ''

function text(item: HistoryItem): string {
  const c = item.content
  if (Array.isArray(c)) return c.map((p) => (p && typeof p === 'object' && 'text' in p ? String((p as { text: unknown }).text) : '')).join('')
  return typeof c === 'string' ? c : ''
}

/** The agent's answer: plain lines and "- " bullets, **bold** kept. */
function AnswerText({ value }: { value: string }) {
  const bold = (t: string) => t.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') ? <strong key={i}>{x.slice(2, -2)}</strong> : x))
  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed text-ink">
      {value.split('\n').filter((l) => l.trim()).map((l, i) => {
        const b = /^\s*[-•*]\s+/.test(l)
        return b ? (
          <div key={i} className="flex gap-2 pl-1"><span className="text-ink-muted">•</span><span>{bold(l.replace(/^\s*[-•*]\s+/, ''))}</span></div>
        ) : (
          <p key={i}>{bold(l)}</p>
        )
      })}
    </div>
  )
}

/** Tool calls between two messages, as pills; click one to see what it returned. */
function ToolRow({ calls }: { calls: { name: string; args: string; output?: string }[] }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11.5px] text-ink-muted">Looked up</span>
        {calls.map((c, i) => (
          <button key={i} type="button" onClick={() => setOpen(open === i ? null : i)} className="cursor-pointer">
            <ToolPill type={toolType(c.name)} name={c.name} />
          </button>
        ))}
      </div>
      {open != null && calls[open] && (
        <pre className="thin-scroll max-h-56 overflow-auto rounded-tile border border-line bg-surface-sunken p-3 font-mono text-[11px] leading-snug text-ink-muted">
          {calls[open].args && calls[open].args !== '{}' ? `${calls[open].name}(${calls[open].args})\n\n` : ''}
          {(calls[open].output ?? '').replace(/\\n/g, '\n').slice(0, 4000)}
        </pre>
      )}
    </div>
  )
}

function Transcript({ items }: { items: HistoryItem[] }) {
  const blocks: ReactNode[] = []
  let calls: { id: string; name: string; args: string; output?: string }[] = []
  const flush = () => {
    if (calls.length) blocks.push(<ToolRow key={`t${blocks.length}`} calls={calls} />)
    calls = []
  }
  for (const it of items) {
    if (it.type === 'function_call') {
      calls.push({ id: String(it.call_id), name: short(it.name), args: String(it.arguments ?? '') })
    } else if (it.type === 'function_call_output') {
      const c = calls.find((x) => x.id === String(it.call_id))
      if (c) c.output = String(it.output ?? '')
    } else if (it.role === 'user') {
      flush()
      const t = text(it)
      const decision = /^(Approved|Rejected): /.exec(t)
      blocks.push(
        decision ? (
          <div key={`d${blocks.length}`} className={`flex items-start gap-2 rounded-tile border px-3 py-2 text-[13px] ${decision[1] === 'Approved' ? 'border-good/40 bg-good-tint text-ink' : 'border-warn/40 bg-warn-tint text-ink'}`}>
            <Icon name={decision[1] === 'Approved' ? 'check' : 'close'} size={15} className={decision[1] === 'Approved' ? 'mt-0.5 text-good' : 'mt-0.5 text-warn'} />
            <span><strong>{decision[1]}.</strong> {t.slice(decision[0].length)}</span>
          </div>
        ) : (
          <div key={`u${blocks.length}`} className="flex justify-end">
            <div className="max-w-[75%] rounded-[18px] bg-accent/90 px-4 py-2.5 text-[14px] text-white">{t}</div>
          </div>
        ),
      )
    } else if (it.type === 'message' || it.role === 'assistant') {
      const t = text(it)
      if (t) {
        flush()
        blocks.push(<AnswerText key={`a${blocks.length}`} value={t} />)
      }
    }
  }
  flush()
  return <div className="space-y-5">{blocks}</div>
}

/** Left sidebar (slides out on the Agent tab): this agent's conversations, newest first, like a chat app. */
export function ConversationSidebar({
  agent,
  name,
  current,
  selected,
  refreshKey,
  onSelect,
  onClose,
}: {
  agent: LiveAgentId
  name: string
  /** the run on screen (its session id), shown as "this run" */
  current: string | null
  /** the past conversation being viewed, or null for the current run */
  selected: string | null
  /** changes when the run, a follow-up or a decision lands, so the list refreshes */
  refreshKey: string
  onSelect: (id: string | null) => void
  onClose: () => void
}) {
  const [list, setList] = useState<ConversationSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    fetchConversations(agent)
      .then((l) => live && (setList(l), setError(null)))
      .catch((e) => live && setError(String(e.message ?? e)))
    return () => {
      live = false
    }
  }, [agent, refreshKey])

  const active = selected ?? current
  return (
    <aside
      data-tour="conversations-sidebar"
      className="slide-in-left sticky top-[120px] flex h-[calc(100vh-140px)] w-[270px] shrink-0 flex-col self-start overflow-hidden rounded-card border border-line bg-surface"
    >
      <div className="flex items-center gap-2 px-2 pb-2 pt-2.5">
        <button
          type="button"
          data-tour="conversations"
          onClick={onClose}
          aria-label="Hide conversations"
          title="Hide conversations"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink"
        >
          <Icon name="stack" size={18} />
        </button>
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold leading-tight text-ink">{name}</div>
          <div className="text-[11.5px] text-ink-muted">Conversations</div>
        </div>
      </div>
      <div className="thin-scroll flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {error && <div className="px-2 py-2 text-[12.5px] text-ink-muted">{error}</div>}
        {!list && !error && <div className="px-2 py-2 text-[12.5px] text-ink-muted">Loading…</div>}
        {list?.length === 0 && <div className="px-2 py-2 text-[12.5px] text-ink-muted">No conversations yet. Run the agent to start one.</div>}
        {list?.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelect(c.id === current ? null : c.id)}
            className={`w-full rounded-lg px-3 py-2 text-left transition-colors ${c.id === active ? 'bg-surface-sunken text-ink' : 'text-ink hover:bg-surface-sunken/60'}`}
          >
            <div className="truncate text-[13px] font-medium">{c.title}</div>
            {c.firstFollowUp && <div className="mt-0.5 truncate text-[12px] text-ink-muted">“{c.firstFollowUp}”</div>}
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-ink-muted">
              <span>{ago(c.created)}</span>
              {c.followUps > 0 && <span>· {c.followUps} follow-up{c.followUps > 1 ? 's' : ''}</span>}
              {c.id === current && <span className="text-info">· this run</span>}
              {c.decision && <span className={c.decision === 'Approved' ? 'text-good' : 'text-warn'}>· {c.decision}</span>}
            </div>
          </button>
        ))}
      </div>
      <div className="border-t border-line px-4 py-2.5 text-[10.5px] leading-snug text-ink-muted">
        Kept in an Agent Memory session store on Lakebase, for the whole product team.
      </div>
    </aside>
  )
}

/** A past conversation, read-only, in the Agent tab's main column. */
export function ConversationPane({ agent, id, onBack }: { agent: LiveAgentId; id: string; onBack: () => void }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setItems(null)
    setError(null)
    fetchConversation(agent, id)
      .then((i) => live && setItems(i))
      .catch((e) => live && setError(String(e.message ?? e)))
    return () => {
      live = false
    }
  }, [agent, id])

  return (
    <div data-tour="conversation-pane" className="fade-up rounded-card border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Past conversation · read only</span>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline">
          <Icon name="arrow" size={13} className="rotate-180" /> Back to the current run
        </button>
      </div>
      <div className="px-6 py-5">
        {error && <div className="text-[13px] text-ink-muted">{error}</div>}
        {!error && !items && <div className="text-[13px] text-ink-muted">Loading…</div>}
        {items && <Transcript items={items} />}
      </div>
    </div>
  )
}

/** Collapsed sidebar: a slim rail with the menu button that slides the conversations out. */
export function ConversationRail({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="sticky top-[120px] flex h-[calc(100vh-140px)] w-[52px] shrink-0 flex-col items-center self-start rounded-card border border-line bg-surface pt-2.5">
      <button
        type="button"
        data-tour="conversations"
        onClick={onOpen}
        aria-label="Show conversations"
        title="Conversations"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink"
      >
        <Icon name="stack" size={18} />
      </button>
    </div>
  )
}
