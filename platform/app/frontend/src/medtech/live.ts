/**
 * Live agent runs: streams a real agent (Model Serving) through the app backend.
 * POST /api/agents/{agent}/stream → SSE events: session · call · output · text · items · done | error.
 * `session` is the run's conversation (an Agent Memory session): pass it back (with `items` as a fallback
 * `history`) to ask a follow-up in the same conversation.
 */
export type LiveAgentId = 'supply_chain' | 'quality'

export interface LiveCall {
  id: string
  name: string
  args: Record<string, unknown>
  output?: string
  startedAt: number
  ms?: number
}

export type LiveEvent =
  | { type: 'call'; id: string; name: string; args: Record<string, unknown>; t?: number }
  | { type: 'output'; id: string; output: string; t?: number }
  | { type: 'delta'; text: string }
  | { type: 'text'; text: string }
  | { type: 'items'; items: HistoryItem[] }
  | { type: 'session'; id: string }
  | { type: 'done'; ms: number }
  | { type: 'error'; message: string }

/** A Responses item exactly as the endpoint emitted it; sent back unchanged as history for a follow-up. */
export type HistoryItem = Record<string, unknown>

/** Streams one run. Resolves when the run ends; throws if the backend can't be reached (caller falls back). */
export async function streamAgent(
  agent: LiveAgentId,
  question: string,
  onEvent: (e: LiveEvent) => void,
  signal?: AbortSignal,
  opts: { sessionId?: string | null; history?: HistoryItem[] } = {},
) {
  const res = await fetch(`/api/agents/${agent}/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, session_id: opts.sessionId ?? null, history: opts.history ?? [] }),
    signal,
  })
  if (!res.ok || !res.body || !res.headers.get('content-type')?.includes('text/event-stream')) {
    throw new Error(`backend unavailable (${res.status})`)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i)
      buf = buf.slice(i + 2)
      const line = chunk.split('\n').find((l) => l.startsWith('data:'))
      if (line) onEvent(JSON.parse(line.slice(5)))
    }
  }
}

/** UC function results come back as {"format":"CSV","value":"a,b\n1,2"}; turn them into a table. */
export function parseToolOutput(out: string): { columns: string[]; rows: string[][] } | { text: string } {
  try {
    const j = JSON.parse(out)
    if (j && typeof j.value === 'string' && j.format === 'CSV') return csv(j.value)
    if (j && typeof j.value === 'string') return { text: j.value }
    return { text: JSON.stringify(j, null, 2) }
  } catch {
    return { text: out }
  }
}

function csv(s: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const [columns = [], ...rest] = rows
  return { columns, rows: rest }
}

/** Conversation history for one agent (an Agent Memory session store): GET /api/conversations/{agent}. */
export interface ConversationSummary {
  id: string
  created: string | null
  updated: string | null
  title: string
  followUps: number
  /** the first follow-up question: tells runs of the same scenario apart in the list */
  firstFollowUp: string | null
  decision: 'Approved' | 'Rejected' | null
}

const unavailable = (r: Response) =>
  new Error(r.status === 503 ? 'Conversation history isn’t set up in this workspace yet.' : `conversation history unavailable (${r.status})`)

export async function fetchConversations(agent: LiveAgentId): Promise<ConversationSummary[]> {
  const r = await fetch(`/api/conversations/${agent}`)
  if (!r.ok) throw unavailable(r)
  return (await r.json()).conversations
}

/** One conversation's items, oldest first: user turns, tool calls and results, answers, the decision. */
export async function fetchConversation(agent: LiveAgentId, id: string): Promise<HistoryItem[]> {
  const r = await fetch(`/api/conversations/${agent}/${encodeURIComponent(id)}`)
  if (!r.ok) throw unavailable(r)
  return (await r.json()).items
}

/** Approve / Reject closes the conversation (its last line). Best effort: the approval never waits on it. */
export function saveDecision(agent: LiveAgentId, sessionId: string | null, approved: boolean, summary: string) {
  if (!sessionId) return
  fetch(`/api/conversations/${agent}/${encodeURIComponent(sessionId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ approved, summary }),
  }).catch(() => {})
}

/** "2 min ago" — relative times only, like the rest of the demo. */
export function ago(iso: string | null): string {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86400)} days ago`
}
