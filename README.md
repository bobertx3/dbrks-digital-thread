# Threadafix — Digital Thread Manufacturing Intelligence

![Threadafix Intelligence - Digital Thread ](docs/threadafix-app-ui.png)


**A Digital Thread Agentic Application by Jackson & Jackson**, built on Databricks.

Threadafix is a manufacturing cockpit for barbed-suture production. It stitches every stage of a
lot's life — resin receipt → extrusion → barbing → welding → inspection → packaging → disposition —
into one connected, traceable record (the *digital thread*), then layers an ML risk model and a
governed natural-language interface on top so anyone can trace a defect back to what caused it.

> **The throughline:** Threadafix scrap runs $4.0M/yr. Two failure modes are driven by one variable
> pulling in opposite directions — so it's invisible in aggregate. Modeled per-mode, $1.9M of it is
> preventable with a spec change and a scheduling rule, no capital equipment.

> ⚠️ **Demo application — all data is synthetic.** No real product, patient, or manufacturing data.
> Every capability shown maps to a shipping Databricks feature.

---

## What it does

A single-screen cockpit organized as three layers — **Twin → Thread → Agent**:

| Layer | What you see |
|-------|--------------|
| **① Digital Twin** | The live production line: six process stages with real-time sensor readings vs. spec, alarm/watch/running states, and a telemetry view. |
| **② Digital Thread** | Pick any lot and its full genealogy unfolds — spec-vs-actual at every stage, an **interactive Sankey lineage** (resin + equipment → process stages → product lot → disposition, with shared-resin / shared-equipment "blast radius" branches), a **"Run RCA"** replay, and **compare-to-good-lot**. |
| **③ Agent** | Per-lot ML risk scoring (SHAP), recommended preventive actions with human-in-the-loop lot actions (write-back to Lakebase), and **Ask Genie** — governed natural-language Q&A over the gold tables. |

Explainer modals cover **The Value of Digital Thread**, **SHAP analysis**, the **data flow**, and the
**Databricks Data + AI stack** the app is built on.

---

## Use case walkthrough

The use case is **manufacturing root-cause analysis**: turning a lot-level digital thread into a
finding the plant can act on, then applying that insight forward to lots that haven't run yet. The
main talking points, in order:

### 1. The cost problem

Threadafix scrap and yield loss run **$4.0M/year**. The long-standing assumption is that it's an
equipment problem — the barbing and loop-weld stations fail, so the fix is capital. The ROI bridge
frames the opposite: two levers — a resin spec change and a weld-dwell rule — recover **$1.9M** of it
with **no capital equipment**. Every figure carries its own basis; it's a simulation over 536
historical lots, not a round number.

### 2. The finding (the heart of it)

- **Low** resin intrinsic viscosity → **barbing** failures (resin too soft, the barb tears).
- **High** viscosity → **loop-weld** failures (resin too stiff, the weld doesn't fuse).

Plotted against *total* failures, viscosity shows a correlation of roughly **zero** — it ranks 31st of
47 features and gets dropped, correctly, on that evidence. Split by failure mode, the two effects run
in opposite directions and cross inside the acceptance window, so **they cancel in aggregate** — which
is why years of correlation heatmaps saw nothing. Modeled per mode with SHAP, viscosity ranks **#1**
(the top two features carry ~63% of the model's explanatory power). Narrowing the incoming window to
the bottom of the combined U-curve takes nonconformance from **10.7% to 5.5%**. This requires
per-failure-mode models and SHAP — the difference between a data platform and an AI platform, not
something a single dashboard could have surfaced.

### 3. The agent acts (forward-looking)

The same insight, applied to lots that haven't run yet. Selecting an at-risk lot shows the process
twin: resin is accepted at station 1, but the failure surfaces at station 4–5 — weeks later, in a
different department — which is why a station-by-station review never connected them. **Run RCA**
streams a fixed, fully-logged tool sequence (pull the lot's features → check the incoming CoA → score
→ attribute the risk → find comparable historical lots) and lands a recommendation: cut weld dwell
into the **lower validated range** — so no change control is needed — dropping the predicted risk.
Then it **stops** and routes to a named process engineer. **The agent recommends; a human
dispositions.** In a regulated plant, that distinction is the whole point.

Guardrails are visible in the queue: a lot missing a CoA moisture value is **refused** rather than
scored on an imputed number, and a lot with out-of-spec resin is escalated to material review / change
control rather than handed a parameter workaround.

### 4. Anyone can ask (governed Q&A)

**Ask Genie** answers plain-English questions over the governed gold tables, shows the SQL it wrote so
it's checkable, and runs as the signed-in user so Unity Catalog permissions still apply. Genie is for
open-ended exploration; the agent is a fixed, auditable workflow — a regulated line wants both, not
free-form natural language deciding a preventive action.

### 5. Why the digital thread is the point

The finding required joining a supplier CoA attribute to a failure recorded weeks later at a specific
station — **no single source system holds both.** One wide, lot-level feature table is what makes it
possible, and it is the reusable asset: the next product family starts from the same table and the
same playbook, not from scratch.

### Common questions

| Question | Answer |
|----------|--------|
| Is the $1.9M real? | Modeled over 536 historical lots and labeled as a projection throughout; the $4M is the customer-stated figure. Confirming the actual failure-mode split would let it be rebuilt on plant numbers. |
| Why hasn't this been found before? | Nothing was done wrong — correlation genuinely cannot see a symmetric U-shape. The tooling had to change, not the people. |
| Does the agent make decisions? | No. It recommends inside the validated range and routes to a named human; everything is written to an audit table. RCA stays a retrospective CAPA activity. |
| What about existing PLM (PTC / Siemens)? | They remain sources. Governing the thread one layer down avoids locking the program into a single PLM vendor. |
| How long does the analysis take? | Weeks, not years, once the wide lot-level table exists — building that table is the real investment. |

Two details are deliberately **not over-claimed** and remain open questions (see `PLAN.md`): the
viscosity unit (assumed intrinsic viscosity, dL/g) and what the *automated blast* station does.

---

## Architecture

![Threadafix data-flow architecture: ingest → governed lakehouse → agents act on the Gold data & call the model → this app](docs/architecture.png)


*Ingest → governed lakehouse (Unity Catalog medallion + MLOps) → agents act on the Gold data & call the
registered RCA model → this app. Everything converges at **Gold — one row per lot**, so every deviation
is computable across the whole lot population.*

```
scripts/generate_*.py ──► mock/*.json ──► scripts/load_uc.py ──► bldemos.digital_thread (Delta gold)
  (deterministic, checked in)               (bronze→silver→gold, UC lineage)          │
                                                                                       ▼
                       Databricks App (FastAPI + React/Vite)  ◄── Lakebase synced tables
                         ├─ /api/*  ── Lakebase Postgres (public.lots, public.lot_thread)
                         ├─ Ask Genie ── Genie space "Threadafix Digital Thread" (on-behalf-of user)
                         └─ serves the built SPA (deploy/dist)
```

- **Data** is 100% synthetic and **in this repo** (`mock/*.json`, git-tracked), generated
  deterministically by `scripts/generate_mock.py` / `generate_thread.py`.
- **`scripts/load_uc.py`** builds a bronze→silver→gold medallion in `bldemos.digital_thread` so Unity
  Catalog captures full table/column lineage.
- The **gold tables** are synced into **Lakebase Postgres** as `public.lots` / `public.lot_thread`
  (the app's low-latency read path); the app's write-backs (lot actions) go to a Lakebase table.
- **Ask Genie** runs against a Genie space over the gold tables, on-behalf-of the signed-in user.
- The app itself is a **FastAPI backend** (`deploy/server.py`) serving a **React/Vite SPA**.

---

## Install & deploy

### Prerequisites

- **Databricks CLI ≥ 0.294.0** and an authenticated profile: `databricks auth profiles`
  (the workspace needs Lakebase, Databricks Apps, and Genie enabled).
- **Node ≥ 20** and **Python 3.11+** with **`psycopg`** (`pip install psycopg`) — the deploy grants
  the app's service principal access to the synced tables over a Postgres connection.

### Deploy the whole stack (one command, idempotent)

```bash
DATABRICKS_CONFIG_PROFILE=<your-profile> ./deploy.sh
```

Every step is **create-or-reuse**, so it's safe to re-run and converges to the desired state in any
workspace. It provisions, in order:

| Step | What it ensures |
|------|-----------------|
| 1. Build | Frontend built and copied into `deploy/dist` |
| 2. Warehouse | Serverless SQL warehouse `threadafix-dt` (create-or-reuse by name) |
| 3. Data | UC medallion in `bldemos.digital_thread` from the checked-in `mock/*.json` |
| 4. Genie | Genie space "Threadafix Digital Thread" from `provision/genie_space.json` |
| 5. Lakebase | Project `threadafix-dt` + UC catalog registration + synced tables `public.lots` / `public.lot_thread` |
| 6. App | DAB deploy of the app with the Lakebase + Genie resources attached, then SP grants + status check |

All names/ids live in **`provision/config.py`**; each step is also runnable standalone
(e.g. `python3 -m provision.ensure_genie`). See **[provision/README.md](provision/README.md)** for
details. When it finishes it prints the app URL and `state: RUNNING`.

### Run locally (no Databricks backend)

```bash
cd app && npm install && npm run dev      # → http://localhost:5273
```

A dev-only middleware in `app/vite.config.ts` serves the `/api/*` endpoints from the same `mock/*.json`
fixtures, so the full UI — including the lot list, Digital Thread panel, and Sankey lineage — works
offline. **Ask Genie** is the one feature that needs the deployed backend (it calls Databricks).

### Regenerate the synthetic data (optional)

```bash
python3 scripts/generate_mock.py     # emits mock/*.json AND asserts the narrative holds (exits non-zero if not)
python3 scripts/generate_thread.py
```

`load_uc.py` consumes the committed JSON directly, so regeneration is not part of the deploy path.

### Tear down (destructive, one-time)

```bash
python3 -m provision.teardown_legacy          # dry run — reports only
python3 -m provision.teardown_legacy --yes    # delete the legacy stratafix-* app + Lakebase project
```

---

## Repo structure

```
app/                    React + TS + Tailwind + ECharts SPA (Vite)
  src/elevation/        The cockpit: LineStrip, Thread, LineageView (Sankey), GenieDrawer, RcaRail
  src/modals/           Value of Digital Thread · SHAP · Data Flow · Data & AI Stack
  src/data/loader.ts    The data seam (fetches /api/* ; dev falls back to mock/)
  vite.config.ts        Dev-only /api mock for offline local runs
deploy/
  server.py             FastAPI backend (Lakebase + Genie + serves dist/)
  app.yaml              App manifest (env valueFrom the attached resources)
  databricks.yml        DAB: app + Lakebase/Genie resources + user_api_scopes
provision/              Idempotent provisioning (warehouse, data, Genie, Lakebase, grants, teardown)
  genie_space.json      Serialized Genie space definition (tables + instructions)
mock/                   Synthetic data fixtures — generated, git-tracked, never hand-edited
scripts/
  generate_mock.py      Generates fixtures AND asserts every demo claim holds
  generate_thread.py    Generates the per-lot digital-thread fixtures
  load_uc.py            Builds the bldemos.digital_thread medallion (portable warehouse/profile)
deploy.sh               One-command idempotent end-to-end deploy
```

---

## Honesty rules (baked into the app)

- **Synthetic-data disclaimer** on modal footers and the provenance surface.
- **Projections are labeled as projections.** The $1.9M is modeled; the $4.0M is customer-stated.
- **SHAP identifies predicted risk drivers, not root cause.** RCA is a retrospective activity under a
  nonconformance investigation / CAPA (21 CFR 820.100); the app keeps the two separate.
- **The agent recommends; a named human dispositions.** It never releases, holds, or rejects a lot.
- **Ask Genie** shows the generated SQL, execution identity, and an "AI-generated — verify" note.

---

## More documentation

| File | What it is |
|------|------------|
| **[provision/README.md](provision/README.md)** | The deploy/provisioning automation in detail |
| **[PLAN.md](PLAN.md)** | Functional + technical plan, terminology, design rationale |
| **[STYLE_GUIDE.md](STYLE_GUIDE.md)** | The design system |
