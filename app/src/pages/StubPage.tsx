/**
 * Depth pages, outlined not built.
 *
 * These are deliberately thin: the CIO demo is five minutes on four pages, and
 * spreading effort across nine would have cost the four that matter. Each stub
 * states what it will hold and where its data comes from, so the nav reads as a
 * complete product rather than a dead end.
 */
import { Card, Chip, PageHeader, Button, MonoBadge } from '../ui'
import { Icon } from '../shell/Icon'
import type { PageId } from '../shell/nav'

const SPEC: Record<
  string,
  { subtitle: string; source: string; contents: string[]; next?: PageId; nextLabel?: string }
> = {
  'how-it-works': {
    subtitle: 'The narrative on-ramp — how a lot becomes a prediction becomes an action',
    source: 'static',
    contents: [
      'The four-beat story in one scrollable page, for viewers arriving without a presenter',
      'Glossary of the manufacturing and quality terms used throughout (CMA, CPP, CQA, IV, NC, CAPA)',
      'What is deployed versus illustrative, stated plainly',
    ],
    next: 'executive-summary',
    nextLabel: 'Start with the money',
  },
  nonconformance: {
    subtitle: 'Failure modes, Pareto, and station z-scores over the historical population',
    source: 'bldemos.digital_thread.nonconformances',
    contents: [
      'Pareto of nonconformance modes with cumulative share — barbing and loop weld dominate',
      'Station z-score scatter with mean and 2σ bands, coloured by automatic versus manual control',
      'The finding that no single station is an outlier, which is what moved the search upstream to materials',
    ],
    next: 'root-cause',
    nextLabel: 'See the root cause analysis',
  },
  genealogy: {
    subtitle: 'Supplier → resin lot → suture lot → station → disposition',
    source: 'bldemos.digital_thread.feature_lot_wide + resin_lots',
    contents: [
      'Sankey traversal of the digital thread itself — the join that makes a material attribute reachable from a failure',
      'Forward trace: given a resin lot, which suture lots consumed it and how did they end',
      'Backward trace: given a nonconformance, which supplier and resin lot it came from',
    ],
  },
  'agent-activity': {
    subtitle: 'Every recommendation, its trace, and who dispositioned it',
    source: 'bldemos.digital_thread.agent_actions',
    contents: [
      'Chronological log of pre-run assessments with predicted risk and recommended action',
      'Disposition outcome per recommendation — accepted, modified, or rejected, and by whom',
      'Guardrail events: assessments blocked on missing inputs, and escalations to change control',
      'This table is the audit trail that makes the workflow defensible in a regulated plant',
    ],
  },
  provenance: {
    subtitle: 'Model version, training approach, data freshness, and open questions',
    source: 'MLflow + Unity Catalog',
    contents: [
      'Model card: one classifier per failure mode, metrics, MLflow run, @champion alias',
      'Freshness per table with the pipeline that last wrote it',
      'The full disclaimer set and the open terminology questions still pending with the plant team',
    ],
  },
}

export function StubPage({
  id,
  label,
  onNavigate,
}: {
  id: PageId
  label: string
  onNavigate: (p: PageId) => void
}) {
  const spec = SPEC[id]
  if (!spec) return null

  return (
    <>
      <PageHeader
        title={label}
        subtitle={spec.subtitle}
        badge={<MonoBadge>{spec.source}</MonoBadge>}
      />

      <Card sunken>
        <div className="flex items-start gap-3">
          <Icon name="layers" size={20} className="mt-0.5 shrink-0 text-ink-muted" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-ink">Outlined for the follow-up</h2>
              <Chip tone="ink">Depth page</Chip>
            </div>
            <p className="mt-1.5 max-w-[90ch] text-[13.5px] leading-relaxed text-ink-muted">
              The CIO demo is five minutes across four pages. This one is scoped and its data
              contract is defined, but it is intentionally unbuilt — the effort went into the pages
              on the demo path instead. Here is what it will hold:
            </p>
            <ul className="mt-3 space-y-2">
              {spec.contents.map((c) => (
                <li key={c} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink">
                  <Icon name="check" size={15} className="mt-0.5 shrink-0 text-good" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
            {spec.next && (
              <div className="mt-4">
                <Button onClick={() => onNavigate(spec.next!)}>
                  {spec.nextLabel} <Icon name="arrow" size={15} />
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>
    </>
  )
}
