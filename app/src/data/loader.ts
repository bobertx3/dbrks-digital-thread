/**
 * THE SEAM.
 *
 * Phase 2 — the digital thread is LIVE. The lot queue and each lot's thread are
 * fetched from the backend (`/api/*`), which reads them from Lakebase Postgres
 * (synced from Unity Catalog `bldemos.digital_thread`). Ask Genie is a real
 * Genie space (see GenieDrawer).
 *
 * The remaining hooks still resolve bundled fixtures: they are the precomputed /
 * simulated surfaces (ROI, SHAP, telemetry, nonconformance, line config) that the
 * Phase 2 plan deliberately keeps client-side. Their seam is unchanged, so they
 * flip to `/api/*` the same way when those move server-side.
 *
 * The artificial delay on fixtures exercises the Skeleton states so the loading
 * UX stays real.
 */
import { useEffect, useState } from 'react'

import roiJson from '../../../mock/roi.json'
import curveJson from '../../../mock/viscosity_curve.json'
import shapGlobalJson from '../../../mock/shap_global.json'
import shapLocalJson from '../../../mock/shap_local.json'
import lotQueueJson from '../../../mock/lot_queue.json'
import lotFeaturesJson from '../../../mock/lot_features.json'
import nonconformanceJson from '../../../mock/nonconformance.json'
import stationsJson from '../../../mock/stations.json'
import heatmapJson from '../../../mock/heatmap.json'
import genealogyJson from '../../../mock/genealogy.json'
import agentTraceJson from '../../../mock/agent_trace.json'
import guardrailTracesJson from '../../../mock/guardrail_traces.json'
import genieExamplesJson from '../../../mock/genie_examples.json'
import provenanceJson from '../../../mock/provenance.json'
import lineStateJson from '../../../mock/line_state.json'
import agentsJson from '../../../mock/agents.json'

import type {
  AgentTrace,
  Agents,
  DigitalThread,
  Genealogy,
  GenieExamples,
  GuardrailTraces,
  Heatmap,
  LineState,
  LotFeatures,
  LotQueue,
  LotThread,
  Nonconformance,
  Provenance,
  Roi,
  ShapGlobal,
  ShapLocal,
  Stations,
  ThreadMeta,
  ViscosityCurve,
} from './types'

/** Simulated latency (ms) so loading states are exercised in Phase 1. */
const LATENCY = 220

export interface QueryResult<T> {
  data: T | null
  isLoading: boolean
  error: Error | null
}

function useFixture<T>(fixture: unknown, latency = LATENCY): QueryResult<T> {
  const [state, setState] = useState<QueryResult<T>>({
    data: null,
    isLoading: true,
    error: null,
  })

  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      if (!live) return
      try {
        setState({ data: fixture as T, isLoading: false, error: null })
      } catch (e) {
        setState({ data: null, isLoading: false, error: e as Error })
      }
    }, latency)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [fixture, latency])

  return state
}

/** Live fetch against the backend. `url === null` parks the hook (no request). */
function useFetch<T>(url: string | null): QueryResult<T> {
  const [state, setState] = useState<QueryResult<T>>({
    data: null,
    isLoading: url != null,
    error: null,
  })

  useEffect(() => {
    if (!url) {
      setState({ data: null, isLoading: false, error: null })
      return
    }
    let live = true
    setState({ data: null, isLoading: true, error: null })
    fetch(url)
      .then(async (r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
        return (await r.json()) as T
      })
      .then((d) => live && setState({ data: d, isLoading: false, error: null }))
      .catch((e) => live && setState({ data: null, isLoading: false, error: e as Error }))
    return () => {
      live = false
    }
  }, [url])

  return state
}

// ── Hooks — one per data contract ─────────────────────────────────────────────
export const useRoi = () => useFixture<Roi>(roiJson)
export const useViscosityCurve = () => useFixture<ViscosityCurve>(curveJson)
export const useShapGlobal = () => useFixture<ShapGlobal>(shapGlobalJson)
export const useShapLocal = () => useFixture<ShapLocal>(shapLocalJson)
export const useLotQueue = () => useFixture<LotQueue>(lotQueueJson)
export const useLotFeatures = () => useFixture<LotFeatures>(lotFeaturesJson)
export const useNonconformance = () => useFixture<Nonconformance>(nonconformanceJson)
export const useStations = () => useFixture<Stations>(stationsJson)
export const useHeatmap = () => useFixture<Heatmap>(heatmapJson)
export const useGenealogy = () => useFixture<Genealogy>(genealogyJson)
export const useGenieExamples = () => useFixture<GenieExamples>(genieExamplesJson)
export const useProvenance = () => useFixture<Provenance>(provenanceJson)

// ── Elevation view — the single-page live line ────────────────────────────────
export const useLineState = () => useFixture<LineState>(lineStateJson)
export const useAgents = () => useFixture<Agents>(agentsJson)

// ── LIVE — digital thread from Lakebase (UC-backed) ───────────────────────────
/** The lot queue. Live: /api/digital-thread → Lakebase public.lots. */
export const useDigitalThread = () => useFetch<DigitalThread>('/api/digital-thread')
/** Static process definition (stages + copy). Live: /api/thread-meta. */
export const useThreadMeta = () => useFetch<ThreadMeta>('/api/thread-meta')
/** One lot's thread (nodes/rca/compare/lineage). Live: /api/lot-thread/{id}. */
export const useLotThread = (lotId: string | null) =>
  useFetch<LotThread>(lotId ? `/api/lot-thread/${encodeURIComponent(lotId)}` : null)

/**
 * Agent traces are read synchronously — the Line Readiness page drives its own
 * streaming replay from them and needs the script up front, not as a query.
 */
export const agentTrace = agentTraceJson as AgentTrace
export const guardrailTraces = guardrailTracesJson as GuardrailTraces
