/**
 * Ask Genie — natural-language questions over the governed thread.
 * MOCK: answers are canned (medtech/data.ts GENIE_ANSWERS, keyword-matched) and
 * appear after a fixed delay. Only the first two show as suggestions; the rest
 * still answer when typed. The real Genie space ("Medtech Digital Thread", over
 * bldemos.medtech_digital_thread) is deployed by platform/ but not called from here.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../ui'
import { FQ, GENIE_ANSWERS, GENIE_FALLBACK } from '../medtech/data'
import { MockBadge, Panel } from '../medtech/ui'
import { useStore } from '../medtech/store'

interface Turn {
  role: 'user' | 'genie'
  text: string
  sql?: string
  columns?: string[]
  rows?: string[][]
}

/** `**bold**` and `` `code` `` inline; `- ` bullets as a list. */
function inline(t: string) {
  return t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) =>
    p.startsWith('**') ? (
      <strong key={i} className="font-semibold text-ink">
        {p.slice(2, -2)}
      </strong>
    ) : p.startsWith('`') ? (
      <code key={i} className="rounded bg-surface-sunken px-1 font-mono text-[12px]">
        {p.slice(1, -1)}
      </code>
    ) : (
      p
    ),
  )
}

function Answer({ text }: { text: string }) {
  const lines = text.split('\n').filter(Boolean)
  const bullets = lines.filter((l) => l.startsWith('- '))
  const paras = lines.filter((l) => !l.startsWith('- '))
  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-ink">
      {paras.map((p, i) => (
        <p key={i}>{inline(p)}</p>
      ))}
      {bullets.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5">
          {bullets.map((b, i) => (
            <li key={i}>{inline(b.slice(2))}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen((o) => !o)} className="text-[12px] font-medium text-info">
        {open ? '▾' : '▸'} {label}
      </button>
      {open && <div className="mt-1.5">{children}</div>}
    </div>
  )
}

export function AskGenie() {
  const { product } = useStore()
  const ANSWERS = GENIE_ANSWERS[product.id]
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [phase, setPhase] = useState(0)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [turns, pending])

  const ask = (q: string) => {
    if (pending || !q.trim()) return
    setTurns((t) => [...t, { role: 'user', text: q }])
    setDraft('')
    setPending(true)
    setPhase(0)
    const hit = ANSWERS.find((a) => a.q === q) ?? ANSWERS.find((a) => a.match.test(q)) ?? GENIE_FALLBACK
    // Paced like a warm Genie space: read the question, write SQL, run it (~3 s, a little jitter).
    const jitter = () => Math.round(Math.random() * 300)
    const t1 = 800 + jitter()
    const t2 = t1 + 1000 + jitter()
    const done = t2 + 900 + jitter()
    window.setTimeout(() => setPhase(1), t1)
    window.setTimeout(() => setPhase(2), t2)
    window.setTimeout(() => {
      setTurns((t) => [...t, { role: 'genie', text: hit.text, sql: hit.sql, columns: hit.columns, rows: hit.rows }])
      setPending(false)
    }, done)
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Panel
        title={
          <span className="flex items-center gap-2">
            <span className="text-[#14b8a6]">✦</span> Ask Genie <MockBadge />
          </span>
        }
        right={<span className="font-mono text-[12px] text-ink-muted">Genie space · {FQ}</span>}
      >
        <p className="-mt-1 text-[13.5px] text-ink-muted">
          Ask anything about the thread in plain English. Genie answers over Unity Catalog tables, as you, and shows the
          SQL it ran.
        </p>

        <div className="mt-4 space-y-4">
          {turns.map((t, i) =>
            t.role === 'user' ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-accent px-4 py-2 text-[13.5px] text-white">
                  {t.text}
                </div>
              </div>
            ) : (
              <div
                key={i}
                data-tour={i === turns.length - 1 ? 'genie-answer' : undefined}
                className="fade-up max-w-[92%] rounded-2xl rounded-bl-sm border border-line bg-surface-sunken px-4 py-3"
              >
                <Answer text={t.text} />
                {t.rows && t.rows.length > 0 && (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-surface">
                    <table className="w-full border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-line">
                          {t.columns!.map((c) => (
                            <th key={c} className="whitespace-nowrap px-3 py-1.5 text-left font-mono text-[11px] font-medium text-ink-muted">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {t.rows.map((r, ri) => (
                          <tr key={ri} className="border-b border-line last:border-0">
                            {r.map((c, ci) => (
                              <td key={ci} className={cx('whitespace-nowrap px-3 py-1.5', /^[\d.]+$/.test(c) && 'text-right tabular-nums')}>
                                {c}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {t.sql && (
                  <Disclosure label="View generated SQL">
                    <pre className="overflow-x-auto rounded-lg bg-surface-sunken border border-line p-3 font-mono text-[11.5px] leading-relaxed text-ink-muted">
                      {t.sql}
                    </pre>
                  </Disclosure>
                )}
              </div>
            ),
          )}
          {pending && (
            <div className="flex items-center gap-2 text-[13px] text-ink-muted">
              <span className="pulse-dot h-2 w-2 rounded-full bg-[#14b8a6]" />{' '}
              {['Reading your question…', 'Writing SQL…', 'Running the query…'][phase]}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {!pending && (
          <div data-tour="genie-suggestions" className={cx('grid gap-2 sm:grid-cols-2', turns.length ? 'mt-4' : 'mt-5')}>
            {ANSWERS.slice(0, 2).map((a, qi) => (
              <button
                key={a.q}
                type="button"
                data-tour={`genie-q-${qi}`}
                onClick={() => ask(a.q)}
                className="rounded-lg border border-line px-3 py-2.5 text-left text-[13px] text-ink transition-colors hover:border-[#14b8a6]/60 hover:bg-[#14b8a6]/[0.05]"
              >
                {a.q}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            ask(draft)
          }}
          className="mt-4 flex gap-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={pending}
            placeholder={`Ask about ${product.name}: suppliers, lots, shipments, surgeries…`}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#14b8a6] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={pending || !draft.trim()}
            className="rounded-lg bg-[#14b8a6] px-4 py-2.5 text-[13.5px] font-semibold text-white disabled:opacity-40"
          >
            Ask
          </button>
        </form>
        <p className="mt-2 text-[11.5px] text-ink-muted">Runs as you · Unity Catalog permissions apply · AI-generated, verify before acting</p>
      </Panel>
    </div>
  )
}
