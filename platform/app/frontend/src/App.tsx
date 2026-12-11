/**
 * App shell — one header, five tabs, hash-routed (#overview, #suture, ...).
 *
 *   Overview      the Digital Thread big picture + what the agents found
 *   Suture Thread follow one lot end to end along the thread (MOCK)
 *   Agent         Quality Agent / Supply Chain Agent end-to-end run (MOCK)
 *   Work Orders   Lakebase write-back (MOCK)
 *   Ask Genie     NL → SQL over the thread (MOCK)
 */
import { useEffect, useRef, useState } from 'react'

import { Icon } from './shell/Icon'
import { cx } from './ui'
import { StoreProvider, useStore } from './medtech/store'
import { PRODUCTS, type ProductId, type TabId } from './medtech/data'
import { Overview } from './pages/Overview'
import { AgentRun } from './pages/AgentRun'
import { WorkOrders } from './pages/WorkOrders'
import { AskGenie } from './pages/AskGenie'
import { OutcomeMapModal, ProblemSolutionModal } from './modals/StoryModals'
import { TalkTrack } from './modals/TalkTrack'
import { TOUR_CHOICES } from './medtech/talkTrack'
import { ArchitectureModal } from './modals/ArchitectureModal'
import { KnowledgeGraphModal } from './modals/KnowledgeGraphModal'
import { BigPicture } from './pages/BigPicture'

type ModalId = 'graph' | 'problem' | 'outcome' | 'architecture' | null

const DEMO_BUTTONS: { id: Exclude<ModalId, null>; label: string; icon: string }[] = [
  { id: 'problem', label: 'Problem & Solution', icon: 'book' },
  { id: 'outcome', label: 'Outcome Map', icon: 'target' },
  { id: 'architecture', label: 'Architecture', icon: 'architecture' },
  { id: 'graph', label: 'Knowledge Graph', icon: 'git-branch' },
]

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'layers' },
  { id: 'agent', label: 'Agent', icon: 'brain' },
  { id: 'work-orders', label: 'Work Orders', icon: 'wrench' },
  { id: 'genie', label: 'Ask Genie', icon: 'sparkles' },
]

function Shell() {
  const { tab, go, approved, workOrders, product, setProduct, resetDemo } = useStore()
  const [modal, setModal] = useState<ModalId>(null)
  const [talk, setTalk] = useState(false)
  // the walkthrough starts with a choice of scenario
  const [picking, setPicking] = useState(false)
  const [scenario, setScenario] = useState<ProductId>('bottova')
  const toggleTalk = (on: boolean) => {
    setPicking(false)
    setTalk(on)
  }
  /** Walkthrough button / T: end a running tour, or ask which scenario to walk through. */
  const walkthrough = () => (talk ? toggleTalk(false) : setPicking((v) => !v))
  const startTour = (p: ProductId) => {
    setScenario(p)
    setPicking(false)
    setTalk(true)
  }
  const walkRef = useRef(walkthrough)
  walkRef.current = walkthrough

  // "T" starts or ends the walkthrough (ignored while typing); Escape closes the scenario picker.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 't' || e.key === 'T') walkRef.current()
      if (e.key === 'Escape') setPicking(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Pages can open a demo-bar modal (e.g. the knowledge graph) via openModal().
  useEffect(() => {
    const onOpen = (e: Event) => setModal((e as CustomEvent<ModalId>).detail)
    window.addEventListener('open-modal', onOpen)
    return () => window.removeEventListener('open-modal', onOpen)
  }, [])

  useEffect(() => {
    if (!modal) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setModal(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal])

  const openWo = workOrders.filter((w) => w.product === product.id && w.status !== 'Done').length

  return (
    <div className="min-h-full bg-surface-sunken">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[64px] max-w-[1480px] items-center gap-6 px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => go('home')}
              aria-label="Big picture"
              className="flex h-8 w-8 items-center justify-center rounded-[9px] border border-accent-border bg-accent-tint text-accent"
            >
              <Icon name="activity" size={17} />
            </button>
            <span className="text-left leading-tight">
              <button type="button" onClick={() => go('home')} className="block text-[16px] font-semibold tracking-tight text-ink">
                Medtech Digital Thread <span className="text-accent">Intelligence</span>
              </button>
              <span className="block text-[11.5px] text-ink-muted">{tab === 'home' ? 'Supply chain · smart manufacturing' : product.kind}</span>
            </span>
          </div>

          <nav className="flex min-w-0 items-center gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => go(t.id)}
                className={cx(
                  'relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13.5px] font-medium transition-colors',
                  tab === t.id ? 'bg-accent-tint text-accent' : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                )}
              >
                <Icon name={t.icon} size={15} />
                {t.label}
                {t.id === 'agent' && !approved && <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" />}
                {t.id === 'work-orders' && (
                  <span className="rounded-full bg-surface-sunken px-1.5 text-[11px] tabular-nums text-ink-muted">{openWo}</span>
                )}
              </button>
            ))}
          </nav>

          {/* product switcher — both options always visible, one click */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="hidden text-[11px] uppercase tracking-[0.1em] text-ink-muted min-[1900px]:inline">Product</span>
            <div role="radiogroup" aria-label="Product" data-tour="switcher" className="flex rounded-full border border-line bg-surface-sunken p-1">
              {[{ id: 'all', name: 'All products', short: 'All' }, ...PRODUCTS.map((x) => ({ id: x.id, name: x.name, short: x.name.split(' ')[0] }))].map((p) => {
                const all = p.id === 'all'
                const on = all ? tab === 'home' : tab !== 'home' && p.id === product.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (all) return go('home')
                      setProduct(p.id as ProductId)
                      if (tab === 'home') go('overview')
                    }}
                    className={cx(
                      'flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors',
                      on ? 'bg-accent text-white shadow' : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    <Icon name={all ? 'layers' : p.id === 'bottova' ? 'activity' : 'git-branch'} size={14} />
                    <span className="min-[1800px]:hidden">{p.short}</span>
                    <span className="hidden min-[1800px]:inline">{p.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        {/* demo bar — presenter aids */}
        <div className="border-t border-line/70">
          <div className="mx-auto flex h-9 max-w-[1480px] items-center gap-1.5 px-6">
<div className="relative">
                        <button
              type="button"
              onClick={walkthrough}
              aria-expanded={picking}
              title="Show or hide the walkthrough (T)"
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[12px] font-medium transition-colors',
                talk || picking ? 'border-accent bg-accent text-white' : 'border-accent-border text-accent hover:bg-accent-tint',
              )}
            >
              <Icon name="book" size={13} /> Walkthrough <span className="opacity-60">(T)</span>
            </button>
            {picking && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setPicking(false)} aria-hidden />
                <div data-tour="tour-picker" className="fade-up absolute left-0 top-8 z-50 w-[300px] rounded-card border border-line bg-surface p-2 shadow-2xl">
                  <div className="px-2.5 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">Which scenario?</div>
                  {TOUR_CHOICES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-tour={`tour-${c.id}`}
                      onClick={() => startTour(c.id)}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-surface-sunken"
                    >
                      <Icon name={c.id === 'bottova' ? 'activity' : 'git-branch'} size={16} className="mt-0.5 shrink-0 text-accent" />
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink">{c.name}</span>
                        <span className="block text-[12px] leading-snug text-ink-muted">{c.line}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
            </div>
            <span className="mx-1 h-4 w-px bg-line" />
            {DEMO_BUTTONS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setModal(b.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-0.5 text-[12px] text-ink-muted transition-colors hover:border-accent-border hover:text-ink"
              >
                <Icon name={b.icon} size={13} /> {b.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setModal(null)
                toggleTalk(false)
                resetDemo()
              }}
              title="Clear approvals and work orders and return to the Command Center"
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-0.5 text-[12px] text-ink-muted transition-colors hover:border-accent-border hover:text-ink"
            >
              ↺ Reset demo
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] px-6 py-5">
        {tab === 'home' && <BigPicture />}
        {tab === 'overview' && <Overview />}
            {tab === 'agent' && <AgentRun />}
        {tab === 'work-orders' && <WorkOrders />}
        {tab === 'genie' && <AskGenie />}

      </main>

      {modal === 'problem' && <ProblemSolutionModal onClose={() => setModal(null)} />}
      {modal === 'outcome' && <OutcomeMapModal onClose={() => setModal(null)} />}
      {modal === 'architecture' && <ArchitectureModal onClose={() => setModal(null)} />}
      {modal === 'graph' && <KnowledgeGraphModal initial={product.id} onClose={() => setModal(null)} />}
      <TalkTrack open={talk} scenario={scenario} onClose={() => toggleTalk(false)} modal={modal} setModal={setModal} />
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
