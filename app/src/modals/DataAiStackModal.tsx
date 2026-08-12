/**
 * Layer-stack explainer. Every tile is a real platform capability; one layer —
 * Unified Governance — gets the accent band, because in a regulated plant that
 * is the layer that decides whether any of the rest is usable. Below the stack,
 * the five differentiators that make it one platform rather than a toolbox.
 */
import { Modal } from './Modal'
import { Icon } from '../shell/Icon'
import { cx } from '../ui'

interface Tile {
  label: string
  icon: string
  /** Optional definition shown under the label. */
  sub?: string
}

interface Layer {
  name: string
  tiles: Tile[]
  highlight?: boolean
}

const LAYERS: Layer[] = [
  {
    name: 'Agentic apps',
    tiles: [
      { label: 'Databricks Apps', icon: 'check-circle' },
      { label: 'AI/BI Dashboards', icon: 'stack' },
    ],
  },
  {
    name: 'Agentic work',
    tiles: [
      { label: 'Genie One', icon: 'sparkles' },
      { label: 'Genie Agents', icon: 'sparkles' },
      { label: 'Genie Ontology', icon: 'book' },
      { label: 'Agent Bricks', icon: 'brain' },
    ],
  },
  {
    name: 'Unified governance',
    highlight: true,
    tiles: [
      { label: 'Unity Catalog', icon: 'shield' },
      { label: 'UC Semantics', icon: 'book', sub: 'Metric Views · Glossary · Domains' },
      { label: 'Lineage', icon: 'git-branch' },
      { label: 'System Tables', icon: 'stack' },
      { label: 'Delta Sharing', icon: 'layers' },
      { label: 'AI Gateway', icon: 'shield' },
    ],
  },
  {
    name: 'Agentic data',
    tiles: [
      { label: 'Lakeflow', icon: 'layers' },
      { label: 'Lakehouse', icon: 'database' },
      { label: 'Lakebase', icon: 'database' },
    ],
  },
  {
    name: 'Open infrastructure',
    tiles: [
      { label: 'Delta Lake · Iceberg', icon: 'layers' },
      { label: 'Any cloud — S3 · ADLS · GCS', icon: 'stack' },
      { label: 'Any model', icon: 'brain' },
    ],
  },
]

const DIFFERENTIATORS: { title: string; body: string }[] = [
  { title: 'Any cloud', body: 'AWS, Azure, or GCP — the same platform runs anywhere your data lives.' },
  { title: 'Any LLM', body: 'Bring any foundation model and swap it without re-architecting the app.' },
  {
    title: 'Agentic work',
    body: 'Genie with a managed ontology becomes an AI coworker; Agent Bricks is a full-featured agent-orchestration platform.',
  },
  {
    title: 'Governed data',
    body: 'Organize, secure, and manage data — with data quality, data classification (tags), and lineage built in.',
  },
  {
    title: 'Unified',
    body: 'Fewer boundaries between features means less operational overhead and faster time to value.',
  },
]

export function DataAiStackModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="The Data + AI Platform"
      tagline="what STRATAFIX Line Intelligence is built on"
      onClose={onClose}
      footer={<em>One platform — any cloud, any model, governed end to end.</em>}
    >
      <div className="overflow-hidden rounded-card border border-line">
        {LAYERS.map((layer, i) => (
          <div
            key={layer.name}
            className={cx(
              'flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center',
              i > 0 && 'border-t border-line',
              layer.highlight ? 'border-accent-border bg-accent-tint' : 'bg-surface',
            )}
          >
            <div
              className={cx(
                'w-full shrink-0 text-[14px] font-semibold sm:w-[190px]',
                layer.highlight ? 'text-accent' : 'text-ink',
              )}
            >
              {layer.name}
            </div>
            <div className="flex flex-wrap gap-2">
              {layer.tiles.map((t) => (
                <span
                  key={t.label}
                  className="inline-flex items-center gap-2 rounded-tile border border-accent-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink"
                >
                  <Icon name={t.icon} size={15} className="text-accent" />
                  <span>
                    {t.label}
                    {t.sub && (
                      <span className="ml-1.5 font-normal text-ink-muted">· {t.sub}</span>
                    )}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Five key Databricks differentiators */}
      <div className="mt-4">
        <h3 className="mb-2.5 text-[14px] font-semibold text-ink">
          Five things that make it one platform
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {DIFFERENTIATORS.map((d, i) => (
            <div key={d.title} className="rounded-card border border-line bg-surface-sunken p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-tint text-[12px] font-semibold text-accent">
                  {i + 1}
                </span>
                <h4 className="text-[14px] font-semibold text-ink">{d.title}</h4>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{d.body}</p>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}
