/**
 * THE SEAM.
 *
 * Phase 1 — every hook below resolves a local JSON fixture from `mock/`.
 * Phase 2 — swap the body of each hook for a real query. Nothing else changes:
 *
 *     export function useRoi() {
 *       return useAnalyticsQuery<Roi>({ queryKey: 'roi_summary' })
 *     }
 *
 * The artificial delay is deliberate. It exercises the Skeleton states on every
 * page during Phase 1, so the loading UX is real rather than theoretical by the
 * time live queries arrive.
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
import digitalThreadJson from '../../../mock/digital_thread.json'
import agentsJson from '../../../mock/agents.json'
import lotThreadsJson from '../../../mock/lot_threads.json'

import type {
  AgentTrace,
  Agents,
  DigitalThread,
  Genealogy,
  LotThreads,
  GenieExamples,
  GuardrailTraces,
  Heatmap,
  LineState,
  LotFeatures,
  LotQueue,
  Nonconformance,
  Provenance,
  Roi,
  ShapGlobal,
  ShapLocal,
  Stations,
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
export const useDigitalThread = () => useFixture<DigitalThread>(digitalThreadJson)
export const useAgents = () => useFixture<Agents>(agentsJson)

/** Read synchronously — the thread panel drives an RCA replay off the script. */
export const lotThreads = lotThreadsJson as unknown as LotThreads

/**
 * Agent traces are read synchronously — the Line Readiness page drives its own
 * streaming replay from them and needs the script up front, not as a query.
 */
export const agentTrace = agentTraceJson as AgentTrace
export const guardrailTraces = guardrailTracesJson as GuardrailTraces
