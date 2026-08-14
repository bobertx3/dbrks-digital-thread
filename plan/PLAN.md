# Threadafix Agent — Build Plan

**Client:** Jackson & Jackson MedTech · One Digital Thread
**Audience for the demo:** Jeff Schrauer (CIO) — assume **5 minutes of attention**
**Workspace:** `fevm-bobertx3-aws-fevm.cloud.databricks.com` (CLI profile `DEFAULT`)
**Catalog / schema:** `bldemos.digital_thread`
**Style:** see `STYLE_GUIDE.md` (derived from the ORBIT 2.0 screenshots)

---

## 0. The throughline

> **"Two features are causing most of our Threadafix manufacturing failures. Scrap is $4M a year.
> Our root-cause analysis says $2M of it is preventable — and it doesn't take new equipment."**

The finding is real, taken from the Aug 5 2026 digital-thread call and notes:

- **Resin viscosity is non-monotonic.** *Low* viscosity → **barbing** failures. *High* viscosity
  → **loop-weld** failures. (Verbatim from the transcript.)
- **Moisture / dwell duration** is the second driver, discovered on the same SHAP pass.

Why this is a genuinely good story — and not just a chart:

1. **It is invisible to single-variable analysis.** Because the two effects sit at *opposite tails*
   of the same variable, a plain correlation of viscosity against total failures is ≈ flat. The
   two effects cancel. A Tableau scatter plot would show nothing. It only appears when you model
   **failure mode separately** and read **per-mode SHAP**. That is the argument for the ML platform,
   made with the customer's own data.
2. **The corrective action is free.** The fix is a **narrowed incoming-resin acceptance window**
   plus dwell-time control — a specification change and a scheduling rule, not capital equipment.
   That is why $2M is credible to a CIO who has heard "we need a new machine" before.
3. **It generalizes.** Same pattern, same playbook, next product family. That is the *digital
   thread* pitch: one wide lot-level feature table, many use cases.

### The $4M → $2M bridge (show this arithmetic — never assert the number bare)

| Step | Value | Basis |
|---|---|---|
| Annual Threadafix scrap + yield loss | **$4.0M** | customer-stated |
| Share from barbing + loop-weld modes | 65% → $2.6M | nonconformance history |
| Model gain carried by the top 2 features (those modes) | 61% | SHAP, MLflow run |
| Recoverable by tightening IV window + dwell control | ~77% of $2.6M | tail-lot simulation |
| **Preventable** | **$2.0M / yr** | |

Every figure lives in `mock/roi.json` so it stays tunable right up to the meeting. Label it
**projected** in the UI. Never show a bare number without unit + period + basis.

---

## 1. Terminology check — corrections to your framing

You asked me to double-check the manufacturing terminology. Most of your framing is right; five
things are worth changing, and the third one materially improves the CIO pitch.

| You said | Correct term | Why it matters |
|---|---|---|
| "a batch coming into the queue" | a **lot** released against a **work order** (or production order) | Medical device manufacturing under 21 CFR 820 / ISO 13485 tracks by **lot**, and the per-lot record is the **Device History Record (DHR)**. The transcript confirms J&J's feature table is already **"granularity at lot level"** — so *lot* is also the correct join key for the data model. |
| the agent does a **"pre-check"** | a **pre-run risk assessment**, feeding **in-process controls (IPC)** | "Pre-check" isn't a term of art. The adjacent real ones are **line clearance** and **first-article inspection**, but both are *physical* checks. What you're describing — score the lot before the line starts — is a **prospective risk assessment**. Keep it distinct from IPC so a quality reviewer doesn't think you're claiming to replace an inspection. |
| the agent "identifies the **root cause**" of a potential bad run | **predicted risk driver** / risk attribution | **This is the important one.** *Root cause analysis* is a regulated, **retrospective** activity — it lives inside a **CAPA** (21 CFR 820.100) or a nonconformance investigation, and it concludes on a batch that already failed. You cannot do RCA on a lot that hasn't run. Say **RCA** for the historical SHAP work (correct), and **predicted risk driver** for the forward-looking agent. |
| "a **bad run**" | **nonconforming product** / a **nonconformance (NC)**; **lot rejection**; **scrap** or **rework** | These are the words that connect to the money. Scrap and rework are the cost line the $4M sits in. |
| "sends a notification to do XYZ" | a **preventive action** recommendation, dispositioned by a human | Under 820.100 the "P" in CAPA *is* preventive action — so your workflow has a real regulatory home, which is a strong CIO note. But the agent must **recommend within the validated process range**; changing a parameter outside it requires **change control**. Bake that limit into the system prompt. |

**Two more, both upgrades:**

- **Call the features what quality engineers call them.** Resin viscosity is a **Critical Material
  Attribute (CMA)** — an incoming-material property. Dwell time and weld parameters are **Critical
  Process Parameters (CPPs)**. What they affect is a **Critical Quality Attribute (CQA)**. This is
  ICH Q8 / Quality-by-Design vocabulary that J&J uses daily, and it makes the demo sound native.
  It also sharpens the story: *one CMA, one CPP* — one you fix at **receiving**, one you fix at
  **scheduling**. Two different owners, two different fixes.
- **Give viscosity a unit.** For absorbable suture polymers (PDO, PGA, PLGA) the standard incoming
  specification is **Intrinsic Viscosity (IV), in dL/g** — a proxy for molecular weight — recorded
  on the resin lot's **Certificate of Analysis (CoA)**. Use `resin_iv_dlg` in the schema. I could
  not confirm J&J's actual spec unit from the call notes, so **confirm with Eugene / LTTS** before
  the meeting; if they measure melt viscosity instead it would be Pa·s or a melt-flow index. The
  demo works either way, but a CIO's quality lead will notice a missing unit.

**One thing I could not verify:** the transcript names *"automated blast machines"* alongside
barbing and loop welding. I don't want to guess what that operation is (needle grit-blast? a
swage-prep step?). It's in the mock data as an opaque station name — worth one question to Eugene
rather than an invented definition.

**Also confirming an assumption:** I read *"Currnet strap is 4M per year"* as **scrap**. Flagging
it in case you meant something else.

---

## 2. What the demo is (the 5-minute path)

Four beats. Nothing else is on the demo path; everything else is depth for the follow-up.

| # | Beat | Screen | The line |
|---|---|---|---|
| 1 | **The money** | Executive Summary | "$4M in scrap. $2M is preventable. Here's the analysis." |
| 2 | **The finding** | Root Cause Explorer | "Two features. And viscosity hides at *both* tails — which is why five years of dashboards missed it." |
| 3 | **The agent acts** | Line Readiness | A lot enters the queue → agent runs the pre-run risk assessment → 87% risk of loop-weld nonconformance → names the driver → recommends a preventive action **inside the validated range** → notifies the process engineer. Live streaming tool calls. |
| 4 | **Anyone can ask** | Ask Threadafix (Genie) | "Which resin lots are outside the new IV window?" — plain English, governed data, generated SQL shown. |

Then close on the two explainer modals (**Architecture**, **Data & AI Stack**) — the same pattern
as ORBIT 2.0 — to answer "what is this built on" without a slide.

**Deliberate omissions for a CIO audience:** no model-metric tables (AUC/F1 stay in the depth
pages), no cost-per-DBU discussion, no medallion tutorial. The Architecture modal covers the
platform story in one glance if he asks.

---

## 3. Application design

### Shell
Per `STYLE_GUIDE.md`: 260px sidebar, top bar with `bldemos. digital_thread` in mono, pill cluster
(`Architecture` · `Data & AI Stack` · `● Agent live` · persona switcher · dark mode).

**Persona switcher** drives framing, matching ORBIT's *Biomarker Scientist*:
`Plant Quality Lead` (default for the CIO demo) · `Process Engineer` · `Data Scientist`.

### Pages

```
COMMAND CENTER
  How It Works            — the narrative on-ramp
  Executive Summary       ★ beat 1 — $4M → $2M, emphasis KPI row
  Line Readiness          ★ beat 3 — lot queue + agent pre-run assessment
ROOT CAUSE
  Root Cause Explorer     ★ beat 2 — SHAP: global importance, the viscosity U-curve, per-mode
  Nonconformance History  — modes, Pareto, z-score by station (from the customer's own charts)
  Material & Lot Genealogy— resin lot → suture lot → station → outcome (the digital thread itself)
INTELLIGENCE
  Ask Threadafix           ★ beat 4 — Genie, governed NL→SQL
  Agent Activity          — trace log, tool calls, preventive actions + dispositions
SETTINGS
  Model & Data Provenance — model version, run, freshness, synthetic-data disclosure
```

★ = on the 5-minute path.

### Beat 2 in detail — the chart that carries the story

The centerpiece is **not** a SHAP bar chart. It's the **viscosity U-curve**: `resin_iv_dlg` on x,
nonconformance rate on y, **two overlaid series** — barbing (descending) and loop weld (ascending) —
plus a third dashed line showing their **sum, which is nearly flat**. Shaded bands mark the current
wide spec window versus the proposed narrowed one.

That single chart *is* the argument: the flat line is what the old dashboards were looking at.
Title states the message, per IBCS: **"Viscosity looks harmless in aggregate — because two failure
modes cancel."**

Supporting, in order: horizontal SHAP global importance (top 2 in `accent`, tail in `ink-muted`);
a SHAP local **waterfall** for the selected lot; the machine × feature correlation heatmap
(diverging ramp — signed values); the station z-score scatter with mean + 2σ bands, colored by
automatic vs manual. The last two are rebuilds of visuals the customer already made, which is
deliberate — they'll recognize their own work.

### Beat 3 in detail — the agent workflow

```
Lot queued (work order)
      ↓
Pre-run risk assessment
      ↓
  get_lot_context(lot_id)          → the wide lot-level feature row
  check_material_lot(resin_lot_id) → incoming resin CoA: IV, moisture
  predict_lot_risk(features)       → P(nonconformance) per failure mode  [Model Serving]
  explain_risk(lot_id)             → SHAP local attribution → ranked drivers
  find_similar_lots(lot_id)        → nearest historical lots + their outcomes
  recommend_preventive_action()    → deterministic playbook, validated-range-bounded  [UC function]
  notify_engineer()                → routed alert
      ↓
Human dispositions. Agent recommends; it never releases or holds a lot.
```

Tool calls **stream live** into the UI as cards — the pattern already proven in
`dbrks-hire-right-agent/app/app.py` (SSE) + `index.html`.

**Guardrails, in the system prompt** (mirroring hire-right's "never compute scores manually"):

1. Never fabricate a feature or CoA value. If it's missing, **ask** — do not impute.
2. Never call a prediction a *root cause*. Say **predicted risk driver**.
3. Never recommend a parameter **outside the validated range**; if the fix needs one, say it
   requires **change control** and stop.
4. Never compute risk yourself — always call `predict_lot_risk`. The model is a trained
   classifier, not a weighted sum.
5. Always cite **model version + SHAP basis + data freshness** on any recommendation.
6. The agent **recommends**; a named human **dispositions**. Never state or imply a lot was
   released, held, or rejected by the agent.

Guardrail 3 and 6 are what make this demo survivable in front of a regulated-industry CIO, and
they are cheap to implement — mostly prompt plus a bounded playbook table.

### Genie vs. the custom agent — why both

Worth being crisp, because it's the question Bobby will get asked:

- **Genie Agent** — *open-ended reasoning over the SHAP and feature tables.* Ad hoc, exploratory,
  no fixed workflow. For SMEs and process engineers who want to poke at the data. This is what the
  customer has already built and likes.
- **Threadafix Agent (custom)** — *a fixed, auditable, tool-calling workflow* triggered per lot.
  Deterministic tool sequence, model-serving call, bounded action playbook, notification, and a
  logged trace. Genie can't do this, and shouldn't: you don't want free-form NL deciding a
  preventive action on a medical device line.

One is exploration, the other is a controlled operational loop. Say it that way.

---

## 4. Phase 1 — UI on mock JSON

**Goal:** nail storyline and UX with zero Databricks dependency. Fully demo-able on a laptop.

**Stack:** Vite + React + TypeScript + Tailwind, ECharts for the Sankey / heatmap / U-curve /
waterfall. Design tokens from `STYLE_GUIDE.md` as CSS variables, so light/dark are one switch.

```
app/
  src/
    App.tsx
    shell/       Sidebar · TopBar · PageHeader · PersonaSwitcher · DarkModeToggle
    ui/          KpiTile · Card · SegmentedToggle · ActionList · DetailRail
                 Callout(+ inline jargon gloss) · Skeleton · Empty · ErrorState · MonoBadge
    charts/      ViscosityUCurve · ShapImportance · ShapWaterfall · CorrelationHeatmap
                 StationZScore · ParetoModes · GenealogySankey · SpendTrend
    modals/      ArchitectureModal · DataAiStackModal
    pages/       <one per page in §3>
    data/        loader.ts   ← THE SEAM: mock JSON now, real queries in Phase 2
mock/
  roi.json                 $4M → $2M bridge, all tunable
  lot_queue.json           lots awaiting release, with risk scores
  lot_features.json        the wide lot-level feature rows
  shap_global.json         feature importance by failure mode
  shap_local.json          per-lot attribution (waterfall)
  viscosity_curve.json     the U-curve: barbing, loop weld, and the flat sum
  nonconformance.json      historical NCs by mode / station / period
  stations.json            station metadata: name, automatic vs manual, z-scores
  genealogy.json           resin lot → suture lot → station → outcome
  agent_trace.json         a scripted pre-run assessment, for deterministic replay
  genie_examples.json      canned Q&A with generated SQL, so beat 4 never depends on the network
  provenance.json          model version, run id, freshness, disclaimers
```

**`data/loader.ts` is the whole point of Phase 1.** Every page reads through it. Phase 2 swaps its
internals for real queries and the UI doesn't change. Typed contracts land here first.

**Mock data must be honest about shape.** Generate ~500 historical lots and ~8 queued lots with
realistic distributions — so that when real data arrives, no chart re-scales awkwardly and the
U-curve holds. Include deliberately messy rows: a missing CoA moisture value (proves guardrail 1),
a lot needing change control (proves guardrail 3).

**Deliverables:** all pages built; both explainer modals; loading/empty/error states everywhere;
dark mode; a scripted agent replay that streams tool cards on a timer; the 5-minute demo script
written down.

**Verification:** run it, drive it in a browser, screenshot the four demo beats, check the console
is clean, confirm light *and* dark.

### Risks I'd call out now

- **The U-curve is the demo.** If it doesn't read instantly, beat 2 collapses. Build it first and
  test it on someone cold before building anything else.
- **Overbuilding.** Nine pages for a five-minute demo is a lot of surface. The four starred pages
  must be excellent; the rest can be thinner than instinct suggests.
- **Scripted-agent credibility.** A timed replay can look fake. Deterministic replay *of real tool
  names and real payload shapes* looks like a recording; a spinner and a canned paragraph looks
  like a mock. Do the former.

## 5. Phase 2 — real data, ML, agent, Genie on Databricks

Follows the `dbrks-hire-right-agent` structure closely (same workspace, same catalog, DAB-deployed,
notebook-per-step, one `deploy.sh`).

```
notebooks/
  00a_setup_schema_volume        bldemos.digital_thread + raw volume
  00_load_bronze                 synthetic lot / station / resin-CoA / NC CSVs via read_files
  01_load_silver                 typing, cleaning, unit normalization
  02_data_quality_and_lineage    expectations, tags, lineage
  03_build_gold                  feature_lot_wide  ← the use-case-independent wide table
  03b_business_semantics         metric views + glossary for Genie (CMA/CPP/CQA definitions)
  04_create_genie_space          Genie Agent over feature_lot_wide + shap_values + nonconformance
  04b_create_uc_functions        agent tools as UC SQL functions
  05_train_model                 per-failure-mode classifiers → MLflow → @champion → Serving
  05b_compute_shap               SHAP global + local → shap_values table   ← the RCA artifact
  05c_drift_monitor              Lakehouse Monitoring
  06_evaluate_register_agent     ResponsesAgent + LLM-judge eval → register → deploy
  07_deploy_app                  app source
  08_refresh_dashboard           AI/BI dashboard
  09_grant_app_permissions       grant the app SP: UC, endpoint, Genie CAN_RUN, warehouse
```

**Data model** — one wide, use-case-independent, **lot-grain** table, exactly as the customer
described it:

```
feature_lot_wide          one row per suture lot
  lot_id, work_order_id, product_family, suture_size_usp, plant, line, period
  resin_lot_id, resin_iv_dlg, resin_moisture_pct, coa_received_at     ← CMAs
  station_*, dwell_minutes, weld_temp_c, barb_depth_um, ...           ← CPPs
  outcome, failure_mode, units_scrapped, scrap_cost_usd               ← labels
resin_lots                incoming CoA per resin lot
stations                  station master: name, automatic vs manual, validated ranges
nonconformances           NC records by lot and mode
shap_values               global + local attribution, keyed to an MLflow run
preventive_action_playbook  driver → bounded action, with validated-range limits
agent_actions             every recommendation + who dispositioned it   ← the audit trail
```

`preventive_action_playbook` and `agent_actions` are what turn guardrails 3 and 6 from prompt text
into enforced, auditable data. Worth the small extra effort.

**Models:** one classifier **per failure mode** — this is essential, not an optimization. A single
"pass/fail" model cannot surface the opposite-tail behavior that is the entire finding. AutoML for
the baseline sweep (matching what LTTS already runs), plus the FT-Transformer notebook they've
built, tracked as MLflow runs.

**Model Serving is required in Phase 2** — and note this is a *scope change* from the Aug 5 call,
where Bobby correctly concluded serving wasn't needed because there was no inference. The
pre-run risk assessment *is* inference, so the agent needs an endpoint. Flag it as a new line item
in the cost estimate; it's small, but Eugene's spreadsheet should get it. This is exactly the
"then model inferencing may come" case Subu raised on the call.

**Phase 2 blocker:** the `DEFAULT` profile's OAuth token is expired, so I could not inspect
`bldemos.digital_thread` or confirm what already exists there. Nothing in Phase 1 needs it. Before
Phase 2, run:

```
databricks auth login --host https://fevm-bobertx3-aws-fevm.cloud.databricks.com --profile DEFAULT
```

Then I'll survey the schema and reconcile this data model against whatever is already landed —
this plan assumes a greenfield schema and that assumption needs checking.

---

## 6. Honesty rules (non-negotiable, both phases)

Straight from the ORBIT footer pattern, and they matter more here because this is a regulated
product and a CIO audience:

- **Synthetic data disclosure on every explainer modal footer** and on the provenance page:
  *"Demo data — synthetic. No real product, patient, or manufacturing data. Every capability shown
  maps to a shipping Databricks feature."*
- **Label projections as projections.** The $2M is modeled, not booked.
- **Never imply the agent dispositions a lot.** It recommends.
- **Every KPI carries unit, period, comparison, and source.**
- **Genie answers show generated SQL**, streaming status, the execution identity, and an
  "AI-generated — verify" note.
- The $4M / $2M figures are the customer's and ours respectively — keep which-is-which visible.

---

## 7. Open questions

**For you:**
1. **Framework for Phase 1** — Vite+React standalone (fastest to a slick mock, port to AppKit in
   Phase 2), AppKit now (matches ORBIT, real seam, needs auth first), or FastAPI + single-page HTML
   (matches `hire-right` exactly, reuses its SSE streaming)? My recommendation is in §4.
2. Confirm **"strap" = scrap**, and that $4M is Threadafix-specific rather than plant-wide.

**For Eugene / LTTS / Subu — worth asking before the CIO meeting:**
3. What unit is viscosity measured in on the resin CoA — **IV (dL/g)**, or melt viscosity?
4. What is the **"automated blast"** operation?
5. What is the actual **failure-mode breakdown** and the current **IV spec window**? Real numbers
   here would let the $2M bridge use their figures instead of ours, which is much stronger.
