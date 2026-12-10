/**
 * The three "why" modals from the demo bar, after the WeatherWise pattern:
 * Problem & Solution, Outcome Map (Supply Chain + Smart Manufacturing), and
 * Data Flow (sources → Unity Catalog → agents → people).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from '../shell/Icon'
import { Modal } from './Modal'
import { cx } from '../ui'
import { AGENT_INFO, FQ, STAGES } from '../medtech/data'
import { ToolPill } from '../medtech/ui'

// ── Problem & Solution ───────────────────────────────────────────────────────
// Two acts for a meeting room: the same five signals start scattered (problem),
// then a coral thread lines them up and ties them to one agent (solution).
type Act = 'problem' | 'solution'

// One signal per stage of the thread, in thread order (Supply → Make → Move → Use → Quality).
const SIG_TEXT: Record<string, { icon: string; text: string; scatter: { x: number; y: number; r: number } }> = {
  supply: { icon: 'alert', text: 'Motor part recalled', scatter: { x: 1, y: 6, r: -3 } },
  make: { icon: 'activity', text: 'Recall impacts Robot\u00a0#17', scatter: { x: 23, y: 40, r: 2 } },
  move: { icon: 'compass', text: 'New motor ships late', scatter: { x: 44, y: 2, r: -1.5 } },
  use: { icon: 'target', text: '38 surgeries booked', scatter: { x: 63, y: 42, r: 2.5 } },
  quality: { icon: 'shield', text: 'Manual recall check', scatter: { x: 83, y: 10, r: -2 } },
}
const SIGNALS = STAGES.map((st) => ({ sys: `${st.verb} · ${st.name}`, color: st.color, ...SIG_TEXT[st.id] }))
const ROW_X = [1, 21, 41, 61, 81] // % left, tile width 18%


// The Databricks pieces behind the solution, in the order they act.
const PLATFORM: { name: string; does: string; color: string; cls: string }[] = [
  { name: 'Unity Catalog', does: 'One governed thread, with lineage end to end', color: '#7aaae6', cls: 'border-info/45 bg-info/[0.08]' },
  { name: 'Agent Bricks', does: 'Quality + Supply Chain agents, same data', color: '#eb4a33', cls: 'border-accent-border bg-accent-tint' },
  { name: 'Unity AI Gateway', does: 'Every agent and tool call governed and traced', color: '#c084fc', cls: 'border-[#a855f7]/45 bg-[#a855f7]/[0.08]' },
  { name: 'Genie', does: 'Ask the thread in plain English', color: '#f0b652', cls: 'border-warn/45 bg-warn-tint' },
  { name: 'Apps + Lakebase', does: 'A person approves; work orders are written', color: '#4cc38a', cls: 'border-good/45 bg-good-tint' },
]

const COPY: Record<Act, { kicker: string; head: string; sub: string }> = {
  problem: {
    kicker: 'THE PROBLEM',
    head: 'Problems are found late, or missed, because data sits in silos.¹',
    sub: 'Supply, manufacturing, distribution, clinical and quality each run their own disconnected process.',
  },
  solution: {
    kicker: 'THE SOLUTION',
    head: 'We connect the data into one digital thread.',
    sub: 'Agents monitor it to discover insights.',
  },
}

function ThreadBehind() {
  // centres of the five tiles at 10/30/50/70/90% on a 1000-wide box; y = 50%
  const d = 'M 0 60 C 40 60 60 50 100 50 C 160 50 240 30 300 50 C 360 70 440 70 500 50 C 560 30 640 30 700 50 C 760 70 840 70 900 50 C 940 40 970 46 1000 50'
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-[112px] h-[40px] w-full" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden>
      <path d={d} pathLength={1} fill="none" stroke="#eb4a33" strokeWidth={6} strokeLinecap="round" className="thread-draw" />
    </svg>
  )
}

export function ProblemSolutionModal({ onClose }: { onClose: () => void }) {
  const [act, setAct] = useState<Act>('problem')
  const solved = act === 'solution'
  const c = COPY[act]

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') setAct('solution')
      if (e.key === 'ArrowLeft') setAct('problem')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <Modal
      title="Problem & Solution"
      tagline="Supply chain · smart manufacturing"
      tour="problem-solution"
      onClose={onClose}
      footer={
        solved ? (
          'Use ← → to switch. A person approves every action the agent takes. Demo data is synthetic.'
        ) : (
          <span>
            ¹ “An authoritative, integrated information flow that connects all phases of the product life cycle.” — National Institute of Standards and
            Technology (NIST), AMS 300-12, 2024 · Siemens, medical device digital thread.
          </span>
        )
      }
    >
      {/* act switcher */}
      <div className="flex justify-center">
        <div role="tablist" className="flex rounded-full border border-line bg-surface-sunken p-1">
          {(['problem', 'solution'] as const).map((a, i) => (
            <button
              key={a}
              type="button"
              role="tab"
              data-tour={`ps-${a}`}
              aria-selected={act === a}
              onClick={() => setAct(a)}
              className={cx(
                'rounded-full px-5 py-1.5 text-[14px] font-semibold capitalize transition-colors',
                act === a ? (a === 'problem' ? 'bg-accent text-white' : 'bg-good text-white') : 'text-ink-muted hover:text-ink',
              )}
            >
              {i + 1} · {a}
            </button>
          ))}
        </div>
      </div>

      {/* headline */}
      <div key={act} className="fade-up mx-auto mt-4 max-w-[1240px] text-center">
        <div className={cx('font-mono text-[13px] tracking-[0.18em]', solved ? 'text-good' : 'text-accent')}>{c.kicker}</div>
        <h3 className="mt-2 text-[34px] font-semibold leading-[1.15] tracking-tight text-ink">{c.head}</h3>
        <p className={cx('mt-3 text-[20px]', solved ? 'text-ink-muted' : 'font-medium text-warn')}>{c.sub}</p>
      </div>

      {/* the five signals: scattered → threaded */}
      <div className="relative mx-auto mt-5 h-[150px] max-w-[1240px]">
        {solved && <ThreadBehind key="thread" />}
        {SIGNALS.map((sig, i) => {
          const pos = solved ? { left: `${ROW_X[i]}%`, top: '8px', transform: 'rotate(0deg)' } : { left: `${sig.scatter.x}%`, top: `${sig.scatter.y}%`, transform: `rotate(${sig.scatter.r}deg)` }
          return (
            <div
              key={sig.sys}
              className={cx(
                'absolute h-[84px] w-[18%] rounded-card border px-4 py-3 transition-all duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]',
                solved ? 'border-accent-border bg-surface shadow-lg' : 'border-line bg-surface-sunken',
              )}
              style={{ ...pos, transitionDelay: `${i * 70}ms` }}
            >
              <div className="flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-wide" style={{ color: sig.color }}>
                <Icon name={sig.icon} size={14} /> {sig.sys}
              </div>
              <div className="mt-1.5 text-[18px] font-semibold leading-snug text-ink">{sig.text}</div>
              {solved && (
                <>
                  <span className="thread-stem absolute left-1/2 top-full h-[40px] w-[2px] -translate-x-1/2 bg-accent/70" />
                  <span className="absolute left-1/2 top-[calc(100%+34px)] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-surface bg-accent" />
                </>
              )}
            </div>
          )
        })}
      </div>

      {/* what happens next */}
      <div className="mx-auto mt-4 flex max-w-[1240px] items-center justify-center gap-3 text-[17px]">
        {solved ? (
          <div key="flow" className="fade-up grid w-full grid-cols-5 gap-3">
            {PLATFORM.map((f) => (
              <div key={f.name} className={cx('rounded-tile border px-4 py-2.5 text-left', f.cls)}>
                <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted">Databricks</div>
                <div className="mt-0.5 text-[17px] font-semibold leading-tight" style={{ color: f.color }}>
                  {f.name}
                </div>
                <div className="mt-1 text-[13.5px] leading-snug text-ink">{f.does}</div>
              </div>
            ))}
          </div>
        ) : (
          <div key="gap" className="fade-up text-ink-muted">
            No one connects the dots until a <span className="font-semibold text-accent">surgery is at risk</span>.
          </div>
        )}
      </div>


    </Modal>
  )
}

// ── Outcome Map ──────────────────────────────────────────────────────────────
const OUTCOMES: { heading: string; cards: { label: string; here?: boolean }[] }[] = [
  {
    heading: 'Increase R&D Productivity',
    cards: [{ label: 'Accelerate Device Design & Verification', here: true }, { label: 'Streamline Clinical Development' }, { label: 'Build a FAIR Data Platform' }],
  },
  {
    heading: 'Optimize Supply Chain & Manufacturing',
    cards: [
      { label: 'Create End-to-End (E2E) Supply Chain Visibility', here: true },
      { label: 'Implement Smart Manufacturing', here: true },
    ],
  },
  {
    heading: 'Improve Commercial Effectiveness',
    cards: [{ label: 'Generate Real World Evidence', here: true }, { label: 'Deliver Provider Next-Best-Action' }, { label: 'Personalize Patient Engagement' }],
  },
]

const OUTCOME_DETAIL = [
  {
    t: 'Accelerate Device Design & Verification',
    s: 'Every station limit on the line — barb depth, tensile strength, viscosity — traces back to a verified design requirement. When the line drifts, the thread shows which requirement is at risk.',
  },
  {
    t: 'Create End-to-End (E2E) Supply Chain Visibility',
    s: 'Bottava: a supplier recalls a motor part. The agent finds the one affected robot, reads freight news showing ships going around Africa, and flies a replacement in from Brazil — 0 surgeries cancelled.',
  },
  {
    t: 'Implement Smart Manufacturing',
    s: 'Threadafix: the line twin flags a weak lot. The agent traces it to low resin viscosity from storage humidity during a storm, holds the lot before it ships, and gets the dehumidifier fixed.',
  },
  {
    t: 'Generate Real World Evidence',
    s: 'Procedures, complaints and robot telemetry tie back to the exact lot or robot that was used — real-world performance per lot and per device, ready for post-market surveillance.',
  },
]

export function OutcomeMapModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Outcome Map" tagline="Data Intelligence Outcome Maps · Life Sciences" tour="outcome-map" onClose={onClose}>
      <div className="rounded-card border border-line bg-surface-sunken p-5">
        <span className="kicker">Life Sciences · MedTech</span>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {OUTCOMES.map((col) => (
            <div key={col.heading}>
              <div className={cx('mb-2 text-[14px] font-semibold', col.cards.some((c) => c.here) ? 'text-accent' : 'text-ink-muted')}>
                {col.heading}
              </div>
              <div className="space-y-2">
                {col.cards.map((c) => (
                  <div
                    key={c.label}
                    className={cx(
                      'relative rounded-tile border px-4 py-3 text-[14px]',
                      c.here ? 'border-accent bg-accent-tint font-semibold text-ink ring-1 ring-accent/40' : 'border-line bg-surface text-ink-muted',
                    )}
                  >
                    {c.here && (
                      <span className="absolute -top-2 right-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        This app
                      </span>
                    )}
                    {c.label}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {OUTCOME_DETAIL.map((d) => (
          <div key={d.t} className="rounded-card border border-line bg-surface p-5">
            <div className="text-[15px] font-semibold text-ink">{d.t}</div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-muted">{d.s}</p>
          </div>
        ))}
      </div>
    </Modal>
  )
}

// ── Data Flow ────────────────────────────────────────────────────────────────
const DF_AGENTS = [
  { name: 'Supply Chain Agent', model: 'GPT-5.4', does: 'Bottava Robot · recalls, spares, freight, surgeries at risk',
    tools: AGENT_INFO.bottova.tools },
  { name: 'Quality Agent', model: 'Gemini 3.8 Flash', does: 'Threadafix Sutures · line checks, plant sensors, weather',
    tools: AGENT_INFO.threadafix.tools },
]
type Tone = 'src' | 'stream' | 'ext' | 'uc' | 'agent' | 'gw' | 'app' | 'mem'
const TONE: Record<Tone, string> = {
  src: 'border-line bg-surface',
  stream: 'border-[#4fd1a5]/45 bg-[#4fd1a5]/[0.07]',
  ext: 'border-warn/45 bg-warn-tint',
  uc: 'border-info/45 bg-info/[0.08]',
  agent: 'border-accent-border bg-accent-tint',
  gw: 'border-[#a855f7]/45 bg-[#a855f7]/[0.08]',
  app: 'border-good/45 bg-good-tint',
  mem: 'border-[#ec4899]/45 bg-[#ec4899]/[0.07]',
}

function Box({ t, s, tone = 'src' }: { t: string; s?: string; tone?: Tone }) {
  return (
    <div className={cx('rounded-tile border px-3 py-2.5', TONE[tone])}>
      <div className="text-[13px] font-semibold text-ink">{t}</div>
      {s && <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">{s}</div>}
    </div>
  )
}

function Col({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-2', className)}>
      <div className="lbl">{title}</div>
      {children}
    </div>
  )
}

function Arrow({ label }: { label: string }) {
  return (
    <div className="relative hidden w-14 shrink-0 flex-col items-center justify-center lg:flex" aria-hidden>
      <div className="relative h-[2px] w-full overflow-hidden bg-line">
        <span className="flow-x top-[-3px] h-2 w-2 rounded-full bg-accent" />
      </div>
      <span className="mt-1.5 text-center font-mono text-[10px] leading-tight text-ink-muted">{label}</span>
    </div>
  )
}

export function DataFlowModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="Data Flow"
      tagline={`Raw material to patient, all on Databricks · ${FQ}`}
      path="Sources → Unity Catalog (one governed thread) → agents via Unity AI Gateway → people approve in the app"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <Col title="Sources" className="lg:w-[210px]">
          <Box t="Enterprise systems" s="SAP ERP (enterprise resource planning) · MES (manufacturing execution) · QMS (quality management) → Lakeflow Connect" />
          <Box t="Suppliers" s="material lots · Certificates of Analysis (CoA)" />
          <Box tone="stream" t="Plant & device sensors" s="line telemetry · resin storage humidity · robot telemetry → Zerobus Ingest" />
          <Box tone="ext" t="Hospital partners" s="inventory · operating room (OR) schedules via Delta Sharing" />
          <Box tone="ext" t="Outside world" s="freight news (system.ai.web_search) · weather (check_weather)" />
        </Col>
        <Arrow label="Lakeflow" />
        <Col title="Unity Catalog · one governed thread" className="flex-1">
          <div className="rounded-tile border border-warn/45 bg-warn-tint px-3 py-2.5">
            <div className="text-[13px] font-semibold text-ink">Genie Ontology</div>
            <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">business concepts and how they relate — lot → robot → shipment → procedure — what Genie and both agents reason over</div>
          </div>
          <div className="rounded-tile border border-info/45 bg-info/[0.05] p-2">
            <div className="mb-1.5 px-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-info">Unity Catalog Semantic Stack</div>
            <div className="grid grid-cols-3 gap-2">
              <Box tone="uc" t="Domains" s="the five stages of the thread" />
              <Box tone="uc" t="Pages" s="curated per team" />
              <Box tone="uc" t="Metric views" s="scrap rate · days of supply" />
            </div>
          </div>
          <Box tone="uc" t="Medallion tables" s="bronze → silver → gold: suppliers · material_lots · manufacturing_lots · shipments · hospital_inventory · procedures · complaints · line_telemetry" />
          <div className="grid grid-cols-2 gap-2">
            <Box tone="uc" t="Vector Search" s="quality & supplier SOPs" />
            <Box tone="uc" t="Lakebase" s="work orders · agent conversations · the app reads & writes directly" />
          </div>
          <div className="rounded-tile border border-info/60 bg-info/[0.12] px-3 py-2 text-center">
            <span className="text-[13px] font-semibold text-ink">Lineage</span>
            <span className="ml-2 text-[11.5px] text-ink-muted">everything above, linked end to end</span>
          </div>
        </Col>
        <Arrow label="governed tools" />
        <Col title="Agents" className="lg:w-[260px]">
          <div className="rounded-card border border-[#a855f7]/45 bg-[#a855f7]/[0.05] p-2.5">
            <div className="flex items-baseline justify-between gap-2 px-1">
              <span className="text-[12.5px] font-semibold text-ink">Model Serving</span>
              <span className="text-[10.5px] text-ink-muted">built with LangChain</span>
            </div>
            <div className="mt-2 space-y-2">
              {DF_AGENTS.map((a) => (
                <div key={a.name} className="rounded-tile border border-accent-border bg-accent-tint px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">{a.name}</span>
                    <span className="text-[10.5px] text-ink-muted">{a.model}</span>
                  </div>
                  <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">{a.does}</div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {a.tools.map((t) => (
                      <ToolPill key={t.name} type={t.type} name={t.name} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <Box tone="mem" t="Agent Memory · sessions" s="every run and its follow-ups, kept as conversation history on Lakebase" />
          <Box tone="gw" t="Unity AI Gateway" s="one governed model service per agent · rate limits · fallbacks · inference tables" />
          <Box tone="gw" t="MLflow" s="traces every run to Unity Catalog · evaluation" />
        </Col>
        <Arrow label="approve" />
        <Col title="People & actions" className="lg:w-[200px]">
          <Box tone="app" t="Databricks App" s="this app: thread · network · streams both agents live" />
          <Box tone="app" t="Ask Genie" s="people ask the Genie space in plain English, over the same tables" />
          <Box t="Supply chain & quality leads" s="review · approve · own the fix" />
        </Col>
      </div>
    </Modal>
  )
}
