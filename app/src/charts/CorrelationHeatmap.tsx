/**
 * The legacy correlation heatmap — the chart the plant already had.
 *
 * Diverging ramp because the values are signed. The point of this chart is the
 * `resin_iv_dlg` row: strongly negative for barbing, strongly positive for loop
 * weld, and ~zero in the "All failures" column that was the only one reviewed.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import { baseTooltip, chartTokens } from './theme'
import type { Heatmap } from '../data/types'

export function CorrelationHeatmap({ heatmap, height = 300 }: { heatmap: Heatmap; height?: number }) {
  const option = useMemo<EChartsOption>(() => {
    const t = chartTokens()
    const feats = [...heatmap.features].reverse()

    // Per-datum label colour: white on saturated cells, ink on pale ones.
    const data = feats.flatMap((f, yi) =>
      heatmap.targets.map((tg, xi) => {
        const v = heatmap.matrix[f]?.[tg] ?? 0
        return {
          value: [xi, yi, v] as [number, number, number],
          label: { color: Math.abs(v) > 0.45 ? '#fff' : t.ink },
        }
      }),
    )

    return {
      animationDuration: 500,
      grid: { left: 4, right: 20, top: 34, bottom: 8, containLabel: true },
      tooltip: {
        ...baseTooltip(t),
        formatter: (p: unknown) => {
          const v = (p as { value: [number, number, number] }).value
          return `<div style="font-family:monospace;font-size:11.5px">${feats[v[1]]}</div>
                  <div style="margin-top:3px">${heatmap.targets[v[0]]}</div>
                  <div style="margin-top:4px">r = <strong>${v[2] >= 0 ? '+' : ''}${v[2].toFixed(2)}</strong></div>`
        },
      },
      xAxis: {
        type: 'category',
        data: heatmap.targets,
        position: 'top',
        splitArea: { show: true },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: t.ink,
          fontSize: 11.5,
          fontWeight: 500,
          interval: 0,
        },
      },
      yAxis: {
        type: 'category',
        data: feats,
        splitArea: { show: true },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: t.inkMuted, fontSize: 11, fontFamily: 'monospace' },
      },
      visualMap: {
        min: -0.8,
        max: 0.8,
        show: false,
        inRange: {
          // Diverging: info (negative) → neutral → accent (positive).
          color: [t.info, 'rgba(148,163,184,0.22)', t.accent],
        },
      },
      series: [
        {
          type: 'heatmap',
          data,
          itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: 3 },
          label: {
            show: true,
            fontSize: 11,
            // ECharts types only accept a static colour here, so the contrast
            // switch for saturated cells is applied per-datum below instead.
            formatter: (p: unknown) => {
              const v = (p as { value: [number, number, number] }).value[2]
              return `${v >= 0 ? '+' : ''}${v.toFixed(2)}`
            },
          },
          emphasis: { itemStyle: { borderColor: t.ink, borderWidth: 2 } },
        },
      ],
    }
  }, [heatmap])

  return <ReactECharts option={option} style={{ height }} opts={{ renderer: 'svg' }} notMerge />
}
