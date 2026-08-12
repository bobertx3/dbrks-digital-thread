/**
 * Genie Agent — a slide-out natural-language assistant over the governed data
 * (lots, work orders, materials, QC). Phase 1 is a high-level mock: canned
 * answers with the generated SQL shown, so the governance story is intact.
 * Phase 2 wires the same surface to a real Genie space on Databricks.
 */
import { useEffect, useRef, useState } from 'react'

interface Turn {
  role: 'user' | 'genie'
  text: string
  sql?: string
}

interface Canned {
  q: string
  a: string
  sql: string
}

const CANNED: Canned[] = [
  {
    q: 'Which lots are at risk this shift?',
    a: 'Three lots are above the risk threshold: L-26-0891 (18.7%, barbing) is on the line now, L-26-0887 (18.7%) already failed, and L-26-0888 (6.1%) is on hold.',
    sql: "SELECT lot_id, pfail, qc\nFROM bldemos.digital_thread.lots\nWHERE pfail >= 0.06\nORDER BY pfail DESC",
  },
  {
    q: "What's driving the barbing failures?",
    a: 'Barb depth is out of spec — 128.7 µm against a 108–116 µm window. RCA attributes it to Spindle 4 cutter wear: vibration is up 31% (2.8 mm/s) and the cutter is 17 days in service against a 14-day limit.',
    sql: "SELECT signal, spec, actual\nFROM feature_lot_wide\nWHERE lot_id = 'L-26-0891' AND stage = 'barbing'",
  },
  {
    q: 'Any work orders waiting on resin RES-2318?',
    a: 'One: work order for L-26-0894 (2-0 · PDO) is awaiting the line, blocked on resin lot RES-2318.',
    sql: "SELECT lot_id, product, stage\nFROM lots\nWHERE stage LIKE '%RES-2318%'",
  },
  {
    q: 'How does L-26-0891 compare to a passing lot?',
    a: 'Most of the thread matches L-26-0890. The material differences are barb depth (128.7 vs 111.4 µm), spindle vibration (2.8 vs 2.1 mm/s), and knot-pull tensile (19.0 vs 24.1 N).',
    sql: "SELECT signal, l1.value AS failed, l2.value AS passed\nFROM lot_signals l1 JOIN lot_signals l2 USING (signal)\nWHERE l1.lot_id='L-26-0891' AND l2.lot_id='L-26-0890'",
  },
]

const FALLBACK: Canned = {
  q: '',
  a: 'Here is what I found across the governed tables for this shift. (Demo response — in Phase 2 this runs as a live Genie query against Unity Catalog.)',
  sql: 'SELECT * FROM bldemos.digital_thread.lots\nWHERE shift = current_shift() LIMIT 50',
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
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [turns])

  const ask = (q: string) => {
    const hit = CANNED.find((c) => c.q === q)
    const ans = hit ?? FALLBACK
    setTurns((t) => [...t, { role: 'user', text: q }, { role: 'genie', text: ans.a, sql: ans.sql }])
    setDraft('')
  }

  const newChat = () => {
    setTurns([])
    setDraft('')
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
        <div className="flex items-center justify-between border-b border-[#1c2b3a] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-[15px] text-[#4fd1c5]">✦</span>
            <div>
              <div className="text-[15px] font-semibold text-[#dbe4ec]">Genie Agent</div>
              <div className="font-mono text-[10px] tracking-[0.1em] text-[#6f899e]">
                ask about lots · work orders · materials · QC
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={newChat}
              disabled={turns.length === 0}
              className={`flex h-7 items-center gap-1 rounded-md border px-2.5 font-mono text-[10px] tracking-[0.08em] transition-colors ${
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
                    <p className="text-[12.5px] leading-relaxed text-[#dbe4ec]">{t.text}</p>
                    {t.sql && <SqlBlock sql={t.sql} />}
                  </div>
                </div>
              ),
            )}
          </div>

          {/* suggestions */}
          <div className="mt-4">
            <div className="mb-2 font-mono text-[9.5px] tracking-[0.12em] text-[#4a5f73]">
              {turns.length === 0 ? 'TRY ASKING' : 'FOLLOW UP'}
            </div>
            <div className="flex flex-wrap gap-2">
              {CANNED.map((c) => (
                <button
                  key={c.q}
                  type="button"
                  onClick={() => ask(c.q)}
                  className="rounded-full border border-[#284056] px-3 py-1.5 text-left text-[11.5px] text-[#9db0c2] transition-colors hover:border-[#4fd1c5]/60 hover:text-[#dbe4ec]"
                >
                  {c.q}
                </button>
              ))}
            </div>
          </div>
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
              placeholder="Ask about a lot, work order, or material…"
              className="min-w-0 flex-1 rounded-[8px] border border-[#284056] bg-[#0b1622] px-3 py-2 text-[12.5px] text-[#dbe4ec] outline-none placeholder:text-[#4a5f73] focus:border-[#4fd1c5]/60"
            />
            <button
              type="submit"
              className="shrink-0 rounded-[8px] bg-[#4fd1c5] px-3.5 py-2 font-mono text-[11px] font-bold tracking-[0.08em] text-[#0a1017]"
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
