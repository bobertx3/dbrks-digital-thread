/**
 * Beat 3 — the agent acts.
 *
 * A lot sits in the release queue. The agent runs a pre-run risk assessment:
 * pulls the lot's feature row, checks the incoming resin CoA, scores it, attributes
 * the risk, finds comparable historical lots, and recommends a preventive action
 * bounded by the validated range. Then a human dispositions it.
 *
 * Tool calls stream in as cards. The replay is deterministic — it is a recording
 * of real tool names and real payload shapes, not a spinner and a canned answer.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

import { ShapWaterfall } from '../charts/ShapWaterfall'
import { ProcessTwin, buildTwin } from '../charts/ProcessTwin'
import { agentTrace, guardrailTraces, useLotQueue, useShapLocal } from '../data/loader'
import {
  Button,
  Callout,
  Card,
  Chip,
  ErrorState,
  KpiTile,
  MonoBadge,
  PageHeader,
  Skeleton,
  cx,
} from '../ui'
import { Icon } from '../shell/Icon'
import type { QueuedLot, TraceStep } from '../data/types'

const TOOL_ICON: Record<string, string> = {
  get_lot_context: 'database',
  check_material_lot: 'layers',
  predict_lot_risk: 'brain',
  explain_risk: 'target',
  find_similar_lots: 'git-branch',
  recommend_preventive_action: 'wrench',
  notify_engineer: 'bell',
}

/**
 * Risk thresholds are relative to the ~4.4% baseline rate for lots inside the
 * proposed IV window, not to an absolute 50/50 scale. A 20% predicted rate is
 * roughly 5× baseline and is genuinely actionable, so the bands are set there.
 */
const RISK_ELEVATED = 0.1
const RISK_HIGH = 0.18

function riskTone(r: number | null) {
  if (r == null) return 'ink' as const
  if (r >= RISK_HIGH) return 'bad' as const
  if (r >= RISK_ELEVATED) return 'warn' as const
  return 'good' as const
}

function pct(r: number | null) {
  return r == null ? '—' : `${(r * 100).toFixed(1)}%`
}

// ── Tool-call card ────────────────────────────────────────────────────────────
function ToolCard({ step, done }: { step: Extract<TraceStep, { kind: 'tool' }>; done: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="fade-up rounded-tile border border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left"
      >
        <span
          className={cx(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
            done
              ? 'border-good/25 bg-good-tint text-good'
              : 'border-accent-border bg-accent-tint text-accent',
          )}
        >
          <Icon name={TOOL_ICON[step.tool] ?? 'list'} size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[13px] font-medium text-ink">{step.tool}</span>
          <span className="block truncate text-[11.5px] text-ink-muted">
            {Object.entries(step.args)
              .map(([k, v]) => `${k}=${String(v)}`)
              .join(' · ')}
          </span>
        </span>
        {done ? (
          <Icon name="check" size={15} className="shrink-0 text-good" />
        ) : (
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent pulse-dot" />
        )}
        <Icon
          name="chevron"
          size={14}
          className={cx('shrink-0 text-ink-muted transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <pre className="thin-scroll max-h-56 overflow-auto border-t border-line bg-surface-sunken px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-ink-muted">
          {JSON.stringify(step.result, null, 2)}
        </pre>
      )}
    </div>
  )
}

// ── Markdown-lite renderer for the agent's closing summary ────────────────────
function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-2.5">
      {text.split('\n\n').map((para, i) => (
        <p key={i} className="text-[13.5px] leading-relaxed text-ink">
          {para.split(/(\*\*[^*]+\*\*)/g).map((seg, j) =>
            seg.startsWith('**') && seg.endsWith('**') ? (
              <strong key={j} className="font-semibold">
                {seg.slice(2, -2)}
              </strong>
            ) : (
              seg
            ),
          )}
        </p>
      ))}
    </div>
  )
}

export function LineReadiness() {
  const { data: queue, isLoading, error } = useLotQueue()
  const { data: shapLocal } = useShapLocal()

  const [selected, setSelected] = useState<string | null>(null)
  const [visible, setVisible] = useState(0)
  const [running, setRunning] = useState(false)
  const timers = useRef<number[]>([])

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  /** Pick the trace that matches the selected lot's scenario. */
  const traceFor = (lot: QueuedLot) => {
    if (lot.scenario === 'missing_coa') return guardrailTraces.missing_input
    if (lot.scenario === 'out_of_spec') return guardrailTraces.change_control
    return agentTrace
  }

  const selectedLot = queue?.lots.find((l) => l.lot_id === selected) ?? null
  const trace = selectedLot ? traceFor(selectedLot) : null

  const run = (lot: QueuedLot) => {
    clearTimers()
    setSelected(lot.lot_id)
    setVisible(0)
    setRunning(true)

    const steps = traceFor(lot).steps
    let elapsed = 0
    steps.forEach((s, i) => {
      elapsed += s.delay_ms
      const id = window.setTimeout(() => {
        setVisible(i + 1)
        if (i === steps.length - 1) setRunning(false)
      }, elapsed)
      timers.current.push(id)
    })
  }

  const skip = () => {
    clearTimers()
    if (trace) setVisible(trace.steps.length)
    setRunning(false)
  }

  if (error) return <ErrorState error={error} what="the lot release queue" />

  const assessed = queue?.lots.filter((l) => l.predicted_risk != null) ?? []
  const highRisk = assessed.filter((l) => (l.predicted_risk ?? 0) >= RISK_HIGH)
  const blocked = queue?.lots.filter((l) => l.assessment_state === 'blocked_missing_input') ?? []

  return (
    <>
      <PageHeader
        title="Line Readiness"
        subtitle="Lots awaiting release — each scored before the line starts, so the fix happens before the scrap"
        badge={<MonoBadge>bldemos.digital_thread.feature_lot_wide</MonoBadge>}
      />

      {isLoading || !queue ? (
        <Skeleton className="h-[120px] w-full rounded-card" />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiTile
            label="Lots in queue"
            value={String(queue.queued)}
            caption="Awaiting release · Lines 3 & 4"
          />
          <KpiTile
            label="High predicted risk"
            value={String(highRisk.length)}
            caption={`≥ ${(RISK_HIGH * 100).toFixed(0)}% — over 4× the in-window baseline`}
            tone="bad"
          />
          <KpiTile
            label="Blocked — incomplete CoA"
            value={String(blocked.length)}
            caption="Missing a material attribute"
            tone="warn"
          />
          <KpiTile
            label="Units at risk"
            value={highRisk.reduce((s, l) => s + l.planned_units, 0).toLocaleString()}
            caption={`Across ${highRisk.length} high-risk lot${highRisk.length === 1 ? '' : 's'}`}
            tone="warn"
          />
        </div>
      )}

      {/* Process twin — where in the line this lot's risk actually lands */}
      {selectedLot && (
        <Card
          className="mt-4"
          title="Process twin — where the risk lands on the line"
          subtitle={
            selectedLot.predicted_mode
              ? `${selectedLot.lot_id} · the material attribute is fixed at station 1; the failure appears at station 4 or 5. That distance is why this was hard to see.`
              : `${selectedLot.lot_id} · all stations in control for this lot.`
          }
          badge={
            <div className="flex items-center gap-2">
              <Chip tone="info">CMA · set at receiving</Chip>
              <Chip tone="warn">CPP · set at scheduling</Chip>
            </div>
          }
        >
          <ProcessTwin
            stations={buildTwin({
              iv: selectedLot.resin_iv_dlg,
              ivInProposedWindow: selectedLot.iv_vs_proposed_spec === 'In window',
              dwellMinutes: selectedLot.weld_dwell_minutes_planned,
              dwellCap: 45,
              moisturePct: selectedLot.resin_moisture_pct,
              predictedMode: selectedLot.predicted_mode,
            })}
          />
          <Callout tone="ink" className="mt-3">
            Barbing fails when the resin is <strong>too soft</strong>; loop welding fails when it is{' '}
            <strong>too stiff</strong>. Both are decided by one number accepted at station 1 — which
            is why a station-by-station review never found it.
          </Callout>
        </Card>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,420px)_1fr]">
        {/* Queue */}
        <Card
          title="Release queue"
          subtitle="Ranked by predicted risk. Select a lot to run its pre-run assessment."
        >
          {isLoading || !queue ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-[74px] w-full" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {[...queue.lots]
                .sort((a, b) => (b.predicted_risk ?? -1) - (a.predicted_risk ?? -1))
                .map((lot) => {
                  const active = lot.lot_id === selected
                  const blocked = lot.assessment_state === 'blocked_missing_input'
                  return (
                    <button
                      key={lot.lot_id}
                      type="button"
                      onClick={() => run(lot)}
                      className={cx(
                        'w-full rounded-tile border p-3 text-left transition-colors',
                        active
                          ? 'border-accent-border bg-accent-tint'
                          : 'border-line bg-surface hover:bg-surface-sunken',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-medium text-ink">
                          {lot.lot_id}
                        </span>
                        {blocked ? (
                          <Chip tone="warn">Blocked</Chip>
                        ) : (
                          <Chip tone={riskTone(lot.predicted_risk)}>
                            {pct(lot.predicted_risk)}
                          </Chip>
                        )}
                      </div>
                      <div className="mt-1 truncate text-[12px] text-ink-muted">
                        {lot.product_family} · {lot.suture_size_usp} · {lot.line}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] text-ink-muted">
                        <span>IV {lot.resin_iv_dlg}</span>
                        <span>dwell {lot.weld_dwell_minutes_planned}m</span>
                        {lot.predicted_mode && (
                          <span className="text-warn">{lot.predicted_mode}</span>
                        )}
                      </div>
                    </button>
                  )
                })}
            </div>
          )}
        </Card>

        {/* Agent panel */}
        <Card
          title={
            selectedLot
              ? `Pre-run risk assessment — ${selectedLot.lot_id}`
              : 'Pre-run risk assessment'
          }
          subtitle={
            trace && 'guardrail' in trace
              ? `Guardrail demonstration — ${trace.guardrail}`
              : 'The agent scores the lot, attributes the risk, and recommends a bounded preventive action.'
          }
          badge={
            <div className="flex items-center gap-2">
              {running && <Chip tone="accent" dot>Running</Chip>}
              {trace && !running && visible > 0 && <Chip tone="good">Complete</Chip>}
              <MonoBadge>threadafix-agent-endpoint</MonoBadge>
            </div>
          }
        >
          {!selectedLot || !trace ? (
            <div className="flex flex-col items-center justify-center rounded-tile border border-dashed border-line px-6 py-16 text-center">
              <Icon name="play" size={22} className="text-ink-muted" />
              <p className="mt-3 text-[14px] font-medium text-ink">Select a lot from the queue</p>
              <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                The agent runs a seven-tool assessment before the line starts. Try the highest-risk
                lot first, then the blocked one to see the guardrails.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between gap-3 rounded-tile border border-line bg-surface-sunken px-3.5 py-2.5">
                <div className="min-w-0 text-[12.5px] text-ink-muted">
                  <span className="font-medium text-ink">Trigger</span> ·{' '}
                  {'trigger' in trace ? trace.trigger : 'Lot queued for release'}
                </div>
                {running && (
                  <Button variant="ghost" onClick={skip}>
                    Skip animation
                  </Button>
                )}
              </div>

              <div className="space-y-2.5">
                {trace.steps.slice(0, visible).map((step, i) => {
                  const isLast = i === visible - 1
                  if (step.kind === 'thinking') {
                    return (
                      <div key={i} className="fade-up flex items-start gap-2.5 px-1">
                        <Icon name="brain" size={15} className="mt-0.5 shrink-0 text-ink-muted" />
                        <p className="text-[13px] italic leading-relaxed text-ink-muted">
                          {step.text}
                        </p>
                      </div>
                    )
                  }
                  if (step.kind === 'tool') {
                    return <ToolCard key={i} step={step} done={!isLast || !running} />
                  }
                  return (
                    <div
                      key={i}
                      className="fade-up rounded-tile border border-accent-border bg-accent-tint p-4"
                    >
                      <div className="mb-2 flex items-center gap-2">
                        <Icon name="sparkles" size={16} className="text-accent" />
                        <span className="text-[13px] font-semibold text-accent">
                          Agent recommendation
                        </span>
                      </div>
                      <Prose text={step.text} />
                    </div>
                  )
                })}
              </div>

              {/* Disposition — the human decision, always */}
              {!running && visible === trace.steps.length && (
                <div className="fade-up mt-4 border-t border-line pt-4">
                  {selectedLot.scenario === 'missing_coa' ? (
                    <Callout tone="warn">
                      <strong>Guardrail — never impute.</strong> The agent stopped rather than
                      estimate a missing moisture value. An imputed number would have produced a
                      risk score that looks authoritative and is not.
                    </Callout>
                  ) : selectedLot.scenario === 'out_of_spec' ? (
                    <Callout tone="warn">
                      <strong>Guardrail — validated range.</strong> No parameter inside the validated
                      range fixes this lot, so the agent escalated to material review and change
                      control instead of proposing a workaround.
                    </Callout>
                  ) : (
                    <>
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <Chip tone="good">Inside validated range</Chip>
                        <Chip tone="good">No change control required</Chip>
                        <Chip tone="ink">Routed to M. Alvarez</Chip>
                      </div>
                      <Callout tone="ink">
                        <strong>The agent recommends; a named human dispositions.</strong> Release,
                        hold, and rejection decisions remain with the process engineer. Every
                        recommendation and its disposition is written to{' '}
                        <span className="font-mono text-[12px]">agent_actions</span> for audit.
                      </Callout>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="solid">Accept — apply 43 min dwell</Button>
                        <Button variant="outline">Modify</Button>
                        <Button variant="ghost">Reject &amp; annotate</Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Local attribution for the demo lot */}
      {selectedLot?.scenario === 'high_iv_high_dwell' && shapLocal && !running && visible > 0 && (
        <Card
          className="mt-4"
          title="Why this lot — local SHAP attribution"
          subtitle={shapLocal.disclaimer}
          badge={<MonoBadge>{shapLocal.model_version}</MonoBadge>}
        >
          <ShapWaterfall shap={shapLocal} />
        </Card>
      )}
    </>
  )
}
