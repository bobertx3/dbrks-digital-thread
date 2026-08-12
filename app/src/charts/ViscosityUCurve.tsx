/**
 * The load-bearing chart of the whole demo.
 *
 * Three series over incoming resin intrinsic viscosity:
 *   1. Barbing nonconformance rate      — falls as IV rises
 *   2. Loop-weld nonconformance rate    — rises as IV rises
 *   3. Combined rate                    — U-shaped
 * plus the linear fit through the combined series, which is nearly flat. That
 * flat line is what the legacy correlation heatmap was looking at, and it is the
 * reason viscosity ranked 31st of 47 features and was dropped.
 *
 * Shaded bands mark the current (too wide) acceptance window against the
 * proposed narrowed one.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import { baseAxis, baseTooltip, chartTokens } from './theme'
import type { ViscosityCurve } from '../data/types'

interface Props {
  curve: ViscosityCurve
  /** Hide the per-mode series to show the aggregate view the plant had. */
  aggregateOnly?: boolean
  height?: number
}

export function ViscosityUCurve({ curve, aggregateOnly = false, height = 380 }: Props) {
  const option = useMemo<EChartsOption>(() => {
    const t = chartTokens()
    const xs = curve.points.map((p) => p.resin_iv_dlg)

    /**
     * `markArea.data` must be an array of two-element coordinate PAIRS — style
     * and label ride on the first element of each pair, not on a wrapper object.
     * Passing config objects here is what made ECharts read `.coord` off
     * undefined and throw.
     *
     * The x-axis is also a CATEGORY axis, so bounds must be category indices;
     * raw IV values (1.40) are not themselves categories. Snap to nearest bin.
     */
    const nearestIdx = (iv: number) =>
      xs.reduce((best, v, i) => (Math.abs(v - iv) < Math.abs(xs[best] - iv) ? i : best), 0)

    const band = (
      spec: { low: number; high: number; label: string },
      color: string,
      /** The two windows overlap, so their labels are staggered vertically and
       *  anchored to opposite edges to keep them legible. */
      placement: { position: 'insideTopLeft' | 'insideTopRight'; offset: [number, number] },
    ) => [
      {
        xAxis: nearestIdx(spec.low),
        itemStyle: { color },
        label: {
          show: true,
          position: placement.position,
          offset: placement.offset,
          formatter: spec.label,
          color: t.inkMuted,
          fontSize: 10,
        },
      },
      { xAxis: nearestIdx(spec.high) },
    ]

    const series: EChartsOption['series'] = [
      {
        name: 'Combined — all failures',
        type: 'line',
        smooth: 0.3,
        symbol: 'circle',
        // In per-mode view the combined curve sits ON TOP of the two mode curves
        // at the tails (it is their sum, and one term is ~0 there), so drawing it
        // opaque hides them. Recede it to a translucent envelope and let the two
        // mode curves carry the story; keep it solid in the aggregate view where
        // it IS the story.
        symbolSize: aggregateOnly ? 7 : 4,
        z: aggregateOnly ? 4 : 1,
        lineStyle: {
          width: aggregateOnly ? 3 : 5,
          color: t.accent,
          opacity: aggregateOnly ? 1 : 0.26,
        },
        itemStyle: { color: t.accent, opacity: aggregateOnly ? 1 : 0.26 },
        areaStyle: aggregateOnly ? { color: t.accent, opacity: 0.1 } : undefined,
        data: curve.points.map((p) => p.combined_rate_pct),
        markArea: {
          silent: true,
          data: [
            band(curve.current_spec, 'rgba(148,163,184,0.10)', {
              position: 'insideTopLeft',
              offset: [4, 2],
            }),
            band(curve.proposed_spec, 'rgba(19,124,85,0.14)', {
              position: 'insideTopRight',
              offset: [-4, 18],
            }),
          ] as never,
        },
      },
      {
        name: `Linear fit (r = ${curve.pearson_r.toFixed(2)})`,
        type: 'line',
        smooth: false,
        symbol: 'none',
        z: 3,
        lineStyle: { width: 2, type: 'dashed', color: t.inkMuted, opacity: 0.85 },
        data: curve.points.map((p) => p.linear_fit_pct),
      },
    ]

    if (!aggregateOnly) {
      series.unshift(
        {
          name: 'Barbing defect — fails when resin is too soft',
          type: 'line',
          smooth: 0.3,
          symbol: 'circle',
          symbolSize: 6,
          z: 5,
          lineStyle: { width: 2.6, color: t.info },
          itemStyle: { color: t.info },
          data: curve.points.map((p) => p.barbing_rate_pct),
        },
        {
          name: 'Loop weld failure — fails when resin is too stiff',
          type: 'line',
          smooth: 0.3,
          symbol: 'circle',
          symbolSize: 6,
          z: 5,
          lineStyle: { width: 2.6, color: t.warn },
          itemStyle: { color: t.warn },
          data: curve.points.map((p) => p.loop_weld_rate_pct),
        },
      )
    }

    return {
      animationDuration: 600,
      grid: { left: 56, right: 24, top: 44, bottom: 52 },
      tooltip: {
        ...baseTooltip(t),
        trigger: 'axis',
        formatter: (params: unknown) => {
          const arr = params as { axisValue: string; seriesName: string; value: number; color: string }[]
          if (!arr?.length) return ''
          const iv = Number(arr[0].axisValue)
          const pt = curve.points.find((p) => p.resin_iv_dlg === iv)
          const rows = arr
            .map(
              (a) =>
                `<div style="display:flex;justify-content:space-between;gap:16px">
                   <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${a.color};margin-right:6px"></span>${a.seriesName}</span>
                   <strong>${Number(a.value).toFixed(1)}%</strong>
                 </div>`,
            )
            .join('')
          const lots = pt ? `<div style="margin-top:6px;opacity:.65;font-size:11px">${pt.lot_count} lots in this bin</div>` : ''
          return `<div style="font-weight:600;margin-bottom:6px">IV ${iv.toFixed(3)} dL/g</div>${rows}${lots}`
        },
      },
      legend: {
        top: 4,
        right: 0,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: t.inkMuted, fontSize: 11 },
      },
      xAxis: {
        ...baseAxis(t),
        type: 'category',
        data: xs,
        name: curve.x_label,
        nameLocation: 'middle',
        nameGap: 32,
        splitLine: { show: false },
        axisLabel: { color: t.inkMuted, fontSize: 11, formatter: (v: string) => Number(v).toFixed(2) },
      },
      yAxis: {
        ...baseAxis(t),
        type: 'value',
        name: curve.y_label,
        nameLocation: 'middle',
        nameGap: 40,
        axisLabel: { color: t.inkMuted, fontSize: 11, formatter: '{value}%' },
      },
      series,
    }
  }, [curve, aggregateOnly])

  return (
    <ReactECharts
      option={option}
      style={{ height }}
      opts={{ renderer: 'svg' }}
      notMerge
    />
  )
}
