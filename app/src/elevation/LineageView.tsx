/**
 * Lineage — the fourth facet of the thread, drawn as an interactive Sankey of
 * everything that feeds into the product lot:
 *
 *   resin (material)  ─┐
 *   equipment  ─┐      ├─▶  process stages  ─▶  PRODUCT LOT  ─▶  downstream
 *                └─────┘        (material → extrusion → barbing → welding →
 *                                inspection → packaging)
 *
 * Process nodes are coloured by their QC status (in spec / marginal / out of
 * spec), so the tier where the deviation entered is visible at a glance. Two
 * kinds of branch make the blast radius traceable: the resin lot also fed
 * *sibling* lots, and each machine also ran *other* lots — hovering any node
 * isolates its connected flow (`focus: 'adjacency'`), and nodes are draggable.
 */
import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

import type { LotThread, ThreadStage } from '../data/types'

// Panel-local palette — this view lives inside the dark elevation panel, so we
// match its hardcoded colours rather than the light-theme chart tokens.
const C = {
  good: '#4fd1c5', // in spec / passed / released
  warn: '#e6ab4b', // marginal / hold / at-risk / pending
  bad: '#f2725e', // out of spec / failed / quarantined
  muted: '#6f899e',
  material: '#6ea8c0', // resin / material
  equip: '#8593c9', // equipment
  ink: '#dbe4ec',
  faint: '#41566a', // sibling lots (status unknown)
  panel: '#0b1622',
  border: '#284056',
}

/** Map any status-ish string onto the shared spec palette. */
function statusColor(s: string): string {
  const t = s.toLowerCase()
  if (/(fail|alarm|quarant|reject|nonconform)/.test(t)) return C.bad
  if (/(risk|hold|watch|margin|pending|quarant)/.test(t)) return C.warn
  if (/(pass|release|ok|\bin spec\b)/.test(t)) return C.good
  return C.muted
}

/** Attach a machine's role to the process stage it serves. */
function roleToStageId(role: string, stages: ThreadStage[]): string | null {
  const r = role.toLowerCase()
  const table: [RegExp, string][] = [
    [/extru/, 'extrusion'],
    [/barb/, 'barbing'],
    [/weld/, 'welding'],
    [/tensile|vision|inspect/, 'inspection'],
    [/seal|pack/, 'packaging'],
  ]
  for (const [re, id] of table) {
    if (re.test(r) && stages.some((s) => s.id === id)) return id
  }
  return null
}

type SankeyNode = {
  name: string
  depth: number
  itemStyle: { color: string; borderColor: string; borderWidth: number }
  label: { position: 'left' | 'right' | 'top' }
  kind: string
  sub?: string
  status?: string
}
type SankeyLink = {
  source: string
  target: string
  value: number
  lineStyle: { color: string; opacity: number }
}

const V_MAIN = 16 // backbone flow width
const V_EQUIP = 6 // equipment → stage
const V_BRANCH = 4 // blast-radius branches

const LEGEND: [string, string][] = [
  ['In spec', C.good],
  ['Marginal', C.warn],
  ['Out of spec', C.bad],
  ['Equipment', C.equip],
  ['Shared lots', C.faint],
]

export function LineageView({ thread, stages }: { thread: LotThread; stages: ThreadStage[] }) {
  const option = useMemo<EChartsOption>(() => {
    const l = thread.lineage
    const nodes: SankeyNode[] = []
    const links: SankeyLink[] = []
    const seen = new Set<string>()

    const stageDepth = (id: string) => stages.findIndex((s) => s.id === id) + 1
    const productDepth = stages.length + 1
    const branchDepth = productDepth - 1 // blast-radius lots sit one column left of the product
    const statusByStage = new Map(thread.nodes.map((n) => [n.stage, n.status]))

    const add = (n: SankeyNode) => {
      if (seen.has(n.name)) return
      seen.add(n.name)
      nodes.push(n)
    }
    const pos = (depth: number): 'left' | 'right' =>
      depth >= branchDepth ? 'left' : 'right'

    // ── Material source ──────────────────────────────────────────────────────
    const resin = l.material.resin_lot
    add({
      name: resin,
      depth: 0,
      kind: 'Resin lot',
      sub: l.material.supplier,
      itemStyle: { color: C.material, borderColor: C.material, borderWidth: 0 },
      label: { position: 'right' },
    })

    // ── Process backbone (coloured by QC status) ─────────────────────────────
    const orderedStages = stages.filter((s) => statusByStage.has(s.id))
    let prev = resin
    orderedStages.forEach((s) => {
      const st = statusByStage.get(s.id) ?? 'ok'
      const col = statusColor(st)
      add({
        name: s.name,
        depth: stageDepth(s.id),
        kind: 'Process stage',
        sub: thread.nodes.find((n) => n.stage === s.id)?.headline.label,
        status: st,
        itemStyle: { color: col, borderColor: col, borderWidth: 0 },
        label: { position: 'top' },
      })
      links.push({ source: prev, target: s.name, value: V_MAIN, lineStyle: { color: col, opacity: 0.4 } })
      prev = s.name
    })

    // ── Equipment → the stage it serves (fan-in) ─────────────────────────────
    l.equipment.forEach((e) => {
      const sid = roleToStageId(e.role, stages)
      const stageNode = stages.find((s) => s.id === sid)
      if (!stageNode || !statusByStage.has(stageNode.id)) return
      add({
        name: e.id,
        depth: Math.max(0, stageDepth(stageNode.id) - 1),
        kind: 'Equipment',
        sub: e.role,
        itemStyle: { color: C.equip, borderColor: C.equip, borderWidth: 0 },
        label: { position: pos(Math.max(0, stageDepth(stageNode.id) - 1)) },
      })
      links.push({
        source: e.id,
        target: stageNode.name,
        value: V_EQUIP,
        lineStyle: { color: C.equip, opacity: 0.3 },
      })

      // Blast radius: other lots this machine also ran.
      e.also_ran.forEach((r) => {
        const col = statusColor(r.status)
        add({
          name: r.lot,
          depth: branchDepth,
          kind: 'Shared equipment',
          sub: `also ran on ${e.id}`,
          status: r.status,
          itemStyle: { color: col, borderColor: col, borderWidth: 1.5 },
          label: { position: 'left' },
        })
        links.push({ source: e.id, target: r.lot, value: V_BRANCH, lineStyle: { color: col, opacity: 0.3 } })
      })
    })

    // ── Product lot (convergence point) ──────────────────────────────────────
    const outCol = statusColor(thread.outcome)
    add({
      name: thread.lot_id,
      depth: productDepth,
      kind: 'Product lot',
      sub: thread.product,
      status: thread.outcome,
      itemStyle: { color: outCol, borderColor: outCol, borderWidth: 2 },
      label: { position: 'left' },
    })
    if (prev !== resin) {
      links.push({ source: prev, target: thread.lot_id, value: V_MAIN, lineStyle: { color: outCol, opacity: 0.45 } })
    }

    // ── Material blast radius: sibling lots off the same resin ───────────────
    l.material.siblings.forEach((sib) => {
      add({
        name: sib,
        depth: branchDepth,
        kind: 'Shared resin',
        sub: `same resin ${resin}`,
        itemStyle: { color: C.faint, borderColor: C.faint, borderWidth: 1.5 },
        label: { position: 'left' },
      })
      links.push({ source: resin, target: sib, value: V_BRANCH, lineStyle: { color: C.faint, opacity: 0.28 } })
    })

    // ── Downstream disposition ───────────────────────────────────────────────
    l.downstream.forEach((d, i) => {
      const name = d.id && d.id !== '—' ? d.id : `${d.label} ${i + 1}`
      const col = statusColor(d.status)
      add({
        name,
        depth: productDepth + 1,
        kind: `Downstream · ${d.label}`,
        sub: d.status,
        status: d.status,
        itemStyle: { color: col, borderColor: col, borderWidth: 0 },
        label: { position: 'left' },
      })
      links.push({ source: thread.lot_id, target: name, value: V_MAIN, lineStyle: { color: col, opacity: 0.4 } })
    })

    return {
      animationDuration: 600,
      tooltip: {
        trigger: 'item',
        backgroundColor: C.panel,
        borderColor: C.border,
        borderWidth: 1,
        padding: [8, 11],
        textStyle: { color: C.ink, fontSize: 12 },
        extraCssText: 'border-radius:8px; box-shadow:0 8px 30px rgba(0,0,0,.5); max-width:260px;',
        formatter: (p: unknown) => {
          const params = p as { dataType?: string; data: SankeyNode }
          if (params.dataType === 'edge') return ''
          const d = params.data
          const swatch = `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${d.itemStyle.color};margin-right:7px;vertical-align:middle"></span>`
          const status = d.status
            ? `<div style="margin-top:5px;font-family:ui-monospace,monospace;font-size:11px;color:${d.itemStyle.color}">${d.status.replace(/-/g, ' ').toUpperCase()}</div>`
            : ''
          const sub = d.sub ? `<div style="margin-top:2px;opacity:.7">${d.sub}</div>` : ''
          return `<div style="font-family:ui-monospace,monospace;font-size:9.5px;letter-spacing:.1em;opacity:.55">${d.kind.toUpperCase()}</div>
                  <div style="margin-top:2px;font-weight:600;font-size:13px">${swatch}${d.name}</div>${sub}${status}`
        },
      },
      series: [
        {
          type: 'sankey',
          left: 6,
          right: 92,
          // Extra top inset so the tallest nodes' top-positioned labels
          // (e.g. Barbing, Welding) don't clip against the chart edge.
          top: 30,
          bottom: 16,
          nodeWidth: 13,
          nodeGap: 11,
          draggable: true,
          layoutIterations: 24,
          emphasis: { focus: 'adjacency' },
          lineStyle: { curveness: 0.5 },
          label: {
            color: C.ink,
            fontSize: 10.5,
            fontFamily: 'ui-monospace, SFMono-Regular, monospace',
          },
          itemStyle: { borderColor: 'transparent' },
          data: nodes,
          links,
        },
      ],
    }
  }, [thread, stages])

  return (
    <div className="fade-up">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[11px] tracking-[0.14em] text-[#4fd1c5]">
          LINEAGE · <span className="text-[#9db0c2]">what feeds this product lot</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {LEGEND.map(([label, color]) => (
            <span key={label} className="flex items-center gap-1.5 font-mono text-[9.5px] text-[#6f899e]">
              <span className="inline-block h-2 w-2 rounded-[2px]" style={{ background: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>

      <ReactECharts
        option={option}
        style={{ height: 360 }}
        opts={{ renderer: 'svg' }}
        notMerge
      />

      <p className="mt-1 max-w-[95ch] text-[11.5px] leading-snug text-[#6f899e]">
        Resin and equipment flow left-to-right through the process stages into the product lot, then
        on to disposition. Stages are coloured by their QC status, so the tier where a deviation
        entered stands out. One resin lot feeds many suture lots and one machine touches many lots —
        the sibling and shared-equipment branches are that blast radius. Hover any node to isolate
        its path; drag to rearrange.
      </p>
    </div>
  )
}
