/**
 * Scoped palette for the elevation view.
 *
 * This page is deliberately always-dark — a plant-floor "mission control"
 * surface — so it does NOT ride the app's light/dark token system. Colours are
 * hardcoded hex via Tailwind arbitrary values, kept in one place here so the
 * whole page reads as one system.
 */
import type { LotOutcome, QcState, StationStatus, ThreadFlag } from '../data/types'

// Raw hexes — used where a Tailwind class will not do (SVG fill/stroke).
export const HEX = {
  page: '#0a1017',
  panel: '#0e1a26',
  sunken: '#0b1622',
  border: '#1c2b3a',
  borderStrong: '#284056',
  text: '#dbe4ec',
  muted: '#6f899e',
  dim: '#4a5f73',
  teal: '#4fd1c5',
  coral: '#f2725e',
  amber: '#e6ab4b',
} as const

// Station status → dot + value colour + label.
export const STATUS: Record<StationStatus, { dot: string; value: string; label: string; text: string }> = {
  running: { dot: 'bg-[#4fd1c5]', value: 'text-[#4fd1c5]', label: 'RUNNING', text: 'text-[#4fd1c5]' },
  watch: { dot: 'bg-[#e6ab4b]', value: 'text-[#e6ab4b]', label: 'WATCH', text: 'text-[#e6ab4b]' },
  alarm: { dot: 'bg-[#f2725e]', value: 'text-[#f2725e]', label: 'ALARM', text: 'text-[#f2725e]' },
}

export const SENSOR_HEX: Record<StationStatus, string> = {
  running: HEX.teal,
  watch: HEX.amber,
  alarm: HEX.coral,
}

// QC state → chip label + colour.
export const QC: Record<QcState, { label: string; text: string; rowTint?: string }> = {
  'awaiting-line': { label: 'AWAITING LINE', text: 'text-[#4a5f73]' },
  'in-process': { label: 'IN PROCESS', text: 'text-[#6f899e]' },
  'at-risk': { label: 'AT RISK', text: 'text-[#f2725e]' },
  'awaiting-qc': { label: 'AWAITING QC', text: 'text-[#6f899e]' },
  hold: { label: 'HOLD', text: 'text-[#e6ab4b]' },
  failed: { label: 'FAILED', text: 'text-[#f2725e]', rowTint: 'bg-[#f2725e]/[0.06]' },
  released: { label: 'RELEASED', text: 'text-[#4fd1c5]' },
}

/** Predicted-failure probability → colour band. */
export function pfailTone(p: number | null): string {
  if (p == null) return 'text-[#4a5f73]'
  if (p >= 0.1) return 'text-[#f2725e]'
  if (p >= 0.03) return 'text-[#e6ab4b]'
  return 'text-[#6f899e]'
}

export function pfailText(p: number | null): string {
  return p == null ? '—' : `${(p * 100).toFixed(1)}%`
}

// Agent kind → accent colour (matches activity feed + agent rows).
export const AGENT_KIND: Record<string, string> = {
  'PRE-CHECK': 'text-[#4fd1c5]',
  RCA: 'text-[#f2725e]',
  'SUPPLY CHAIN': 'text-[#e6ab4b]',
  COMMISSIONING: 'text-[#4fd1c5]',
}

export const AGENT_KIND_BAR: Record<string, string> = {
  'PRE-CHECK': 'bg-[#4fd1c5]',
  RCA: 'bg-[#f2725e]',
  'SUPPLY CHAIN': 'bg-[#e6ab4b]',
  COMMISSIONING: 'bg-[#4fd1c5]',
}

// Thread node / evidence flag → colour set.
export const FLAG: Record<ThreadFlag, { text: string; dot: string; border: string; hex: string }> = {
  ok: { text: 'text-[#4fd1c5]', dot: 'bg-[#4fd1c5]', border: 'border-[#4fd1c5]/50', hex: HEX.teal },
  watch: { text: 'text-[#e6ab4b]', dot: 'bg-[#e6ab4b]', border: 'border-[#e6ab4b]/60', hex: HEX.amber },
  alarm: { text: 'text-[#f2725e]', dot: 'bg-[#f2725e]', border: 'border-[#f2725e]/70', hex: HEX.coral },
}

// Lot outcome → chip label + colour.
export const OUTCOME: Record<LotOutcome, { label: string; text: string; border: string }> = {
  passed: { label: 'PASSED', text: 'text-[#4fd1c5]', border: 'border-[#4fd1c5]/50' },
  failed: { label: 'FAILED', text: 'text-[#f2725e]', border: 'border-[#f2725e]/60' },
  hold: { label: 'HOLD', text: 'text-[#e6ab4b]', border: 'border-[#e6ab4b]/60' },
  'at-risk': { label: 'AT RISK', text: 'text-[#f2725e]', border: 'border-[#f2725e]/60' },
  'in-process': { label: 'IN PROCESS', text: 'text-[#6f899e]', border: 'border-[#284056]' },
  awaiting: { label: 'AWAITING', text: 'text-[#6f899e]', border: 'border-[#284056]' },
}
