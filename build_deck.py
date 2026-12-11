
cat  <<'PY'
"""Build deck/index.html from the app's content, so the slides always match the sales play page.

Reads app/content/site.yaml (the so-what intro) and app/content/pillars/digital-thread.yaml (the five
sections). One slide per section, plus a cover. The architecture diagram is defined here; the app shows
a PNG of it (deck/pptx/export.sh renders both the PPTX and that PNG).

Usage: python3 tools/build_deck.py            (writes deck/index.html)
"""
import html
import re
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CONTENT = ROOT / "app" / "content"
OUT = ROOT / "deck" / "index.html"

site = yaml.safe_load((CONTENT / "site.yaml").read_text())
play = yaml.safe_load((CONTENT / "pillars" / f"{site['default_tab']}.yaml").read_text())
e = lambda s: html.escape(str(s or ""), quote=True)

SECTIONS = ["Business Problem &amp; Solution", "Use cases", "Architecture", "Demo", "Artifacts"]
COLORS = {"blue": "var(--sky)", "amber": "var(--genie)", "green": "var(--base)"}


def img(path):
    """App image paths (/static/img/x.png) map to the deck's img/ folder."""
    return "img/" + Path(path).name


def tabs(on):
    cells = "".join(f'<a class="tab{" on" if k == on else ""}" href="#s{k + 1}"><i>{k}</i>{name}</a>' for k, name in enumerate(SECTIONS, 1))
    return f'<div class="tabs"><div class="hd">What’s in this sales play</div><div class="tabrow">{cells}</div></div>'


def slide(on, title, body, notes, foot):
    n = on + 1
    return f'''<section class="slide tabbed" data-notes="{e(notes)}">
  {tabs(on)}
  <div class="sec"><span class="num">{on}</span><h2>{title}</h2></div>
{body}
  <div class="foot"><span>{e(foot)}</span><span>{n:02d}</span></div>
</section>
'''


out = []

# ── Cover: the so-what at the top of the page ────────────────────────────────
intro = site["intro"]
points = "".join(f'<div class="ag" style="--c:{c}"><h3>{e(p["title"])}</h3><p>{e(p["text"])}</p></div>'
                 for p, c in zip(intro["points"], ["var(--lava)", "var(--sky)", "var(--base)"]))
out.append(f'''<section class="slide cover" data-notes="{e("This is the sales play for the digital thread. " + intro["subhead"] + " It has five parts: the business problem and solution, the use cases, the architecture, the demo and the artifacts.")}">
  <div class="eyebrow"><b>Sales play</b> · {e(play["label"])}</div>
  <div style="display:flex;flex-direction:column;gap:26px;max-width:1300px">
    <h1>{e(intro["headline"])}</h1>
    <p class="lede">{e(intro["subhead"])}</p>
  </div>
  <div class="coverpts">
    <div class="agendarow three">{points}</div>
    <p class="pitchto">Pitch to: <b>{e(play["buyer"])}</b></p>
  </div>
</section>
''')

# ── 1 · Business Problem & Solution ──────────────────────────────────────────
pitch = play["pitch"]
items = lambda xs: "".join(f'<div class="pi"><i>{i}</i><b>{e(x["title"])}</b><span>{e(x["text"])}</span></div>' for i, x in enumerate(xs, 1))
out.append(slide(1, "Business Problem &amp; Solution", f'''  <div class="pst"><b>{e(pitch["headline"])}</b></div>
  <div class="ps grow">
    <div class="psc"><div class="lbl">The problem</div>{items(pitch["problem"])}</div>
    <div class="psarrow">→</div>
    <div class="psc sol"><div class="lbl">The Databricks solution</div>{items(pitch["solution"])}</div>
  </div>''',
    "Problems are found late, or missed, because each stage keeps its own data. Unity Catalog holds the thread together, so data and agents are governed in the same plane. Agents watch the thread and draft the fix, and a person approves it. Every agent step is traced, and lineage links every table.",
    "Source: NIST AMS 300-12 (2024) defines the digital thread as one integrated flow across the product life cycle"))

# ── 2 · Use cases: outcome map on top, mapped use cases below ────────────────
om = play["outcome_map"]
outcomes = {x["id"]: x for c in om["pillars"] for x in c["items"] if x.get("id")}
def om_item(x):
    if x.get("id"):
        return f'<div class="om2 on" style="--c:{COLORS[x["color"]]}"><i></i>{e(x["name"])}</div>'
    return f'<div class="om2">{e(x["name"])}</div>'
cols = "".join(f'<div><h3>{e(c["title"])}</h3>{"".join(om_item(x) for x in c["items"])}</div>' for c in om["pillars"])
def uc(u):
    o = outcomes[u["outcome"]]
    return (f'<div class="uc5" style="--c:{COLORS[o["color"]]}"><span class="opill"><i></i>{e(o["short"])}</span>'
            f'<h3>{e(u["title"])}</h3><p>{e(u["text"])}</p><div class="res"><span>Result</span>{e(u["result"])}</div></div>')
out.append(slide(2, e(om["title"]), f'''  <div class="omap2">
    <div class="ohd"><span class="ls">{e(om["label"])}</span><span class="leg">{e(om["legend"])}</span></div>
    <div class="ocols2">{cols}</div>
  </div>
  <div class="uc5row grow">{"".join(uc(u) for u in play["use_cases"])}</div>''',
    "The outcome map lists the business outcomes Life Sciences leaders fund. The digital thread delivers the three in color. Below are the use cases; each pill shows the outcome it delivers. Recall containment and lot quality hold are the two we show in the demo.",
    "Data Intelligence Outcome Maps · Life Sciences"))

# ── 3 · Architecture: the data flow (the app shows a PNG of this slide) ──────
arch = play["architecture"]
PY


cat /tmp/deckwork/arch_body.txt

cat  <<'PY'
out.append(slide(3, e(arch["title"]), f'''  <p class="archcap">{e(arch["caption"])}</p>
{arch_body}''',
    "Here is the whole build. Sources land through Lakeflow into Unity Catalog, which holds one governed thread: the ontology, the metrics, the tables and lineage. Two agents on Model Serving call governed tools, remember past decisions, and every run is traced. People approve the fix in the app.",
    "Sources → Unity Catalog → agents via Unity AI Gateway → people approve → agents remember the decision"))

# ── 4 · Demo ─────────────────────────────────────────────────────────────────
demo = play["demo"]
v, app = demo["videos"][0], demo["app"]
out.append(slide(4, "Demo", f'''  <div class="vplay grow">
    <a class="vthumb" href="{e(v["url"])}" target="_blank" rel="noopener"><img src="{img(v["thumbnail"])}" alt="{e(v["title"])}"><span class="pbtn" aria-hidden="true"></span><span class="cap">Play the demo video ↗<span>{e(v.get("length"))}</span></span></a>
    <a class="livetile" href="{e(app["url"])}" target="_blank" rel="noopener"><span class="k">Live demo</span><b>{e(app["label"])} ↗</b><p>{e(app.get("blurb"))}</p><span class="u">Databricks App</span></a>
  </div>''',
    "Play the video, or run the live demo. The app has a guided walkthrough, so you can follow the talk track step by step.",
    v.get("blurb", "") + " Demo data is synthetic."))

# ── 5 · Artifacts ────────────────────────────────────────────────────────────
COLS = ["var(--sky)", "var(--base)", "var(--genie)"]
def art(a, i):
    tag = "a" if a.get("url") else "div"
    href = f' href="{e(a["url"])}" target="_blank" rel="noopener"' if a.get("url") else ""
    detail = a.get("detail") or ("" if a.get("url") else "Link coming soon")
    pic = f'<img src="{img(a["image"])}" alt="">' if a.get("image") else ""
    return (f'<{tag} class="art{" brief2" if pic else ""}" style="--c:{COLS[i % 3]}"{href}><span class="an">{i + 1}</span>'
            f'<span class="k">{e(a["kind"])}</span><b>{e(a["title"])}{" ↗" if a.get("url") else ""}</b><p>{e(a["blurb"])}</p>{pic}'
            f'{f"<span class=u>{e(detail)}</span>" if detail else ""}</{tag}>')
out.append(slide(5, "Artifacts", f'''  <div class="arts three grow">{"".join(art(a, i) for i, a in enumerate(play["artifacts"]))}</div>
  <div class="ask"><b>The ask</b><span>{e(play["ask"])}</span></div>''',
    "Send these after the meeting: the git repo has everything needed to deploy the demo, the solution brief is one page the buyer can share, and the deck is this same story as slides. Close with the ask: pick one product line, and we build the thread on their data.",
    "Repo · solution brief · slides"))

# ── Assemble: the template's styles and slide engine, with these slides ──────
src = (HERE / "source-slides.html").read_text().replace("  let i=0;\n", "  let i=-1;\n")
css = (HERE / "css.txt").read_text() + (HERE / "css2.txt").read_text() + (HERE / "css3.txt").read_text()
src = re.sub(r'(<div id="viewport"><div id="stage">\n).*?(\n</div></div>\n\n<div id="notes")', lambda m: m.group(1) + "\n".join(out) + m.group(2), src, flags=re.S)
src = src.replace("</style>", css + "</style>", 1)
OUT.write_text(src)
print(OUT, src.count('<section class="slide'), "slides")
PY

