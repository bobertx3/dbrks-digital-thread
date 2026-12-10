/**
 * MOCK DATA — the MedTech digital-thread story, end to end.
 *
 * Everything the Overview, Agent, Work Orders, and Ask Genie tabs render lives
 * here, so the UX and narrative can be iterated before any real data exists.
 * Table names reference the target Unity Catalog schema
 * (`bldemos.medtech_digital_thread`) and Lakebase tables the real build will
 * create; nothing here touches the live `bldemos.digital_thread` schema.
 *
 * Numbers are internally consistent: 27 at-risk procedures × $68K avg = $1.84M.
 */

export const CATALOG = 'bldemos'
export const SCHEMA = 'medtech_digital_thread'
export const FQ = `${CATALOG}.${SCHEMA}`
export const LAKEBASE = 'medtech-digital-thread · medtech'

// ── The thread: five stages, raw material → post-market ─────────────────────
export type StageId = 'supply' | 'make' | 'move' | 'use' | 'quality'
export type Severity = 'critical' | 'warning' | 'info' | 'ok'

export interface Stage {
  id: StageId
  verb: string
  name: string
  color: string // stage accent (hex)
  datasets: { label: string; count: string; table: string }[]
  signal?: { severity: Severity; text: string }
}

export const STAGES: Stage[] = [
  {
    id: 'supply',
    verb: 'Upstream',
    name: 'Supply',
    color: '#7cc576',
    datasets: [
      { label: 'Suppliers', count: '30', table: 'suppliers' },
      { label: 'Material lots', count: '300', table: 'material_lots' },
    ],
    signal: { severity: 'info', text: 'Resin in spec at the supplier' },
  },
  {
    id: 'make',
    verb: 'Make',
    name: 'Manufacturing',
    color: '#4fd1a5',
    datasets: [
      { label: 'Manufacturing lots', count: '300', table: 'manufacturing_lots' },
      { label: 'Device models', count: '24', table: 'device_models' },
      { label: 'Devices', count: '2,462', table: 'devices' },
    ],
    signal: { severity: 'critical', text: 'Humid resin · weak sutures' },
  },
  {
    id: 'move',
    verb: 'Move',
    name: 'Distribution',
    color: '#7aaae6',
    datasets: [
      { label: 'Distribution centers', count: '6', table: 'distribution_centers' },
      { label: 'Hospitals', count: '39', table: 'hospitals' },
    ],
    signal: { severity: 'warning', text: 'Lot-891 ships tomorrow' },
  },
  {
    id: 'use',
    verb: 'Use',
    name: 'Clinical',
    color: '#f0b652',
    datasets: [
      { label: 'Procedures', count: '1,200', table: 'procedures' },
      { label: 'Patients', count: '800', table: 'patients' },
    ],
    signal: { severity: 'warning', text: '14 surgeries exposed' },
  },
  {
    id: 'quality',
    verb: 'Post-market',
    name: 'Quality',
    color: '#eb4a33',
    datasets: [
      { label: 'Complaints', count: '139', table: 'complaints' },
      { label: 'Recalls', count: '5', table: 'recalls' },
    ],
    signal: { severity: 'ok', text: 'No complaints' },
  },
]

// ── Platform backbone (what holds the thread together) ───────────────────────
export const BACKBONE = [
  {
    name: 'Unity Catalog',
    role: 'One governed thread',
    detail: 'Lineage across all 5 stages · access control · tags · metric views',
  },
  {
    name: 'Unity AI Gateway',
    role: 'Every agent call, governed',
    detail: 'Large language model (LLM) and tool calls routed, rate-limited, guardrailed, and logged to inference tables',
  },
]

export const ENGINES = ['Lakeflow', 'Lakebase', 'Genie', 'Agent Bricks', 'MLflow', 'Databricks Apps']

// ── Value KPIs (Threadafix) ──────────────────────────────────────────────────
export const VALUE_KPIS = [
  { label: 'Bad lots stopped before shipping (quarter to date)', value: '6', tone: 'good' as const },
  { label: 'Recall cost avoided (quarter to date)', value: '$9.4M', tone: 'good' as const },
  { label: 'Median time to root cause', value: '12 min', sub: 'was 3 weeks', tone: 'info' as const },
  { label: 'Open agent insights', value: '1', tone: 'warn' as const },
]

// ── Agent runs — one scenario per product ────────────────────────────────────
export type TabId = 'home' | 'overview' | 'agent' | 'work-orders' | 'genie'
export type Tone3 = 'bad' | 'warn' | 'good'

export interface NewsItem {
  source: string
  time: string
  headline: string
  snippet: string
  relevance: number
}

export interface ForecastDay {
  day: string
  hi: number
  lo: number
  cond: string
  icon: string
  alert?: boolean
}

export interface PlannedAction {
  wo: string
  type: string
  title: string
  owner: string
  target: string
  system: string
}

export interface Option {
  id: 'A' | 'B' | 'C'
  name: string
  detail: string
  stats: { label: string; value: string; tone?: Tone3 }[]
  recommended?: boolean
}

/** Tool output, rendered by a matching component on the Agent tab. */
export type StepOut =
  | { kind: 'news'; items: NewsItem[] }
  | { kind: 'lineage'; nodes: { stage: StageId; node: string; meta: string }[] }
  | { kind: 'table'; columns: string[]; rows: { cells: string[]; tone?: Tone3 }[]; note?: string }
  | { kind: 'demand'; rows: { name: string; sub: string; system: number; sensed: number }[]; chart?: { label: string; source: string; bars: number[] } }
  | { kind: 'weather'; city: string; alert: string; days: ForecastDay[] }
  | { kind: 'lanes'; lanes: { name: string; via: string; days: number; status: 'avoided' | 'delayed' | 'clear'; note: string }[] }
  | { kind: 'stations'; stations: { name: string; value: string; spec: string; status: 'alarm' | 'watch' | 'running' }[] }
  | { kind: 'options'; options: Option[] }
  | { kind: 'plan'; actions: PlannedAction[] }

export interface AgentStep {
  id: string
  phase: 'Detect' | 'Trace' | 'Assess' | 'Decide'
  agent: string
  tool: string
  toolType: 'custom-tool' | 'uc-function' | 'vector-search' | 'genie' | 'mcp'
  args: Record<string, string | number>
  thought: string
  out: StepOut
  finding: string
  ms: number
}

/** Two agents, one governed thread — both read the same Unity Catalog data. */
export const AGENTS: { name: string; product: ProductId; focus: string }[] = [
  { name: 'Quality Agent', product: 'threadafix', focus: 'Smart manufacturing · line, plant sensors, weather' },
  { name: 'Supply Chain Agent', product: 'bottova', focus: 'End-to-end supply chain · suppliers, freight news, robots' },
]
export const SHARED_TOOLS = ['trace_lineage', 'simulate_options']

/** Each agent is its own set of Unity Catalog assets, with a model chosen for its job. */
export interface AgentInfo {
  name: string
  live: 'supply_chain' | 'quality'
  question: string
  /** suggested follow-ups, asked while the plan waits for approval (the agent explains; it can't change the plan) */
  followUps: string[]
  /** who approves, and the plan in plain words: Approve / Reject closes the conversation with "The <approver> approved the plan to <plan>." */
  approver: string
  plan: string
  model: string
  modelTier: string
  why: string
  assets: { kind: string; name: string }[]
  tools: { name: string; type: AgentStep['toolType'] }[]
}
export const AGENT_INFO: Record<ProductId, AgentInfo> = {
  bottova: {
    name: 'Supply Chain Agent',
    live: 'supply_chain',
    question: 'A supplier just recalled a motor lot. Which robots are affected, what is at risk, and what should we do?',
    followUps: ['Why not wait for a new motor?', 'Are arms 1 and 2 safe to use?', 'When is the first surgery at risk?'],
    approver: 'Service Logistics Lead',
    plan: 'fly a VX-40 motor from Brazil and replace arm 3 on Robot 17 ($9K)',
    model: 'OpenAI GPT-5.4',
    modelTier: 'Fast · reliable tool calling',
    why: 'Its job is orchestration: three lookups at once, including a live web search, then a choice between options that are already costed. Fast, dependable tool calling matters most.',
    assets: [
      { kind: 'Model service', name: `${CATALOG}.${SCHEMA}.supply_chain_llm` },
      { kind: 'Agent (model)', name: `${CATALOG}.${SCHEMA}.supply_chain_agent` },
      { kind: 'UC function', name: `${CATALOG}.${SCHEMA}.recall_briefing` },
      { kind: 'MCP service', name: 'system.ai.web_search' },
    ],
    tools: [
      { name: 'recall_briefing', type: 'uc-function' },
      { name: 'web_search', type: 'mcp' },
      { name: 'simulate_options', type: 'custom-tool' },
    ],
  },
  threadafix: {
    name: 'Quality Agent',
    live: 'quality',
    question: 'Line 3 at Plant 03 flagged Lot-891. What is wrong, why, and what should we do?',
    followUps: ['Could we retest Lot-891 and ship it?', 'Are Lines 1 and 2 at risk too?', 'How sure are we it was the storm?'],
    approver: 'Plant 03 Quality Lead',
    plan: 'pause Line 3, hold Lot-891 and repair the resin storage dehumidifier ($31K)',
    model: 'Google Gemini 3.8 Flash',
    modelTier: 'Fast · solid numeric reasoning',
    why: 'Root cause is step-by-step math: readings against spec, hours of humidity against the viscosity drop, scrap against recall cost. Flash does it in about 6 seconds, so the plant gets an answer while the line is still running.',
    assets: [
      { kind: 'Model service', name: `${CATALOG}.${SCHEMA}.quality_llm` },
      { kind: 'Agent (model)', name: `${CATALOG}.${SCHEMA}.quality_agent` },
      { kind: 'UC function', name: `${CATALOG}.${SCHEMA}.lot_briefing` },
    ],
    tools: [
      { name: 'lot_briefing', type: 'uc-function' },
      { name: 'check_weather', type: 'custom-tool' },
      { name: 'simulate_options', type: 'custom-tool' },
    ],
  },
}

export interface Scenario {
  /** which of the two agents runs this scenario */
  agent: string
  insight: string
  subtitle: string
  idleTitle: string
  idleBody: string
  steps: AgentStep[]
  /** right-rail rows; `at` = index of the step that reveals the value */
  situation: { label: string; value: string; tone: Tone3; at: number; done?: { value: string; tone: Tone3 } }[]
  /** `effects` = exactly what approving does, system by system */
  approval: { title: string; body: string; effects: { t: string; s: string; sys: string }[] }
  exec: string[]
  plan: PlannedAction[]
  outcome: {
    tiles: { label: string; value: string; before?: string; sub?: string; tone: 'good' | 'info' | 'ink' }[]
    timeline: { t: string; e: string }[]
  }
}

// ── Threadafix: humidity dropped the resin viscosity — caught before it shipped
const TFX_PLAN: PlannedAction[] = [
  { wo: 'WO-471', type: 'Line pause', title: 'Pause Line 3 and hold Lot-891 (2,400 sutures) — do not ship', owner: 'Plant 03 Quality', target: 'Now', system: 'Lakebase → manufacturing execution system (MES)' },
  { wo: 'WO-472', type: 'Quarantine', title: 'Quarantine the rest of resin Lot-318 in resin storage', owner: 'Plant 03 Materials', target: 'Now', system: 'Lakebase → enterprise resource planning (ERP)' },
  { wo: 'WO-473', type: 'Maintenance', title: 'Repair the resin storage dehumidifier; alert if humidity passes 40%', owner: 'Plant 03 Maintenance', target: 'Today', system: 'Lakebase → maintenance system' },
]

export const THREADAFIX_RUN: Scenario = {
  agent: 'Quality Agent',
  insight: 'INS-42',
  subtitle: 'Watches the line, the plant sensors and the weather every 15 minutes',
  idleTitle: 'Humid resin is making weak sutures on Line 3.',
  idleBody: 'Replay how it found the real cause — humidity in resin storage dropped the resin viscosity — and stopped the lot before it shipped.',
  steps: [
    {
      id: 't1', phase: 'Detect', agent: 'Quality Agent', tool: 'check_line_spec', toolType: 'uc-function',
      args: { line: 'Plant 03 · Line 3', lot: 'Lot-891' },
      thought: 'The Line 3 twin shows deep barbs and low tensile strength. Which checks is this lot failing?',
      out: { kind: 'stations', stations: [
        { name: 'Resin receiving · viscosity', value: '1.38 dL/g', spec: '1.52–1.68', status: 'alarm' },
        { name: 'Barbing · barb depth', value: '128.7 µm', spec: '108–116', status: 'alarm' },
        { name: 'Vision & tensile · tensile strength', value: '19.0 N', spec: '≥ 22', status: 'watch' },
      ] },
      finding: 'Lot-891 fails 3 of 6 station checks. Resin viscosity is low: 1.38 vs 1.52 minimum.',
      ms: 1300,
    },
    {
      id: 't2', phase: 'Trace', agent: 'Quality Agent', tool: 'trace_lineage', toolType: 'uc-function',
      args: { lot: 'Lot-891', direction: 'both' },
      thought: 'Where did the resin come from — and where is this lot going?',
      out: { kind: 'lineage', nodes: [
        { stage: 'supply', node: 'Resin Lot-318', meta: 'in spec at Kestrel' },
        { stage: 'make', node: 'Resin storage', meta: 'stored 2 days' },
        { stage: 'make', node: 'Lot-891', meta: '2,400 sutures' },
        { stage: 'move', node: 'Ships tomorrow', meta: 'Memphis DC' },
        { stage: 'use', node: '3 hospitals', meta: '14 surgeries next week' },
      ] },
      finding: 'The resin left the supplier at 1.61 viscosity, in spec. It dropped to 1.38 in our resin storage.',
      ms: 1300,
    },
    {
      id: 't3', phase: 'Assess', agent: 'Quality Agent', tool: 'check_weather', toolType: 'custom-tool',
      args: { city: 'San Lorenzo, Puerto Rico', units: 'imperial' },
      thought: 'Did anything happen at the plant while the resin sat in storage?',
      out: { kind: 'weather', city: 'San Lorenzo, PR', alert: 'Tropical storm · outdoor humidity above 90% · past 2 days', days: [
        { day: 'Sun 29', hi: 86, lo: 74, cond: 'Partly cloudy', icon: '⛅' },
        { day: 'Mon 30', hi: 84, lo: 75, cond: 'Showers', icon: '🌦️' },
        { day: 'Tue 1', hi: 81, lo: 76, cond: 'Tropical storm', icon: '🌀', alert: true },
        { day: 'Wed 2', hi: 82, lo: 76, cond: 'Heavy rain', icon: '🌧️', alert: true },
        { day: 'Thu 3', hi: 85, lo: 74, cond: 'Clearing', icon: '🌤️' },
        { day: 'Fri 4', hi: 86, lo: 73, cond: 'Sunny', icon: '☀️' },
        { day: 'Sat 5', hi: 86, lo: 74, cond: 'Sunny', icon: '☀️' },
      ] },
      finding: 'A tropical storm hit the plant while the resin was in storage.',
      ms: 1200,
    },
    {
      id: 't4', phase: 'Assess', agent: 'Quality Agent', tool: 'plant_sensors', toolType: 'uc-function',
      args: { area: 'Plant 03 · resin storage', since: '2 days ago' },
      thought: 'Check the resin storage humidity sensors for the same days.',
      out: { kind: 'table', columns: ['Sensor', 'Reading', 'Limit', 'Status'], rows: [
        { cells: ['Resin storage humidity', '64% for 9 hours', '≤ 40%', 'Out of spec'], tone: 'bad' },
        { cells: ['Storage dehumidifier', 'Tripped 2 days ago', 'Running', 'Fault'], tone: 'bad' },
        { cells: ['Extrusion room humidity', '38%', '≤ 40%', 'OK'], tone: 'good' },
      ], note: 'Absorbable resin draws in moisture, and moisture lowers its viscosity.' },
      finding: 'Root cause: the storage dehumidifier tripped in the storm, and the humidity dropped the resin viscosity.',
      ms: 1400,
    },
    {
      id: 't5', phase: 'Decide', agent: 'Quality Agent', tool: 'simulate_options', toolType: 'custom-tool',
      args: { scenarios: 3, objective: 'no weak sutures shipped, then cost' },
      thought: 'Compare keeping the line running, scrapping just this lot, and pausing the line.',
      out: { kind: 'options', options: [
        { id: 'A', name: 'Keep running and ship', detail: 'Lot passes final inspection on average.', stats: [
          { label: 'Weak shipped', value: '2,400', tone: 'bad' }, { label: 'Next lots', value: 'At risk', tone: 'bad' }, { label: 'Recall risk', value: '$3.1M', tone: 'bad' } ] },
        { id: 'B', name: 'Scrap Lot-891, keep running', detail: 'Throw away this lot, keep using the humid resin.', stats: [
          { label: 'Weak shipped', value: '0', tone: 'good' }, { label: 'Next lots', value: '3 bad', tone: 'bad' }, { label: 'Cost', value: '$24K' } ] },
        { id: 'C', name: 'Pause Line 3 and fix the cause', detail: 'Pause the line, hold the lot, quarantine the resin, repair the dehumidifier.', recommended: true, stats: [
          { label: 'Weak shipped', value: '0', tone: 'good' }, { label: 'Next lots', value: 'Safe', tone: 'good' }, { label: 'Cost', value: '$31K' } ] },
      ] },
      finding: 'Option C: pause Line 3. Scrap stops, nothing weak ships — for $31K.',
      ms: 1400,
    },
    {
      id: 't6', phase: 'Decide', agent: 'Quality Agent', tool: 'quality_sops_vs_index', toolType: 'vector-search',
      args: { query: 'nonconforming lot hold material quarantine' },
      thought: 'Ground the plan in the quality procedure and draft the work orders.',
      out: { kind: 'plan', actions: TFX_PLAN },
      finding: '3 work orders drafted, waiting for the Quality Lead.',
      ms: 1000,
    },
  ],
  situation: [
    { label: 'Lot at risk', value: 'Lot-891', tone: 'bad', at: 0 },
    { label: 'Station checks failed', value: '3 of 6', tone: 'bad', at: 0 },
    { label: 'Ships', value: 'Tomorrow', tone: 'bad', at: 1, done: { value: 'Held', tone: 'good' } },
    { label: 'Surgeries exposed', value: '14', tone: 'bad', at: 1, done: { value: '0', tone: 'good' } },
    { label: 'Root cause', value: 'Storage humidity', tone: 'bad', at: 3 },
    { label: 'Storage humidity', value: '64%', tone: 'bad', at: 3, done: { value: '36%', tone: 'good' } },
    { label: 'Recommended plan', value: 'Pause Line 3 · $31K', tone: 'good', at: 4 },
  ],
  approval: {
    title: 'Approve: pause Line 3 and fix the cause ($31K)?',
    body: 'The agent never acts without a named approver.',
    effects: [
      { t: 'Stop the line and hold the lot', s: 'Line 3 pauses, Lot-891 can’t ship, resin Lot-318 is quarantined and the dehumidifier repair is booked', sys: 'MES + work orders in Lakebase' },
      { t: 'Email the plant manager and the repair technician', s: 'The Plant 03 manager gets the root cause and the hold; the technician gets the dehumidifier repair; Memphis DC fills the 3 hospitals from good lots', sys: 'Email + Teams · warehouse system' },
    ],
  },
  exec: [
    'INSERT INTO medtech.work_orders → WO-471 (Line pause)',
    'manufacturing execution system → Line 3: PAUSED · Lot-891: HOLD',
    'INSERT INTO medtech.work_orders → WO-472, WO-473',
    'warehouse management system → cancel shipment to Memphis DC',
    'notify → Plant 03 Quality Lead, Materials, Maintenance (email + Teams)',
  ],
  plan: TFX_PLAN,
  outcome: {
    tiles: [
      { label: 'Weak sutures shipped', before: '2,400', value: '0', tone: 'good' },
      { label: 'Scrap avoided', value: '$72K', sub: 'next 3 lots use good resin', tone: 'good' },
      { label: 'Time to root cause', value: '12 min', sub: 'was 3 weeks', tone: 'info' },
      { label: 'Recall cost avoided', value: '$3.1M', sub: 'plan cost $31K', tone: 'good' },
    ],
    timeline: [
      { t: '2 days ago', e: 'Tropical storm · storage dehumidifier trips' },
      { t: 'Today', e: 'Line 3 twin flags Lot-891' },
      { t: 'T+7 min', e: 'Humidity found as root cause' },
      { t: 'T+12 min', e: 'Quality Lead approves · Line 3 paused' },
      { t: 'Today, 15:00', e: 'Dehumidifier repaired · Line 3 restarts' },
    ],
  },
}

// ── Bottava: recalled motor in one robot — replacement around ocean delays ───
const BTV_PLAN: PlannedAction[] = [
  { wo: 'WO-481', type: 'Air shipment', title: 'Fly 1 certified VX-40 motor from the Campinas, Brazil service center to Chicago', owner: 'Service Logistics', target: 'In 2 days', system: 'Lakebase → enterprise resource planning (ERP)' },
  { wo: 'WO-482', type: 'Field service', title: 'Swap the arm 3 motor on Robot 17 at Lakeshore, in 2 days (overnight)', owner: 'Field Service', target: 'In 2 days', system: 'Lakebase → service system' },
  { wo: 'WO-483', type: 'Recall record', title: 'Close the VX-40 recall record for Robot 17', owner: 'Post-Market Quality', target: 'In 3 days', system: 'Lakebase → quality system' },
]

export const BOTTOVA_RUN: Scenario = {
  agent: 'Supply Chain Agent',
  insight: 'INS-51',
  subtitle: 'Watches suppliers, freight news and installed robots every 15 minutes',
  idleTitle: 'Ocean freight from Asia slowed this morning.',
  idleBody: 'Replay how the agent spotted the delay, found the one robot waiting on a part, and got a motor from Brazil in time.',
  steps: [
    {
      id: 'b1', phase: 'Detect', agent: 'Supply Chain Agent', tool: 'search_news', toolType: 'custom-tool',
      args: { query: 'ocean freight Asia US delays Red Sea Strait of Hormuz', since: '24h' },
      thought: 'Scheduled scan: is anything slowing the parts we have on order?',
      out: { kind: 'news', items: [
        { source: 'Freight news', time: 'Today, 07:10 ET', headline: 'Carriers reroute Asia–U.S. sailings around the Cape of Good Hope', snippet: 'The Red Sea and Strait of Hormuz are being avoided; Suez transits are running about 39% below normal. Adds 7 to 15 days.', relevance: 0.96 },
        { source: 'Trade press', time: 'Today, 08:30 ET', headline: 'Robotics suppliers warn of longer lead times on replacement parts', snippet: 'Shipments from Penang, Malaysia to the U.S. now take about 5 weeks.', relevance: 0.81 },
      ] },
      finding: 'Ocean freight from Penang now takes ~5 weeks. Checking which open part orders that hits.',
      ms: 1400,
    },
    {
      id: 'b2', phase: 'Trace', agent: 'Supply Chain Agent', tool: 'trace_lineage', toolType: 'uc-function',
      args: { from: 'material_lots.VX-40 Lot-552', direction: 'forward' },
      thought: 'Which open orders ride on those ships — and what are they for?',
      out: { kind: 'lineage', nodes: [
        { stage: 'supply', node: 'VX-40 Lot-552', meta: 'Voltaro Motion' },
        { stage: 'make', node: 'Arm 3', meta: 'Plant 07 · Cork' },
        { stage: 'move', node: 'Robot 17', meta: 'Lakeshore · Chicago' },
        { stage: 'use', node: '38 surgeries', meta: 'next 14 days' },
      ] },
      finding: 'One is urgent: a VX-40 motor to replace a recalled part (Lot-552) in Robot 17 at Lakeshore. 38 surgeries are booked — the first in 3 days.',
      ms: 1300,
    },
    {
      id: 'b3', phase: 'Assess', agent: 'Supply Chain Agent', tool: 'get_spare_inventory', toolType: 'uc-function',
      args: { part: 'VX-40 servo motor', certified: 'yes' },
      thought: 'Where is a certified replacement motor, and how fast can it get to Chicago?',
      out: { kind: 'table', columns: ['Source', 'Motors', 'Ships by', 'Arrives'], rows: [
        { cells: ['Voltaro plant · Penang, Malaysia', '40 new', 'Ocean', '~5 weeks'], tone: 'bad' },
        { cells: ['Bottava service center · Campinas, Brazil', '6 certified', 'Air', '2 days'], tone: 'good' },
      ] },
      finding: 'New motors are in Penang. Brazil has 6 certified motors.',
      ms: 1200,
    },
    {
      id: 'b4', phase: 'Assess', agent: 'Supply Chain Agent', tool: 'search_news', toolType: 'custom-tool',
      args: { query: 'ocean freight Asia US East Coast transit delays', since: '7d' },
      thought: 'How long will a motor from Penang really take by sea?',
      out: { kind: 'lanes', lanes: [
        { name: 'Penang → Suez → U.S. East Coast', via: 'Red Sea', days: 26, status: 'avoided', note: 'Carriers avoiding the Red Sea and Strait of Hormuz' },
        { name: 'Penang → Cape of Good Hope → U.S.', via: 'around Africa', days: 36, status: 'delayed', note: '+7 to 15 days' },
        { name: 'Campinas, Brazil → Chicago', via: 'air freight', days: 2, status: 'clear', note: 'No chokepoints' },
      ] },
      finding: 'Ships are going around Africa: ~5 weeks from Penang. Brazil is 2 days.',
      ms: 1400,
    },
    {
      id: 'b5', phase: 'Decide', agent: 'Supply Chain Agent', tool: 'simulate_options', toolType: 'custom-tool',
      args: { scenarios: 3, objective: 'no cancelled surgeries, then cost' },
      thought: 'Compare waiting for the ship, moving the surgeries, and flying a motor from Brazil.',
      out: { kind: 'options', options: [
        { id: 'A', name: 'Wait for the ship', detail: 'Robot 17 stays out of service until Penang motors arrive.', stats: [
          { label: 'Cancelled', value: '38', tone: 'bad' }, { label: 'Fixed in', value: '~5 wks', tone: 'bad' }, { label: 'Cost', value: '$0' } ] },
        { id: 'B', name: 'Move the surgeries', detail: 'Send patients to another hospital’s robot.', stats: [
          { label: 'Moved', value: '38', tone: 'warn' }, { label: 'Fixed in', value: '~5 wks', tone: 'bad' }, { label: 'Cost', value: '$15K' } ] },
        { id: 'C', name: 'Fly a motor from Brazil', detail: 'Air-ship a certified motor; swap it before the first surgery.', recommended: true, stats: [
          { label: 'Cancelled', value: '0', tone: 'good' }, { label: 'Fixed in', value: '2 days', tone: 'good' }, { label: 'Cost', value: '$9K' } ] },
      ] },
      finding: 'Option C: no surgery cancelled, robot fixed in 2 days, for $9K.',
      ms: 1400,
    },
    {
      id: 'b6', phase: 'Decide', agent: 'Supply Chain Agent', tool: 'supplier_sops_vs_index', toolType: 'vector-search',
      args: { query: 'supplier recall part replacement field action' },
      thought: 'Ground the plan in the field-action procedure and draft the work orders.',
      out: { kind: 'plan', actions: BTV_PLAN },
      finding: '3 work orders drafted, waiting for the Service Director.',
      ms: 1000,
    },
  ],
  situation: [
    { label: 'Ocean freight from Asia', value: '+7–15 days', tone: 'bad', at: 0 },
    { label: 'Waiting on a part', value: 'VX-40 · recall', tone: 'bad', at: 1 },
    { label: 'Robot affected', value: 'Robot 17 · Chicago', tone: 'bad', at: 1 },
    { label: 'Next surgery', value: 'In 3 days', tone: 'warn', at: 1 },
    { label: 'Surgeries booked', value: '38', tone: 'bad', at: 1, done: { value: '0 cancelled', tone: 'good' } },
    { label: 'New motor by sea', value: '~5 weeks', tone: 'bad', at: 3 },
    { label: 'From Brazil by air', value: '2 days', tone: 'good', at: 3 },
    { label: 'Recommended plan', value: 'Option C · $9K', tone: 'good', at: 4 },
  ],
  approval: {
    title: 'Approve Option C — fly a motor from Brazil ($9K)?',
    body: 'The agent never acts without a named approver.',
    effects: [
      { t: 'Fly the motor and swap it', s: '1 certified VX-40 motor, Campinas → Chicago in 2 days; a field engineer replaces arm 3 on Robot 17 that night', sys: 'ERP air waybill + field service system' },
      { t: 'Email the field engineer and Lakeshore’s surgery scheduler', s: 'The engineer gets the swap job for arm 3; the operating room (OR) scheduler hears that all 38 surgeries stay on; the recall record shows “remediation scheduled”', sys: 'Email + Teams · quality system' },
    ],
  },
  exec: [
    'INSERT INTO medtech.work_orders → WO-481 (Air shipment)',
    'air waybill → 1 × VX-40 · Campinas → Chicago',
    'INSERT INTO medtech.work_orders → WO-482, WO-483',
    'notify → Service Logistics, Field Service, Lakeshore OR scheduler (email + Teams)',
  ],
  plan: BTV_PLAN,
  outcome: {
    tiles: [
      { label: 'Surgeries cancelled', before: '38', value: '0', tone: 'good' },
      { label: 'Robot fixed in', value: '2 days', sub: 'by sea: ~5 weeks', tone: 'info' },
      { label: 'Days saved', value: '33', tone: 'info' },
      { label: 'Procedures protected', value: '$950K', sub: 'plan cost $9K', tone: 'good' },
    ],
    timeline: [
      { t: 'Today, 07:10', e: 'Supplier recall notice' },
      { t: 'T+3 min', e: 'Traced to Robot 17' },
      { t: 'T+6 min', e: 'Ocean delay found in freight news' },
      { t: 'T+10 min', e: 'Approved by Service Director' },
      { t: 'In 2 days', e: 'Motor swapped — every surgery goes ahead' },
    ],
  },
}

// ── Work orders (Lakebase) ───────────────────────────────────────────────────
export type WoStatus = 'Proposed' | 'Approved' | 'In progress' | 'Done'

export interface WorkOrder {
  wo: string
  type: string
  title: string
  owner: string
  status: WoStatus
  source: 'agent' | 'human'
  insight?: string
  created: string
  product: ProductId
}

export const SEED_WORK_ORDERS: WorkOrder[] = [
  { wo: 'WO-431', type: 'Maintenance', title: 'Recalibrate barb-cutting blade, Line 3 station 3', owner: 'Plant 03 Maintenance', status: 'Done', source: 'human', created: '2 days ago', product: 'threadafix' },
  { wo: 'WO-419', type: 'Stock transfer', title: 'Rebalance Threadafix PGA 3-0, Atlanta → Charlotte', owner: 'Distribution Ops', status: 'Done', source: 'agent', created: '5 days ago', product: 'threadafix' },
  { wo: 'WO-477', type: 'Firmware', title: 'Roll out arm-controller firmware v4.2 to 6 robots', owner: 'Field Service', status: 'In progress', source: 'human', created: 'Yesterday', product: 'bottova' },
  { wo: 'WO-469', type: 'Inspection', title: 'Preventive arm inspection · Robot 12, Gateway Health', owner: 'Field Service', status: 'Done', source: 'agent', created: '4 days ago', product: 'bottova' },
]

// ── Ask Genie (canned) ───────────────────────────────────────────────────────
// Same questions, SQL and results as the live Genie space "Medtech Digital Thread"
// (platform/src/genie/build_genie_space.py → DEMO). Results are copied from the
// deployed tables; platform/tests/test_app_genie_parity.py keeps them in step.
export interface GenieAnswer {
  match: RegExp
  q: string
  text: string
  sql: string
  columns: string[]
  rows: string[][]
}

const GENIE_THREADAFIX: GenieAnswer[] = [
  {
    match: /humid|storage|dehumid|sensor/i,
    q: 'How many hours was resin storage humidity above 40% in the last 3 days?',
    text: 'Resin storage humidity was above the 40% limit for **9 hours**, peaking at **64%**.',
    sql: `SELECT area, MEASURE(hours_out_of_spec) AS hours_above_40_pct, MEASURE(max_value) AS max_humidity_pct
FROM ${FQ}.mf_plant_environment_metric_view
WHERE metric = 'Relative humidity' AND area = 'Resin storage'
GROUP BY ALL`,
    columns: ["area", "hours_above_40_pct", "max_humidity_pct"],
    rows: [["Resin storage", "9", "64.0"]],
  },
  {
    match: /out of spec|weak|resin|lot-?318|viscos|tensile/i,
    q: 'Which suture lots are out of spec, and which resin lot were they made from?',
    text: 'Only **Lot-891** from Line 3: **2,400 sutures** made from resin **Lot-318**. Viscosity fell from **1.61** at receipt to **1.38** (minimum 1.52), and tensile strength is **19.0 N** (minimum 22 N).',
    sql: `SELECT lot_id, line_id, resin_lot_id, MEASURE(units_out_of_spec) AS weak_sutures, MEASURE(avg_viscosity) AS viscosity,
       MEASURE(avg_receipt_viscosity) AS viscosity_at_receipt, MEASURE(min_tensile) AS tensile_n
FROM ${FQ}.mf_line_quality_metric_view
WHERE is_out_of_spec
GROUP BY ALL`,
    columns: ["lot_id", "line_id", "resin_lot_id", "weak_sutures", "viscosity", "viscosity_at_receipt", "tensile_n"],
    rows: [["Lot-891", "Line 3", "Lot-318", "2400", "1.38", "1.61", "19.0"]],
  },
  {
    match: /ship|where|hospital|memphis|distribut/i,
    q: 'Where is Lot-891 scheduled to ship?',
    text: 'Shipment **SH-9001** takes Lot-891 by truck to the **Memphis distribution center (DC)**. It leaves **tomorrow**, arrives **in 4 days**, and fills orders for **3 hospitals**.',
    sql: `SELECT shipment_id, mode, origin, destination, ship_days_from_today, arrival_days_from_today, status, note
FROM ${FQ}.ds_shipments_silver
WHERE lot_id = 'Lot-891'`,
    columns: ["shipment_id", "mode", "origin", "destination", "ship_days_from_today", "arrival_days_from_today", "status", "note"],
    rows: [["SH-9001", "Truck", "Plant 03 · San Lorenzo, PR", "Memphis DC", "1", "4", "Scheduled", "Fills 3 hospitals"]],
  },
  {
    match: /event|open|quality|complaint|capa/i,
    q: 'Which Threadafix quality events are open?',
    text: '**2 open events**: Lot-891 failed its tensile check on Line 3 **today** (Critical), and the resin storage dehumidifier tripped **2 days ago** (Major).',
    sql: `SELECT event_id, event_type, severity, lot_id, title, opened_days_from_today
FROM ${FQ}.qa_quality_events_silver
WHERE product = 'Threadafix Sutures' AND status = 'Open'
ORDER BY severity, event_id`,
    columns: ["event_id", "event_type", "severity", "lot_id", "title", "opened_days_from_today"],
    rows: [["QE-2042", "Inspection failure", "Critical", "Lot-891", "Lot-891 fails tensile check on Line 3", "0"], ["QE-2043", "Equipment fault", "Major", "Lot-318", "Resin storage dehumidifier tripped", "-2"]],
  },
]

const GENIE_BOTTOVA: GenieAnswer[] = [
  {
    match: /recall|lot-?552|which robots|\barm\b/i,
    q: 'Which robots carry a recalled part, and in which arm?',
    text: 'One robot: **R-17**. Only **arm 3** carries the recalled VX-40 motor from **Lot-552** (Voltaro Motion).',
    sql: `SELECT robot_id, position, lot_id, supplier, MEASURE(positions_affected) AS recalled_positions
FROM ${FQ}.sc_recall_exposure_metric_view
WHERE is_recalled
GROUP BY ALL
ORDER BY robot_id`,
    columns: ["robot_id", "position", "lot_id", "supplier", "recalled_positions"],
    rows: [["R-17", "Arm 3", "Lot-552", "Voltaro Motion", "1"]],
  },
  {
    match: /spare|replacement|in stock|inventory|brazil|campinas/i,
    q: 'Where are VX-40 spare motors, and how fast can each reach Chicago?',
    text: '**2 sites** have VX-40 motors. **Campinas, Brazil** has 6 certified spares and can fly one to Chicago in **2 days** ($9,000). Penang has 40 new motors, but ocean freight takes **36 days**.',
    sql: `SELECT site_name, city, country, qty_on_hand, condition, ship_mode, transit_days, freight_cost_usd
FROM ${FQ}.sc_spare_inventory_silver
WHERE part_number = 'VX-40' AND qty_on_hand > 0
ORDER BY transit_days`,
    columns: ["site_name", "city", "country", "qty_on_hand", "condition", "ship_mode", "transit_days", "freight_cost_usd"],
    rows: [["Bottava service center", "Campinas", "Brazil", "6", "Certified spare", "Air", "2", "9000"], ["Voltaro plant", "Penang", "Malaysia", "40", "New", "Ocean", "36", "1800"]],
  },
  {
    match: /surger|procedure|booked|\bcases?\b/i,
    q: 'Surgeries booked on Robot R-17 by day',
    text: '**38 surgeries** are booked on R-17 over the next 2 weeks. The first **5** are **in 3 days**.',
    sql: `SELECT days_from_today, MEASURE(surgeries_booked) AS surgeries
FROM ${FQ}.cl_surgery_risk_metric_view
WHERE robot_id = 'R-17'
GROUP BY ALL
ORDER BY days_from_today`,
    columns: ["days_from_today", "surgeries"],
    rows: [["3", "5"], ["4", "4"], ["5", "6"], ["6", "4"], ["7", "5"], ["10", "4"], ["11", "3"], ["12", "4"], ["13", "3"]],
  },
  {
    match: /ship|transit|ocean|freight|delay|arriv/i,
    q: 'Which Bottava shipments are in transit, and when do they arrive?',
    text: 'One: **SH-9002**, new VX-40 motors (Lot-570) by ocean from Penang. It was rerouted around the **Cape of Good Hope** and arrives **in 35 days**.',
    sql: `SELECT shipment_id, lot_id, mode, origin, destination, arrival_days_from_today, note
FROM ${FQ}.ds_shipments_silver
WHERE product = 'Bottava Robot' AND status = 'In transit'
ORDER BY arrival_days_from_today`,
    columns: ["shipment_id", "lot_id", "mode", "origin", "destination", "arrival_days_from_today", "note"],
    rows: [["SH-9002", "Lot-570", "Ocean", "Penang, Malaysia", "Chicago field depot", "35", "Rerouted around the Cape of Good Hope"]],
  },
]

export const GENIE_ANSWERS: Record<ProductId, GenieAnswer[]> = { threadafix: GENIE_THREADAFIX, bottova: GENIE_BOTTOVA }

export const GENIE_FALLBACK: Omit<GenieAnswer, 'match' | 'q'> = {
  text: 'Try one of the suggested questions here. The live Genie space **Medtech Digital Thread** answers any question over `' + FQ + '`, as the signed-in user.',
  sql: `-- Genie would generate SQL over ${FQ}.*`,
  columns: [],
  rows: [],
}

// ── Thread tab: follow one unit (lot or robot), end to end ───────────────────
export type FactStatus = 'ok' | 'warn' | 'bad' | 'idle'

export interface ThreadStop {
  stage: StageId
  entity: string
  table: string
  status: FactStatus
  facts: { k: string; v: string; spec?: string; s: FactStatus }[]
}

export interface SutureLot {
  lot: string
  product: string
  badge: string
  tone: 'bad' | 'good' | 'warn'
  knot: number | null
  knotLabel: string
  headline: string
  stops: ThreadStop[]
  agent: { title: string; body: string; wo: string; link: TabId; linkLabel: string }
  genealogy: string[]
}

export const SUTURE_LOTS: SutureLot[] = [
  {
    lot: 'Lot-891',
    product: 'Threadafix PGA 3-0 · barbed',
    badge: 'Weak sutures',
    tone: 'bad',
    knot: 1,
    knotLabel: 'Humidity lowered resin viscosity',
    headline: 'Humidity in resin storage lowered the resin viscosity — and the lot came out weak.',
    stops: [
      { stage: 'supply', entity: 'Resin Lot-318 · Kestrel Polymers', table: 'material_lots', status: 'ok', facts: [
        { k: 'Viscosity at the supplier', v: '1.61 dL/g', spec: '1.52–1.68', s: 'ok' },
        { k: 'Certificate of Analysis (CoA)', v: 'In spec', s: 'ok' },
      ] },
      { stage: 'make', entity: 'Plant 03 · resin storage + Line 3', table: 'manufacturing_lots', status: 'bad', facts: [
        { k: 'Storage humidity', v: '64% for 9 h', spec: '≤ 40%', s: 'bad' },
        { k: 'Resin viscosity at use', v: '1.38 dL/g', spec: '1.52–1.68', s: 'bad' },
        { k: 'Tensile strength', v: '19.0 N', spec: '≥ 22', s: 'bad' },
      ] },
      { stage: 'move', entity: 'Was due to ship tomorrow', table: 'shipments', status: 'warn', facts: [
        { k: 'Destination', v: 'Memphis DC → 3 hospitals', s: 'warn' },
        { k: 'Status', v: 'On hold at Plant 03', s: 'ok' },
      ] },
      { stage: 'use', entity: '14 surgeries next week', table: 'procedures', status: 'ok', facts: [
        { k: 'Patients exposed', v: '0 — never shipped', s: 'ok' },
      ] },
      { stage: 'quality', entity: 'No complaints', table: 'complaints', status: 'ok', facts: [
        { k: 'Complaints', v: '0', s: 'ok' },
        { k: 'Recall needed', v: 'No', s: 'ok' },
      ] },
    ],
    agent: {
      title: 'Pause Line 3 — and fix the dehumidifier.',
      body: 'The resin was fine when it left the supplier. A tropical storm tripped the storage dehumidifier, humidity hit 64%, and the resin viscosity dropped from 1.61 to 1.38. The agent held the lot before it shipped and got the root cause fixed.',
      wo: 'WO-471 · WO-472 · WO-473',
      link: 'agent',
      linkLabel: 'Watch the agent run',
    },
    genealogy: ['1 resin lot', '1 lot', '2,400 sutures', '0 shipped', '0 patients'],
  },
  {
    lot: 'Lot-902',
    product: 'Threadafix PGA 3-0 · barbed',
    badge: 'Healthy',
    tone: 'good',
    knot: null,
    knotLabel: '',
    headline: 'Made the week before the storm — every stop in spec.',
    stops: [
      { stage: 'supply', entity: 'Resin Lot-311 · Kestrel Polymers', table: 'material_lots', status: 'ok', facts: [
        { k: 'Viscosity', v: '1.60 dL/g', spec: '1.52–1.68', s: 'ok' },
      ] },
      { stage: 'make', entity: 'Plant 03 · Line 3', table: 'manufacturing_lots', status: 'ok', facts: [
        { k: 'Storage humidity', v: '36%', spec: '≤ 40%', s: 'ok' },
        { k: 'Tensile strength', v: '27.8 N', spec: '≥ 22', s: 'ok' },
      ] },
      { stage: 'move', entity: 'Shipped last week · Memphis DC', table: 'shipments', status: 'ok', facts: [
        { k: 'Delivered', v: '2 days ago', s: 'ok' },
      ] },
      { stage: 'use', entity: 'Lakeshore Medical Center', table: 'procedures', status: 'ok', facts: [
        { k: 'Surgeries', v: '22', s: 'ok' },
      ] },
      { stage: 'quality', entity: 'No complaints', table: 'complaints', status: 'ok', facts: [
        { k: 'Complaints', v: '0', s: 'ok' },
      ] },
    ],
    agent: {
      title: 'Nothing to do — this is what good looks like.',
      body: 'Same line, same supplier, a week earlier. Resin storage was dry, viscosity stayed in spec, and every check passed.',
      wo: '—',
      link: 'overview',
      linkLabel: 'Back to the overview',
    },
    genealogy: ['1 resin lot', '1 lot', '2,400 sutures', '2,400 delivered', '0 complaints'],
  },
]

export const BOTTOVA_UNITS: SutureLot[] = [
  {
    lot: 'Robot 17',
    product: 'Bottava · Lakeshore Medical Center, Chicago',
    badge: 'Recalled motor',
    tone: 'bad',
    knot: 0,
    knotLabel: 'Recalled motor inside',
    headline: 'A recalled motor is inside arm 3 — and 38 surgeries are booked on this robot.',
    stops: [
      { stage: 'supply', entity: 'VX-40 servo motor · Lot-552 · Voltaro Motion', table: 'material_lots', status: 'bad', facts: [
        { k: 'Recall', v: 'Replace before next use', s: 'bad' },
        { k: 'New motor by sea', v: '~5 weeks (around Africa)', s: 'bad' },
        { k: 'From Brazil by air', v: '2 days', s: 'ok' },
      ] },
      { stage: 'make', entity: 'Arm 3 · Plant 07 · Cork, Ireland', table: 'manufacturing_lots', status: 'ok', facts: [
        { k: 'Final test', v: 'Passed', s: 'ok' },
      ] },
      { stage: 'move', entity: 'Motor flown from Campinas, Brazil', table: 'shipments', status: 'warn', facts: [
        { k: 'Arrives', v: 'In 2 days', s: 'ok' },
        { k: 'Swap', v: 'In 2 days, overnight', s: 'warn' },
      ] },
      { stage: 'use', entity: '38 surgeries in the next 14 days', table: 'procedures', status: 'warn', facts: [
        { k: 'First surgery', v: 'In 3 days', s: 'warn' },
        { k: 'Cancelled', v: '0', s: 'ok' },
      ] },
      { stage: 'quality', entity: 'Recall record', table: 'field_actions', status: 'ok', facts: [
        { k: 'Complaints', v: '0', s: 'ok' },
        { k: 'Record', v: 'Closes after the swap', s: 'ok' },
      ] },
    ],
    agent: {
      title: 'Fly the motor from Brazil — not the ocean.',
      body: 'A new motor from Penang would take ~5 weeks by sea, because ships are going around Africa. A certified motor from the Campinas, Brazil service center arrives in 2 days — before the first surgery.',
      wo: 'WO-481 · WO-482',
      link: 'agent',
      linkLabel: 'Watch the agent run',
    },
    genealogy: ['1 motor lot', '1 robot', '38 surgeries', '0 cancelled'],
  },
  {
    lot: 'Robot 9',
    product: 'Bottava · Front Range Medical, Denver',
    badge: 'Healthy',
    tone: 'good',
    knot: null,
    knotLabel: '',
    headline: 'A motor from a different lot — nothing to do.',
    stops: [
      { stage: 'supply', entity: 'VX-40 servo motor · Lot-548', table: 'material_lots', status: 'ok', facts: [
        { k: 'Recall', v: 'Not affected', s: 'ok' },
      ] },
      { stage: 'make', entity: 'Arm 3 · Plant 07 · Cork, Ireland', table: 'manufacturing_lots', status: 'ok', facts: [
        { k: 'Final test', v: 'Passed', s: 'ok' },
      ] },
      { stage: 'move', entity: 'Installed this year · Denver', table: 'devices', status: 'ok', facts: [
        { k: 'Service', v: 'Up to date', s: 'ok' },
      ] },
      { stage: 'use', entity: '12 surgeries in the next 14 days', table: 'procedures', status: 'ok', facts: [
        { k: 'Motor health', v: 'Normal', s: 'ok' },
      ] },
      { stage: 'quality', entity: 'No field actions', table: 'field_actions', status: 'ok', facts: [
        { k: 'Complaints', v: '0', s: 'ok' },
      ] },
    ],
    agent: {
      title: 'Not affected.',
      body: 'Because every motor is traced to its lot, the recall touches one robot — not the whole installed base.',
      wo: '—',
      link: 'overview',
      linkLabel: 'Back to the overview',
    },
    genealogy: ['1 motor lot', '1 robot', '12 surgeries', '0 affected'],
  },
]

// ── Network map (Threadafix): where Lot-891 was headed ───────────────────────
export type NodeKind = 'plant' | 'supplier' | 'dc' | 'hospital'
export interface NetNode {
  id: string
  name: string
  kind: NodeKind
  lat: number
  lng: number
  note?: string
  /** hospitals receiving Lot-891 */
  target?: boolean
}
export interface NetRoute {
  id: string
  from: string
  to: string
  sku: string
  units: number
  eta: string
  /** Lot-891 shipments: held once approved */
  lot891?: boolean
}

export const NET_NODES: NetNode[] = [
  { id: 'P03', name: 'Plant 03 · San Lorenzo, PR', kind: 'plant', lat: 18.19, lng: -65.96, note: 'Line 3 · resin storage' },
  { id: 'DC-MEM', name: 'Memphis DC', kind: 'dc', lat: 35.15, lng: -90.05 },
  { id: 'DC-DAL', name: 'Dallas DC', kind: 'dc', lat: 32.78, lng: -96.8 },
  { id: 'DC-ATL', name: 'Atlanta DC', kind: 'dc', lat: 33.75, lng: -84.39 },
  { id: 'DC-PHL', name: 'Philadelphia DC', kind: 'dc', lat: 39.95, lng: -75.17 },
  { id: 'H-CHI', name: 'Lakeshore Medical Center · Chicago', kind: 'hospital', lat: 41.88, lng: -87.63, note: '6 surgeries next week', target: true },
  { id: 'H-MKE', name: 'St. Brigid Health · Milwaukee', kind: 'hospital', lat: 43.04, lng: -87.91, note: '5 surgeries next week', target: true },
  { id: 'H-IND', name: 'Prairie View Regional · Indianapolis', kind: 'hospital', lat: 39.77, lng: -86.16, note: '3 surgeries next week', target: true },
  { id: 'H-HOU', name: 'Gulf Shore Medical · Houston', kind: 'hospital', lat: 29.76, lng: -95.37 },
  { id: 'H-DEN', name: 'Front Range Medical · Denver', kind: 'hospital', lat: 39.74, lng: -104.99 },
  { id: 'H-ATL', name: 'Peachtree General · Atlanta', kind: 'hospital', lat: 33.77, lng: -84.32 },
  { id: 'H-MIA', name: 'Biscayne Medical · Miami', kind: 'hospital', lat: 25.76, lng: -80.19 },
  { id: 'H-NYC', name: 'Hudson Presbyterian · New York', kind: 'hospital', lat: 40.71, lng: -74.0 },
  { id: 'H-BOS', name: 'Harborview Medical · Boston', kind: 'hospital', lat: 42.36, lng: -71.06 },
]

export const NET_ROUTES: NetRoute[] = [
  { id: 'SHP-211', from: 'P03', to: 'DC-MEM', sku: 'Lot-891 · Threadafix PGA 3-0', units: 2400, eta: 'Ships tomorrow', lot891: true },
  { id: 'SHP-220', from: 'DC-MEM', to: 'H-CHI', sku: 'Lot-891 · Threadafix PGA 3-0', units: 1100, eta: 'In 3 days', lot891: true },
  { id: 'SHP-221', from: 'DC-MEM', to: 'H-MKE', sku: 'Lot-891 · Threadafix PGA 3-0', units: 800, eta: 'In 3 days', lot891: true },
  { id: 'SHP-222', from: 'DC-MEM', to: 'H-IND', sku: 'Lot-891 · Threadafix PGA 3-0', units: 500, eta: 'In 3 days', lot891: true },
  { id: 'SHP-215', from: 'P03', to: 'DC-ATL', sku: 'Lot-902 · Threadafix PGA 3-0', units: 1800, eta: 'In 2 days' },
  { id: 'SHP-230', from: 'DC-DAL', to: 'H-HOU', sku: 'Threadafix PGA 3-0', units: 600, eta: 'Tomorrow' },
  { id: 'SHP-231', from: 'DC-DAL', to: 'H-DEN', sku: 'Threadafix PGA 3-0', units: 400, eta: 'In 2 days' },
  { id: 'SHP-235', from: 'DC-ATL', to: 'H-ATL', sku: 'Threadafix PGA 3-0', units: 300, eta: 'Tomorrow' },
  { id: 'SHP-236', from: 'DC-ATL', to: 'H-MIA', sku: 'Threadafix PGA 3-0', units: 550, eta: 'In 2 days' },
  { id: 'SHP-237', from: 'DC-PHL', to: 'H-NYC', sku: 'Threadafix PGA 3-0', units: 650, eta: 'Tomorrow' },
  { id: 'SHP-238', from: 'DC-PHL', to: 'H-BOS', sku: 'Threadafix PGA 3-0', units: 400, eta: 'In 2 days' },
]

/** The tropical storm over the plant (radius in metres). */
export const STORM = { lat: 18.4, lng: -66.3, radius: 220_000, label: 'Tropical storm · past 2 days' }

// ── Bottava: global service network ──────────────────────────────────────────
export interface GeoPoint {
  id: string
  name: string
  kind: 'supplier' | 'service' | 'robot' | 'chokepoint'
  lat: number
  lng: number
  note?: string
}

export const BTV_POINTS: GeoPoint[] = [
  { id: 'PEN', name: 'Voltaro plant · Penang, Malaysia', kind: 'supplier', lat: 5.41, lng: 100.33, note: '40 new VX-40 motors' },
  { id: 'CPQ', name: 'Bottava service center · Campinas, Brazil', kind: 'service', lat: -22.91, lng: -47.06, note: '6 certified motors' },
  { id: 'BAB', name: 'Red Sea', kind: 'chokepoint', lat: 13.5, lng: 42.5, note: 'Carriers avoiding' },
  { id: 'HOR', name: 'Strait of Hormuz', kind: 'chokepoint', lat: 26.6, lng: 56.3, note: 'High-risk corridor' },
  { id: 'R17', name: 'Robot 17 · Lakeshore, Chicago', kind: 'robot', lat: 41.88, lng: -87.63, note: '38 surgeries booked' },
]

/** Lanes as waypoint lists [lat, lng]. */
export const BTV_LANES: { id: string; label: string; status: 'avoided' | 'delayed' | 'clear'; days: string; points: [number, number][]; afterApproval?: boolean }[] = [
  { id: 'suez', label: 'Penang → Red Sea → U.S. · avoided', status: 'avoided', days: '26 days (before)', points: [[5.4, 100.3], [6, 80], [12.6, 43.3], [27, 34], [30.6, 32.3], [33, 25], [36, 0], [36, -6], [35, -40], [41.9, -87.6]] },
  { id: 'cape', label: 'Penang → Cape of Good Hope → U.S.', status: 'delayed', days: '~36 days (+7–15)', points: [[5.4, 100.3], [-5, 80], [-25, 45], [-35, 20], [-20, 0], [5, -30], [25, -65], [41.9, -87.6]] },
  { id: 'brazil', label: 'Campinas, Brazil → Chicago · air', status: 'clear', days: '2 days', points: [[-22.9, -47.1], [10, -70], [41.9, -87.6]], afterApproval: true },
]

// ── Overview: the story each stage tells when clicked ────────────────────────
export interface StageStory {
  severity: Severity
  headline: string
  /** headline once the agent's plan is approved (if it changes) */
  resolvedHeadline?: string
  facts: { label: string; value: string; tone?: 'bad' | 'warn' | 'good' }[]
  found: string
  foundBy: string
  tools: string[]
  action: string
  resolvedAction?: string
  wo: string[]
  links: { label: string; tab: TabId; lot?: string; stage?: StageId }[]
}

export const STAGE_STORY: Record<StageId, StageStory> = {
  supply: {
    severity: 'info',
    headline: 'The resin was fine when it left the supplier.',
    facts: [
      { label: 'Supplier', value: 'Kestrel Polymers' },
      { label: 'Viscosity at the supplier', value: '1.61', tone: 'good' },
      { label: 'Viscosity on our line', value: '1.38', tone: 'bad' },
      { label: 'Spec (dL/g)', value: '1.52–1.68' },
    ],
    found: 'The Certificate of Analysis (CoA) shows resin Lot-318 left Kestrel in spec. Its viscosity dropped after it arrived.',
    foundBy: 'Quality Agent',
    tools: ['trace_lineage'],
    action: 'No supplier action — the cause is in our resin storage.',
    wo: [],
    links: [{ label: 'Follow Lot-891', tab: 'overview', lot: 'Lot-891' }],
  },
  make: {
    severity: 'critical',
    headline: 'Humid resin is making weak sutures on Line 3.',
    resolvedHeadline: 'Line 3 paused. Nothing weak shipped.',
    facts: [],
    found: 'A tropical storm tripped the resin storage dehumidifier. Humidity hit 64% for 9 hours, and the resin viscosity dropped from 1.61 to 1.38.',
    foundBy: 'Quality Agent',
    tools: ['check_line_spec', 'check_weather', 'plant_sensors'],
    action: 'Pause Line 3, hold Lot-891, and fix the dehumidifier before restarting.',
    resolvedAction: 'Line 3 paused, Lot-891 held, resin quarantined. Dehumidifier repaired; the line restarts on dry resin.',
    wo: ['WO-471', 'WO-472', 'WO-473'],
    links: [
      { label: 'Watch the agent run', tab: 'agent' },
      { label: 'Follow Lot-891', tab: 'overview', lot: 'Lot-891' },
    ],
  },
  move: {
    severity: 'warning',
    headline: 'Lot-891 was due to ship tomorrow.',
    resolvedHeadline: 'Held at the plant — it never shipped.',
    facts: [
      { label: 'Sutures in Lot-891', value: '2,400' },
      { label: 'Ships', value: 'Tomorrow', tone: 'warn' },
      { label: 'Headed to', value: 'Memphis DC' },
      { label: 'Then to', value: '3 hospitals' },
    ],
    found: 'The shipping schedule had Lot-891 leaving Plant 03 for the Memphis distribution center tomorrow morning.',
    foundBy: 'Quality Agent',
    tools: ['trace_lineage'],
    action: 'Hold the lot at the plant.',
    resolvedAction: 'Shipment cancelled. Lot-891 is on hold at Plant 03.',
    wo: ['WO-471'],
    links: [{ label: 'See it on the map', tab: 'overview', stage: 'move' }],
  },
  use: {
    severity: 'warning',
    headline: '14 surgeries next week would have used it.',
    resolvedHeadline: 'No patient will ever see Lot-891.',
    facts: [
      { label: 'Hospitals', value: '3' },
      { label: 'Surgeries next week', value: '14', tone: 'warn' },
      { label: 'Sutures in the lot', value: '2,400', tone: 'bad' },
      { label: 'Good stock to cover them', value: 'Yes', tone: 'good' },
    ],
    found: 'Operating room (OR) schedules show 14 surgeries next week at the 3 hospitals that would receive Lot-891.',
    foundBy: 'Quality Agent',
    tools: ['sense_demand_from_or_schedules'],
    action: 'Nothing for the hospitals to do — other good lots cover them.',
    wo: [],
    links: [{ label: 'See hospitals on the map', tab: 'overview', stage: 'move' }],
  },
  quality: {
    severity: 'ok',
    headline: 'No complaints — because nothing shipped.',
    facts: [
      { label: 'Complaints', value: '0', tone: 'good' },
      { label: 'Recall needed', value: 'None', tone: 'good' },
      { label: 'Recall cost avoided', value: '$3.1M', tone: 'good' },
      { label: 'Time to root cause', value: '12 min', tone: 'good' },
    ],
    found: 'Root cause, impact and fix — found in 12 minutes, not weeks of investigation.',
    foundBy: 'Post-Market Agent',
    tools: ['Genie space'],
    action: 'Close the investigation with the humidity evidence attached.',
    wo: [],
    links: [{ label: 'View work orders', tab: 'work-orders' }],
  },
}

// ── Products (selector) ──────────────────────────────────────────────────────
export type ProductId = 'threadafix' | 'bottova'

export interface Product {
  id: ProductId
  name: string
  kind: string
  tagline: string
  /** label for the product-specific thread tab */
  threadTab: string
  thread: { kicker: string; title: string; accent: string; intro: string; pick: string }
  units: SutureLot[]
  run: Scenario
  stages: Stage[]
  stories: Record<StageId, StageStory>
  knot: number
  knotLabel: string
  resolvedKnotLabel?: string
  /** the one sentence an executive should remember, per stage */
  why: Record<StageId, { now: string; resolved?: string }>
  kpis: { label: string; value: string; sub?: string; tone: 'good' | 'info' | 'warn' }[]
}

const base = (id: StageId) => STAGES.find((s) => s.id === id)!

const BOTTOVA_STAGES: Stage[] = [
  { ...base('supply'), datasets: [
    { label: 'Suppliers', count: '48', table: 'suppliers' },
    { label: 'Component lots', count: '620', table: 'material_lots' },
  ], signal: { severity: 'warning', text: 'New motor 5 weeks out' } },
  { ...base('make'), datasets: [
    { label: 'Robots built', count: '42', table: 'manufacturing_lots' },
    { label: 'Instrument arms', count: '168', table: 'devices' },
    { label: 'Firmware builds', count: '12', table: 'device_models' },
  ], signal: { severity: 'info', text: 'Only Robot 17 affected' } },
  { ...base('move'), datasets: [
    { label: 'Service centers', count: '4', table: 'service_centers' },
    { label: 'Spare motors (global)', count: '46', table: 'service_inventory' },
  ], signal: { severity: 'warning', text: 'Ocean freight +7–15 days' } },
  { ...base('use'), datasets: [
    { label: 'Robots installed', count: '31', table: 'devices' },
    { label: 'Procedures', count: '2,140', table: 'procedures' },
  ], signal: { severity: 'critical', text: '38 surgeries on Robot 17' } },
  { ...base('quality'), datasets: [
    { label: 'Telemetry events', count: '4.2M', table: 'device_telemetry' },
    { label: 'Field actions', count: '1', table: 'field_actions' },
  ], signal: { severity: 'critical', text: 'Supplier recall · VX-40 motor' } },
]

const BOTTOVA_STORY: Record<StageId, StageStory> = {
  supply: {
    severity: 'warning',
    headline: 'A new motor is 5 weeks away. Brazil has 6 in stock.',
    resolvedHeadline: 'Replacement motor flown in from Brazil.',
    facts: [
      { label: 'New from supplier', value: '~5 weeks', tone: 'bad' },
      { label: 'Spares worldwide', value: '46' },
      { label: 'Campinas, Brazil', value: '6 certified', tone: 'good' },
      { label: 'Brazil → Chicago', value: '2 days by air', tone: 'good' },
    ],
    found: 'Spare inventory shows certified VX-40 motors at the Campinas, Brazil service center.',
    foundBy: 'Supply Chain Agent',
    tools: ['get_spare_inventory'],
    action: 'Fly a certified motor from Brazil.',
    resolvedAction: 'Motor flown from Campinas, Brazil; swapped in 2 days, overnight.',
    wo: ['WO-481'],
    links: [
      { label: 'Watch the agent run', tab: 'agent' },
      { label: 'See it on the map', tab: 'overview', stage: 'move' },
    ],
  },
  make: {
    severity: 'info',
    headline: 'Only one robot carries the recalled lot.',
    facts: [
      { label: 'Robots built', value: '42' },
      { label: 'With Lot-552', value: '1 — Robot 17', tone: 'warn' },
      { label: 'Not affected', value: '30 installed', tone: 'good' },
      { label: 'Built at', value: 'Plant 07 · Cork' },
    ],
    found: 'Component genealogy ties Lot-552 to exactly one arm, now inside Robot 17.',
    foundBy: 'Supply Chain Agent',
    tools: ['trace_lineage'],
    action: 'Scope the recall to Robot 17.',
    wo: ['WO-483'],
    links: [{ label: 'Follow Robot 17', tab: 'overview', lot: 'Robot 17' }],
  },
  move: {
    severity: 'warning',
    headline: 'A new motor from Penang is 5 weeks away by sea.',
    resolvedHeadline: 'Flown in from Brazil in 2 days.',
    facts: [
      { label: 'Penang → U.S. by sea', value: '~36 days', tone: 'bad' },
      { label: 'Added by rerouting', value: '+7–15 days', tone: 'bad' },
      { label: 'Brazil service center', value: '6 motors', tone: 'good' },
      { label: 'Brazil → Chicago by air', value: '2 days', tone: 'good' },
    ],
    found: 'Freight news: ships are avoiding the Red Sea and Strait of Hormuz and going around the Cape of Good Hope.',
    foundBy: 'Supply Chain Agent',
    tools: ['search_news', 'get_spare_inventory'],
    action: 'Fly a motor from Brazil instead of waiting for the ship.',
    resolvedAction: 'Motor arrives in Chicago in 2 days.',
    wo: ['WO-481'],
    links: [{ label: 'Watch the agent run', tab: 'agent' }],
  },
  use: {
    severity: 'critical',
    headline: '38 surgeries are booked on Robot 17.',
    resolvedHeadline: 'Every surgery stays on the schedule.',
    facts: [
      { label: 'First surgery', value: 'In 3 days', tone: 'warn' },
      { label: 'Booked (next 14 days)', value: '38' },
    ],
    found: 'The operating room (OR) schedule shows 38 robotic surgeries on Robot 17 in the next two weeks.',
    foundBy: 'Supply Chain Agent',
    tools: ['sense_demand_from_or_schedules'],
    action: 'Fly a spare from Brazil and swap the motor before the first surgery.',
    resolvedAction: 'Swapped before the first surgery. 0 surgeries cancelled.',
    wo: ['WO-482'],
    links: [
      { label: 'Watch the agent run', tab: 'agent' },
      { label: 'Follow Robot 17', tab: 'overview', lot: 'Robot 17' },
    ],
  },
  quality: {
    severity: 'critical',
    headline: 'Our motor supplier recalled a part inside Robot 17.',
    resolvedHeadline: 'Recall closed — the swap is traced to the serial number.',
    facts: [
      { label: 'Recalled part', value: 'VX-40 · Lot-552', tone: 'bad' },
      { label: 'Defect', value: 'Bearing wear', tone: 'bad' },
      { label: 'Instruction', value: 'Replace before next use', tone: 'bad' },
      { label: 'Robots affected', value: '1', tone: 'warn' },
    ],
    found: 'Voltaro Motion’s recall notice for VX-40 motors from Lot-552 was matched to Robot 17.',
    foundBy: 'Supply Chain Agent',
    tools: ['search_news', 'trace_lineage'],
    action: 'Replace the motor before Robot 17’s next surgery.',
    resolvedAction: 'Swap recorded against Robot 17’s serial; recall closed.',
    wo: ['WO-483'],
    links: [{ label: 'View work orders', tab: 'work-orders' }],
  },
}

export const PRODUCTS: Product[] = [
  {
    id: 'bottova',
    name: 'Bottava Robot',
    kind: 'Connected capital device · surgical robotics',
    tagline: 'A connected surgical robot, modeled end to end — components to installed base.',
    threadTab: 'Robot Thread',
    thread: {
      kicker: 'Bottava robots · component → operating room',
      title: 'Follow a Bottava robot,',
      accent: 'end to end.',
      intro: 'Every robot carries its whole story — the parts inside it, the plant that built it, where it’s installed and the surgeries it runs.',
      pick: 'Pick a robot to see where the agent found something.',
    },
    units: BOTTOVA_UNITS,
    run: BOTTOVA_RUN,
    stages: BOTTOVA_STAGES,
    stories: BOTTOVA_STORY,
    knot: 4,
    knotLabel: 'Recalled motor could impact 38 surgeries',
    resolvedKnotLabel: 'motor from Brazil · 0 cancelled',
    why: {
      supply: {
        now: 'Waiting on the supplier means 5 weeks. Brazil can ship one in 2 days.',
        resolved: 'Replaced in 2 days, from Brazil.',
      },
      make: { now: 'Knowing the exact lot means fixing one robot — not pulling 31.' },
      move: {
        now: 'Ships are going around Africa — a new motor won’t arrive for five weeks.',
        resolved: 'Two days by air from Brazil, instead of five weeks by sea.',
      },
      use: {
        now: 'If we wait for the ship, 38 patients get rescheduled.',
        resolved: '38 surgeries stay on the schedule — $950K of procedures protected.',
      },
      quality: {
        now: 'The recall says replace before next use — and the next surgery is in 3 days.',
        resolved: 'Swap traced to the serial number — the audit trail regulators ask for.',
      },
    },
    kpis: [
      { label: 'Robot uptime (quarter to date)', value: '99.6%', tone: 'good' },
      { label: 'Surgeries protected (quarter to date)', value: '58', tone: 'good' },
      { label: 'Parts sourced around delays', value: '23', sub: 'this quarter', tone: 'info' },
      { label: 'Open agent insights', value: '1', tone: 'warn' },
    ],
  },
  {
    id: 'threadafix',
    name: 'Threadafix Sutures',
    kind: 'Consumable · absorbable & barbed sutures',
    tagline: 'A consumable, modeled end to end — resin to operating room to post-market surveillance.',
    threadTab: 'Suture Thread',
    thread: {
      kicker: 'Threadafix sutures · resin → operating room',
      title: 'Follow Threadafix,',
      accent: 'end to end.',
      intro: 'Every Threadafix lot carries its whole story — the resin, the line, the shipment, the surgery and any complaint.',
      pick: 'Pick a lot to see where the agent found something.',
    },
    units: SUTURE_LOTS,
    run: THREADAFIX_RUN,
    stages: STAGES,
    stories: STAGE_STORY,
    knot: 1,
    knotLabel: 'Humid resin is making weak sutures',
    resolvedKnotLabel: 'Line 3 paused · nothing weak shipped',
    why: {
      supply: { now: 'Without the thread, we’d have blamed the supplier.' },
      make: {
        now: 'Every hour Line 3 keeps running adds scrap — and weak sutures ship tomorrow.',
        resolved: 'Line 3 paused. Scrap stopped at one lot, and nothing weak shipped.',
      },
      move: {
        now: 'Once it ships, it’s three hospitals and a recall — not a hold.',
        resolved: 'It never shipped.',
      },
      use: {
        now: '14 patients would have been closed with a suture that may not hold.',
        resolved: 'No patient will ever see Lot-891.',
      },
      quality: { now: 'Scrap you prevent costs less than scrap you count — and far less than a $3.1M recall.' },
    },
    kpis: VALUE_KPIS,
  },
]

// ── Make stage: simplified digital twin of Line 3 (Threadafix) ───────────────
export type StationStatus = 'running' | 'watch' | 'alarm'
export type Glyph = 'hopper' | 'extruder' | 'rotary' | 'welder' | 'vision' | 'tray'

export interface TwinStation {
  n: number
  name: string
  detail: string
  glyph: Glyph
  status: StationStatus
  metric: string
  value: string
  unit: string
  spec: string
  sensors: number
  /** what the Quality Agent concluded about this station */
  agent?: { role: 'cause' | 'effect'; note: string }
}

export const LINE_TWIN = {
  line: 'Plant 03 · Line 3 · San Lorenzo, Puerto Rico',
  lot: 'Lot-891',
  product: 'Threadafix PGA 3-0 · barbed',
  status: { label: 'Needs attention', severity: 'warning' as Severity },
  summary: 'Resin storage hit 64% humidity during a tropical storm. The resin viscosity dropped, and it shows up downstream as deep barbs and low tensile strength — scrap.',
  kpis: [
    { label: 'Overall equipment effectiveness (OEE)', value: '79.6%', tone: 'warn' as const },
    { label: 'Stations in spec', value: '3 / 6', tone: 'bad' as const },
    { label: 'Resin viscosity', value: '1.38 dL/g', tone: 'bad' as const },
    { label: 'Tensile strength · Lot-891', value: '19.0 N', tone: 'bad' as const },
  ],
  ambient: [
    { label: 'Resin storage humidity', value: '64% RH', spec: '≤ 40%', ok: false },
    { label: 'Storage dehumidifier', value: 'Tripped 2 days ago', spec: '', ok: false },
    { label: 'Extrusion room humidity', value: '38% RH', spec: '≤ 40%', ok: true },
        { label: 'Output', value: '1,240 strands/h', spec: '', ok: true },
  ],
  stations: [
    { n: 1, name: 'Resin receiving', detail: 'Resin storage · humidity sensors', glyph: 'hopper', status: 'alarm', metric: 'Resin viscosity', value: '1.38', unit: 'dL/g', spec: '1.52–1.68', sensors: 3, agent: { role: 'cause', note: 'Humid storage lowered the viscosity' } },
    { n: 2, name: 'Extrusion & draw', detail: 'Monofilament forming', glyph: 'extruder', status: 'running', metric: 'Line speed', value: '42.3', unit: 'm/min', spec: '40–44', sensors: 3 },
    { n: 3, name: 'Barbing', detail: 'Rotary cutter · 6 spindles', glyph: 'rotary', status: 'alarm', metric: 'Barb depth', value: '128.7', unit: 'µm', spec: '108–116', sensors: 3, agent: { role: 'effect', note: 'Softer strand → barbs cut too deep' } },
    { n: 4, name: 'Loop welding', detail: 'Thermal anchor form', glyph: 'welder', status: 'running', metric: 'Weld dwell', value: '3.45', unit: 's', spec: '3.2–3.6', sensors: 3 },
    { n: 5, name: 'Vision & tensile', detail: 'Destructive sample · 1 in 50', glyph: 'vision', status: 'watch', metric: 'Tensile strength', value: '19.0', unit: 'N', spec: '≥ 22', sensors: 3, agent: { role: 'effect', note: 'Deep barbs → strand breaks early' } },
    { n: 6, name: 'Tray seal & pack', detail: 'Thermoform · 10-cavity', glyph: 'tray', status: 'running', metric: 'Seal temp', value: '156.2', unit: '°C', spec: '150–160', sensors: 3 },
  ] as TwinStation[],
}

// ── Bottava assembly twin (Plant 07 · Cork) — where Robot 17's arm 3 got its motor ─
export interface RobotPart {
  id: string
  name: string
  detail: string
  status: StationStatus
  /** hotspot position on the robot drawing, in its 400 × 300 viewBox */
  x: number
  y: number
  agent?: { role: 'cause' | 'effect'; note: string }
}

export const ROBOT_TWIN = {
  line: 'Plant 07 · Robot assembly · Cork, Ireland',
  unit: 'Robot 17 · installed at Lakeshore, Chicago',
  status: { label: 'Needs attention', severity: 'warning' as Severity },
  summary:
    'The recalled VX-40 motors (Lot-552) went into arm builds at station 2 for six weeks. The thread shows only one of them shipped in a robot still in service: Robot 17, arm 3.',
  kpis: [
    { label: 'Robots built with Lot-552', value: '1 of 31', tone: 'bad' as const },
    { label: 'Arm 3 motor current', value: '+18% vs fleet', tone: 'warn' as const },
    { label: 'Surgeries booked on Robot 17', value: '38', tone: 'bad' as const },
    { label: 'Other robots', value: 'Clear', tone: 'good' as const },
  ],
  stations: [
    { n: 1, name: 'Base & column', detail: 'Cart, lift column, brakes', glyph: 'tray', status: 'running', metric: 'Column torque', value: '41.2', unit: 'N·m', spec: '38–44', sensors: 3 },
    {
      n: 2, name: 'Arm build', detail: 'Joints + VX-40 servo motors', glyph: 'welder', status: 'alarm', metric: 'Motor lot', value: 'Lot-552', unit: '', spec: 'recalled', sensors: 4,
      agent: { role: 'cause', note: 'Recalled VX-40 motors installed here — incl. Robot 17, arm 3' },
    },
    { n: 3, name: 'Instrument drive', detail: '4 drive units per arm', glyph: 'rotary', status: 'running', metric: 'Backlash', value: '0.08', unit: '°', spec: '≤ 0.12', sensors: 3 },
    { n: 4, name: 'Vision tower', detail: '3-D endoscope + camera arm', glyph: 'vision', status: 'running', metric: 'Focus drift', value: '0.4', unit: 'µm', spec: '≤ 1.0', sensors: 3 },
    {
      n: 5, name: 'Calibration & burn-in', detail: '48 h run, every joint', glyph: 'extruder', status: 'watch', metric: 'Arm 3 current', value: '+18', unit: '%', spec: '≤ +10',
      sensors: 4, agent: { role: 'effect', note: 'Arm 3 drew more current in burn-in — the motor’s early signature' },
    },
    { n: 6, name: 'Final test & ship', detail: 'Functional test, crate', glyph: 'tray', status: 'running', metric: 'Test pass', value: '100', unit: '%', spec: '100', sensors: 2 },
  ] as TwinStation[],
  parts: [
    { id: 'arm3', name: 'Arm 3 · VX-40 · Lot-552', detail: 'Same motor model as arms 1 and 2 — but this lot is recalled. Replace before next use.', status: 'alarm', x: 310, y: 88, agent: { role: 'cause', note: 'Recalled motor' } },
    { id: 'cam', name: 'Camera arm', detail: '3-D endoscope · in spec', status: 'running', x: 164, y: 62 },
    { id: 'arm1', name: 'Arm 1 · VX-40 · Lot-548', detail: 'Same VX-40 model, different lot · not recalled', status: 'running', x: 96, y: 92 },
    { id: 'arm2', name: 'Arm 2 · VX-40 · Lot-548', detail: 'Same VX-40 model, different lot · not recalled', status: 'running', x: 234, y: 60 },
    { id: 'drv', name: 'Instrument drives', detail: '16 units · in spec', status: 'running', x: 132, y: 126 },
    { id: 'energy', name: 'Energy unit', detail: 'Power + battery · in spec', status: 'running', x: 200, y: 228 },
  ] as RobotPart[],
}
