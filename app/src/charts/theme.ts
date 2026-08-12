/**
 * Chart theming — resolves the CSS design tokens into hex at render time so
 * ECharts follows light/dark mode. Never hardcode colour in a chart component;
 * pull from here.
 */
export interface ChartTokens {
  accent: string
  accentTint: string
  good: string
  info: string
  warn: string
  ink: string
  inkMuted: string
  surface: string
  surfaceSunken: string
  border: string
  /** Categorical ramp for multi-series charts (Sankey tiers, genealogy). */
  categorical: string[]
}

function rgb(varName: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
  if (!raw) return fallback
  const parts = raw.split(/\s+/).map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return fallback
  return `rgb(${parts.join(',')})`
}

export function chartTokens(): ChartTokens {
  return {
    accent: rgb('--accent', 'rgb(200,50,43)'),
    accentTint: rgb('--accent-tint', 'rgb(252,239,238)'),
    good: rgb('--good', 'rgb(19,124,85)'),
    info: rgb('--info', 'rgb(47,85,200)'),
    warn: rgb('--warn', 'rgb(180,105,14)'),
    ink: rgb('--ink', 'rgb(17,19,24)'),
    inkMuted: rgb('--ink-muted', 'rgb(107,114,128)'),
    surface: rgb('--surface', 'rgb(255,255,255)'),
    surfaceSunken: rgb('--surface-sunken', 'rgb(246,247,248)'),
    border: rgb('--border', 'rgb(229,231,235)'),
    categorical: [
      rgb('--accent', 'rgb(200,50,43)'),
      rgb('--info', 'rgb(47,85,200)'),
      'rgb(124,107,214)',
      'rgb(214,105,155)',
      rgb('--good', 'rgb(19,124,85)'),
      rgb('--warn', 'rgb(180,105,14)'),
    ],
  }
}

/** Shared axis / grid styling so every chart reads as one system. */
export function baseAxis(t: ChartTokens) {
  return {
    axisLine: { lineStyle: { color: t.border } },
    axisTick: { show: false },
    axisLabel: { color: t.inkMuted, fontSize: 11 },
    splitLine: { lineStyle: { color: t.border, type: 'dashed' as const, opacity: 0.55 } },
    nameTextStyle: { color: t.inkMuted, fontSize: 11 },
  }
}

export function baseTooltip(t: ChartTokens) {
  return {
    backgroundColor: t.surface,
    borderColor: t.border,
    borderWidth: 1,
    textStyle: { color: t.ink, fontSize: 12 },
    extraCssText: 'box-shadow: 0 6px 24px rgba(0,0,0,.10); border-radius: 8px;',
  }
}
