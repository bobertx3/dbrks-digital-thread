/**
 * Knowledge graph data — one hand-authored graph per product, shared by every
 * view of the knowledge graph. Nodes are rows in Unity
 * Catalog tables; edges are lineage. MOCK.
 */
import { STAGES, type ProductId, type StageId } from './data'

export type Kind = StageId | 'signal' | 'agent'
export interface GNode {
  id: string
  label: string
  sub: string
  kind: Kind
  x: number
  y: number
  table: string
  hot?: boolean
  good?: boolean
}
export interface GEdge {
  from: string
  to: string
  label: string
  hot?: boolean
  good?: boolean
  agent?: boolean
}

export const COL = { supply: 110, make: 345, move: 590, use: 835, quality: 1070 } as const

export const GRAPHS: Record<ProductId, { agent: string; nodes: GNode[]; edges: GEdge[] }> = {
  threadafix: {
    agent: 'Quality Agent',
    nodes: [
      { id: 'storm', label: 'Tropical storm', sub: 'check_weather · past 2 days', kind: 'signal', x: 230, y: 62, table: 'external · Open-Meteo', hot: true },
      { id: 'hum', label: 'Storage humidity 64%', sub: 'plant sensor · 9 hours', kind: 'signal', x: 470, y: 62, table: 'plant_sensor_readings', hot: true },
      { id: 'qa', label: 'Quality Agent', sub: 'Agent Bricks · every 15 min', kind: 'agent', x: 835, y: 62, table: 'agent traces · MLflow' },
      { id: 'sup', label: 'Kestrel Polymers', sub: 'resin supplier', kind: 'supply', x: COL.supply, y: 210, table: 'suppliers' },
      { id: 'resin', label: 'Resin Lot-318', sub: 'viscosity 1.61 → 1.38', kind: 'supply', x: COL.supply, y: 330, table: 'material_lots', hot: true },
      { id: 'store', label: 'Resin storage', sub: 'Plant 03 · San Lorenzo', kind: 'make', x: COL.make, y: 210, table: 'plant_areas', hot: true },
      { id: 'twin', label: 'Line 3 twin', sub: 'deep barbs · low tensile', kind: 'make', x: COL.make, y: 330, table: 'line_telemetry' },
      { id: 'lot', label: 'Lot-891', sub: '2,400 sutures · on hold', kind: 'make', x: COL.make, y: 450, table: 'manufacturing_lots', hot: true },
      { id: 'shp', label: 'Shipment to Memphis', sub: 'was due tomorrow', kind: 'move', x: COL.move, y: 330, table: 'shipments' },
      { id: 'dc', label: 'Memphis DC', sub: 'distribution center', kind: 'move', x: COL.move, y: 450, table: 'distribution_centers' },
      { id: 'h1', label: 'Lakeshore Medical', sub: 'Chicago · 6 surgeries', kind: 'use', x: COL.use, y: 210, table: 'hospital_inventory' },
      { id: 'h2', label: 'St. Brigid Health', sub: 'Milwaukee · 5 surgeries', kind: 'use', x: COL.use, y: 310, table: 'hospital_inventory' },
      { id: 'h3', label: 'Prairie View Regional', sub: 'Indianapolis · 3 surgeries', kind: 'use', x: COL.use, y: 410, table: 'hospital_inventory' },
      { id: 'proc', label: '14 surgeries', sub: 'next week · now safe', kind: 'use', x: COL.use, y: 510, table: 'procedures', good: true },
      { id: 'cmp', label: 'Complaints', sub: 'none — never shipped', kind: 'quality', x: COL.quality, y: 270, table: 'complaints', good: true },
      { id: 'wo', label: 'WO-471 · Line pause', sub: 'pauses Line 3 · holds Lot-891', kind: 'quality', x: COL.quality, y: 390, table: 'work_orders · Lakebase', good: true },
      { id: 'wo3', label: 'WO-473 · Dehumidifier', sub: 'storage back to 36% RH', kind: 'quality', x: COL.quality, y: 500, table: 'work_orders · Lakebase', good: true },
    ],
    edges: [
      { from: 'storm', to: 'hum', label: 'drives', hot: true },
      { from: 'hum', to: 'store', label: 'measured in', hot: true },
      { from: 'sup', to: 'resin', label: 'supplies' },
      { from: 'resin', to: 'store', label: 'stored in', hot: true },
      { from: 'store', to: 'lot', label: 'feeds', hot: true },
      { from: 'twin', to: 'lot', label: 'flags' },
      { from: 'lot', to: 'shp', label: 'ships on' },
      { from: 'shp', to: 'dc', label: 'to' },
      { from: 'dc', to: 'h1', label: 'supplies' },
      { from: 'dc', to: 'h2', label: 'supplies' },
      { from: 'dc', to: 'h3', label: 'supplies' },
      { from: 'h3', to: 'proc', label: 'scheduled' },
      { from: 'h1', to: 'cmp', label: 'reports to' },
      { from: 'qa', to: 'storm', label: 'checks', agent: true },
      { from: 'qa', to: 'hum', label: 'reads', agent: true },
      { from: 'qa', to: 'lot', label: 'traces', agent: true },
      { from: 'qa', to: 'wo', label: 'drafts', agent: true },
      { from: 'qa', to: 'wo3', label: 'drafts', agent: true },
    ],
  },
  bottova: {
    agent: 'Supply Chain Agent',
    nodes: [
      { id: 'news', label: 'Recall notice', sub: 'search_news · this morning', kind: 'signal', x: 230, y: 62, table: 'external · news', hot: true },
      { id: 'fr', label: 'Ships around Africa', sub: 'search_news · +7–15 days', kind: 'signal', x: 590, y: 62, table: 'freight_lanes_external', hot: true },
      { id: 'sca', label: 'Supply Chain Agent', sub: 'Agent Bricks · every 15 min', kind: 'agent', x: 900, y: 62, table: 'agent traces · MLflow' },
      { id: 'sup', label: 'Voltaro Motion', sub: 'motor supplier · Penang', kind: 'supply', x: COL.supply, y: 210, table: 'suppliers' },
      { id: 'mot', label: 'VX-40 Lot-552', sub: 'recalled servo motors', kind: 'supply', x: COL.supply, y: 330, table: 'material_lots', hot: true },
      { id: 'arm', label: 'Arm 3', sub: 'built at Plant 07 · Cork', kind: 'make', x: COL.make, y: 330, table: 'manufacturing_lots', hot: true },
      { id: 'r17', label: 'Robot 17', sub: 'only robot affected', kind: 'make', x: COL.make, y: 450, table: 'devices', hot: true },
      { id: 'pen', label: 'Penang · by sea', sub: '36 days · around Africa', kind: 'move', x: COL.move, y: 270, table: 'service_inventory' },
      { id: 'cpq', label: 'Campinas · by air', sub: '6 certified motors · 2 days', kind: 'move', x: COL.move, y: 420, table: 'service_centers', good: true },
      { id: 'hosp', label: 'Lakeshore Medical', sub: 'Chicago · robot installed', kind: 'use', x: COL.use, y: 330, table: 'hospitals' },
      { id: 'proc', label: '38 surgeries', sub: 'first in 3 days · 0 cancelled', kind: 'use', x: COL.use, y: 450, table: 'procedures', good: true },
      { id: 'rec', label: 'Recall record', sub: 'VX-40 field action', kind: 'quality', x: COL.quality, y: 270, table: 'field_actions' },
      { id: 'wo', label: 'WO-481 · Air shipment', sub: 'from Campinas · arrives in 2 days', kind: 'quality', x: COL.quality, y: 390, table: 'work_orders · Lakebase', good: true },
      { id: 'wo2', label: 'WO-482 · Motor swap', sub: 'Robot 17 · in 2 days, overnight', kind: 'quality', x: COL.quality, y: 500, table: 'work_orders · Lakebase', good: true },
    ],
    edges: [
      { from: 'news', to: 'mot', label: 'recalls', hot: true },
      { from: 'sup', to: 'mot', label: 'makes' },
      { from: 'mot', to: 'arm', label: 'installed in', hot: true },
      { from: 'arm', to: 'r17', label: 'part of', hot: true },
      { from: 'r17', to: 'hosp', label: 'installed at' },
      { from: 'r17', to: 'proc', label: 'booked for', hot: true },
      { from: 'fr', to: 'pen', label: 'delays', hot: true },
      { from: 'pen', to: 'r17', label: 'replacement?' },
      { from: 'cpq', to: 'r17', label: 'replacement', good: true },
      { from: 'mot', to: 'rec', label: 'tracked in' },
      { from: 'sca', to: 'news', label: 'reads', agent: true },
      { from: 'sca', to: 'fr', label: 'reads', agent: true },
      { from: 'sca', to: 'r17', label: 'traces', agent: true },
      { from: 'sca', to: 'wo', label: 'drafts', agent: true },
      { from: 'sca', to: 'wo2', label: 'drafts', agent: true },
    ],
  },
}

export const STAGE_COLOR = Object.fromEntries(STAGES.map((s) => [s.id, s.color])) as Record<StageId, string>
export const KIND_COLOR: Record<Kind, string> = { ...STAGE_COLOR, signal: '#f0b652', agent: '#eb4a33' }
export const C = { coral: '#eb4a33', green: '#4cc38a', dim: '#5b6b74', agent: '#c084fc' }

