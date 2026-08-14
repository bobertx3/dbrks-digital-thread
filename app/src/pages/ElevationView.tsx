/**
 * The single page — Process digital twin, elevation view.
 *
 * Top: the manufacturing line as six instrumented stations streaming telemetry.
 * Bottom: the digital thread (every lot) beside the agents that proactively act
 * on it. One screen, plant-floor dark, always-on.
 *
 * Phase 1 reads three JSON fixtures through the loader seam; Phase 2 swaps those
 * for Unity Catalog / Lakebase queries with no change here.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { useDigitalThread, useLineState, useLotThread, useThreadMeta } from '../data/loader'
import { LineStrip } from '../elevation/LineStrip'
import { TelemetryStream } from '../elevation/TelemetryStream'
import { DigitalThread } from '../elevation/DigitalThread'
import { Thread } from '../elevation/Thread'
import { GenieDrawer } from '../elevation/GenieDrawer'

type TwinView = 'line' | 'telemetry'

/** Tick a HH:MM:SS clock forward once a second, seeded from the fixture. */
function useClock(seed: string | undefined): string {
  const [t, setT] = useState(0)
  useEffect(() => setT(0), [seed])
  useEffect(() => {
    const id = window.setInterval(() => setT((n) => n + 1), 1000)
    return () => window.clearInterval(id)
  }, [])
  return useMemo(() => {
    if (!seed) return '—'
    const [h, m, s] = seed.split(':').map(Number)
    const total = ((h * 3600 + m * 60 + s + t) % 86400 + 86400) % 86400
    const hh = Math.floor(total / 3600)
    const mm = Math.floor((total % 3600) / 60)
    const ss = total % 60
    return [hh, mm, ss].map((n) => String(n).padStart(2, '0')).join(':')
  }, [seed, t])
}

function Btn({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[6px] border border-[#f2725e]/60 px-3 py-1.5 font-mono text-[10.5px] font-bold tracking-[0.1em] text-[#f2725e] transition-colors hover:bg-[#f2725e]/10"
    >
      {children}
    </button>
  )
}

export function ElevationView({
  onValue,
  onArchitecture,
  onStack,
  onShap,
}: {
  onValue: () => void
  onArchitecture: () => void
  onStack: () => void
  onShap: () => void
}) {
  const { data: line } = useLineState()
  const { data: thread } = useDigitalThread()
  const { data: meta } = useThreadMeta()

  const clock = useClock(line?.clock)
  const [selected, setSelected] = useState<string | null>(null)
  const [twinView, setTwinView] = useState<TwinView>('line')
  const [genieOpen, setGenieOpen] = useState(false)

  // Default the scope to the header's lot once data lands.
  useEffect(() => {
    if (line && selected == null) setSelected(line.lot)
  }, [line, selected])

  const { data: selectedThread } = useLotThread(selected)

  return (
    <>
      <div className="thin-scroll h-full overflow-y-auto bg-[#0a1017] px-6 py-5 text-[#dbe4ec]">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight tracking-tight">
            Threadafix <span className="text-[#f2725e]">Intelligence</span>
          </h1>
          <p className="mt-1 text-[13px] text-[#9db0c2]">
            A Digital Thread Agentic Application by Jackson &amp; Jackson
          </p>
          <button
            type="button"
            onClick={onValue}
            className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#4fd1c5] underline decoration-[#4fd1c5]/40 underline-offset-2 transition-colors hover:decoration-[#4fd1c5]"
          >
            Learn more about Digital Thread
            <span aria-hidden>→</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <select
            aria-label="Plant view"
            className="rounded-[6px] border border-[#284056] bg-[#0b1622] px-2 py-1.5 font-mono text-[11px] text-[#dbe4ec] outline-none"
            defaultValue={line?.views[0]}
          >
            {line?.views.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setGenieOpen(true)}
            className="rounded-[6px] border border-[#4fd1c5]/60 px-3 py-1.5 font-mono text-[10.5px] font-bold tracking-[0.1em] text-[#4fd1c5] transition-colors hover:bg-[#4fd1c5]/10"
          >
            ✦ ASK GENIE
          </button>
          <Btn onClick={onShap}>SHAP ANALYSIS</Btn>
          <Btn onClick={onArchitecture}>DATA FLOW</Btn>
          <Btn onClick={onStack}>DATA &amp; AI STACK</Btn>
        </div>
      </header>

      {/* three-layer framing */}
      <div className="mt-3 grid gap-px overflow-hidden rounded-[8px] border border-[#152232] bg-[#152232] sm:grid-cols-3">
        {[
          { n: '①', name: 'TWIN', q: 'Monitor the process' },
          { n: '②', name: 'THREAD', q: 'Trace the product' },
          { n: '③', name: 'AGENT', q: 'Reason and take action' },
        ].map((s) => (
          <div key={s.name} className="flex items-center gap-3 bg-[#0b1622] px-4 py-2.5">
            <span className="font-mono text-[13px] text-[#4fd1c5]">{s.n}</span>
            <div className="min-w-0">
              <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#4fd1c5]">
                {s.name}
              </span>
              <div className="mt-0.5 text-[12px] text-[#9db0c2]">{s.q}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── ① The line (digital twin) ──────────────────────────────────────── */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#4a5f73]">
          ① DIGITAL TWIN — {twinView === 'line' ? 'the process, now' : 'live telemetry ingest'}
        </span>
        <div className="inline-flex rounded-full border border-[#1c2b3a] bg-[#0b1622] p-0.5">
          {(['line', 'telemetry'] as TwinView[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setTwinView(v)}
              className={`rounded-full px-3 py-1 font-mono text-[10px] tracking-[0.12em] transition-colors ${
                twinView === v
                  ? 'bg-[#f2725e] font-bold text-[#0a1017]'
                  : 'text-[#6f899e] hover:text-[#dbe4ec]'
              }`}
            >
              {v === 'line' ? 'LINE VIEW' : 'TELEMETRY'}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1.5">
        {line &&
          (twinView === 'line' ? (
            <LineStrip stations={line.stations} />
          ) : (
            <TelemetryStream stations={line.stations} clock={clock} />
          ))}
      </div>

      {/* ── ② Lot log + the selected lot's thread ──────────────────────────── */}
      <div className="mt-6 grid gap-4 xl:grid-cols-[400px_minmax(0,1fr)]">
        <div>
          {thread && (
            <DigitalThread
              lots={thread.lots}
              selected={selected}
              onSelect={setSelected}
              actionsTable={thread.actions_table}
              footer={line?.footer ?? ''}
            />
          )}
        </div>

        <div>
          {selectedThread && meta ? (
            <Thread thread={selectedThread} stages={meta.stages} />
          ) : (
            <div className="flex h-full items-center justify-center rounded-[10px] border border-dashed border-[#1c2b3a] text-[13px] text-[#6f899e]">
              Select a lot to unfold its digital thread.
            </div>
          )}
        </div>
      </div>

      <p className="mt-6 font-mono text-[10px] leading-relaxed text-[#3a4b5c]">
        Demo data — synthetic. No real product, patient, or manufacturing data. Every capability shown
        maps to a shipping Databricks feature. RCA is a retrospective finding; the agent recommends
        and drafts, a named human dispositions every lot.
      </p>
      </div>

      <GenieDrawer open={genieOpen} onClose={() => setGenieOpen(false)} />
    </>
  )
}
