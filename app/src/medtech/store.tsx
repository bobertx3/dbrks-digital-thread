/**
 * App-wide state: the current tab and product, the work orders, and each product's agent-run approval.
 * Work orders live in Lakebase (medtech.work_orders) through the app backend; if the backend can't be
 * reached (plain `npm run dev`), they stay in memory. Approvals are derived from the rows, so a reload
 * keeps them. Lifting it
 * here lets an approval on the Agent tab show up at once on Work Orders, the
 * map and the Overview.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PRODUCTS, SEED_WORK_ORDERS, type Product, type ProductId, type TabId, type WoStatus, type WorkOrder } from './data'

interface Store {
  tab: TabId
  go: (t: TabId) => void
  /** open the Agent tab and start the run ("Watch the agent run") */
  watchRun: () => void
  /** the Agent tab calls this when it opens: true once after watchRun() */
  takeRunRequest: () => boolean
  /** unit (lot / robot) to open on the thread tab */
  focusLot: string | null
  openLot: (lot: string) => void
  product: Product
  setProduct: (p: ProductId) => void
  /** all work orders; pages filter by product */
  workOrders: WorkOrder[]
  /** has the current product's agent plan been approved? */
  approved: boolean
  /** approval state for every product (the Command Center shows both) */
  approvedFor: Record<ProductId, boolean>
  approvePlan: () => void
  /** has the current product's agent run (reached the approval gate, or been approved)? */
  ran: boolean
  /** the Agent tab calls this when a run reaches the approval gate */
  markRan: () => void
  resetRun: () => void
  advance: (wo: string) => void
  /** back to a clean demo: no approvals, seed work orders, Command Center */
  resetDemo: () => void
  /** where work orders are stored right now */
  woStore: 'lakebase' | 'memory'
}

const post = (url: string, body: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => {
    if (!r.ok) throw new Error(String(r.status))
    return r.json() as Promise<{ orders: WorkOrder[] }>
  })

const Ctx = createContext<Store | null>(null)

const NEXT: Record<WoStatus, WoStatus> = {
  Proposed: 'Approved',
  Approved: 'In progress',
  'In progress': 'Done',
  Done: 'Done',
}

const TABS: TabId[] = ['home', 'overview', 'agent', 'work-orders', 'genie']
const fromHash = (): TabId => {
  const h = window.location.hash.replace('#', '') as TabId
  return TABS.includes(h) ? h : 'home'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<TabId>(fromHash)
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(SEED_WORK_ORDERS)
  const [approvedBy, setApprovedBy] = useState<Record<ProductId, boolean>>({ threadafix: false, bottova: false })
  const [focusLot, setFocusLot] = useState<string | null>(null)
  const runRequest = useRef(false)
  const [ranBy, setRanBy] = useState<Record<ProductId, boolean>>({ threadafix: false, bottova: false })
  const [productId, setProductId] = useState<ProductId>('bottova')
  const [woStore, setWoStore] = useState<'lakebase' | 'memory'>('memory')

  // Load work orders from Lakebase; seed the table the first time; approvals follow the rows.
  const applyRows = (rows: WorkOrder[]) => {
    setWorkOrders(rows)
    setApprovedBy(
      Object.fromEntries(
        PRODUCTS.map((p) => [p.id, p.run.plan.length > 0 && p.run.plan.every((x) => rows.some((r) => r.wo === x.wo))]),
      ) as Record<ProductId, boolean>,
    )
  }
  useEffect(() => {
    fetch('/api/work-orders')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(async (d: { orders: WorkOrder[] }) => {
        setWoStore('lakebase')
        applyRows(d.orders.length ? d.orders : (await post('/api/work-orders/reset', { seed: SEED_WORK_ORDERS })).orders)
      })
      .catch(() => setWoStore('memory'))
  }, [])
  // Write-through to Lakebase; on failure keep the in-memory change and drop to memory mode.
  const sync = (p: Promise<{ orders: WorkOrder[] }>) =>
    p.then((d) => setWorkOrders(d.orders)).catch(() => setWoStore('memory'))

  // Keep the tab in sync with browser back/forward.
  useEffect(() => {
    const onHash = () => setTab(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const store = useMemo<Store>(() => {
    const product = PRODUCTS.find((p) => p.id === productId)!
    const approved = approvedBy[productId]
    return {
      tab,
      go: (t) => {
        window.location.hash = t
        setTab(t)
        window.scrollTo({ top: 0 })
      },
      watchRun: () => {
        runRequest.current = true
        window.location.hash = 'agent'
        setTab('agent')
        window.scrollTo({ top: 0 })
      },
      takeRunRequest: () => {
        // cleared on the next tick, so React's dev double-run of effects sees the same answer
        const r = runRequest.current
        if (r) window.setTimeout(() => (runRequest.current = false), 0)
        return r
      },
      focusLot,
      openLot: (lot) => {
        setFocusLot(lot)
        window.location.hash = 'overview'
        setTab('overview')
        window.scrollTo({ top: 0 })
      },
      product,
      setProduct: (p) => {
        setProductId(p)
        setFocusLot(null)
      },
      workOrders,
      approved,
      approvedFor: approvedBy,
      ran: approved || ranBy[productId],
      markRan: () => {
        if (!ranBy[productId]) setRanBy((r) => ({ ...r, [productId]: true }))
      },
      approvePlan: () => {
        if (approved) return
        setApprovedBy((a) => ({ ...a, [productId]: true }))
        const now = new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
        const created: WorkOrder[] = product.run.plan.map((p) => ({
          wo: p.wo,
          type: p.type,
          title: p.title,
          owner: p.owner,
          status: 'Approved',
          source: 'agent',
          insight: product.run.insight,
          created: now,
          product: productId,
        }))
        setWorkOrders((w) => [...created, ...w])
        if (woStore === 'lakebase') sync(post('/api/work-orders', { orders: created }))
      },
      resetRun: () => {
        setApprovedBy((a) => ({ ...a, [productId]: false }))
        const ids = new Set(product.run.plan.map((p) => p.wo))
        setWorkOrders((w) => w.filter((o) => !ids.has(o.wo)))
        if (woStore === 'lakebase') sync(post('/api/work-orders/delete', { ids: [...ids] }))
      },
      resetDemo: () => {
        setApprovedBy({ threadafix: false, bottova: false })
        setRanBy({ threadafix: false, bottova: false })
        setWorkOrders(SEED_WORK_ORDERS)
        if (woStore === 'lakebase') sync(post('/api/work-orders/reset', { seed: SEED_WORK_ORDERS }))
        // conversation history (Agent Memory session store): both products' conversations (best effort)
        fetch('/api/conversations/reset', { method: 'POST' }).catch(() => {})
        setFocusLot(null)
        setProductId('bottova')
        window.location.hash = 'home'
        setTab('home')
        window.scrollTo({ top: 0 })
      },
      advance: (wo) => {
        const cur = workOrders.find((o) => o.wo === wo)
        setWorkOrders((w) => w.map((o) => (o.wo === wo ? { ...o, status: NEXT[o.status] } : o)))
        if (cur && woStore === 'lakebase') sync(post(`/api/work-orders/${encodeURIComponent(wo)}/status`, { status: NEXT[cur.status] }))
      },
      woStore,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, workOrders, approvedBy, ranBy, focusLot, productId, woStore])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
