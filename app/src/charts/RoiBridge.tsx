/**
 * The $4.0M → residual bridge as a true cascade waterfall.
 *
 * Each step declares its own `kind`, so the geometry is data-driven rather than
 * inferred by position: `start` and `total` are absolute columns anchored at
 * zero; `decrease` and `increase` are floating deltas that step down or up from
 * the running total. Thin connector lines join each column to the next so the
 * cascade reads as one continuous argument.
 *
 * Shown rather than asserted — a CIO who has been handed round savings numbers
 * before will look for exactly this arithmetic.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import { baseAxis, baseTooltip, chartTokens } from './theme'
import type { BridgeStep } from '../data/types'

const money = (n: number) => `${n < 0 ? '−' : ''}$${(Math.abs(n) / 1_000_000).toFixed(2)}M`

export function RoiBridge({ bridge, height = 330 }: { bridge: BridgeStep[]; height?: number }) {
  const option = useMemo<EChartsOption>(() => {
    const t = chartTokens()

    // Build the cascade: a transparent riser lifts each floating bar to its start.
    const risers: number[] = []
    const bars: number[] = []
    const tops: number[] = []
    let running = 0

    bridge.forEach((s) => {
      const v = s.value_usd
      if (s.kind === 'start' || s.kind === 'total') {
        risers.push(0)
        bars.push(Math.abs(v))
        running = Math.abs(v)
      } else if (v < 0) {
        // A decrease floats between the new (lower) total and the old one.
        running += v
        risers.push(running)
        bars.push(-v)
      } else {
        risers.push(running)
        bars.push(v)
        running += v
      }
      tops.push(running)
    })

    const colorFor = (i: number) => {
      const k = bridge[i].kind
      if (k === 'start') return t.inkMuted
      if (k === 'total') return t.accent
      return bridge[i].value_usd < 0 ? t.good : t.warn
    }

    // Connector lines from the top of each column to the start of the next.
    // markLine.data takes two-element coordinate pairs, same shape rule as
    // markArea.data — style rides on the pair's first element.
    const connectors = tops.slice(0, -1).map((y, i) => [
      { coord: [i, y] as [number, number] },
      { coord: [i + 1, y] as [number, number] },
    ])

    return {
      animationDuration: 700,
      grid: { left: 8, right: 16, top: 30, bottom: 74, containLabel: true },
      tooltip: {
        ...baseTooltip(t),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const s = bridge[(params as { dataIndex: number }[])[0].dataIndex]
          return `<div style="max-width:290px;white-space:normal">
                    <div style="font-weight:600;margin-bottom:4px">${s.step}</div>
                    <div style="font-size:16px;font-weight:600">${money(s.value_usd)}</div>
                    <div style="margin-top:4px;opacity:.85">${s.detail}</div>
                    <div style="margin-top:5px;font-size:11px;opacity:.6">${s.basis}</div>
                  </div>`
        },
      },
      xAxis: {
        ...baseAxis(t),
        type: 'category',
        data: bridge.map((s) => s.step),
        splitLine: { show: false },
        axisLabel: {
          color: t.inkMuted,
          fontSize: 10,
          interval: 0,
          // Constrain to the column pitch (chart width / columns) so wrapped
          // labels cannot bleed into their neighbours.
          width: 96,
          overflow: 'break',
          lineHeight: 12,
          align: 'center',
        },
      },
      yAxis: {
        ...baseAxis(t),
        type: 'value',
        max: Math.max(...bars.map((b, i) => risers[i] + b)) * 1.12,
        axisLabel: {
          color: t.inkMuted,
          fontSize: 11,
          formatter: (v: number) => `$${(v / 1_000_000).toFixed(1)}M`,
        },
      },
      series: [
        {
          name: 'riser',
          type: 'bar',
          stack: 'wf',
          silent: true,
          itemStyle: { color: 'transparent' },
          emphasis: { itemStyle: { color: 'transparent' } },
          data: risers,
        },
        {
          name: 'value',
          type: 'bar',
          stack: 'wf',
          barWidth: '50%',
          itemStyle: {
            borderRadius: [3, 3, 0, 0],
            color: (p: unknown) => colorFor((p as { dataIndex: number }).dataIndex),
          },
          data: bars,
          label: {
            show: true,
            position: 'top',
            fontSize: 11.5,
            fontWeight: 600,
            color: t.ink,
            formatter: (p: unknown) =>
              money(bridge[(p as { dataIndex: number }).dataIndex].value_usd),
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: t.inkMuted, type: 'dashed', width: 1, opacity: 0.5 },
            label: { show: false },
            data: connectors as never,
          },
        },
      ],
    }
  }, [bridge])

  return <ReactECharts option={option} style={{ height }} opts={{ renderer: 'svg' }} notMerge />
}
