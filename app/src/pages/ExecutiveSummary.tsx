/**
 * Beat 1 — the money.
 *
 * The CIO reads this page for ten seconds and should leave with one sentence:
 * "$4M in scrap, half of it preventable, no capital required." Everything else
 * on the page exists to make that sentence survive scrutiny.
 */
import { RoiBridge } from '../charts/RoiBridge'
import { SpendTrend } from '../charts/SpendTrend'
import { useRoi } from '../data/loader'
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
  SkeletonKpiRow,
} from '../ui'
import { Icon } from '../shell/Icon'
import type { PageId } from '../shell/nav'

export function ExecutiveSummary({ onNavigate }: { onNavigate: (p: PageId) => void }) {
  const { data: roi, isLoading, error } = useRoi()

  if (error) return <ErrorState error={error} what="the executive summary" />

  return (
    <>
      <PageHeader
        title="Executive Summary"
        subtitle="Threadafix manufacturing failures — what they cost, what is causing them, what we can recover"
        badge={<MonoBadge>board view</MonoBadge>}
      />

      {/* Narrative */}
      {isLoading || !roi ? (
        <Skeleton className="h-[220px] w-full rounded-card" />
      ) : (
        <Card sunken title={roi.narrative.title}>
          <div className="space-y-3">
            {roi.narrative.paragraphs.map((p, i) => (
              <p key={i} className="max-w-[105ch] text-[14.5px] leading-relaxed text-ink">
                {p}
              </p>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <Chip tone="ink">{roi.product}</Chip>
            <Chip tone="ink">{roi.plant}</Chip>
            <Chip tone="ink">{roi.period}</Chip>
            <span className="ml-auto text-[12px] italic text-ink-muted">
              Savings are modeled projections, not booked results.
            </span>
          </div>
        </Card>
      )}

      {/* The emphasis KPI row — exactly one per app, and this is it */}
      <div className="mt-4">
        {isLoading || !roi ? (
          <SkeletonKpiRow />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {roi.kpis.map((k) => (
              <KpiTile
                key={k.label}
                label={k.label}
                value={k.value}
                caption={k.caption}
                tone={k.tone}
                emphasis={k.tone === 'accent'}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bridge + trend */}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card
          title={
            roi
              ? `How $${(roi.headline.annual_scrap_usd / 1_000_000).toFixed(1)}M becomes $${(
                  (roi.headline.annual_scrap_usd - roi.headline.preventable_usd) / 1_000_000
                ).toFixed(1)}M`
              : 'The savings bridge'
          }
          subtitle="Two fixes, net of overlap. Every column carries its own basis — hover for the derivation."
          badge={<MonoBadge>simulated · 536 lots</MonoBadge>}
        >
          {isLoading || !roi ? (
            <Skeleton className="h-[320px] w-full" />
          ) : (
            <>
              <RoiBridge bridge={roi.bridge} />
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Callout tone="good">
                  <strong>Fix 1 — receiving.</strong> Narrow the incoming resin acceptance window.
                  Owned by Quality and Procurement.
                </Callout>
                <Callout tone="good">
                  <strong>Fix 2 — scheduling.</strong> Cap weld-station dwell time. Owned by
                  Manufacturing.
                </Callout>
              </div>
            </>
          )}
        </Card>

        <Card
          title="Scrap run-rate"
          subtitle="Monthly, with the projected glide after intervention"
          badge={
            roi ? (
              <Chip tone="good">
                ↓ ${(roi.headline.preventable_usd / 1_000_000).toFixed(1)}M/yr projected
              </Chip>
            ) : undefined
          }
        >
          {isLoading || !roi ? (
            <Skeleton className="h-[240px] w-full" />
          ) : (
            <>
              <SpendTrend roi={roi} />
              <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
                Adoption is modeled as a ramp, not a step — the projection approaches the post-fix
                run-rate over roughly two quarters rather than landing immediately.
              </p>
            </>
          )}
        </Card>
      </div>

      {/* The one-line takeaway + onward CTA */}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_auto]">
        <Card sunken>
          <div className="flex items-start gap-3">
            <Icon name="target" size={20} className="mt-0.5 shrink-0 text-accent" />
            <div>
              <h3 className="text-[15px] font-semibold text-ink">
                Why this was not found sooner
              </h3>
              <p className="mt-1.5 max-w-[95ch] text-[13.5px] leading-relaxed text-ink-muted">
                The strongest driver is non-monotonic: low resin viscosity causes one failure mode,
                high viscosity causes another. Because the two effects cancel in aggregate, a
                correlation-based review ranked viscosity 31st of 47 features and dropped it. It only
                surfaces when each failure mode is modeled separately and SHAP is read per mode —
                which is what the platform now does on every run.
              </p>
            </div>
          </div>
        </Card>
        <div className="flex items-end">
          <Button onClick={() => onNavigate('root-cause')} variant="outline">
            See the analysis <Icon name="arrow" size={16} />
          </Button>
        </div>
      </div>

      {roi && (
        <p className="mt-5 text-[12px] italic text-ink-muted">{roi.disclaimer}</p>
      )}
    </>
  )
}
