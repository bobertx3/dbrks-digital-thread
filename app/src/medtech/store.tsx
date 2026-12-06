/**
 * App-wide mock state: the current tab and product, the work-order table
 * (stands in for Lakebase), and each product's agent-run approval. Lifting it
 * here lets an approval on the Agent tab show up at once on Work Orders, the
 * map and the Overview.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PRODUCTS, SEED_WORK_ORDERS, type Product, type ProductId, type TabId, type WoStatus, type WorkOrder } from './data'

interface Store {
  tab: TabId
  go: (t: TabId) => void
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
  resetRun: () => void
  advance: (wo: string) => void
  /** back to a clean demo: no approvals, seed work orders, Command Center */
  resetDemo: () => void
}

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
  const [productId, setProductId] = useState<ProductId>('bottova')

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
      },
      resetRun: () => {
        setApprovedBy((a) => ({ ...a, [productId]: false }))
        const ids = new Set(product.run.plan.map((p) => p.wo))
        setWorkOrders((w) => w.filter((o) => !ids.has(o.wo)))
      },
      resetDemo: () => {
        setApprovedBy({ threadafix: false, bottova: false })
        setWorkOrders(SEED_WORK_ORDERS)
        setFocusLot(null)
        setProductId('bottova')
        window.location.hash = 'home'
        setTab('home')
        window.scrollTo({ top: 0 })
      },
      advance: (wo) =>
        setWorkOrders((w) => w.map((o) => (o.wo === wo ? { ...o, status: NEXT[o.status] } : o))),
    }
  }, [tab, workOrders, approvedBy, focusLot, productId])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
