/**
 * Talk track as a product-tour overlay: dims the page, spotlights the element
 * being discussed, and shows one short point beside it. Moves across tabs.
 * Next/Back (or → ←), Esc or "End tour" to dismiss. The page stays clickable.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useStore } from '../medtech/store'
import { CHAPTER, buildTour, type TourModal } from '../medtech/talkTrack'
import type { ProductId } from '../medtech/data'

interface Box {
  top: number
  left: number
  width: number
  height: number
}

const PAD = 8
const POP_W = 340

export function TalkTrack({
  open,
  scenario,
  onClose: close,
  modal,
  setModal,
}: {
  open: boolean
  /** which scenario's walkthrough (picked when it starts) */
  scenario: ProductId
  onClose: () => void
  /** The demo-bar modal currently open, if any. */
  modal: string | null
  setModal: (m: TourModal | null) => void
}) {
  const { tab, go, product, setProduct, resetDemo } = useStore()
  const steps = useMemo(() => buildTour(scenario), [scenario])
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  // true while the spotlight is on step.waitTarget because the real target hasn't appeared yet
  const [waiting, setWaiting] = useState(false)
  const clicked = useRef<number | null>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const [popH, setPopH] = useState(200)
  const entered = useRef<number | null>(null)
  const step = steps[Math.min(i, steps.length - 1)]
  // Hide while the presenter has some other modal open; show on the tour's own modals.
  const visible = open && !!step && (!modal || modal === step.modal)

  // On open: start at the top with a clean demo, so a past run never gets in the way.
  const resetRef = useRef(resetDemo)
  resetRef.current = resetDemo
  useEffect(() => {
    if (!open) return
    resetRef.current()
    setI(0)
  }, [open, scenario])

  // Switch product when the tour moves into a scenario.
  const productRef = useRef({ id: product.id, setProduct })
  productRef.current = { id: product.id, setProduct }
  useEffect(() => {
    if (open && step?.product && productRef.current.id !== step.product) productRef.current.setProduct(step.product)
  }, [open, step])

  // Go to the step's tab — only when the step changes, so manual clicks aren't overridden.
  const tabRef = useRef(tab)
  tabRef.current = tab
  const goRef = useRef(go)
  goRef.current = go
  useEffect(() => {
    if (open && step && tabRef.current !== step.tab) goRef.current(step.tab)
  }, [open, step])

  // Open the step's modal; close one the tour opened once the tour moves past it.
  const setModalRef = useRef(setModal)
  setModalRef.current = setModal
  const tourModal = useRef<TourModal | null>(null)
  useEffect(() => {
    if (!open || !step) return
    if (step.modal) {
      tourModal.current = step.modal
      setModalRef.current(step.modal)
    } else if (tourModal.current) {
      tourModal.current = null
      setModalRef.current(null)
    }
  }, [open, step])

  const onClose = useCallback(() => {
    if (tourModal.current) {
      tourModal.current = null
      setModalRef.current(null)
    }
    close()
  }, [close])

  // Find the target (it may appear later, e.g. after the agent run) and track its box.
  useLayoutEffect(() => {
    if (!visible || !step) return
    let scrolled = false
    let raf = 0
    const tick = () => {
      if (step.enter && entered.current !== i) {
        const btn = document.querySelector<HTMLElement>(`[data-tour="${step.enter}"]`)
        if (btn) {
          entered.current = i
          btn.click()
        }
      }
      const real = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
      const el = real ?? (step.waitTarget ? document.querySelector<HTMLElement>(`[data-tour="${step.waitTarget}"]`) : null)
      setWaiting(!real && !!el)
      if (el) {
        if (real && !scrolled && !step.modal) {
          const zone = step.scrollTo ? document.querySelector<HTMLElement>(`[data-tour="${step.scrollTo}"]`) : null
          if (zone) {
            // leave room under the sticky header for the ALERT badge above the thread
            const header = document.querySelector('header')?.offsetHeight ?? 0
            window.scrollTo({ top: zone.getBoundingClientRect().top + window.scrollY - header - 24, behavior: 'smooth' })
          } else el.scrollIntoView({ block: 'center', behavior: 'smooth' })
          scrolled = true
        }
        if (step.click && real && clicked.current !== i) {
          clicked.current = i
          el.click()
        }
        const r = el.getBoundingClientRect()
        setBox((b) =>
          b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height
            ? b
            : { top: r.top, left: r.left, width: r.width, height: r.height },
        )
      } else {
        setBox(null)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visible, step, i])

  // Measure the popover so placement accounts for its real height.
  useLayoutEffect(() => {
    const h = popRef.current?.offsetHeight
    if (h) setPopH(h)
  }, [visible, i, box])

  const next = useCallback(() => {
    if (step?.clickOnNext) document.querySelector<HTMLElement>(`[data-tour="${step.clickOnNext}"]`)?.click()
    if (i < steps.length - 1) setI(i + 1)
    else onClose()
  }, [i, step, steps.length, onClose])
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), [])

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, next, back, onClose])

  if (!visible || !step) return null

  // Popover: below the target if there's room, else above; centered if no target yet.
  const vw = window.innerWidth
  const vh = window.innerHeight
  let pop: CSSProperties
  if (step.dock) {
    pop = { top: 12, left: vw - POP_W - 12 }
  } else if (step.dockBottom || waiting) {
    pop = { top: vh - popH - 12, left: vw - POP_W - 12 }
  } else if (box) {
    const below = box.top + box.height + PAD + 14
    const fitsBelow = below + popH + 12 < vh
    const left = Math.min(Math.max(12, box.left + box.width / 2 - POP_W / 2), vw - POP_W - 12)
    pop = fitsBelow ? { top: below, left } : { top: Math.min(Math.max(12, box.top - PAD - 14 - popH), vh - popH - 12), left }
  } else {
    pop = { top: vh / 2 - 90, left: vw / 2 - POP_W / 2 }
  }

  return (
    <>
      {/* dim + spotlight (click-through so the presenter can still use the page) */}
      {box ? (
        <div
          className="pointer-events-none fixed z-[1000] rounded-[14px] ring-2 ring-accent transition-all duration-300 ease-out"
          style={{
            top: box.top - PAD,
            left: box.left - PAD,
            width: box.width + PAD * 2,
            height: box.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(12, 20, 26, 0.62)',
          }}
        />
      ) : (
        <div className="pointer-events-none fixed inset-0 z-[1000] bg-[rgba(12,20,26,0.62)]" />
      )}

      <div
        ref={popRef}
        role="dialog"
        aria-label="Walkthrough"
        className="fade-up fixed z-[1001] rounded-card border border-accent-border bg-surface p-4 shadow-2xl transition-all duration-300 ease-out"
        style={{ ...pop, width: POP_W }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] tracking-wide text-ink-muted">
            {i + 1} / {steps.length}
          </span>
          <button type="button" onClick={onClose} className="whitespace-nowrap text-[11.5px] text-ink-muted hover:text-ink">
            End tour ✕
          </button>
        </div>
        <div className="mt-1 truncate font-mono text-[11px] tracking-wide text-accent">{CHAPTER[step.chapter ?? step.product ?? 'intro']}</div>
        <div className="mt-1.5 text-[18px] font-semibold leading-snug text-ink">{step.title}</div>
        <p className="mt-1 text-[14px] leading-snug text-ink-muted">{box && !waiting ? step.line : step.tab === 'genie' ? 'Genie is thinking…' : 'Waiting for the agent…'}</p>
        <div className="mt-3 flex items-center justify-between">
          <button
            type="button"
            onClick={back}
            disabled={i === 0}
            className="rounded-full px-2 py-1 text-[12.5px] text-ink-muted hover:text-ink disabled:opacity-30"
          >
            ‹ Back
          </button>
          <button
            type="button"
            onClick={next}
            disabled={!box || waiting}
            className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-40"
          >
            {i === steps.length - 1 ? 'Finish' : step.nextLabel ?? (step.clickOnNext ? 'Approve & next ›' : 'Next ›')}
          </button>
        </div>
      </div>
    </>
  )
}
