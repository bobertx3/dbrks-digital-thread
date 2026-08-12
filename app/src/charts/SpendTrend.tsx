/**
 * Monthly scrap run-rate — actual through August, projected after the
 * intervention. Solid line for actuals, dashed for projection, with a marked
 * intervention point. IBCS: scenarios must be visually distinguishable, and a
 * projection must never be drawn as if it were measured.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import { baseAxis, baseTooltip, chartTokens } from './theme'
import type { Roi } from '../data/types'

export function SpendTrend({ roi, height = 240 }: { roi: Roi; height?: number }) {
  const option = useMemo<EChartsOption>(() => {
    const t = chartTokens()
    const s = roi.spend_trend

    return {
      animationDuration: 700,
      grid: { left: 8, right: 18, top: 30, bottom: 24, containLabel: true },
      tooltip: {
        ...baseTooltip(t),
        trigger: 'axis',
        valueFormatter: (v: unknown) =>
          v == null ? '—' : `$${Math.round(Number(v) / 1000)}K`,
      },
      legend: {
        top: 0,
        right: 0,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: t.inkMuted, fontSize: 11 },
      },
      xAxis: {
        ...baseAxis(t),
        type: 'category',
        data: s.series.map((p) => p.month),
        boundaryGap: false,
        splitLine: { show: false },
      },
      yAxis: {
        ...baseAxis(t),
        type: 'value',
        axisLabel: {
          color: t.inkMuted,
          fontSize: 11,
          formatter: (v: number) => `$${Math.round(v / 1000)}K`,
        },
      },
      series: [
        {
          name: 'Actual',
          type: 'line',
          smooth: 0.25,
          symbol: 'circle',
          symbolSize: 5,
          connectNulls: false,
          lineStyle: { width: 2.5, color: t.accent },
          itemStyle: { color: t.accent },
          areaStyle: { color: t.accent, opacity: 0.1 },
          data: s.series.map((p) => p.actual ?? null),
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: t.good, type: 'dashed', width: 1.5 },
            label: {
              // ECharts rotates vertical markLine labels by default, which
              // printed the whole caption sideways across the plot. Pin it flat
              // above the line and keep it short.
              formatter: 'Fixes applied',
              position: 'end',
              rotate: 0,
              color: t.good,
              fontSize: 10.5,
              padding: [0, 0, 4, 0],
            },
            data: [{ xAxis: s.intervention_month - 1 }],
          },
        },
        {
          name: 'Projected',
          type: 'line',
          smooth: 0.25,
          symbol: 'circle',
          symbolSize: 5,
          connectNulls: true,
          lineStyle: { width: 2.5, color: t.good, type: 'dashed' },
          itemStyle: { color: t.good },
          areaStyle: { color: t.good, opacity: 0.08 },
          data: s.series.map((p) => p.projected ?? null),
        },
      ],
    }
  }, [roi])

  return <ReactECharts option={option} style={{ height }} opts={{ renderer: 'svg' }} notMerge />
}
