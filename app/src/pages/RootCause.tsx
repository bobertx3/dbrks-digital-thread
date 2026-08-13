/**
 * Beat 2 — the finding.
 *
 * Structured as a three-step reveal so the CIO reaches the conclusion in the
 * same order the analysis did:
 *   1. Aggregate  — what the plant looked at for five years. Flat. Nothing here.
 *   2. Per mode   — split by failure mode and the signal appears, pointing two ways.
 *   3. Action     — narrow the window; here is what it recovers.
 *
 * The reveal is the argument. Showing the final chart cold loses it.
 */
import { useState } from 'react'

import { ViscosityUCurve } from '../charts/ViscosityUCurve'
import { ShapImportance } from '../charts/ShapImportance'
import { CorrelationHeatmap } from '../charts/CorrelationHeatmap'
import { useHeatmap, useShapGlobal, useViscosityCurve } from '../data/loader'
import {
  Callout,
  Card,
  Chip,
  ErrorState,
  KpiTile,
  MonoBadge,
  PageHeader,
  Segmented,
  Skeleton,
  SkeletonKpiRow,
} from '../ui'
import { Icon } from '../shell/Icon'

type Step = 'aggregate' | 'per-mode' | 'action'

const STEPS: { value: Step; label: string }[] = [
  { value: 'aggregate', label: '1 · What we saw' },
  { value: 'per-mode', label: '2 · Split by failure mode' },
  { value: 'action', label: '3 · The fix' },
]

export function RootCause() {
  const [step, setStep] = useState<Step>('aggregate')
  const curve = useViscosityCurve()
  const shap = useShapGlobal()
  const heat = useHeatmap()

  if (curve.error) return <ErrorState error={curve.error} what="the viscosity analysis" />

  const c = curve.data
  const shape = {
    aggregate: {
      title: 'Resin viscosity looked like noise for five years',
      sub: 'Total nonconformance rate against incoming resin intrinsic viscosity — the aggregate view.',
    },
    'per-mode': {
      title: 'Split by failure mode, the signal is unmistakable — and it points two ways',
      sub: 'The same lots, the same variable. Barbing failures fall as viscosity rises; loop-weld failures rise.',
    },
    action: {
      title: 'Narrow the incoming acceptance window and both tails disappear',
      sub: 'The green band is the proposed window. It is a specification change, not capital equipment.',
    },
  }[step]

  return (
    <>
      <PageHeader
        title="Root Cause Explorer"
        subtitle="Why five years of dashboards missed the strongest driver of Threadafix failures"
        badge={<MonoBadge>bldemos.digital_thread.shap_values</MonoBadge>}
      />

      {/* KPI row */}
      {curve.isLoading || !c ? (
        <SkeletonKpiRow count={4} />
      ) : (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiTile
            label="Correlation with all failures"
            value={`r = ${c.pearson_r >= 0 ? '+' : ''}${c.pearson_r.toFixed(2)}`}
            caption={`Ranked #${c.correlation_rank} of ${c.feature_count} — and dropped`}
            tone="ink"
          />
          <KpiTile
            label="SHAP rank, per failure mode"
            value={`#${c.shap_rank}`}
            caption="Strongest driver in the model"
            emphasis
          />
          <KpiTile
            label="NC rate — current window"
            value={`${c.weighted_rate_now_pct.toFixed(1)}%`}
            caption={`IV ${c.current_spec.low}–${c.current_spec.high} dL/g`}
            tone="bad"
          />
          <KpiTile
            label="NC rate — proposed window"
            value={`${c.weighted_rate_proposed_pct.toFixed(1)}%`}
            caption={`IV ${c.proposed_spec.low}–${c.proposed_spec.high} dL/g`}
            tone="good"
          />
        </div>
      )}

      {/* The reveal */}
      <Card
        className="mt-4"
        title={shape.title}
        subtitle={shape.sub}
        badge={<Segmented value={step} options={STEPS} onChange={setStep} />}
      >
        {curve.isLoading || !c ? (
          <Skeleton className="h-[380px] w-full" />
        ) : (
          <>
            <ViscosityUCurve curve={c} aggregateOnly={step === 'aggregate'} />

            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {step === 'aggregate' && (
                <>
                  <Callout tone="ink">
                    A Pearson correlation of{' '}
                    <strong className="font-mono">
                      {c.pearson_r >= 0 ? '+' : ''}
                      {c.pearson_r.toFixed(2)}
                    </strong>{' '}
                    is indistinguishable from no relationship. On the correlation heatmap this
                    feature ranked {c.correlation_rank}th of {c.feature_count} and was set aside.
                  </Callout>
                  <Callout
                    tone="warn"
                    term="Pearson correlation"
                    gloss="measures only straight-line association — it is blind to a U-shape"
                  />
                  <Callout tone="ink">
                    Every proposed fix at this point was capital equipment, because the stations were
                    the only place the data seemed to point.
                  </Callout>
                </>
              )}

              {step === 'per-mode' && (
                <>
                  <Callout tone="accent">
                    Two effects, opposite directions, same variable. Summed together they cancel —
                    which is exactly why the aggregate line is flat.
                  </Callout>
                  <Callout
                    tone="warn"
                    term="Barbing"
                    gloss="cutting the directional barbs into the suture filament"
                  >
                    Fails when the resin is <strong>too soft</strong> — the barb tears rather than
                    cuts cleanly.
                  </Callout>
                  <Callout
                    tone="warn"
                    term="Loop welding"
                    gloss="fusing the anchor loop at the end of the strand"
                  >
                    Fails when the resin is <strong>too stiff</strong> — the weld does not fully
                    fuse.
                  </Callout>
                </>
              )}

              {step === 'action' && (
                <>
                  <Callout tone="good">
                    Narrowing the incoming window to{' '}
                    <strong className="font-mono">
                      {c.proposed_spec.low}–{c.proposed_spec.high} dL/g
                    </strong>{' '}
                    cuts the lot-weighted nonconformance rate from{' '}
                    <strong>{c.weighted_rate_now_pct.toFixed(1)}%</strong> to{' '}
                    <strong>{c.weighted_rate_proposed_pct.toFixed(1)}%</strong>.
                  </Callout>
                  <Callout
                    tone="ink"
                    term="Intrinsic viscosity (IV)"
                    gloss="a molecular-weight proxy already recorded on every incoming resin CoA"
                  >
                    We are not measuring anything new. We are accepting against a tighter window.
                  </Callout>
                  <Callout tone="warn">
                    Tightening an incoming specification is a <strong>change-control</strong> action
                    with supplier impact — it needs quality and procurement sign-off, not just a
                    scheduling change.
                  </Callout>
                </>
              )}
            </div>
          </>
        )}
      </Card>

      {/* Supporting evidence */}
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card
          title={shap.data?.title ?? 'Feature importance'}
          subtitle={shap.data?.subtitle}
          badge={
            shap.data ? (
              <MonoBadge>run {shap.data.mlflow_run_id}</MonoBadge>
            ) : undefined
          }
        >
          {shap.isLoading || !shap.data ? (
            <Skeleton className="h-[340px] w-full" />
          ) : (
            <>
              <ShapImportance shap={shap.data} />
              <p className="mt-3 text-[12.5px] leading-relaxed text-ink-muted">
                {shap.data.note}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Chip tone="accent">CMA · material attribute</Chip>
                <Chip tone="info">CPP · process parameter</Chip>
                <span className="text-[12px] text-ink-muted">
                  One is fixed at receiving, the other at scheduling — two owners, two fixes.
                </span>
              </div>
            </>
          )}
        </Card>

        <Card
          title={heat.data?.title ?? 'Correlation by failure mode'}
          subtitle={heat.data?.subtitle}
          badge={<MonoBadge>legacy view</MonoBadge>}
        >
          {heat.isLoading || !heat.data ? (
            <Skeleton className="h-[300px] w-full" />
          ) : (
            <>
              <CorrelationHeatmap heatmap={heat.data} />
              <Callout tone="warn" className="mt-3">
                {heat.data.callout}
              </Callout>
            </>
          )}
        </Card>
      </div>

      {/* The honesty note — RCA vs prediction */}
      <div className="mt-4 rounded-card border border-line bg-surface-sunken p-4">
        <div className="flex items-start gap-3">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          <p className="text-[13px] leading-relaxed text-ink-muted">
            <strong className="text-ink">On terminology.</strong> This page is retrospective
            root-cause analysis over lots that have already been dispositioned — the correct setting
            for RCA, which under{' '}
            <span className="font-mono text-[12.5px]">21 CFR 820.100</span> is conducted within a
            nonconformance investigation or CAPA. Where the agent scores a lot that has{' '}
            <em>not yet run</em>, it reports <strong className="text-ink">predicted risk drivers</strong>,
            not a root cause. The two are kept deliberately separate throughout this application.
          </p>
        </div>
      </div>
    </>
  )
}
