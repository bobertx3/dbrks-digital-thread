/**
 * Data contracts for Medtech Digital Thread Intelligence.
 *
 * These types are the seam between Phase 1 (local JSON fixtures) and Phase 2
 * (Unity Catalog queries). Phase 2 replaces the loader internals only — every
 * page reads through these shapes and does not change.
 */

export type Tone = 'ink' | 'accent' | 'good' | 'info' | 'warn' | 'bad'

// ── ROI / executive ───────────────────────────────────────────────────────────
export interface Kpi {
  label: string
  value: string
  caption: string
  tone: Tone
}

export interface BridgeStep {
  step: string
  value_usd: number
  /** Drives the waterfall geometry: absolute columns vs floating deltas. */
  kind: 'start' | 'decrease' | 'increase' | 'total'
  detail: string
  basis: string
  source: string
}

export interface SpendPoint {
  month: string
  actual?: number
  projected?: number
}

export interface Roi {
  currency: string
  period: string
  product: string
  plant: string
  headline: { annual_scrap_usd: number; preventable_usd: number; preventable_pct: number }
  bridge: BridgeStep[]
  kpis: Kpi[]
  narrative: { title: string; paragraphs: string[] }
  spend_trend: {
    unit: string
    intervention_month: number
    intervention_label: string
    series: SpendPoint[]
  }
  disclaimer: string
}

// ── The viscosity curve — the load-bearing chart ──────────────────────────────
export interface CurvePoint {
  resin_iv_dlg: number
  barbing_rate_pct: number
  loop_weld_rate_pct: number
  combined_rate_pct: number
  linear_fit_pct: number
  lot_count: number
  in_current_spec: boolean
  in_proposed_spec: boolean
}

export interface SpecWindow {
  low: number
  high: number
  label: string
}

export interface ViscosityCurve {
  title: string
  subtitle: string
  x_label: string
  y_label: string
  current_spec: SpecWindow
  proposed_spec: SpecWindow
  pearson_r: number
  correlation_rank: number
  feature_count: number
  shap_rank: number
  weighted_rate_now_pct: number
  weighted_rate_proposed_pct: number
  callout: string
  points: CurvePoint[]
}

// ── SHAP ──────────────────────────────────────────────────────────────────────
export interface ShapFeature {
  feature: string
  label: string
  kind: 'CMA' | 'CPP' | 'context'
  mean_abs_shap: number
  gain_share: number
  shape: string
  correlation_rank: number
  is_top2: boolean
}

export interface ShapGlobal {
  title: string
  subtitle: string
  mlflow_run_id: string
  model_version: string
  top2_gain_share: number
  features: ShapFeature[]
  note: string
}

export interface ShapContribution {
  feature: string
  label: string
  value: number
  shap: number
  note: string
}

export interface ShapLocal {
  lot_id: string
  predicted_mode: string
  predicted_risk: number
  base_value: number
  model_version: string
  mlflow_run_id: string
  contributions: ShapContribution[]
  disclaimer: string
}

// ── Lots ──────────────────────────────────────────────────────────────────────
export interface QueuedLot {
  lot_id: string
  work_order_id: string
  product_family: string
  suture_size_usp: string
  line: string
  scheduled_start: string
  planned_units: number
  resin_lot_id: string
  resin_iv_dlg: number
  resin_moisture_pct: number | null
  weld_dwell_minutes_planned: number
  coa_status: string
  iv_vs_current_spec: string
  iv_vs_proposed_spec: string
  predicted_risk: number | null
  predicted_mode: string | null
  primary_risk_driver: string | null
  assessment_state: 'assessed' | 'blocked_missing_input'
  scenario: string
}

export interface LotQueue {
  queued: number
  lots: QueuedLot[]
}

export interface HistoricalLot {
  lot_id: string
  product_family: string
  suture_size_usp: string
  line: string
  period: string
  resin_lot_id: string
  resin_iv_dlg: number
  resin_moisture_pct: number
  weld_dwell_minutes: number
  weld_temp_c: number
  barb_depth_um: number
  line_speed_mpm: number
  station_id: string
  outcome: 'Released' | 'Nonconforming'
  failure_mode: string | null
  units_produced: number
  units_scrapped: number
  scrap_cost_usd: number
}

export interface LotFeatures {
  grain: string
  count: number
  lots: HistoricalLot[]
}

// ── Nonconformance / stations / heatmap / genealogy ────────────────────────────
export interface NcMode {
  failure_mode: string
  count: number
  scrap_cost_usd: number
  share_pct: number
  cumulative_pct: number
}

export interface Nonconformance {
  title: string
  subtitle: string
  total_nonconformances: number
  total_lots: number
  top2_share_pct: number
  modes: NcMode[]
}

export interface Station {
  station_id: string
  operation: string
  control_mode: 'automatic' | 'manual'
  lots: number
  nonconformances: number
  nc_rate_pct: number
  z_score: number
  beyond_2sigma: boolean
}

export interface Stations {
  title: string
  subtitle: string
  mean_nc_rate_pct: number
  std_dev: number
  sigma_2_band: [number, number]
  note: string
  stations: Station[]
}

export interface Heatmap {
  title: string
  subtitle: string
  features: string[]
  targets: string[]
  matrix: Record<string, Record<string, number>>
  callout: string
}

export interface Genealogy {
  title: string
  subtitle: string
  nodes: { id: string; label: string; tier: string }[]
  links: { source: string; target: string; value: number }[]
}

// ── Agent ─────────────────────────────────────────────────────────────────────
export type TraceStep =
  | { kind: 'thinking'; delay_ms: number; text: string }
  | { kind: 'summary'; delay_ms: number; text: string }
  | {
      kind: 'tool'
      delay_ms: number
      tool: string
      args: Record<string, unknown>
      result: Record<string, unknown>
    }

export interface AgentTrace {
  lot_id: string
  work_order_id: string
  trigger: string
  agent: string
  model_version: string
  mlflow_run_id: string
  steps: TraceStep[]
}

export interface GuardrailTrace {
  lot_id: string
  guardrail: string
  steps: TraceStep[]
}

export interface GuardrailTraces {
  missing_input: GuardrailTrace
  change_control: GuardrailTrace
}

// ── Genie ─────────────────────────────────────────────────────────────────────
export interface GenieExample {
  question: string
  sql: string
  columns: string[]
  rows: (string | number)[][]
  answer: string
}

export interface GenieExamples {
  space: string
  tables: string[]
  identity_note: string
  disclaimer: string
  examples: GenieExample[]
}

// ── Elevation view — the live line ─────────────────────────────────────────────
export type StationStatus = 'running' | 'watch' | 'alarm'

export interface LineStation {
  n: number
  id: string
  /** Which schematic machine glyph to draw. */
  glyph: 'hopper' | 'extruder' | 'rotary' | 'welder' | 'vision' | 'tray'
  name: string
  detail: string
  status: StationStatus
  value: string
  unit: string
  metric: string
  sensors: number
}

export interface LineStat {
  label: string
  value: string
  tone: 'muted' | 'good' | 'alarm'
}

export interface LineState {
  plant: string
  plant_code: string
  line: string
  product: string
  view_label: string
  shift: string
  clock: string
  lot: string
  ingest_bus: string
  stats: LineStat[]
  views: string[]
  footer: string
  stations: LineStation[]
}

// ── Digital thread — every lot, resin receipt to release ───────────────────────
export type QcState =
  | 'awaiting-line'
  | 'in-process'
  | 'at-risk'
  | 'awaiting-qc'
  | 'hold'
  | 'failed'
  | 'released'

export interface ThreadLot {
  lot_id: string
  size_usp: string
  polymer: string
  stage: string
  stage_tag: string | null
  pfail: number | null
  qc: QcState
}

export interface DigitalThread {
  grain: string
  actions_table: string
  lots: ThreadLot[]
}

// ── Agents — proactive QC ──────────────────────────────────────────────────────
export interface Agent {
  id: string
  name: string
  scope: string
  ran_at: string
  kind: string
  runnable: boolean
}

export interface AgentEvent {
  time: string
  kind: string
  text: string
}

export interface Agents {
  mode: string
  agents: Agent[]
  activity: AgentEvent[]
  footer: string
}

// ── Digital thread — a single lot's journey ────────────────────────────────────
export type ThreadFlag = 'ok' | 'watch' | 'alarm'
export type LotOutcome = 'passed' | 'failed' | 'hold' | 'at-risk' | 'in-process' | 'awaiting'

export interface ThreadStage {
  id: string
  name: string
  label: string
  icon: string
}

export interface EvidenceItem {
  label: string
  /** The recorded actual for this lot. */
  value: string
  /** The specification (target/range) this signal is held to, if any. */
  spec?: string
  flag?: ThreadFlag
}

export interface EvidenceGroup {
  group: string
  items: EvidenceItem[]
}

export interface ThreadHeadline {
  label: string
  /** The recorded actual. */
  value: string
  unit: string
  flag: ThreadFlag
  /** The specification (target/range) for this stage's headline signal. */
  spec: string
}

export interface ThreadNode {
  stage: string
  time: string
  status: ThreadFlag
  headline: ThreadHeadline
  evidence: EvidenceGroup[]
}

export interface RcaStep {
  n: number
  title: string
  detail: string
  /** Stage this step points the investigation at. */
  focus?: string | null
  /** Stages lit up as the agent walks the thread backward. */
  trace?: string[]
  /** Marks the concluding root-cause step. */
  culprit?: boolean
}

export interface Rca {
  confidence: number
  evidence_count: number
  systems: number
  recommended_action: string
  root_cause: string
  steps: RcaStep[]
}

export interface CompareRow {
  signal: string
  /** The specification (target/range) both lots were held to. */
  spec: string
  good: string
  bad: string
  unit: string
  /** True when this signal materially changed between the good and failed lot. */
  delta: boolean
}

export interface Compare {
  good_lot: string
  rows: CompareRow[]
}

// ── Lineage — materials, equipment, and lots involved ──────────────────────────
export interface LineageRef {
  lot: string
  status: string
}

export interface LineageEquipment {
  id: string
  role: string
  /** Other lots this equipment also ran — the blast radius. */
  also_ran: LineageRef[]
}

export interface LineageDownstream {
  label: string
  id: string
  status: string
}

export interface Lineage {
  material: { resin_lot: string; supplier: string; siblings: string[] }
  equipment: LineageEquipment[]
  downstream: LineageDownstream[]
}

export interface LotThread {
  lot_id: string
  product: string
  resin_lot: string
  outcome: LotOutcome
  pfail: number | null
  reference_good_lot: string | null
  nodes: ThreadNode[]
  rca: Rca | null
  compare: Compare | null
  lineage: Lineage
}

export interface LotThreads {
  tagline: string
  spec_note: string
  stages: ThreadStage[]
  threads: Record<string, LotThread>
}

/** Static digital-thread process definition (served by /api/thread-meta). */
export type ThreadMeta = Omit<LotThreads, 'threads'>

// ── Provenance ────────────────────────────────────────────────────────────────
export interface Provenance {
  phase: string
  data_source: string
  target_catalog: string
  model: {
    name: string
    version: string
    alias: string
    mlflow_run_id: string
    trained_at: string
    approach: string
    metrics: Record<string, number>
  }
  freshness: Record<string, string>
  disclaimers: string[]
  open_questions: string[]
}
