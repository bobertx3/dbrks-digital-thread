# Phase 2 — Make it real on `bldemos.digital_thread`

**Goal:** move STRATAFIX Line Intelligence from bundled JSON to a governed lakehouse
build where the **Lots + Digital Thread data live in Unity Catalog**, reads are **snappy via
Lakebase**, **Genie is a real space you can query**, and the RCA agent + ML model stay
**simulated** for now.

**Workspace:** `fevm-bobertx3-aws-fevm` · CLI profile `DEFAULT`
**Catalog / schema:** `bldemos.digital_thread`
**App (dev branch):** `stratafix-line-intel-full` → `/Workspace/Users/robert.leach@databricks.com/apps/stratafix-line-intel-full`
**App (main, do not touch):** `stratafix-line-intel`

> This is a build plan, not built. Nothing here has been executed against UC yet.

---

## 0. What's real vs. simulated in Phase 2

| Concern | Phase 2 status | Where it lives |
|---|---|---|
| **Lots table** (queue, QC state, P(fail)) | **Real — UC** | Delta gold → synced to Lakebase |
| **Digital Thread** (nodes, evidence, spec/actual, lineage) | **Real — UC** | Delta gold → synced to Lakebase |
| **Genie Q&A** | **Real** | Genie space over UC gold tables |
| **Telemetry / sensor ping stream** | **Simulated** | Client-side (unchanged), optional Delta trickle |
| **RCA agent reasoning** | **Mocked logic, real inputs** | Backend endpoint reads real signals, scripts the narrative |
| **ML model — P(fail) + SHAP + "Retrain"** | **Simulated** | Precomputed values in UC; no Model Serving endpoint yet |
| **Lot actions** (add note, advance stage, hold) | **Real write-back** | Lakebase (the operational store) |

The seam that makes this a swap and not a rewrite already exists: `app/src/data/loader.ts`.
Today every hook returns a bundled JSON fixture; Phase 2 changes only the **body** of each hook
to `fetch('/api/...')`. Every React component keeps its exact data shape (`app/src/data/types.ts`).

---

## 1. Target architecture

```
INGEST (simulated)            GOVERNED LAKEHOUSE                     SERVING            EXPERIENCE
─────────────────             ──────────────────                    ───────            ──────────
client-side sensor sim  ┐     bldemos.digital_thread (Delta gold)    Lakebase          Databricks App
(optional Delta trickle)├──▶  ├─ lots / lot_thread                ─▶ (Postgres,   ─┐   stratafix-line-intel-full
                        │     ├─ feature_lot_wide / shap_values       synced +     │   ├─ FastAPI backend
                        │     ├─ nonconformances / resin_lots         writable)    ├─▶ │   ├─ /api/* → Lakebase (snappy)
                        │     └─ lot_actions (write-back target)                   │   │   ├─ /api/genie → Genie (real)
                        │                                            SQL Warehouse │   │   └─ serves built React SPA
                        └────────────────────────────────────────▶  (Genie + ─────┘   └─ telemetry sim (client)
                                                                      ad-hoc)
                                              Genie space "Stratafix Digital Thread" ──▶ NL → SQL over gold
```

**One app process, no CORS.** Keep the bespoke dark React UI exactly as-is; wrap it in a
**FastAPI** backend that (a) serves the built `dist/` and (b) exposes `/api/*`. This reuses 100%
of the existing frontend and matches the "Other Frameworks" deployment we already use — the only
frontend change is `loader.ts`.

**Why not AppKit / rewrite?** The custom elevation UI *is* the demo. AppKit would mean rebuilding
it. FastAPI + the existing seam is the low-risk path. (Revisit AppKit only if we later want its
built-in Genie/analytics plumbing.)

---

## 2. Unity Catalog — the source of truth

Land everything in `bldemos.digital_thread` as Delta. Two shapes:

**Relational (Genie + analytics reads):**
- `resin_lots` — resin_lot_id, supplier, resin_iv_dlg, resin_moisture_pct, status
- `feature_lot_wide` — one row per lot × stage signals (barb_depth_um, weld_dwell_minutes, line_speed_mpm, resin_iv_dlg, failure_mode, …). The Genie workhorse.
- `shap_values` — feature, failure_mode, scope, mean_abs_shap, gain_share, shape/kind
- `nonconformances` — failure_mode, count, scrap_cost_usd, share_pct

**App-facing (the digital thread):**
- `lots` — lot_id, size_usp, polymer, stage, stage_tag, pfail, qc *(the left-hand queue table; matches `mock/digital_thread.json`)*
- `lot_thread` — one row per lot, with nested detail as **VARIANT/JSON columns**: `nodes`, `rca`, `compare`, `lineage`, plus scalar `outcome`, `pfail`, `product`, `resin_lot`. Keeping the deep nesting as JSON preserves the app's shapes through the seam with **zero joins** on the hot path. *(matches `mock/lot_threads.json`)*
- `lot_actions` — lot_id, action, note, author, ts — **write-back target** (lives in Lakebase, see §3)

**How to populate:** the generators already produce the exact narrative — `scripts/generate_mock.py`
and `scripts/generate_thread.py`. Two options (pick one):
- **(a) Loader notebook** — read the existing `mock/*.json`, write to Delta with the schemas above (`spark.read.json(...).write.saveAsTable(...)`, VARIANT for nested). Fastest; the JSON is already the asserted narrative.
- **(b) Port the generators** to write Delta directly. Cleaner long-term, more work tomorrow.

> Recommend **(a)** for the demo build — the mock JSON already self-asserts the story (viscosity
> finding, the 0891/0887/0888/0890 hero lots). Don't hand-edit; regenerate then load.

---

## 3. Lakebase — the snappy read path

The app's hot reads (lot queue, a lot's thread on click) must feel instant. Route them through
Lakebase Postgres, not the warehouse.

1. **Provision** a Lakebase project (auto-creates a `production` branch + `databricks_postgres`
   database). Reuse an existing project if one is already provisioned for `bldemos`.
2. **Synced (read) tables** from Delta gold → Lakebase: `lots`, `lot_thread`. Continuous or
   scheduled sync; these are read-only in the app.
3. **Writable table** owned by the app in a **dedicated schema** (avoids the service-principal
   ownership conflict): `lot_actions`. The footer already promises this
   (`→ lakebase · bldemos.digital_thread.lot_actions`), and ADD NOTE / ADVANCE STAGE / PLACE ON
   HOLD / MOVE TO FINAL STAGE are exactly operational write-back — the canonical Lakebase use case.
4. Backend reads via `psycopg` (connection pooled at startup — do **not** connect per request).

> Genie and any aggregate/ad-hoc analytics go to the **SQL warehouse** against Delta, not Lakebase.
> Lakebase is only the low-latency operational surface.

---

## 4. Genie — real, queryable

1. **Create the space** "Stratafix Digital Thread" over the four gold tables already named in
   `mock/genie_examples.json`:
   `feature_lot_wide`, `shap_values`, `nonconformances`, `resin_lots`.
   `databricks genie create-space …` (see the `databricks-apps` Genie guide for the serialized
   space format) or reuse an existing space via `databricks genie list-spaces`.
2. **Curate instructions** so answers land the finding and stay compliant:
   - The viscosity story: *low* IV → barbing failures, *high* IV → loop-weld failures (non-monotonic; cancels in aggregate).
   - Unit convention: intrinsic viscosity in **dL/g** (flag the open question — see §8).
   - Vocabulary guardrails (from the terminology notes): **lot**, not batch; SHAP surfaces a
     **predicted risk driver**, not a root cause; CMA/CPP/CQA usage.
   - Human-in-the-loop disclaimer: release/hold/reject stays with a named reviewer.
3. **Seed sample/benchmark queries** from the three worked examples in `genie_examples.json`
   (resin lots outside the proposed IV window; loop-weld rate by dwell bucket; top SHAP for
   barbing) — use them to validate the space answers correctly before the demo.
4. **Wire the drawer to it.** Replace the `CANNED` path in `app/src/elevation/GenieDrawer.tsx`
   with a real call: backend `/api/genie` proxies the **Genie Conversations API** (start
   conversation → poll/stream message → return answer + generated SQL). Keep the "view generated
   SQL", suggestion chips, and the new **＋ NEW CHAT** button (new chat = new Genie conversation id).
5. **Identity:** run **on-behalf-of** the signed-in user (`user_api_scopes: dashboards.genie`) so
   UC permissions apply per the footer promise — not as the app service principal.

---

## 5. RCA agent — mocked logic, real inputs

Keep the streamed 6-step RCA replay in `app/src/elevation/RcaRail.tsx` / `Thread.tsx`, but move the
script server-side so it's grounded in real data:

- Backend `/api/rca/{lot_id}` reads the lot's thread from Lakebase (barb depth, spindle-4 vibration,
  weld dwell, spec vs actual) and assembles the RCA from a **deterministic template** — real
  signals, scripted reasoning + confidence/evidence-count/systems.
- Preserve the distinct root causes already authored per lot (0891 barbing/cutter *at-risk*,
  0887 loop-weld/dwell *failed*, 0888 marginal cutter *hold*).
- Frame every conclusion as a **predicted risk driver / recommended preventive action**, never a
  confirmed root cause (CAPA is a retrospective human activity — 21 CFR 820.100).
- **Seam for later:** this endpoint is where a real Agent Bricks / MLflow agent with a registered
  RCA-model tool drops in without touching the UI.

---

## 6. ML model — simulated

- P(fail) per lot and SHAP (global + per-mode) come from **precomputed values in UC**
  (`shap_values`, per-lot `pfail`), surfaced through `/api/shap` and the lot rows.
- Keep the model card metadata (`stratafix_nc_classifier @champion v4`, per-mode AUC) from
  `mock/provenance.json`.
- **Retrain Model** button stays mocked (idle→running→done). No Model Serving endpoint — this
  **avoids a new cost line** and is fine for the demo.
- **Seam for later:** `/api/shap` and a future `/api/predict` are where a served model plugs in.

---

## 7. App refactor (frontend + new backend)

**Backend (`deploy/` → real app):**
- Replace the static `server.py` with **FastAPI** (`server.py` + `requirements.txt`:
  `fastapi`, `uvicorn[standard]`, `databricks-sdk`, `psycopg[binary]`).
- Serve built `dist/` as static + SPA fallback (as today), plus:
  - `GET /api/lots` → Lakebase `lots`
  - `GET /api/lot-thread/{lot_id}` → Lakebase `lot_thread`
  - `GET /api/line-state` → line/station config (can stay static or a small table)
  - `GET /api/shap` → UC `shap_values`
  - `POST /api/lot-actions` → Lakebase write-back
  - `POST /api/genie` (+ stream) → Genie proxy (OBO)
  - `GET /api/rca/{lot_id}` (+ stream) → scripted RCA
- Bind `0.0.0.0:${DATABRICKS_APP_PORT}` (uvicorn). Pool the Lakebase connection at startup.

**Frontend:**
- `app/src/data/loader.ts` — swap each `useFixture(json)` for a `fetch('/api/...')` hook. Keep the
  artificial-latency skeleton behavior (or let real latency drive it).
- `GenieDrawer.tsx` — real conversation calls (keep NEW CHAT / SQL toggle).
- Telemetry (`TelemetryStream.tsx`, `LineStrip.tsx`, `MachineGlyph.tsx`) — **unchanged**, stays a
  client-side simulation.

**yaml (already staged for the dev app):**
- `deploy/app.yaml` — change `command` to launch uvicorn/FastAPI.
- `deploy/databricks.yml` — already names `stratafix-line-intel-full`; add resource declarations:
  `sql-warehouse` (Genie/analytics), `database` (Lakebase), and the Genie space id as env
  (`valueFrom`), plus app permissions.

---

## 8. Day-of build checklist (ordered)

1. **Provision** — choose the SQL warehouse (`databricks warehouses list --profile DEFAULT`);
   create/reuse the Lakebase project (branch + database).
2. **Land data in UC** — regenerate mock (`scripts/generate_mock.py`, `generate_thread.py`), then
   run the loader notebook to write the Delta gold tables in §2. Verify row counts + the hero lots.
3. **Lakebase** — create synced tables (`lots`, `lot_thread`); create the dedicated write schema +
   `lot_actions`. Confirm sub-second `SELECT` from Postgres.
4. **Genie** — create the space over the 4 gold tables; add instructions + the 3 benchmark queries;
   validate answers; grant the app SP / user `CAN_RUN`.
5. **Backend** — build FastAPI endpoints; pool Lakebase; wire Genie (OBO) + RCA + SHAP.
6. **Frontend** — flip `loader.ts` to `/api/*`; wire the Genie drawer; `npm run build`.
7. **Permissions** — grant the app service principal: `USE CATALOG/SCHEMA` + `SELECT` on gold,
   Lakebase connect/CRUD on its schema, warehouse `CAN_USE`, Genie space `CAN_RUN`.
8. **Deploy** — `databricks sync deploy /Workspace/.../stratafix-line-intel-full` →
   `databricks apps deploy stratafix-line-intel-full --source-code-path /Workspace/.../stratafix-line-intel-full`.
   (Remember the **`/Workspace`** prefix — bare `/Users/...` is rejected.)
9. **Smoke test** — lot queue loads from Lakebase; click a lot → thread; RUN RCA streams; ADD NOTE
   persists; ASK GENIE returns a real answer + SQL; telemetry ticks.

---

## 9. Guardrails, risks, cost

**Compliance / language (keep in Genie instructions, RCA copy, disclaimers):**
- SHAP = **predicted risk driver**, not root cause; RCA/CAPA is retrospective + human-led.
- Release / hold / reject decisions stay with a **named reviewer**.
- **Lot**, not batch. Synthetic data only — no real product/patient/manufacturing data.

**Cost:**
- **Two apps now run** (`stratafix-line-intel` + `-full`) = two compute lines. `databricks apps stop`
  the one you're not demoing.
- **Lakebase instance** is a new always-on cost — stop/scale when idle.
- SQL warehouse for Genie — use auto-stop.
- **No Model Serving** in Phase 2 (deliberate — avoids that cost line).

**Open questions to resolve before/at build (from `provenance.json` + notes):**
1. Confirm the incoming-resin viscosity unit — intrinsic viscosity (dL/g) assumed; melt viscosity
   (Pa·s) or MFI would change the axis and Genie answers.
2. Confirm the process definition of the "automated blast" operation.
3. Obtain the real failure-mode breakdown + current IV acceptance window so the $2M bridge uses
   plant figures, not modeled ones.

---

## 10. Deferred to Phase 3 (not in this build)
- Real streaming ingest (Zerobus → Delta) replacing the client-side telemetry sim.
- Real served model (`stratafix_nc_classifier`) behind `/api/predict`, live "Retrain".
- Agent Bricks / MLflow RCA agent with a registered RCA-model tool.
