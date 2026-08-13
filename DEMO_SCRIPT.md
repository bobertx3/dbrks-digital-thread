# Threadafix Agent — 5-minute CIO demo script

**Audience:** Jeff Schrauer, CIO · J&J MedTech
**Run:** `cd app && npm run dev` → http://localhost:5273/
**Opens on:** Executive Summary, light mode, persona *Plant Quality Lead*

> The single sentence he should leave with:
> **"Two features are causing most Threadafix failures, half the $4M is preventable, and the fix
> costs nothing in capital."**

---

## Before you start

- Light mode. Window ≥ 1600px wide.
- Land on Executive Summary. Don't pre-click anything else — the reveal is the argument.
- If asked "is this real data?" — *synthetic, and the footer says so on every modal.* The
  **finding** is real: it came out of the Aug 5 call with Eugene's team.

---

## Beat 1 · The money — 60s

**Executive Summary**

> "Threadafix scrap runs **$4 million a year**. The assumption has always been equipment — the
> barbing and loop-weld stations fail, so buy better stations. Every proposed fix was capital.
>
> The root-cause analysis says something different. **Two features** carry 63% of the model's
> explanatory power, and the stronger one isn't a machine at all — it's **incoming resin
> viscosity**, which we already measure on every Certificate of Analysis and then accept against a
> window that's too wide."

Point at the waterfall.

> "Two fixes. Narrow the incoming window, cap dwell time at the weld station. Net of overlap that's
> **$1.9M of the $4M** — and **zero capital**. It's a specification change and a scheduling rule."

**If he pushes on the number:** hover any column — each carries its own basis. It's a simulation
over 536 historical lots, not a round number someone picked.

---

## Beat 2 · The finding — 100s  ← *the heart of the demo*

Click **Root Cause Explorer**. Stay on **step 1**.

> "This is what the plant looked at for five years. Viscosity against total failures. Correlation of
> **zero**. It ranked 31st of 47 features and got dropped — correctly, on that evidence."

Click **step 2**. Pause. Let him look.

> "Same lots. Same variable. Split by failure mode.
>
> Low viscosity — the resin is too soft — **barbing** tears instead of cutting. High viscosity — too
> stiff — the **loop weld** doesn't fuse. Two failure modes, opposite directions, one variable.
>
> They cross right in the middle of the acceptance window. And when you add them together you get
> that pale red U — whose straight-line fit is the flat dashed line. **The two effects cancel.**
> That's why five years of correlation heatmaps saw nothing."

Click **step 3**.

> "Narrow the incoming window to the bottom of the U. Nonconformance goes from **10.7% to 5.5%**."

**The line that matters here:**
> "No dashboard would ever have found this. It needs per-failure-mode models and SHAP. That's the
> difference between a data platform and an AI platform — and your digital thread team is the first
> group here using it that way."

---

## Beat 3 · The agent acts — 90s

Click **Line Readiness**.

> "That's the retrospective analysis. Here's the forward-looking half — the same insight applied to
> lots that haven't run yet."

Click the top lot (**SFX-41200**, 23.3%).

Let the process twin land first.

> "This is where it happens. The resin is accepted at **station 1**. The failure shows up at station
> **4 or 5**. That distance — weeks, and a different department — is why a station-by-station review
> never found it. One number set at receiving decides what happens at the weld."

Now let the tool calls stream. Don't narrate every one.

> "Seven tools, fixed order, every call logged. It pulls the lot's features, checks the incoming
> CoA, scores it, attributes the risk, finds comparable historical lots."

When the recommendation lands:

> "**23.3% predicted risk of a loop-weld failure.** Both top drivers are adverse. Three of the five
> nearest historical lots failed the same way — and the two that came through clean both ran dwell
> at or under 45 minutes.
>
> So: cut dwell from 58 to 43 minutes. **Inside the validated range**, so no change control needed.
> Risk drops to 15%.
>
> And then it stops. It routes to a named process engineer. **The agent recommends; a human
> dispositions.** In a regulated plant that distinction is the whole ballgame."

**If you have 20 seconds spare**, click the **Blocked** lot:

> "This one's missing a moisture value on the CoA. The agent refuses to score it rather than impute
> a number that would look authoritative and be wrong."

---

## Beat 4 · Anyone can ask — 45s

Click **Ask Threadafix**, then the first seeded question.

> "The analysis is only worth something if the process engineers can use it. Plain English, over the
> governed tables — and it shows you the SQL it wrote, so it's checkable. Runs as the signed-in
> user, so Unity Catalog permissions still apply."

> "Genie is for open-ended exploration. The agent is a fixed, auditable workflow. You don't want
> free-form natural language deciding a preventive action on a medical device line — that's why
> both exist."

---

## Close — 25s

Click **Architecture** in the top bar.

> "Everything here is a shipping Databricks feature. The piece that matters is **step 4** — one
> wide, lot-level feature table. The finding required joining a supplier CoA attribute to a failure
> recorded weeks later at a specific station. No single system holds both.
>
> That's the digital thread. And it's why the next use case doesn't start from scratch — same table,
> same playbook, next product family."

**Stop there.**

---

## Likely questions

| He asks | You say |
|---|---|
| "Is the $1.9M real?" | Modeled, over 536 historical lots, and labeled as a projection everywhere. The $4M is your number. Confirming the actual failure-mode split would let us rebuild this on plant figures. |
| "Why hasn't my team found this?" | Nothing was done wrong. Correlation genuinely can't see a symmetric U-shape — the tooling had to change, not the people. |
| "Does the agent make decisions?" | No. It recommends inside the validated range and routes to a named human. Everything is written to an audit table. RCA stays a retrospective CAPA activity. |
| "What about PTC / Siemens?" | They stay sources. Governing the thread one layer down avoids locking the whole program into a single PLM vendor. |
| "How long did this take?" | The analysis is weeks, not years, once the wide table exists. Building that table is the actual investment — and it's already built. |
| "What's next?" | Same playbook, next product family. Eugene's team already has a use-case backlog. |

---

## Notes for the presenter

- **Don't skip step 1 of the reveal.** The flat line is what makes step 2 land. Showing step 2 cold
  loses the whole argument.
- **Don't read the tool cards aloud.** They're evidence, not narration. Let them scroll.
- Two things are **unconfirmed** and worth not over-claiming: the viscosity unit (we assume
  intrinsic viscosity in dL/g) and what the *automated blast* station actually does. Both are open
  questions for Eugene's team, listed in `PLAN.md` §7.
- All figures are regenerated and self-checked by `scripts/generate_mock.py` — it fails the build if
  the narrative claims stop matching the data.
