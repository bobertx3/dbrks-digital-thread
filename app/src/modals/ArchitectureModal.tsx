/**
 * Architecture — reformatted around the governed platform.
 *
 *   INGEST ──load──▶ [ AGENTS  (act on the governed data · call the model)
 *                      ───────────────────────────────────────────────────
 *                      UNITY CATALOG · GOVERNED LAKEHOUSE
 *                        medallion → Gold · feature_lot_wide
 *                        MLOps trains on Gold → served risk model ] ──serve──▶ EXPERIENCE
 *
 * The Agents band sits horizontally on top of Unity Catalog: the Stratafix
 * Agent and the Genie Agent read the Gold data and call the served model,
 * using the Genie Ontology as their semantic layer. Data animates from ingest
 * into the lakehouse, through the medallion, and from the agents down onto the
 * governed data.
 */
import { Modal } from './Modal'
import { cx } from '../ui'

// ── Cards ───────────────────────────────────────────────────────────────────
function Card({
  title,
  sub,
  accent,
  gold,
  w = 'w-[140px]',
}: {
  title: string
  sub: string
  accent?: boolean
  gold?: boolean
  w?: string
}) {
  return (
    <div
      className={cx(
        'shrink-0 rounded-tile border bg-surface px-3 py-2.5',
        w,
        gold
          ? 'border-warn ring-1 ring-warn/40'
          : accent
            ? 'border-accent ring-1 ring-accent/40'
            : 'border-line',
      )}
    >
      <div className="text-[12.5px] font-semibold leading-tight text-ink">{title}</div>
      <div className="mt-1 font-mono text-[10px] leading-snug text-ink-muted">{sub}</div>
    </div>
  )
}

// ── Animated connectors ───────────────────────────────────────────────────────
/** Horizontal zone-to-zone connector: coral packets flow left → right. */
function FlowH({ label }: { label: string }) {
  return (
    <div className="flex shrink-0 flex-col items-center justify-center px-1">
      <div className="relative h-px w-16 bg-accent/25">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="flow-x top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-accent"
            style={{ animationDelay: `${i * 0.9}s` }}
          />
        ))}
      </div>
      <span className="mt-2 whitespace-nowrap font-mono text-[9px] tracking-[0.1em] text-accent">
        {label}
      </span>
    </div>
  )
}

/** Vertical connector agents → lakehouse: coral packets flow top → bottom. */
function FlowV({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-6 w-px bg-accent/25">
        {[0, 1].map((i) => (
          <span
            key={i}
            className="flow-y left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-accent"
            style={{ animationDelay: `${i * 1.1}s` }}
          />
        ))}
      </div>
      <span className="mt-1 whitespace-nowrap font-mono text-[8.5px] tracking-[0.1em] text-accent">
        {label}
      </span>
    </div>
  )
}

/** Short in-pipeline connector between medallion / MLOps cards (grey packet). */
function MiniFlow() {
  return (
    <div className="relative mx-0.5 h-px w-5 self-center bg-line">
      <span className="flow-x top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-ink-muted/70" />
    </div>
  )
}

/**
 * The digital thread, drawn: three separate source strands braid into one green
 * thread at Gold (one row per lot), then continue as a single connected record.
 * Green throughout to tie it to the governed lakehouse above.
 */
function ThreadBraid() {
  const G = '#137C55' // good/green, light theme
  const M = '#6B7280' // ink-muted, light theme
  const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace'
  return (
    <svg viewBox="0 0 500 116" className="h-[108px] w-[480px] shrink-0">
      {/* as-designed (spec) + as-built (actuals) sources */}
      <text x="0" y="18" fill={G} fontSize="10" fontFamily={mono}>spec · master recipe</text>
      <text x="0" y="44" fill={M} fontSize="10" fontFamily={mono}>material cert</text>
      <text x="0" y="66" fill={M} fontSize="10" fontFamily={mono}>machine telemetry</text>
      <text x="0" y="92" fill={M} fontSize="10" fontFamily={mono}>work order + QC</text>

      {/* spec strand — dashed = as-designed */}
      <path d="M128,14 C205,14 210,55 254,55" fill="none" stroke={G} strokeWidth="2" strokeDasharray="4 3" />
      {/* actuals — solid = as-built */}
      <path d="M128,40 C208,40 212,55 254,55" fill="none" stroke={G} strokeWidth="2" opacity="0.85" />
      <path d="M128,62 C208,62 212,55 254,55" fill="none" stroke={G} strokeWidth="2" opacity="0.85" />
      <path d="M128,88 C205,88 210,55 254,55" fill="none" stroke={G} strokeWidth="2" opacity="0.85" />

      {/* weave point = the Gold row */}
      <circle cx="254" cy="55" r="7" fill={G} />
      <text x="254" y="36" fill={G} fontSize="10" fontWeight="600" textAnchor="middle" fontFamily={mono}>
        GOLD
      </text>

      {/* one thread out — with faint ghosts to imply "every lot" */}
      <path d="M261,49 L420,49" fill="none" stroke={G} strokeWidth="1.5" opacity="0.3" />
      <path d="M261,61 L420,61" fill="none" stroke={G} strokeWidth="1.5" opacity="0.3" />
      <path d="M261,55 L432,55" fill="none" stroke={G} strokeWidth="3" />
      <path d="M442,55 l-11,-5.5 l0,11 z" fill={G} />
      <text x="300" y="44" fill={M} fontSize="9.5" fontFamily={mono}>spec vs actual · per lot</text>
      <text x="300" y="78" fill={M} fontSize="9.5" fontFamily={mono}>… and across every lot</text>
    </svg>
  )
}

function ZoneLabel({ children, tone = 'muted' }: { children: string; tone?: 'muted' | 'good' | 'accent' }) {
  const c = tone === 'good' ? 'text-good' : tone === 'accent' ? 'text-accent' : 'text-ink-muted'
  return (
    <div className={cx('font-mono text-[10px] font-semibold tracking-[0.14em]', c)}>{children}</div>
  )
}

function RowLabel({ children }: { children: string }) {
  return <div className="font-mono text-[9.5px] tracking-[0.12em] text-ink-muted/80">{children}</div>
}

// ── The diagram ───────────────────────────────────────────────────────────────
export function ArchitectureModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="STRATAFIX Line Intelligence — Data Flow"
      tagline="One Digital Thread · Manufacturing Root Cause"
      path="Ingest → governed lakehouse → agents act on the Gold data & call the model → this app"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="inline-flex items-center gap-2">
            <span className="text-accent">→</span> data / build flow
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="text-accent">⇄</span> agents act on governed data
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent" /> coral = agents &amp; serving ·{' '}
            <span className="h-2 w-2 rounded-full bg-ink-muted/50" /> grey = pipeline
          </span>
        </div>
      }
    >
      <div className="thin-scroll overflow-x-auto pb-2">
        <div className="flex items-stretch gap-1">
          {/* INGEST */}
          <div className="flex shrink-0 flex-col justify-center gap-2">
            <ZoneLabel>INGEST</ZoneLabel>
            <Card title="Load machine telemetry" sub="live sensor stream" w="w-[138px]" />
            <Card title="Load material certs" sub="supplier certificate of analysis" w="w-[138px]" />
            <Card title="Load work orders" sub="ERP system" w="w-[138px]" />
          </div>

          <FlowH label="LOAD" />

          {/* GOVERNED PLATFORM — agents on top of Unity Catalog */}
          <div className="flex shrink-0 flex-col self-center rounded-card border border-line p-3">
            {/* Agents band */}
            <div className="rounded-tile border border-accent/60 bg-accent-tint/40 p-2.5">
              <ZoneLabel tone="accent">AGENTS · act on the governed data</ZoneLabel>
              <div className="mt-2 flex items-stretch gap-2">
                {[
                  {
                    t: 'Stratafix Agent',
                    s: 'root cause + risk scoring',
                    tools: ['Call Registered RCA Model', 'Read UC data'],
                  },
                  {
                    t: 'Genie Agent',
                    s: 'natural-language insights',
                    tools: ['NL → SQL over Gold', 'Genie Ontology lookup'],
                  },
                ].map((a) => (
                  <div
                    key={a.t}
                    className="flex-1 rounded-tile border border-accent/50 bg-surface px-3 py-2.5"
                  >
                    <div className="text-[12.5px] font-semibold leading-tight text-ink">{a.t}</div>
                    <div className="mt-1 font-mono text-[10px] leading-snug text-ink-muted">{a.s}</div>
                    <div className="mt-2 border-t border-line pt-2">
                      <div className="font-mono text-[8.5px] tracking-[0.14em] text-ink-muted/70">
                        TOOLS
                      </div>
                      {a.tools.map((tool) => (
                        <div key={tool} className="mt-0.5 font-mono text-[10px] text-ink">
                          <span className="text-accent">▸</span> {tool}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {/* Shared infrastructure both agents sit on */}
              <div className="mt-2 flex items-center justify-between rounded-tile border border-accent/50 bg-surface px-3 py-2">
                <span className="text-[12.5px] font-semibold text-ink">Unity AI Gateway</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  governed LLMs · guardrails · rate + audit
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between rounded-tile border border-accent/50 bg-surface px-3 py-2">
                <span className="text-[12.5px] font-semibold text-ink">Genie Ontology</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  semantic layer · metrics · glossary · domains
                </span>
              </div>
            </div>

            {/* agents act down onto the governed data / model */}
            <div className="flex justify-around px-6 py-0.5">
              <FlowV label="READ GOLD" />
              <FlowV label="CALL MODEL" />
              <FlowV label="NL QUERY" />
            </div>

            {/* Unity Catalog */}
            <div className="relative rounded-card border border-dashed border-good/50 p-3">
              <ZoneLabel tone="good">UNITY CATALOG · GOVERNED LAKEHOUSE</ZoneLabel>

              <div className="mt-2.5">
                <RowLabel>MEDALLION</RowLabel>
                <div className="mt-1.5 flex items-center">
                  <Card title="Bronze" sub="raw" w="w-[96px]" />
                  <MiniFlow />
                  <Card title="Silver" sub="clean" w="w-[96px]" />
                  <MiniFlow />
                  <Card title="Gold" sub="one row per lot" w="w-[120px]" gold />
                  <MiniFlow />
                  <Card title="Lakebase" sub="agent memory · app data" w="w-[128px]" />
                </div>
              </div>

              {/* Gold feeds the Feature Store — down-and-over elbow */}
              <svg
                className="pointer-events-none absolute left-0 top-0 h-full w-full"
                aria-hidden
              >
                <path
                  d="M 312 120 L 312 138 L 72 138 L 72 157"
                  fill="none"
                  stroke="#137C55"
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                />
                <path d="M 72 159 L 67 151 L 77 151 Z" fill="#137C55" />
              </svg>

              <div className="mt-2.5">
                <RowLabel>MLOPS</RowLabel>
                <div className="mt-1.5 flex items-center">
                  <Card title="Feature Store" sub="governed features" w="w-[120px]" />
                  <MiniFlow />
                  <Card title="Train Model" sub="FT-Transformer · AutoML" w="w-[124px]" />
                  <MiniFlow />
                  <Card title="Register Model" sub="MLflow · @champion" w="w-[128px]" />
                  <MiniFlow />
                  <Card title="SHAP Analysis" sub="global + local" w="w-[120px]" />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {['Classify data', 'Assess data quality', 'Mask PII', 'Business definitions', 'Observability'].map(
                  (p) => (
                    <span
                      key={p}
                      className="rounded-full border border-line bg-surface-sunken px-2 py-0.5 font-mono text-[9.5px] text-ink-muted"
                    >
                      {p}
                    </span>
                  ),
                )}
              </div>
            </div>
          </div>

          <FlowH label="SERVE" />

          {/* EXPERIENCE */}
          <div className="flex shrink-0 flex-col justify-center gap-2">
            <ZoneLabel>EXPERIENCE</ZoneLabel>
            <Card
              title="This app"
              sub="Databricks Apps · elevation view · agent · Genie"
              w="w-[150px]"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-card border border-good/50 bg-good-tint/50 p-4">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-good" />
          <h3 className="text-[14px] font-semibold text-good">The Digital Thread</h3>
        </div>
        <div className="mt-2.5 flex flex-col items-center gap-4 lg:flex-row lg:gap-6">
          <p className="max-w-[54ch] text-[13px] leading-relaxed text-ink">
            The <strong className="text-good">spec</strong> a lot should meet (master recipe,
            acceptance windows) joined to the <strong className="text-good">actuals</strong> it
            recorded (material cert, machine, order, QC). They converge at{' '}
            <strong className="text-good">Gold — one row per lot</strong>, so every deviation is
            computable, and because it&rsquo;s built for <em>every</em> lot, agents and models compare
            across the whole population — not one record.
          </p>
          <ThreadBraid />
        </div>
      </div>
    </Modal>
  )
}
