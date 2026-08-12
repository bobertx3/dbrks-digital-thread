/**
 * Horizontal SHAP global importance. Top-2 features in accent, the tail muted —
 * the visual claim is "two features, then a long tail."
 *
 * The right-hand annotation carries the sting: each feature's rank on the legacy
 * correlation heatmap. The #1 SHAP feature ranked 31st there.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import { baseAxis, baseTooltip, chartTokens } from './theme'
import type { ShapGlobal } from '../data/types'

export function ShapImportance({ shap, height = 340 }: { shap: ShapGlobal; height?: number }) {
  const option = useMemo<EChartsOption>(() => {
    const t = chartTokens()
    // ECharts category axis runs bottom-up, so reverse for descending display.
    const feats = [...shap.features].reverse()

    return {
      animationDuration: 600,
      grid: { left: 4, right: 108, top: 8, bottom: 28, containLabel: true },
      tooltip: {
        ...baseTooltip(t),
        trigger: 'item',
        formatter: (p: unknown) => {
          const i = (p as { dataIndex: number }).dataIndex
          const f = feats[i]
          const kind =
            f.kind === 'CMA'
              ? 'Critical Material Attribute'
              : f.kind === 'CPP'
                ? 'Critical Process Parameter'
                : 'Context'
          return `<div style="font-weight:600;margin-bottom:4px">${f.label}</div>
                  <div style="font-family:monospace;font-size:11px;opacity:.7">${f.feature}</div>
                  <div style="margin-top:6px">${kind}</div>
                  <div>Gain share <strong>${(f.gain_share * 100).toFixed(1)}%</strong></div>
                  <div>Response <strong>${f.shape}</strong></div>
                  <div style="margin-top:4px;opacity:.7">Correlation heatmap rank: ${f.correlation_rank} of ${shap.features.length}</div>`
        },
      },
      xAxis: {
        ...baseAxis(t),
        type: 'value',
        name: 'SHAP mean |value|',
        nameLocation: 'middle',
        nameGap: 26,
      },
      yAxis: {
        ...baseAxis(t),
        type: 'category',
        data: feats.map((f) => f.label),
        splitLine: { show: false },
        axisLabel: {
          color: t.ink,
          fontSize: 12,
          width: 190,
          overflow: 'truncate',
          formatter: (v: string, i: number) =>
            feats[i].is_top2 ? `{top|${v}}` : v,
          rich: { top: { color: t.accent, fontWeight: 600, fontSize: 12 } },
        },
      },
      series: [
        {
          type: 'bar',
          barWidth: '58%',
          itemStyle: {
            borderRadius: [0, 3, 3, 0],
            color: (p: unknown) => {
              const i = (p as { dataIndex: number }).dataIndex
              return feats[i].is_top2 ? t.accent : t.inkMuted
            },
          },
          data: feats.map((f) => f.mean_abs_shap),
          label: {
            show: true,
            position: 'right',
            distance: 8,
            fontSize: 11,
            color: t.inkMuted,
            formatter: (p: unknown) => {
              const i = (p as { dataIndex: number }).dataIndex
              const f = feats[i]
              return `${(f.gain_share * 100).toFixed(1)}%   ·  corr #${f.correlation_rank}`
            },
          },
        },
      ],
    }
  }, [shap])

  return <ReactECharts option={option} style={{ height }} opts={{ renderer: 'svg' }} notMerge />
}
