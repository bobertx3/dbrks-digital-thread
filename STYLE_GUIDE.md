# Threadafix Agent — Style Guide

Derived from the five ORBIT 2.0 screenshots in `inputs/`. ORBIT 2.0 is the reference
implementation; Threadafix Agent is the same design system applied to a different domain.

> **Rule:** in AppKit, express these as `colorPalette` + semantic tokens. Do **not** hardcode
> hex in components. The hex values below define the token set, not the usage.

---

## 1. Core identity

| Token | Value | Use |
|---|---|---|
| `accent` / brand red | `#C8322B` | active nav, links, emphasis numerals, primary outline pills |
| `accent-tint` | `#FCEFEE` | active nav background, emphasis KPI fill |
| `accent-border` | `#F2D2D0` | emphasis KPI border |
| `good` (green) | `#137C55` | healthy metric, "serving" status, progress fill |
| `info` (blue) | `#2F55C8` | neutral-informational counts |
| `warn` (amber) | `#B4690E` | open issues, callout border/tint (`#FDF6EC` fill) |
| `bad` (red) | same as accent | failures, overdue, breach |
| `ink` | `#111318` | headings, primary numerals |
| `ink-muted` | `#6B7280` | subtitles, captions, small-caps labels |
| `surface` | `#FFFFFF` | cards, top bar, sidebar |
| `surface-sunken` | `#F6F7F8` | large card wells (e.g. narrative block, chart panels) |
| `border` | `#E5E7EB` | 1px card and tile borders |

Two-family accent convention (used in the Architecture modal): **green = data & pipeline path**,
**red = governance, MDM & agentic serving**. Carry this forward: green for the digital-thread /
ingest / model path, red for governance + agent surfaces.

### Type
- UI sans throughout (system / Inter-like). Headings **semibold**, never all-caps.
- Page title: ~30px semibold `ink`; immediately below, a one-line ~15px `ink-muted` subtitle.
- Section/card title: ~17px semibold; card subtitle ~13.5px `ink-muted`.
- Small-caps labels (KPI tiles, chart axis groups): ~11px, `letter-spacing: .06em`, uppercase, `ink-muted`.
- **Monospace for every identifier**: `bldemos.digital_thread`, `bronze → silver → gold`,
  `feature_lot_wide`, `<100ms`. This is a signature move — provenance is always shown in mono.
- Radii: tiles/cards `10–12px`, modals `16px`, pills fully rounded.

---

## 2. Layout shell

```
┌────────────┬────────────────────────────────────────────────────────────┐
│  LOGO      │  bldemos. digital_thread   [Architecture] [Data & AI Stack]│
│  2.0       │                            (● Genie live) [Persona ▾] [◐] │
├────────────┼────────────────────────────────────────────────────────────┤
│ nav group  │  Page Title                                  [mono badge]  │
│  · item    │  One-line gray subtitle                                    │
│  · item    │  ┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐                 │
│ NAV GROUP  │  │ KPI  ││ KPI  ││ KPI  ││ KPI  ││ KPI  │  ← 5-up row     │
│  · item    │  └──────┘└──────┘└──────┘└──────┘└──────┘                 │
└────────────┴────────────────────────────────────────────────────────────┘
```

**Sidebar** (~340px at 2582px wide ≈ 260px CSS): white, own scrollbar.
- Logo block: rounded-square icon, `accent-tint` fill + `accent` glyph, 1px `accent-border`.
  Beside it: product name semibold `ink` with version numeral in `accent`; two-line ~11px
  `ink-muted` descriptor underneath.
- Nav groups: small-caps `ink-muted` label, generous space above, then items.
- Item: 20px outline icon + 15px label, `ink-muted`.
- **Active item**: `accent-tint` pill background, `accent` text **and** icon, 3px `accent`
  left-edge bar bleeding to the sidebar edge.

**Top bar**: 1px bottom border.
- Left: database icon + `catalog.` in mono `ink-muted`, then `schema` in mono **semibold** `ink`.
- Right: pill cluster, ~34px tall, 1px border, 13.5px label + 16px leading icon.
  - Primary modal trigger (`Architecture`): `accent` border + `accent` text.
  - Secondary modal trigger (`Data & AI Stack`): `border` + `ink`.
  - Live status: `good` border + `good` text + 6px `good` dot.
  - Persona switcher: bordered pill with caret — changes page framing/copy.
  - Dark-mode toggle: square icon button.

**Page header**: title + subtitle left; right-aligned small **mono** badge naming the data
source or view mode (`bldemos.feature_lot_wide`, `board view`, `cached · lakebase`).

---

## 3. Components

### KPI tile (5-up row, wraps)
1px `border`, white, `10px` radius, ~24px padding.
- Small-caps `ink-muted` label (optional 14px leading icon).
- Numeral ~40px semibold, **semantically colored**: `ink` neutral · `good` healthy ·
  `info` informational · `warn` needs attention · `bad` breach.
- ~13px `ink-muted` caption giving denominator, scope, or delta.

**Emphasis variant** (executive/ROI rows only): `accent-tint` fill, `accent-border` border,
all-`accent` numerals. Use for exactly one row per app — the money row.

### Card / panel
`surface-sunken` or white + `border`, `12px` radius. Semibold title, `ink-muted` subtitle,
optional right-aligned mono badge or `good` delta chip (`↓ $2.0M/yr projected`).

### Segmented toggle
Small-caps `ink-muted` label above; pill group with 1px `border`. Active segment = white fill,
`accent` text, `accent` border. Inactive = transparent, `ink`. Used for chart mode switches
(`Network flow | Semantic`, `Network | Sankey | Multi-Tier`).

### "Needs you today" action list
Card with title + `ink-muted` subtitle left, count chip (`accent` text on `accent-tint`) right.
Each row: bordered white tile with a 40px rounded icon chip (pale semantic tint + matching
glyph), semibold one-line title, 2-line `ink-muted` body with **concrete numbers and
timestamps**, and a closing `accent` link + `→`.

### Detail rail (right column)
Entity name semibold + status chip. 2×2 label/value grid: small-caps `ink-muted` label above
semantically-colored value. Thin `good` progress bar for readiness. Then a **callout box**:
`warn` 1px border on `#FDF6EC`, with jargon **glossed inline** — the term underlined, then
`— the plain-English meaning` in italic. Footer: full-width `accent`-outline CTA button + `→`.

> **Jargon glossing is a signature move.** ORBIT does it for `MRD`. Threadafix Agent must do it
> for `barbing`, `loop weld`, `viscosity (cP)`, `SHAP`, `z-score`. A CIO should never hit an
> unexplained term.

### Charts
- Line/area: single `accent` stroke over `accent-tint` fill; `$`-abbreviated y-axis
  (`$600K`, `$450K`); dashed vertical marker for the intervention point.
- Sankey: pastel translucent flows, saturated node bars per tier (`accent` sources,
  `info` mid, `#7C6BD6` semantic, `#D6699B` outputs); small-caps tier headers above.
- Heatmap: single-hue sequential ramp for magnitude; diverging only for signed values (SHAP).
- Bar: horizontal for feature importance, `accent` for the top-2, `ink-muted` for the tail.
- Scatter/z-score: color by category (automatic vs manual), dashed mean line + dashed 2σ band.

### Modal (the "explainer" pattern — two of these)
Nearly full-viewport white, `16px` radius, dimmed backdrop with the underlying page visible.
- Header: bold title + `ink-muted` tagline on the same line, close `×` top-right.
- Sub-header: *italic* arrow path summarizing the flow —
  `Source → agentic mapping → SDP medallion → governed semantics → Lakebase serving → Control Tower + Genie`.
- Body: numbered step cards (badge top-right), 4-up grid, connected by 1px rails.
  Card = tinted icon chip + semibold title + 3-line `ink-muted` explanation + **mono footer**
  naming the concrete artifact (`orbit.mdm_ontology`, `bronze → silver → gold`, `you are here`).
  Two color families per the green/red convention above.
- Legend row: `● Data & pipeline path`  `● MDM, governance & agentic serving`; right side
  *italic* interaction hint (`Hover a step to isolate it · click a numbered step`).
- **Footer disclaimer, always**: left = *`Demo data — synthetic. No real patient data, PII or
  PHI. Every capability shown maps to a shipping Databricks feature.`* · right = client name.
- Second modal ("Data & AI Stack") is a layer-stack: one row per platform layer with the layer
  name left and product tiles right. **Outlined tiles = exercised by this demo**; gray tiles =
  context. One layer gets a full `accent-tint` band (ORBIT highlights *Unified Governance*).
  Closes with three `surface-sunken` cards: *What this removes* / *What stays the same* /
  *What is swappable*.

---

## 4. Voice

- **Message-in-title.** Titles state the finding, not the chart type: "Two features drive 61% of
  failures," not "SHAP importance."
- Numbers always carry **unit + period + comparison + provenance**. Never a bare figure.
- Deltas as transitions: `$94.2K → $58.4K`, `42 → 6`, `6–8 weeks → under an hour`.
- Plain English over jargon; where jargon is unavoidable, gloss it inline.
- Honest framing: label projections as projections; keep the synthetic-data disclaimer visible.

---

## 5. Required states (non-negotiable)

Loading → `Skeleton`. Empty → `Empty` + next action. Error → inline message, never a blank
panel. Stale/partial → render what exists + a freshness note. Every KPI carries a
freshness/source badge. Genie answers carry generated SQL, streaming status, an identity badge,
and an "AI-generated — verify" note.
