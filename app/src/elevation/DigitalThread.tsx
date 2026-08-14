/**
 * The digital thread — every lot from resin receipt to release. Selecting a row
 * scopes the agents panel to that lot. Lot actions write to a Lakebase table;
 * they are the human-in-the-loop side of the workflow.
 */
import { useState } from 'react'

import type { ThreadLot } from '../data/types'
import { QC, pfailText, pfailTone } from './palette'

const ACTIONS = ['Add note', 'Advance stage', 'Move to final stage', 'Place on hold']

function Row({
  lot,
  active,
  onSelect,
}: {
  lot: ThreadLot
  active: boolean
  onSelect: () => void
}) {
  const qc = QC[lot.qc]
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`grid w-full grid-cols-[96px_1fr_64px_112px] items-center gap-2 border-l-2 px-3 py-2.5 text-left transition-colors ${
        active
          ? 'border-[#f2725e] bg-[#f2725e]/[0.07]'
          : `border-transparent hover:bg-white/[0.03] ${qc.rowTint ?? ''}`
      }`}
    >
      <span className="font-mono text-[12.5px] text-[#dbe4ec]">{lot.lot_id}</span>
      <span className="font-mono text-[11.5px] text-[#6f899e]">
        {lot.size_usp} · {lot.polymer}
      </span>
      <span className={`text-right font-mono text-[12px] ${pfailTone(lot.pfail)}`}>
        {pfailText(lot.pfail)}
      </span>
      <span className={`text-right font-mono text-[10.5px] tracking-[0.1em] ${qc.text}`}>
        {qc.label}
      </span>
    </button>
  )
}

export function DigitalThread({
  lots,
  selected,
  onSelect,
  actionsTable,
  footer,
}: {
  lots: ThreadLot[]
  selected: string | null
  onSelect: (id: string) => void
  actionsTable: string
  footer: string
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const runAction = async (action: string) => {
    if (!selected) return
    setBusy(action)
    setFeedback(null)
    try {
      const r = await fetch('/api/lot-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lot_id: selected, action, author: 'demo-reviewer' }),
      })
      if (!r.ok) throw new Error(`${r.status}`)
      setFeedback(`✓ "${action}" recorded for ${selected} → ${actionsTable}`)
    } catch {
      setFeedback(`Could not record "${action}". Please try again.`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col rounded-[10px] border border-[#1c2b3a] bg-[#0e1a26]">
      {/* column header */}
      <div className="grid grid-cols-[96px_1fr_64px_112px] gap-2 border-b border-[#1c2b3a] px-3 py-2 font-mono text-[10px] tracking-[0.12em] text-[#4a5f73]">
        <span>LOT</span>
        <span>PRODUCT</span>
        <span className="text-right">P(FAIL)</span>
        <span className="text-right">QC</span>
      </div>

      <div className="divide-y divide-[#132030]">
        {lots.map((lot) => (
          <Row
            key={lot.lot_id}
            lot={lot}
            active={lot.lot_id === selected}
            onSelect={() => onSelect(lot.lot_id)}
          />
        ))}
      </div>

      {/* lot actions */}
      <div className="mt-auto border-t border-[#1c2b3a] px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-[0.12em] text-[#4a5f73]">
            LOT ACTIONS {selected && <span className="text-[#9db0c2]">· {selected}</span>}
          </span>
          <span className="font-mono text-[10.5px] text-[#4a5f73]">→ lakebase · {actionsTable}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {ACTIONS.map((a, i) => (
            <button
              key={a}
              type="button"
              disabled={!selected || busy !== null}
              onClick={() => runAction(a)}
              className={`rounded-[6px] border px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] transition-colors disabled:cursor-not-allowed ${
                !selected
                  ? 'cursor-not-allowed border-[#1c2b3a] text-[#3a4b5c]'
                  : i === 0
                    ? 'border-[#f2725e]/60 text-[#f2725e] hover:bg-[#f2725e]/10'
                    : 'border-[#284056] text-[#9db0c2] hover:bg-white/[0.04]'
              } ${busy === a ? 'opacity-60' : ''}`}
            >
              {busy === a ? 'SAVING…' : a.toUpperCase()}
            </button>
          ))}
        </div>
        {feedback && (
          <div className="mt-2 font-mono text-[10.5px] text-[#4fd1c5]">{feedback}</div>
        )}
        <div className="mt-3 font-mono text-[10.5px] text-[#4a5f73]">{footer}</div>
      </div>
    </div>
  )
}
