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
 *
 * Keep titles to a few words and the line to one sentence.
 */
import type { ProductId, TabId } from './data'

export type TourModal = 'problem' | 'outcome' | 'graph'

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
  /** label for the Next button on this step */
  nextLabel?: string
  /** override the chapter label (e.g. the Genie chapter) */
  chapter?: 'genie' | 'finale'
  /** which product the step is about (the tour switches to it); none = the big picture */
  product?: ProductId
}

// One continuous walkthrough: the big picture (Home), the Bottava scenario, Ask Genie, then the finale.
const HOME: TourStep[] = [
  { tab: 'home', modal: 'problem', target: 'problem-solution', enter: 'ps-problem', dock: true, title: 'The problem', line: 'Problems are found late, or missed, because data sits in silos.' },
  { tab: 'home', modal: 'problem', target: 'problem-solution', enter: 'ps-solution', dock: true, title: 'The solution', line: 'We connect the data into one digital thread. Agents monitor it to discover insights.' },
  { tab: 'home', target: 'home-products', title: 'Every stage, one thread', line: 'Both products run through the same five stages. Today the agents flagged Manufacturing and Quality.' },
  { tab: 'home', target: 'home-foundation', title: 'Why it’s uniquely fast', line: 'Ingest, governance, agents, app — one platform. Nothing to stitch together.' },
  { tab: 'home', target: 'walk-bottova', enter: 'findings-open', clickOnNext: 'walk-bottova', nextLabel: 'Review finding ›', title: 'Review the finding', line: 'The Supply Chain Agent flagged a recalled motor that puts 38 surgeries at risk.' },
]

const BOTTOVA: TourStep[] = [
  { tab: 'overview', target: 'thread-zone', enter: 'stage-quality', scrollTo: 'thread-zone', dockBottom: true, title: 'A motor part is recalled', line: 'Our supplier recalled VX-40 motors. The thread matches the part to Robot 17.' },
  { tab: 'overview', target: 'thread-zone', enter: 'stage-use', scrollTo: 'thread-zone', dockBottom: true, title: '38 surgeries at risk', line: 'Robot 17 has 38 surgeries booked over the next 2 weeks. The first is in 3 days.' },
  { tab: 'overview', target: 'make-twin', enter: 'stage-make', title: 'Only one robot is affected', line: 'Arms 1–3 all use VX-40 motors. Only arm 3’s is from the recalled lot.' },
  { tab: 'overview', target: 'thread-zone', enter: 'stage-supply', scrollTo: 'thread-zone', dockBottom: true, title: 'Find a replacement', line: 'A new motor is 5 weeks away. Brazil has 6 in stock.' },
  { tab: 'agent', target: 'run', click: true, title: 'The agent builds the plan', line: 'It checks the recall, the surgeries and the spares, then proposes a fix.' },
  { tab: 'agent', target: 'ask', clickOnNext: 'ask-first', nextLabel: 'Ask ›', title: 'Ask before you approve', line: 'The approver can question the plan first. The agent explains it but can’t change it.' },
  { tab: 'agent', target: 'followup-answer', title: 'It answers from the same run', line: 'It reuses what it already looked up, so the answer comes back in seconds.' },
  { tab: 'agent', target: 'approve-gate', clickOnNext: 'approve', title: 'A person approves', line: 'Fly the motor from Brazil and alert the hospital, for $9K.' },
  { tab: 'agent', target: 'outcome', title: 'The impact', line: '0 surgeries delayed, no surgery on a recalled part, $950K protected.' },
  { tab: 'agent', target: 'conversations', clickOnNext: 'conversations', nextLabel: 'Open ›', title: 'Every run is kept', line: 'Each run, its questions and the decision are saved as a conversation.' },
  { tab: 'agent', target: 'conversations-sidebar', dockBottom: true, title: 'Conversation history', line: 'Agent Memory keeps them on Lakebase, so the team can open any past run.' },
  { tab: 'overview', target: 'move-map', enter: 'stage-move', title: 'Flown in, not shipped', line: 'Ships around Africa: 36 days. By air from Brazil: 2 days.' },
]

const tag = (steps: TourStep[], product: ProductId) => steps.map((st) => ({ ...st, product }))

// Closing chapter: anyone can ask the same governed thread in plain English.
const GENIE: TourStep[] = [
  { tab: 'genie', target: 'genie-q-1', clickOnNext: 'genie-q-1', nextLabel: 'Ask Genie ›', chapter: 'genie', title: 'Ask the thread anything', line: 'Anyone can ask in plain English — no ticket, no BI queue.' },
  { tab: 'genie', target: 'genie-answer', chapter: 'genie', title: 'An answer, with the SQL', line: 'Genie answers over Unity Catalog, as you — and shows the SQL it ran.' },
]

// The close: back on the Command Center, both findings resolved.
const FINALE: TourStep[] = [
  { tab: 'home', target: 'home-results', chapter: 'finale', title: 'One thread. Every surgery on schedule.', line: '0 surgeries cancelled. $950K protected for $9K — on one governed platform, with a person approving every action.' },
]

export const TOUR: TourStep[] = [...HOME, ...tag(BOTTOVA, 'bottova'), ...tag(GENIE, 'bottova'), ...FINALE]

export const CHAPTER: Record<ProductId | 'intro' | 'genie' | 'finale', string> = {
  intro: 'The big picture',
  threadafix: 'Scenario 1 · Threadafix Sutures',
  bottova: 'The scenario · Bottava Robot',
  genie: 'Ask Genie · Bottava Robot',
  finale: 'Bringing it home',
}

/** Start at the top on Home; on a product's tabs, jump to that product's scenario. */
export function tourStart(tab: string, product: ProductId): number {
  if (tab === 'home') return 0
  return Math.max(0, TOUR.findIndex((st) => st.product === product))
}
