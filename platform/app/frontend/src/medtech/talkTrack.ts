/**
 * Guided tour (talk track) — one short point per step. Each step points the
 * spotlight at a `[data-tour="…"]` element, switching tabs as needed.
 *
 *   click        — click the target once it appears (e.g. select a stage)
 *   clickOnNext  — click this target when the presenter presses Next
 *   modal        — open this demo-bar modal for the step (closed again after)
 *   enter        — click this data-tour element when the step starts
 *   dock         — park the popover top-right instead of next to the target
 *   scrollTo     — scroll this element to the top of the screen instead of centring the target
 *   dockBottom   — park the popover bottom-right
 *   waitTarget   — spotlight this element (and park the popover at the side) until `target` appears
 *
 * Keep titles to a few words and the line to one sentence.
 */
import type { ProductId, TabId } from './data'

export type TourModal = 'problem' | 'outcome' | 'graph' | 'architecture'

export interface TourStep {
  tab: TabId
  target: string
  title: string
  line: string
  click?: boolean
  clickOnNext?: string
  modal?: TourModal
  enter?: string
  dock?: boolean
  /** scroll so this data-tour element sits at the top of the screen, under the header */
  scrollTo?: string
  /** park the popover bottom-right (keeps the top of the screen clear) */
  dockBottom?: boolean
  /** spotlight this instead while `target` hasn't appeared yet (e.g. the agent is still running) */
  waitTarget?: string
  /** label for the Next button on this step */
  nextLabel?: string
  /** override the chapter label (e.g. the Genie chapter) */
  chapter?: 'genie' | 'finale' | 'platform'
  /** which product the step is about (the tour switches to it); none = the big picture */
  product?: ProductId
}

// A walkthrough per scenario: the problem and solution, the alert on the Command Center, then running the
// agent live to resolve it, Ask Genie, and how it's built. The presenter picks the scenario when it starts.
const HOME: TourStep[] = [
  { tab: 'home', modal: 'problem', target: 'problem-solution', enter: 'ps-problem', dock: true, title: 'The problem', line: 'Problems are found late, or missed, because data sits in silos.' },
  { tab: 'home', modal: 'problem', target: 'problem-solution', enter: 'ps-solution', dock: true, title: 'The solution', line: 'We connect the data into one digital thread. Agents monitor it to discover insights.' },
]

/** The alert on the Command Center: a monitoring agent (not part of this app) flagged something. */
const REVIEW: Record<ProductId, TourStep> = {
  bottova: { tab: 'home', target: 'walk-bottova', enter: 'findings-open', clickOnNext: 'walk-bottova', nextLabel: 'Open it ›', title: 'An agent flagged something', line: 'A monitoring agent spotted a recalled motor that puts 38 surgeries at risk. Let’s run our agent to resolve it.' },
  threadafix: { tab: 'home', target: 'walk-threadafix', enter: 'findings-open', clickOnNext: 'walk-threadafix', nextLabel: 'Open it ›', title: 'An agent flagged something', line: 'A monitoring agent spotted weak sutures on Line 3, due to ship tomorrow. Let’s run our agent to resolve it.' },
}

// The same on both agents: ask before approving, then the conversation history.
const ASK: TourStep[] = [
  { tab: 'agent', waitTarget: 'agent-main', target: 'ask', clickOnNext: 'ask-first', nextLabel: 'Ask ›', title: 'Ask before you approve', line: 'The approver can question the plan first. The agent explains it but can’t change it.' },
  { tab: 'agent', waitTarget: 'agent-main', target: 'followup-answer', title: 'It answers from the same run', line: 'It reuses what it already looked up, so the answer comes back in seconds.' },
]
const HISTORY: TourStep[] = [
  { tab: 'agent', target: 'conversations', clickOnNext: 'conversations', nextLabel: 'Open ›', title: 'Every run is kept', line: 'Each run, its questions and the decision are saved as a conversation.' },
  { tab: 'agent', target: 'conversations-sidebar', dockBottom: true, title: 'Conversation history', line: 'Agent Memory keeps them on Lakebase, so the team can open any past run.' },
]

const BOTTOVA: TourStep[] = [
  { tab: 'agent', target: 'agent-main', enter: 'run', scrollTo: 'agent-main', dockBottom: true, title: 'Run the agent', line: 'It checks the recall, the surgeries and the spares live, then proposes a fix.' },
  ...ASK,
  { tab: 'agent', waitTarget: 'agent-main', target: 'approve-gate', clickOnNext: 'approve', title: 'A person approves', line: 'Fly the motor from Brazil and alert the hospital, for $9K.' },
  { tab: 'agent', waitTarget: 'agent-main', target: 'outcome', title: 'The impact', line: '0 surgeries delayed, no surgery on a recalled part, $950K protected.' },
  ...HISTORY,
]

const THREADAFIX: TourStep[] = [
  { tab: 'agent', target: 'agent-main', enter: 'run', scrollTo: 'agent-main', dockBottom: true, title: 'Run the agent', line: 'It checks the lot, the plant sensors and the weather live, then proposes a fix.' },
  ...ASK,
  { tab: 'agent', waitTarget: 'agent-main', target: 'approve-gate', clickOnNext: 'approve', title: 'A person approves', line: 'Pause Line 3, hold the lot and fix the dehumidifier, for $31K.' },
  { tab: 'agent', waitTarget: 'agent-main', target: 'outcome', title: 'The impact', line: '0 weak sutures shipped, the root cause in 12 minutes, a $3.1M recall avoided.' },
  ...HISTORY,
]
const SCENARIO: Record<ProductId, TourStep[]> = { bottova: BOTTOVA, threadafix: THREADAFIX }

const tag = (steps: TourStep[], product: ProductId) => steps.map((st) => ({ ...st, product }))

// Closing chapter: anyone can ask the same governed thread in plain English.
const GENIE: TourStep[] = [
  { tab: 'genie', target: 'genie-q-1', clickOnNext: 'genie-q-1', nextLabel: 'Ask Genie ›', chapter: 'genie', title: 'Ask the thread anything', line: 'Anyone can ask in plain English — no ticket, no BI queue.' },
  { tab: 'genie', target: 'genie-answer', chapter: 'genie', title: 'An answer, with the SQL', line: 'Genie answers over Unity Catalog, as you — and shows the SQL it ran.' },
]

// How it's built: the architecture, three steps.
const PLATFORM: TourStep[] = [
  { tab: 'home', modal: 'architecture', target: 'architecture', dock: true, chapter: 'platform', title: 'One platform, wired end to end', line: 'Sources land in Unity Catalog. Agents call governed tools and models. People approve in the app.' },
  { tab: 'home', modal: 'architecture', target: 'arch-gateway', dockBottom: true, chapter: 'platform', title: 'Every model call is governed', line: 'Unity AI Gateway adds cost controls, policies and observability to every model and MCP call.' },
  { tab: 'home', modal: 'architecture', target: 'arch-uc', dockBottom: true, chapter: 'platform', title: 'One governed thread', line: 'Medallion tables, the Genie Ontology and Vector Search live in Unity Catalog, shared by Genie and both agents.' },
]

// The close: back on the Command Center, with the scenario's finding resolved.
const FINALE: Record<ProductId, TourStep> = {
  bottova: { tab: 'home', target: 'home-results', chapter: 'finale', title: 'One thread. Every surgery on schedule.', line: '0 surgeries cancelled. $950K protected for $9K — on one governed platform, with a person approving every action.' },
  threadafix: { tab: 'home', target: 'home-results', chapter: 'finale', title: 'One thread. Nothing weak shipped.', line: '0 weak sutures shipped. A $3.1M recall avoided for $31K — on one governed platform, with a person approving every action.' },
}

/** The walkthrough for one scenario: problem and solution, the alert, the live agent run, Ask Genie, the architecture, the finale. */
export function buildTour(product: ProductId): TourStep[] {
  return [...HOME, REVIEW[product], ...tag(SCENARIO[product], product), ...tag(GENIE, product), ...tag(PLATFORM, product), FINALE[product]]
}

export const CHAPTER: Record<ProductId | 'intro' | 'genie' | 'platform' | 'finale', string> = {
  intro: 'The big picture',
  threadafix: 'The scenario · Threadafix Sutures',
  bottova: 'The scenario · Bottava Robot',
  genie: 'Ask Genie',
  platform: 'How it’s built',
  finale: 'Bringing it home',
}

/** Scenarios the presenter can pick when the walkthrough starts. */
export const TOUR_CHOICES: { id: ProductId; name: string; line: string }[] = [
  { id: 'bottova', name: 'Bottava Robot', line: 'A recalled motor puts 38 surgeries at risk' },
  { id: 'threadafix', name: 'Threadafix Sutures', line: 'Humid resin is making weak sutures on Line 3' },
]
