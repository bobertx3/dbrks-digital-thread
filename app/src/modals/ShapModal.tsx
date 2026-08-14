/**
 * SHAP Analysis — which features drive the predicted failures, and how.
 *
 * A ranked horizontal bar chart of each feature's share of the model's
 * explanatory power (mean |SHAP|), coloured by attribute type (material CMA /
 * process CPP / context) and tagged with its response shape. The callout carries
 * the load-bearing story: resin viscosity is the #1 driver yet ranked 31st on
 * the old correlation heatmap, because its effect is non-monotonic and cancels
 * in aggregate. A Retrain Model button re-runs the per-mode training (mocked).
 */
import { useState } from 'react'

import { Modal } from './Modal'
import { useShapGlobal } from '../data/loader'
import { cx } from '../ui'
import type { ShapFeature } from '../data/types'

const KIND_BAR: Record<ShapFeature['kind'], string> = {
  CMA: 'bg-good',
  CPP: 'bg-warn',
  context: 'bg-ink-muted/50',
}
const KIND_LABEL: Record<ShapFeature['kind'], string> = {
  CMA: 'material',
  CPP: 'process',
  context: 'context',
}

/** Plain-English tooltip for each SHAP response shape. */
function shapeHelp(shape: string): string {
  if (shape.includes('non-monotonic'))
    return 'Non-monotonic: both extremes raise risk (U-shaped) — too low AND too high both fail.'
  if (shape.includes('monotonic'))
    return 'Monotonic: risk moves steadily one way — more (↑) or less (↓) means more risk.'
  if (shape.includes('categorical'))
    return 'Categorical: a label, not a number (e.g. station, size) — risk varies by value, with no direction.'
  return ''
}

function Row({ f, max }: { f: ShapFeature; max: number }) {
  const pct = Math.round(f.gain_share * 100)
  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <div className="flex w-[230px] shrink-0 items-center gap-2">
        <span className="text-[13px] text-ink">{f.label}</span>
        <span
          className={cx(
            'rounded-full px-1.5 py-0.5 font-mono text-[9px] tracking-[0.06em]',
            f.kind === 'CMA'
              ? 'bg-good-tint text-good'
              : f.kind === 'CPP'
                ? 'bg-warn-tint text-warn'
                : 'bg-surface-sunken text-ink-muted',
          )}
        >
          {KIND_LABEL[f.kind]}
        </span>
      </div>
      <div className="relative h-4 flex-1 rounded-full bg-surface-sunken">
        <div
          className={cx('h-full rounded-full', KIND_BAR[f.kind])}
          style={{ width: `${(f.gain_share / max) * 100}%` }}
        />
      </div>
      <span
        title={shapeHelp(f.shape)}
        className="w-[80px] shrink-0 cursor-help text-right font-mono text-[11px] text-ink-muted underline decoration-dotted decoration-ink-muted/40 underline-offset-2"
      >
        {f.shape}
      </span>
      <span className="w-[40px] shrink-0 text-right font-mono text-[12px] font-semibold text-ink">
        {pct}%
      </span>
      {f.is_top2 && (
        <span className="w-[42px] shrink-0 rounded-full bg-accent-tint px-1.5 py-0.5 text-center font-mono text-[9px] font-semibold tracking-[0.06em] text-accent">
          TOP 2
        </span>
      )}
      {!f.is_top2 && <span className="w-[42px] shrink-0" />}
    </div>
  )
}

export function ShapModal({ onClose }: { onClose: () => void }) {
  const { data } = useShapGlobal()
  const [retrain, setRetrain] = useState<'idle' | 'running' | 'done'>('idle')

  const runRetrain = () => {
    setRetrain('running')
    window.setTimeout(() => setRetrain('done'), 1800)
  }

  if (!data) return null
  const feats = [...data.features].sort((a, b) => b.gain_share - a.gain_share)
  const max = feats[0].gain_share

  return (
    <Modal
      title="SHAP Analysis"
      tagline="what drives the failures"
      path={data.subtitle}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-good" /> material (CMA)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-warn" /> process (CPP)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-ink-muted/50" /> context
          </span>
          <em>Bar = share of the model&rsquo;s explanatory power. SHAP over dispositioned lots.</em>
        </div>
      }
    >
      <p className="max-w-[95ch] text-[13px] leading-relaxed text-ink-muted">
        How much each feature pushes a lot toward a <strong className="text-ink">predicted failure</strong>,
        from the per-failure-mode models. Two features carry{' '}
        <strong className="text-ink">{Math.round(data.top2_gain_share * 100)}%</strong> of the signal.
      </p>
      <p className="mt-1.5 max-w-[95ch] text-[11.5px] leading-relaxed text-ink-muted">
        The <strong className="text-ink">response shape</strong> (right column) is how a feature moves
        risk — <strong className="text-ink">monotonic</strong> (steadily one direction),{' '}
        <strong className="text-ink">non-monotonic</strong> (both extremes raise risk, like viscosity),
        or <strong className="text-ink">categorical</strong> (a label, not a number — risk varies by value).
        Hover any shape for detail.
      </p>

      <div className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
        {feats.map((f) => (
          <Row key={f.feature} f={f} max={max} />
        ))}
      </div>

      {/* The load-bearing story */}
      <div className="mt-4 rounded-card border border-accent-border bg-accent-tint p-4">
        <h3 className="text-[14px] font-semibold text-accent">Why the old tooling missed it</h3>
        <p className="mt-1.5 max-w-[110ch] text-[13px] leading-relaxed text-ink">
          <strong>Resin viscosity is the #1 driver</strong> here, yet it ranked{' '}
          <strong>31st</strong> on the legacy correlation heatmap. Its effect is{' '}
          <strong>non-monotonic</strong> — low viscosity drives barbing failures, high viscosity
          drives loop-weld failures — so it cancels in aggregate and a correlation review dropped it.
          It only appears when each failure mode is modeled separately and SHAP is read per mode.
        </p>
      </div>

      {/* Retrain */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface-sunken p-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-ink">Retrain the per-mode models</div>
          <div className="mt-0.5 font-mono text-[11.5px] text-ink-muted">
            {retrain === 'done'
              ? '✓ Retrained · threadafix_nc_classifier v5 registered · SHAP refreshed'
              : `current: ${data.model_version} · MLflow run ${data.mlflow_run_id}`}
          </div>
        </div>
        <button
          type="button"
          onClick={runRetrain}
          disabled={retrain === 'running'}
          className={cx(
            'shrink-0 rounded-tile border px-4 py-2 text-[13px] font-medium transition-colors',
            retrain === 'running'
              ? 'cursor-not-allowed border-line text-ink-muted'
              : 'border-accent bg-accent text-white hover:opacity-90',
          )}
        >
          {retrain === 'running' ? 'Retraining…' : retrain === 'done' ? 'Retrain again' : 'Retrain model'}
        </button>
      </div>
    </Modal>
  )
}
