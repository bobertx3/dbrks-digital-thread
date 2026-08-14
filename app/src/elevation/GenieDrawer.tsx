/**
 * Genie Agent — a slide-out natural-language assistant over the governed data.
 * Phase 2 (live): each question runs against a real Genie space on Databricks
 * (bldemos.digital_thread gold tables), on-behalf-of the signed-in user, via the
 * backend `/api/genie`. The generated SQL is shown so the governance story holds.
 */
import { useEffect, useRef, useState } from 'react'

interface ResultTable {
  columns: string[]
  rows: string[][]
}

interface Turn {
  role: 'user' | 'genie'
  text: string
  sql?: string
  table?: ResultTable
  vizUrl?: string
}

/** Starter prompts — the space's benchmark questions. */
const SUGGESTIONS: string[] = [
  'Which available resin lots are outside the proposed 1.52–1.68 dL/g window?',
  'How do barbing and loop-weld failure rates vary across resin viscosity bands?',
  'Show the top SHAP predicted risk drivers for barbing defects',
  'Which failure modes drive the most scrap cost?',
]

/** Render inline `**bold**` spans; everything else is plain text. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold text-[#eef4f9]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  )
}

/**
 * Lightweight renderer for the markdown Genie returns — paragraphs, and `- `
 * bullet lists — so answers read as structured text rather than one run-on
 * blob. Deliberately dependency-free (no markdown lib in this app).
 */
function GenieAnswer({ text }: { text: string }) {
  // Group lines into blocks: runs of `- ` bullets vs. plain paragraphs.
  const lines = text.split('\n')
  const blocks: { type: 'ul' | 'p'; items: string[] }[] = []
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const bullet = /^[-*]\s+/.test(line)
    const last = blocks[blocks.length - 1]
    if (bullet) {
      const item = line.replace(/^[-*]\s+/, '')
      if (last?.type === 'ul') last.items.push(item)
      else blocks.push({ type: 'ul', items: [item] })
    } else if (last?.type === 'p') {
      last.items.push(line)
    } else {
      blocks.push({ type: 'p', items: [line] })
    }
  }

  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed text-[#dbe4ec]">
      {blocks.map((b, i) =>
        b.type === 'ul' ? (
          <ul key={i} className="space-y-1">
            {b.items.map((item, j) => (
              <li key={j} className="flex gap-2">
                <span className="mt-[2px] shrink-0 text-[#4fd1c5]">•</span>
                <span className="min-w-0">{inline(item)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.items.join(' '))}</p>
        ),
      )}
    </div>
  )
}

/**
 * Rendered chart PNG from Genie (the /api/genie/viz endpoint streams it). On a
 * light card so Genie's dark axis labels stay legible over the dark drawer;
 * silently disappears if the visualization isn't available for this answer.
 */
function VizImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <div className="mt-2.5 overflow-hidden rounded-[8px] border border-[#1c2b3a] bg-[#f7fafc] p-1.5">
      <img
        src={src}
        alt="Genie visualization"
        className="w-full rounded-[4px]"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </div>
  )
}

const isNumeric = (v: string) => v.trim() !== '' && !Number.isNaN(Number(v))
const fmtCell = (v: string) =>
  isNumeric(v) ? Number(v).toLocaleString(undefined, { maximumFractionDigits: 4 }) : v

/** The query's result rows — proof behind the answer, collapsed by default. */
function ResultTable({ table }: { table: ResultTable }) {
  const [open, setOpen] = useState(false)
  const CAP = 12
  const shown = table.rows.slice(0, CAP)
  const n = table.rows.length
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="font-mono text-[10px] tracking-[0.08em] text-[#4fd1c5]"
      >
        {open ? '▾ hide data' : `▸ view data (${n} row${n === 1 ? '' : 's'})`}
      </button>
      {open && (
        <div className="mt-1.5 overflow-x-auto rounded-[6px] border border-[#1c2b3a] bg-[#0a1017]">
          <table className="w-full border-collapse text-[10.5px]">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th
                    key={c}
                    className="whitespace-nowrap border-b border-[#1c2b3a] px-2 py-1.5 text-left font-mono text-[9.5px] tracking-[0.06em] text-[#6f899e]"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, ri) => (
                <tr key={ri} className="border-b border-[#12212f] last:border-0">
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={`whitespace-nowrap px-2 py-1 text-[#9db0c2] ${
                        isNumeric(cell) ? 'text-right tabular-nums' : ''
                      }`}
                    >
                      {fmtCell(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {n > shown.length && (
            <div className="px-2 py-1.5 font-mono text-[9.5px] text-[#4a5f73]">
              +{n - shown.length} more rows
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SqlBlock({ sql }: { sql: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="font-mono text-[10px] tracking-[0.08em] text-[#4fd1c5]"
      >
        {open ? '▾ hide SQL' : '▸ view generated SQL'}
      </button>
      {open && (
        <pre className="mt-1.5 overflow-x-auto rounded-[6px] border border-[#1c2b3a] bg-[#0a1017] p-2.5 font-mono text-[10.5px] leading-relaxed text-[#9db0c2]">
          {sql}
        </pre>
      )}
    </div>
  )
}

export function GenieDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [turns, pending])

  const ask = async (q: string) => {
    if (pending) return
    setTurns((t) => [...t, { role: 'user', text: q }])
    setDraft('')
    setPending(true)
    const reply = (text: string, extra?: Partial<Turn>) =>
      setTurns((t) => [...t, { role: 'genie', text, ...extra }])
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))
    try {
      // Start the Genie turn (returns immediately with ids), then poll — each
      // request stays short so the app ingress never times out on a long query.
      // Both start and poll tolerate transient 5xx blips (the app worker can be
      // briefly busy); only sustained failure or the deadline gives up.
      let ids: { conversation_id?: string; message_id?: string } | null = null
      for (let attempt = 0; attempt < 3 && !ids; attempt++) {
        try {
          const start = await fetch('/api/genie/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: q, conversation_id: conversationId }),
          })
          if (!start.ok) throw new Error(`${start.status}`)
          ids = await start.json()
        } catch (e) {
          if (attempt === 2) throw e
          await sleep(1500)
        }
      }
      if (ids?.conversation_id) setConversationId(ids.conversation_id)
      const qs = `conversation_id=${encodeURIComponent(ids?.conversation_id ?? '')}&message_id=${encodeURIComponent(ids?.message_id ?? '')}`

      const deadline = Date.now() + 210_000 // 3.5 min
      let done = false
      let consecutiveFails = 0
      while (!done && Date.now() < deadline) {
        await sleep(2500)
        try {
          const p = await fetch(`/api/genie/poll?${qs}`)
          if (!p.ok) throw new Error(`${p.status}`)
          const d = (await p.json()) as {
            status: 'running' | 'done' | 'error'
            answer?: string
            sql?: string | null
            table?: ResultTable | null
            viz_url?: string | null
          }
          consecutiveFails = 0
          if (d.status === 'done') {
            reply(d.answer ?? '(no answer)', {
              sql: d.sql ?? undefined,
              table: d.table ?? undefined,
              vizUrl: d.viz_url ?? undefined,
            })
            done = true
          } else if (d.status === 'error') {
            reply('Genie could not answer that. Please try rephrasing.')
            done = true
          }
        } catch {
          // A single blip shouldn't kill the turn — keep polling unless it persists.
          if (++consecutiveFails >= 6) throw new Error('poll failed repeatedly')
        }
      }
      if (!done) reply('Genie is taking longer than usual — please try again.')
    } catch {
      reply('Genie could not answer that just now. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const newChat = () => {
    setTurns([])
    setDraft('')
    setConversationId(null)
  }

  return (
    <>
      {/* backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden
      />
      {/* panel */}
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-[440px] max-w-[92vw] flex-col border-l border-[#1c2b3a] bg-[#0e1a26] shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-label="Genie Agent"
      >
        {/* header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#1c2b3a] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-[15px] text-[#4fd1c5]">✦</span>
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-[#dbe4ec]">Genie Agent</div>
              <div className="truncate font-mono text-[10px] tracking-[0.1em] text-[#6f899e]">
                lots · resin · SHAP · failure modes
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={newChat}
              disabled={turns.length === 0}
              className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 font-mono text-[10px] tracking-[0.08em] transition-colors ${
                turns.length === 0
                  ? 'cursor-not-allowed border-[#1c2b3a] text-[#3a4b5c]'
                  : 'border-[#284056] text-[#9db0c2] hover:border-[#4fd1c5]/60 hover:text-[#dbe4ec]'
              }`}
            >
              ＋ NEW CHAT
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[#284056] text-[#6f899e] hover:text-[#dbe4ec]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* conversation */}
        <div ref={scrollRef} className="thin-scroll flex-1 overflow-y-auto px-4 py-4">
          {turns.length === 0 && (
            <div className="rounded-[8px] border border-[#1c2b3a] bg-[#0b1622] p-3 text-[12.5px] leading-relaxed text-[#9db0c2]">
              Ask a question about the line in plain English. I answer over the governed Unity Catalog
              tables and show the SQL I ran.
            </div>
          )}

          <div className="space-y-3">
            {turns.map((t, i) =>
              t.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] rounded-[10px] rounded-br-sm bg-[#4fd1c5]/15 px-3 py-2 text-[12.5px] text-[#dbe4ec]">
                    {t.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="fade-up flex justify-start">
                  <div className="max-w-[92%] rounded-[10px] rounded-bl-sm border border-[#1c2b3a] bg-[#0b1622] px-3 py-2.5">
                    <div className="mb-1 flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.12em] text-[#4fd1c5]">
                      <span>✦ GENIE</span>
                    </div>
                    <GenieAnswer text={t.text} />
                    {t.vizUrl && <VizImage src={t.vizUrl} />}
                    {t.table && <ResultTable table={t.table} />}
                    {t.sql && <SqlBlock sql={t.sql} />}
                  </div>
                </div>
              ),
            )}
            {pending && (
              <div className="fade-up flex justify-start">
                <div className="max-w-[92%] rounded-[10px] rounded-bl-sm border border-[#1c2b3a] bg-[#0b1622] px-3 py-2.5">
                  <div className="mb-1 flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.12em] text-[#4fd1c5]">
                    <span>✦ GENIE</span>
                  </div>
                  <p className="flex items-center gap-2 text-[12.5px] text-[#9db0c2]">
                    <span className="pulse-dot inline-block h-2 w-2 rounded-full bg-[#4fd1c5]" />
                    Querying the governed tables…
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* suggestions */}
          {!pending && (
            <div className="mt-4">
              <div className="mb-2 font-mono text-[9.5px] tracking-[0.12em] text-[#4a5f73]">
                {turns.length === 0 ? 'TRY ASKING' : 'FOLLOW UP'}
              </div>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => ask(q)}
                    className="rounded-full border border-[#284056] px-3 py-1.5 text-left text-[11.5px] text-[#9db0c2] transition-colors hover:border-[#4fd1c5]/60 hover:text-[#dbe4ec]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* input */}
        <div className="border-t border-[#1c2b3a] p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (draft.trim()) ask(draft.trim())
            }}
            className="flex items-center gap-2"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={pending}
              placeholder="Ask about lots, resin, SHAP, or failure modes…"
              className="min-w-0 flex-1 rounded-[8px] border border-[#284056] bg-[#0b1622] px-3 py-2 text-[12.5px] text-[#dbe4ec] outline-none placeholder:text-[#4a5f73] focus:border-[#4fd1c5]/60 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              className="shrink-0 rounded-[8px] bg-[#4fd1c5] px-3.5 py-2 font-mono text-[11px] font-bold tracking-[0.08em] text-[#0a1017] disabled:opacity-40"
            >
              ASK
            </button>
          </form>
          <p className="mt-2 font-mono text-[9.5px] leading-relaxed text-[#4a5f73]">
            runs as you · Unity Catalog permissions apply · AI-generated, verify before acting
          </p>
        </div>
      </aside>
    </>
  )
}
