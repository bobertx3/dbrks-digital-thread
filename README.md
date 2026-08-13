# Threadafix Agent — Manufacturing Root Cause on Databricks

**J&J MedTech · One Digital Thread** — root-cause analysis for THREADAFIX barbed suture
manufacturing failures, built for a 5-minute CIO conversation.

> **The throughline:** Threadafix scrap runs $4.0M/yr. Two features drive most of it. $1.9M is
> preventable with a specification change and a scheduling rule — no capital equipment.

**Phase 1 (this repo, now):** the full UI on local JSON fixtures. Runs on a laptop, no Databricks
dependency. **Phase 2 (next):** synthetic data in Unity Catalog, per-mode models, the agent, the
Genie space, and a DAB deployment.

---

## Run it

```bash
cd app && npm install && npm run dev     # → http://localhost:5273
```

Then read **[DEMO_SCRIPT.md](DEMO_SCRIPT.md)** — the four beats, the words, and the likely questions.

Regenerate the fixtures (and re-run the self-checks):

```bash
python3 scripts/generate_mock.py
```

---

## Documents

| File | What it is |
|---|---|
| **[PLAN.md](PLAN.md)** | Functional + technical plan, terminology corrections, Phase 2 design |
| **[DEMO_SCRIPT.md](DEMO_SCRIPT.md)** | The 5-minute run of show |
| **[STYLE_GUIDE.md](STYLE_GUIDE.md)** | Design system extracted from the ORBIT 2.0 screenshots |

---

## The finding, and why it's a good story

Taken from the Aug 5 2026 digital-thread call with Eugene's team and LTTS:

- **Low** resin intrinsic viscosity → **barbing** failures (resin too soft, the barb tears).
- **High** viscosity → **loop-weld** failures (resin too stiff, the weld doesn't fuse).

Two failure modes, opposite directions, one variable — and they **cancel in aggregate**. The
generator computes a Pearson correlation of **r ≈ 0.00** between viscosity and total failures. A
correlation heatmap ranks it 31st of 47 features and drops it. It only appears when you model each
failure mode separately and read SHAP per mode, where it ranks **#1**.

That's the argument for the platform, made with the customer's own data: this is not a chart the old
tooling could have produced.

The corrective action is a **narrowed incoming resin acceptance window** (a Critical Material
Attribute, fixed at receiving) plus a **weld dwell cap** (a Critical Process Parameter, fixed at
scheduling). Two levers, two owners, zero capital.

---

## What's here

```
app/                        Vite + React + TS + Tailwind + ECharts
  src/
    data/loader.ts          ← THE SEAM: fixtures now, UC queries in Phase 2
    data/types.ts           Data contracts (unchanged across phases)
    charts/                 ViscosityUCurve · RoiBridge · ShapImportance · ShapWaterfall
                            CorrelationHeatmap · SpendTrend · ProcessTwin
    pages/                  4 built + 5 outlined stubs
    modals/                 Architecture · Data & AI Stack
    shell/ ui/              Sidebar, TopBar, and the component vocabulary
mock/                       13 JSON fixtures — generated, never hand-edited
scripts/generate_mock.py    Generates all fixtures AND asserts the narrative holds
```

### Pages

| Page | State | Demo beat |
|---|---|---|
| Executive Summary | built | **1** — the money |
| Root Cause Explorer | built | **2** — the finding (3-step reveal) |
| Line Readiness | built | **3** — the agent + process twin |
| Ask Threadafix | built | **4** — governed NL→SQL |
| How It Works · Nonconformance · Genealogy · Agent Activity · Provenance | outlined | depth, for the follow-up |

The five stubs are deliberate: four excellent pages beat nine mediocre ones in a five-minute slot.
Each stub states its scope and data source so the nav reads as a product, not a dead end.

---

## The generator asserts the story

`scripts/generate_mock.py` doesn't just emit fixtures — it verifies that every claim the demo makes
out loud is actually true of the data, and **exits non-zero** if not:

```
520 lots · 81 nonconformances (90.1% from the top 2 modes)
Pearson r (IV vs all failures) = -0.000   ← why the correlation heatmap missed it
Combined curve: 20.1% → 4.4% → 20.1%  (U-shaped)
Top-2 SHAP gain share: 62.8%
ROI: $4.00M − $1.85M − $0.19M + $0.14M = $2.10M residual
✓ all narrative assertions hold
```

It checks: |r| ≤ 0.12, the combined curve has an interior minimum, top-2 SHAP share ≥ 55%, the
waterfall cascades arithmetically, the preventable share is ~half, and **every risk figure quoted in
the agent's prose matches the queue's computed value**. That last one caught a real bug — the queue
said 23.3% while a hardcoded summary claimed 82.7%.

This matters because the numbers were retuned several times. Assertions are what keep a demo honest
when its inputs move.

### The ROI is simulated, not asserted

Each fix re-scores all 536 historical lots. Fix 1 credits only the **excess** risk above the
centre-of-window rate — rejecting out-of-spec resin means *substituting* in-window resin, not
building nothing, so the lot still carries baseline risk. Overlapping lots are credited once. That
correction moved the answer from an over-optimistic $2.7M to $1.9M.

---

## Honesty rules (both phases)

- **Synthetic-data disclaimer** on every modal footer and the provenance page.
- **Projections labeled as projections.** The $1.9M is modeled; the $4.0M is the customer's.
- **SHAP identifies predicted risk drivers, not root cause.** RCA is retrospective, conducted under
  a nonconformance investigation or CAPA (21 CFR 820.100). The app keeps these separate.
- **The agent recommends; a named human dispositions.** It never releases, holds, or rejects a lot.
- Every KPI carries unit, period, comparison, and source.
- Genie answers show generated SQL, execution identity, and an "AI-generated — verify" note.

### Agent guardrails, demonstrable live

Two queued lots exist purely to prove the guardrails on stage:

1. **Missing CoA moisture** → the agent refuses to score rather than impute.
2. **Resin out of specification** → escalates to material review and **change control** instead of
   proposing a parameter workaround, and flags that the prediction would be an extrapolation.

---

## Terminology

`PLAN.md` §1 documents five corrections to the initial framing — the load-bearing one being that a
forward-looking prediction is a **predicted risk driver**, not a root cause. Lots (not batches) are
the grain, matching both 21 CFR 820 and the customer's existing feature table.

**Two open questions** for Eugene / LTTS, flagged rather than guessed:

1. What unit is incoming resin viscosity measured in? We assume **intrinsic viscosity (dL/g)**, the
   standard for absorbable suture polymers. Melt viscosity would change the axis.
2. What is the **"automated blast"** operation? Named in the call, undefined; present in the fixtures
   as an opaque station rather than an invented definition.

---

## Phase 2

Planned in `PLAN.md` §5, following `dbrks-hire-right-agent` (same workspace, same catalog, DAB, one
notebook per step, one `deploy.sh`). Target: `bldemos.digital_thread`.

Two things to note before starting:

- **`databricks auth login --profile DEFAULT` is required** — the token is expired, so the existing
  contents of `bldemos.digital_thread` are unverified. This plan assumes a greenfield schema.
- **Model Serving is a new cost line item.** Bobby correctly concluded on the Aug 5 call that serving
  wasn't needed, because nothing was doing inference. A pre-run risk assessment *is* inference, so
  the estimate needs it — exactly the "then model inferencing may come" case Subu raised.
