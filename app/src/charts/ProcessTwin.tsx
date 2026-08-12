/**
 * Process twin — the manufacturing line as a left-to-right flow, with each
 * station carrying the lot's live parameter values and its predicted risk.
 *
 * This is the "where does this actually happen" answer. The CIO story is about
 * a material attribute set at RECEIVING that only fails at station 4 or 5, so
 * the visualization has to make that distance visible: the two red stations are
 * far downstream of the pale one that determines their fate.
 *
 * Deliberately schematic, not a 3-D twin — the point is the causal chain and
 * where the two levers sit, not geometry.
 */
import { Icon } from '../shell/Icon'
import { cx } from '../ui'

export type StationState = 'ok' | 'at-risk' | 'critical' | 'idle' | 'source'

export interface TwinStation {
  id: string
  /** Short station name as the plant would say it. */
  name: string
  /** What physically happens, in plain English. */
  what: string
  icon: string
  state: StationState
  /** Live parameter readouts for the selected lot. */
  params?: { label: string; value: string; flag?: 'high' | 'low' | 'ok' }[]
  /** Set when this station is one of the two drivers. */
  driver?: 'CMA' | 'CPP'
  /** Predicted contribution to failure risk, 0–1. */
  riskShare?: number
}

const STATE_STYLE: Record<StationState, { box: string; chip: string; label: string }> = {
  source: {
    box: 'border-info/35 bg-info/5',
    chip: 'border-info/30 bg-info/10 text-info',
    label: 'Incoming',
  },
  ok: {
    box: 'border-line bg-surface',
    chip: 'border-good/25 bg-good-tint text-good',
    label: 'In control',
  },
  'at-risk': {
    box: 'border-warn-border bg-warn-tint',
    chip: 'border-warn-border bg-warn-tint text-warn',
    label: 'At risk',
  },
  critical: {
    box: 'border-accent-border bg-accent-tint',
    chip: 'border-accent-border bg-accent-tint text-accent',
    label: 'High risk',
  },
  idle: {
    box: 'border-line bg-surface-sunken',
    chip: 'border-line bg-surface text-ink-muted',
    label: 'Not run',
  },
}

const FLAG_STYLE = {
  high: 'text-accent',
  low: 'text-info',
  ok: 'text-ink',
} as const

export function ProcessTwin({
  stations,
  onSelect,
  selected,
}: {
  stations: TwinStation[]
  onSelect?: (id: string) => void
  selected?: string | null
}) {
  return (
    <div className="thin-scroll overflow-x-auto pb-2">
      <div className="flex min-w-max items-stretch gap-0">
        {stations.map((s, i) => {
          const st = STATE_STYLE[s.state]
          const isSel = selected === s.id
          return (
            <div key={s.id} className="flex items-stretch">
              <button
                type="button"
                onClick={() => onSelect?.(s.id)}
                className={cx(
                  'flex w-[176px] flex-col rounded-tile border p-3 text-left transition-shadow',
                  st.box,
                  isSel && 'ring-2 ring-accent/35',
                  onSelect && 'hover:shadow-md',
                )}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={cx(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                      st.chip,
                    )}
                  >
                    <Icon name={s.icon} size={16} />
                  </span>
                  <span className="lbl text-right leading-tight">{i + 1}</span>
                </div>

                <h4 className="mt-2 text-[13px] font-semibold leading-snug text-ink">{s.name}</h4>
                <p className="mt-1 text-[11.5px] leading-snug text-ink-muted">{s.what}</p>

                {/* Live params */}
                {s.params && s.params.length > 0 && (
                  <div className="mt-2 space-y-0.5 border-t border-line/70 pt-2">
                    {s.params.map((p) => (
                      <div key={p.label} className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[10.5px] text-ink-muted">{p.label}</span>
                        <span
                          className={cx(
                            'shrink-0 font-mono text-[11px] font-medium',
                            FLAG_STYLE[p.flag ?? 'ok'],
                          )}
                        >
                          {p.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Footer: driver tag + risk share */}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                  {s.driver && (
                    <span
                      className={cx(
                        'rounded-full border px-1.5 py-0.5 text-[10px] font-semibold',
                        st.chip,
                      )}
                      title={
                        s.driver === 'CMA'
                          ? 'Critical Material Attribute — fixed at receiving'
                          : 'Critical Process Parameter — fixed at scheduling'
                      }
                    >
                      {s.driver}
                    </span>
                  )}
                  {s.riskShare != null && s.riskShare > 0.02 && (
                    <span className="text-[10.5px] font-medium text-ink-muted">
                      {(s.riskShare * 100).toFixed(0)}% of risk
                    </span>
                  )}
                </div>
              </button>

              {/* Connector */}
              {i < stations.length - 1 && (
                <div className="flex w-7 shrink-0 items-center justify-center">
                  <Icon
                    name="arrow"
                    size={15}
                    className={
                      stations[i + 1].state === 'critical' ? 'text-accent' : 'text-ink-muted/45'
                    }
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Build the station list for a lot. Kept here so both the Line Readiness page
 * and the Root Cause page tell the same story from the same inputs.
 */
export function buildTwin(opts: {
  iv: number
  ivInProposedWindow: boolean
  dwellMinutes: number
  dwellCap: number
  moisturePct: number | null
  predictedMode: string | null
}): TwinStation[] {
  const { iv, ivInProposedWindow, dwellMinutes, dwellCap, moisturePct, predictedMode } = opts
  const ivHigh = iv > 1.68
  const ivLow = iv < 1.52
  const dwellOver = dwellMinutes > dwellCap

  const barbState: StationState =
    predictedMode === 'Barbing defect' ? 'critical' : ivLow ? 'at-risk' : 'ok'
  const weldState: StationState =
    predictedMode === 'Loop weld failure' ? 'critical' : ivHigh || dwellOver ? 'at-risk' : 'ok'

  return [
    {
      id: 'receiving',
      name: 'Incoming resin',
      what: 'Supplier lot accepted against the IV specification on its CoA.',
      icon: 'database',
      state: 'source',
      driver: 'CMA',
      riskShare: predictedMode ? 0.55 : undefined,
      params: [
        { label: 'IV', value: `${iv.toFixed(2)} dL/g`, flag: ivHigh ? 'high' : ivLow ? 'low' : 'ok' },
        {
          label: 'Moisture',
          value: moisturePct == null ? '— missing' : `${moisturePct.toFixed(2)}%`,
          flag: moisturePct == null ? 'high' : 'ok',
        },
        { label: 'Window', value: ivInProposedWindow ? 'in' : 'out', flag: ivInProposedWindow ? 'ok' : 'high' },
      ],
    },
    {
      id: 'extrusion',
      name: 'Extrusion & draw',
      what: 'Resin melt-extruded into monofilament, then drawn to orient the polymer.',
      icon: 'layers',
      state: 'ok',
      params: [{ label: 'Draw ratio', value: '5.8×' }],
    },
    {
      id: 'anneal',
      name: 'Annealing',
      what: 'Heat-set to lock dimensional stability and tensile strength.',
      icon: 'activity',
      state: 'ok',
      params: [{ label: 'Temp', value: '92 °C' }],
    },
    {
      id: 'barbing',
      name: 'Barbing',
      what: 'Rotary blade cuts the directional barbs (retainers) into the filament.',
      icon: 'wrench',
      state: barbState,
      riskShare: predictedMode === 'Barbing defect' ? 0.31 : undefined,
      params: [
        { label: 'Barb depth', value: '118 µm' },
        { label: 'Fails when', value: 'IV low', flag: ivLow ? 'low' : 'ok' },
      ],
    },
    {
      id: 'weld',
      name: 'Loop welding',
      what: 'Anchor loop formed and fused at the strand end.',
      icon: 'target',
      state: weldState,
      driver: 'CPP',
      riskShare: predictedMode === 'Loop weld failure' ? 0.32 : undefined,
      params: [
        {
          label: 'Dwell',
          value: `${dwellMinutes.toFixed(0)} min`,
          flag: dwellOver ? 'high' : 'ok',
        },
        { label: 'Cap', value: `${dwellCap} min` },
        { label: 'Fails when', value: 'IV high', flag: ivHigh ? 'high' : 'ok' },
      ],
    },
    {
      id: 'swage',
      name: 'Needle swaging',
      what: 'Eyeless needle crimped onto the strand end.',
      icon: 'git-branch',
      state: 'ok',
      params: [{ label: 'Pull test', value: 'pass' }],
    },
    {
      id: 'package',
      name: 'Package & seal',
      what: 'Wound, pouched, sealed, then EO or gamma sterilized.',
      icon: 'shield',
      state: 'ok',
      params: [{ label: 'Seal integrity', value: 'pass' }],
    },
    {
      id: 'release',
      name: 'Lot disposition',
      what: 'Released, or raised as a nonconformance for material review.',
      icon: 'check-circle',
      state: predictedMode ? 'critical' : 'ok',
      params: [
        { label: 'Predicted', value: predictedMode ?? 'Release', flag: predictedMode ? 'high' : 'ok' },
      ],
    },
  ]
}
