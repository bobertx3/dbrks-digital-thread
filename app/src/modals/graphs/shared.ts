/** Shared props + colour helpers for the knowledge-graph prototypes. */
import { C, KIND_COLOR, type GEdge, type GNode } from '../../medtech/graphData'
import type { ProductId } from '../../medtech/data'

export interface GraphViewProps {
  pid: ProductId
  sel: string | null
  onSelect: (id: string | null) => void
}

export const nodeColor = (n: GNode) => (n.kind === 'agent' ? C.coral : KIND_COLOR[n.kind])
export const ringColor = (n: GNode) => (n.hot ? C.coral : n.good ? C.green : null)
export const edgeColor = (e: GEdge) => (e.agent ? C.agent : e.hot ? C.coral : e.good ? C.green : '#7d8f98')
export const nodeSize = (n: GNode) => (n.kind === 'agent' ? 14 : n.hot ? 10 : 8)
export const edgeId = (e: GEdge) => `${e.from}->${e.to}`
