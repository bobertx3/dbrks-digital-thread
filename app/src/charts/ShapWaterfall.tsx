/**
 * Local SHAP attribution for a single lot, as a waterfall from the model's base
 * value to its prediction. Diverging colour because the contributions are signed:
 * accent pushes risk up, info pulls it down.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import { baseAxis, baseTooltip, chartTokens } from './theme'
import type { ShapLocal } from '../data/types'

export function ShapWaterfall({ shap, height = 300 }: { shap: ShapLocal; height?: number }) {
  const option = useMemo<EChartsOption>(() => {
    const t = chartTokens()

    const labels = ['Base rate', ...shap.contributions.map((c) => c.label), 'Predicted risk']
    const risers: (number | null)[] = [0]
    const bars: number[] = [shap.base_value]

    let running = shap.base_value
    shap.contributions.forEach((c) => {
      if (c.shap >= 0) {
        risers.push(running)
        bars.push(c.shap)
        running += c.shap
      } else {
        risers.push(running + c.shap)
        bars.push(-c.shap)
        running += c.shap
      }
    })
    risers.push(0)
    bars.push(running)

    const colorFor = (i: number) => {
      if (i === 0) return t.inkMuted
      if (i === labels.length - 1) return t.accent
      return shap.contributions[i - 1].shap >= 0 ? t.accent : t.info
    }

    return {
      animationDuration: 700,
      grid: { left: 8, right: 16, top: 26, bottom: 62, containLabel: true },
      tooltip: {
        ...baseTooltip(t),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const i = (params as { dataIndex: number }[])[0].dataIndex
          if (i === 0)
            return `<div style="font-weight:600">Base rate</div>
                    <div>${(shap.base_value * 100).toFixed(1)}% — the model's prior before any feature</div>`
          if (i === labels.length - 1)
            return `<div style="font-weight:600">Predicted risk</div>
                    <div style="font-size:16px;font-weight:600">${(shap.predicted_risk * 100).toFixed(1)}%</div>
                    <div style="margin-top:3px">${shap.predicted_mode}</div>`
          const c = shap.contributions[i - 1]
          return `<div style="max-width:250px;white-space:normal">
                    <div style="font-weight:600;margin-bottom:3px">${c.label}</div>
                    <div style="font-family:monospace;font-size:11px;opacity:.7">${c.feature}</div>
                    <div style="margin-top:5px">SHAP <strong>${c.shap >= 0 ? '+' : ''}${c.shap.toFixed(3)}</strong></div>
                    <div style="margin-top:3px;opacity:.8">${c.note}</div>
                  </div>`
        },
      },
      xAxis: {
        ...baseAxis(t),
        type: 'category',
        data: labels,
        splitLine: { show: false },
        axisLabel: {
          color: t.inkMuted,
          fontSize: 10.5,
          interval: 0,
          width: 100,
          overflow: 'break',
          lineHeight: 13,
        },
      },
      yAxis: {
        ...baseAxis(t),
        type: 'value',
        axisLabel: {
          color: t.inkMuted,
          fontSize: 11,
          formatter: (v: number) => `${(v * 100).toFixed(0)}%`,
        },
      },
      series: [
        {
          type: 'bar',
          stack: 'wf',
          silent: true,
          itemStyle: { color: 'transparent' },
          emphasis: { itemStyle: { color: 'transparent' } },
          data: risers,
        },
        {
          type: 'bar',
          stack: 'wf',
          barWidth: '54%',
          itemStyle: {
            borderRadius: [3, 3, 0, 0],
            color: (p: unknown) => colorFor((p as { dataIndex: number }).dataIndex),
          },
          data: bars,
          label: {
            show: true,
            position: 'top',
            fontSize: 11,
            color: t.ink,
            formatter: (p: unknown) => {
              const i = (p as { dataIndex: number }).dataIndex
              if (i === 0) return `${(shap.base_value * 100).toFixed(1)}%`
              if (i === labels.length - 1) return `${(shap.predicted_risk * 100).toFixed(1)}%`
              const s = shap.contributions[i - 1].shap
              return `${s >= 0 ? '+' : '−'}${Math.abs(s * 100).toFixed(1)}`
            },
          },
        },
      ],
    }
  }, [shap])

  return <ReactECharts option={option} style={{ height }} opts={{ renderer: 'svg' }} notMerge />
}
