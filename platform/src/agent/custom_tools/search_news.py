"""search_news — MOCK. Hard-coded freight and supplier news so the demo is repeatable.

Production would call a news search API. Times are relative ("Today", "2 days ago").
"""
import json

from langchain_core.tools import tool

_ARTICLES = [
    {"keys": ["freight", "ocean", "shipping", "red sea", "suez", "hormuz", "asia", "penang", "cape", "africa", "vessel", "port"],
     "source": "Freight news", "time": "Today, 07:10 ET",
     "headline": "Carriers reroute Asia–U.S. sailings around the Cape of Good Hope",
     "snippet": "The Red Sea and Strait of Hormuz are being avoided; Suez transits are running about 39% below normal. "
                "Adds 7 to 15 days. Penang → U.S. now takes about 36 days."},
    {"keys": ["air", "air freight", "brazil", "campinas", "latin america", "capacity"],
     "source": "Air cargo weekly", "time": "Yesterday",
     "headline": "Air cargo from South America running normally",
     "snippet": "No chokepoints on São Paulo/Campinas → U.S. lanes; 2-day door-to-door for small parts."},
    {"keys": ["voltaro", "vx-40", "motor", "recall", "servo"],
     "source": "Supplier notice", "time": "Today, 06:30 ET",
     "headline": "Voltaro Motion recalls VX-40 servo motor Lot-552",
     "snippet": "Winding insulation defect can stall the motor under load. Replace affected motors before next use. "
                "Other VX-40 lots are not affected."},
    {"keys": ["storm", "puerto rico", "san lorenzo", "hurricane", "tropical", "humidity", "power"],
     "source": "Caribbean news", "time": "2 days ago",
     "headline": "Tropical storm brings flooding rain and power cuts to eastern Puerto Rico",
     "snippet": "Brief power interruptions across San Lorenzo and Caguas; humidity above 90% for most of the day."},
    {"keys": ["resin", "pdo", "kestrel", "polymer"],
     "source": "Supplier notice", "time": "3 days ago",
     "headline": "Kestrel Polymers ships PDO resin Lot-318 on schedule",
     "snippet": "Certificate of Analysis: intrinsic viscosity 1.61 dL/g (spec 1.52–1.68)."},
]


@tool("search_news")
def search_news(query: str) -> str:
    """Searches recent news (freight and logistics, supplier notices, regional events) for the query.
    Returns up to 3 articles, most relevant first, with source, relative time, headline and snippet.
    Args:
      query: What to look for, e.g. "ocean freight Asia US delays" or "Voltaro VX-40 recall".
    """
    q = (query or "").lower()
    scored = sorted(((sum(k in q for k in a["keys"]), a) for a in _ARTICLES), key=lambda x: -x[0])
    hits = [{k: v for k, v in a.items() if k != "keys"} for s, a in scored if s > 0][:3]
    return json.dumps({"query": query, "articles": hits, "source": "mock news feed (demo)"})
