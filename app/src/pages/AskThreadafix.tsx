/**
 * Beat 4 — anyone can ask.
 *
 * A Genie surface. Per the app-design skill, an AI answer is only trustworthy if
 * the user can see how it was produced and who it ran as, so all five are here:
 * identity badge, inspectable generated SQL, streaming status, a persistent
 * "verify" disclaimer, and empty/error handling.
 */
import { useState } from 'react'

import { useGenieExamples } from '../data/loader'
import {
  Button,
  Callout,
  Card,
  Chip,
  Empty,
  ErrorState,
  MonoBadge,
  PageHeader,
  Skeleton,
  cx,
} from '../ui'
import { Icon } from '../shell/Icon'
import type { GenieExample } from '../data/types'

type Status = 'idle' | 'streaming' | 'done'

export function AskThreadafix() {
  const { data, isLoading, error } = useGenieExamples()
  const [asked, setAsked] = useState<GenieExample | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [showSql, setShowSql] = useState(true)
  const [draft, setDraft] = useState('')

  const ask = (ex: GenieExample) => {
    setAsked(ex)
    setStatus('streaming')
    setDraft('')
    window.setTimeout(() => setStatus('done'), 1100)
  }

  if (error) return <ErrorState error={error} what="the Genie space" />

  return (
    <>
      <PageHeader
        title="Ask Threadafix"
        subtitle="Plain-English questions over the governed lot and SHAP tables — for the engineers who will not open a notebook"
        badge={<MonoBadge>Genie · governed NL→SQL</MonoBadge>}
      />

      {isLoading || !data ? (
        <Skeleton className="h-[500px] w-full rounded-card" />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          {/* Conversation */}
          <Card
            title={asked ? 'Answer' : 'Ask a question'}
            subtitle={
              asked
                ? undefined
                : 'Pick one of the seeded questions, or type your own. Genie resolves it against the governed tables.'
            }
            badge={
              <div className="flex items-center gap-2">
                {status === 'streaming' && <Chip tone="accent" dot>Generating</Chip>}
                {status === 'done' && <Chip tone="good">Answered</Chip>}
                <Chip tone="ink">
                  <Icon name="shield" size={13} /> robert.leach@
                </Chip>
              </div>
            }
          >
            {/* Composer */}
            <div className="mb-4 flex gap-2">
              <label htmlFor="genie-question" className="sr-only">
                Ask a question about the Threadafix manufacturing data
              </label>
              <input
                id="genie-question"
                name="genie-question"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="e.g. which resin lots are outside the proposed IV window?"
                className="flex-1 rounded-tile border border-line bg-surface px-3.5 py-2.5 text-[13.5px] text-ink placeholder:text-ink-muted focus:border-accent-border focus:outline-none"
              />
              <Button
                variant="solid"
                disabled={!draft.trim()}
                onClick={() => data.examples[0] && ask(data.examples[0])}
              >
                Ask
              </Button>
            </div>

            {!asked ? (
              <Empty
                title="No question asked yet"
                hint="The seeded questions on the right are the ones a process engineer actually asks on shift."
              />
            ) : (
              <div className="space-y-3">
                {/* The question */}
                <div className="rounded-tile border border-line bg-surface-sunken px-3.5 py-2.5">
                  <div className="lbl mb-1">Question</div>
                  <p className="text-[13.5px] text-ink">{asked.question}</p>
                </div>

                {status === 'streaming' ? (
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="mt-3 h-32 w-full" />
                  </div>
                ) : (
                  <>
                    {/* Generated SQL — never hide how the answer was computed */}
                    <div className="overflow-hidden rounded-tile border border-line">
                      <button
                        type="button"
                        onClick={() => setShowSql((s) => !s)}
                        className="flex w-full items-center gap-2 bg-surface-sunken px-3.5 py-2 text-left"
                      >
                        <Icon name="database" size={15} className="text-ink-muted" />
                        <span className="text-[12.5px] font-medium text-ink">Generated SQL</span>
                        <span className="ml-auto text-[11.5px] text-ink-muted">
                          {showSql ? 'hide' : 'show'}
                        </span>
                        <Icon
                          name="chevron"
                          size={14}
                          className={cx('text-ink-muted transition-transform', showSql && 'rotate-180')}
                        />
                      </button>
                      {showSql && (
                        <pre className="thin-scroll overflow-x-auto bg-surface px-3.5 py-3 font-mono text-[11.5px] leading-relaxed text-ink">
                          {asked.sql}
                        </pre>
                      )}
                    </div>

                    {/* Result table */}
                    <div className="thin-scroll overflow-x-auto rounded-tile border border-line">
                      <table className="w-full text-[12.5px]">
                        <thead>
                          <tr className="border-b border-line bg-surface-sunken">
                            {asked.columns.map((c) => (
                              <th
                                key={c}
                                className="whitespace-nowrap px-3 py-2 text-left font-mono text-[11.5px] font-medium text-ink-muted"
                              >
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {asked.rows.map((row, i) => (
                            <tr key={i} className="border-b border-line last:border-0">
                              {row.map((cell, j) => (
                                <td
                                  key={j}
                                  className={cx(
                                    'whitespace-nowrap px-3 py-2',
                                    typeof cell === 'number'
                                      ? 'font-mono tabular-nums text-ink'
                                      : 'text-ink',
                                  )}
                                >
                                  {String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* The answer */}
                    <div className="rounded-tile border border-accent-border bg-accent-tint p-3.5">
                      <div className="mb-1.5 flex items-center gap-2">
                        <Icon name="sparkles" size={15} className="text-accent" />
                        <span className="text-[12.5px] font-semibold text-accent">Genie</span>
                      </div>
                      <p className="text-[13.5px] leading-relaxed text-ink">{asked.answer}</p>
                    </div>

                    <p className="text-[11.5px] italic text-ink-muted">{data.disclaimer}</p>
                  </>
                )}
              </div>
            )}
          </Card>

          {/* Rail */}
          <div className="space-y-4">
            <Card title="Try these" subtitle="Seeded from real shift questions">
              <div className="space-y-2">
                {data.examples.map((ex) => (
                  <button
                    key={ex.question}
                    type="button"
                    onClick={() => ask(ex)}
                    className={cx(
                      'w-full rounded-tile border p-3 text-left text-[13px] leading-snug transition-colors',
                      asked?.question === ex.question
                        ? 'border-accent-border bg-accent-tint text-accent'
                        : 'border-line bg-surface text-ink hover:bg-surface-sunken',
                    )}
                  >
                    {ex.question}
                  </button>
                ))}
              </div>
            </Card>

            <Card title="Governance" sunken>
              <div className="space-y-3 text-[12.5px] leading-relaxed text-ink-muted">
                <div>
                  <div className="lbl mb-1.5">Tables in scope</div>
                  <div className="space-y-1">
                    {data.tables.map((t) => (
                      <div key={t} className="break-all font-mono text-[11px]">
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
                <Callout tone="ink">
                  <strong className="text-ink">Execution identity.</strong> {data.identity_note}
                </Callout>
                <p>
                  Genie answers only from the governed tables above. Unity Catalog row and column
                  permissions apply to the signed-in user, so the same question can return different
                  rows for different people — by design.
                </p>
              </div>
            </Card>

            <Card title="Genie vs. the agent" sunken>
              <div className="space-y-2.5 text-[12.5px] leading-relaxed text-ink-muted">
                <p>
                  <strong className="text-ink">Genie</strong> is open-ended exploration — ad hoc
                  questions, no fixed path. Right for an SME poking at the data.
                </p>
                <p>
                  <strong className="text-ink">Threadafix Agent</strong> is a fixed, auditable
                  workflow triggered per lot: same tools, same order, bounded actions, logged trace.
                </p>
                <p className="italic">
                  You would not want free-form natural language deciding a preventive action on a
                  medical device line. That is why both exist.
                </p>
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
