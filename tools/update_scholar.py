#!/usr/bin/env python3
"""Refresh Dr. Navneet Kumar's Google Scholar numbers into scholar.json.

The website reads scholar.json on load and uses it to update every citation
figure (totals, h-index, i10-index, the per-year chart and per-paper counts).
assets/js/data.js still holds the publication list and acts as the fallback.

Runs daily from .github/workflows/update-scholar.yml, or by hand:
    python3 tools/update_scholar.py

Google Scholar usually blocks GitHub's servers. If the SERPAPI_KEY repository
secret is set (free key from https://serpapi.com), the script falls back to
SerpApi's Google Scholar Author API. If every source fails, scholar.json is
left untouched so the site keeps the last good numbers. Standard library only.
"""
import html, json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

SCHOLAR_ID = "1Ws3KygAAAAJ"
OUT = Path(__file__).resolve().parent.parent / "scholar.json"
URL = "https://scholar.google.com/citations?user={id}&hl=en&cstart={start}&pagesize=100"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
}
# Items Google Scholar wrongly attaches to this profile (another N. Kumar's work)
EXCLUDE = re.compile(r"buffalo|villin", re.I)


def warn(msg):
    print(f"::warning::{msg}")


def text(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def fetch(start):
    req = urllib.request.Request(URL.format(id=SCHOLAR_ID, start=start), headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def parse_stats(page):
    table = re.search(r'<table id="gsc_rsb_st">(.*?)</table>', page, re.S)
    if not table:
        return None
    rows = re.findall(r'<td class="gsc_rsb_sc1">(.*?)</td>\s*<td class="gsc_rsb_std">(\d*)</td>\s*<td class="gsc_rsb_std">(\d*)</td>',
                      table.group(1), re.S)
    stats = {text(l).lower().replace("-", "_"): {"all": int(a or 0), "recent": int(r or 0)} for l, a, r in rows}
    return stats if {"citations", "h_index", "i10_index"} <= stats.keys() else None


def parse_history(page):
    years = [int(y) for y in re.findall(r'<span class="gsc_g_t"[^>]*>(\d{4})</span>', page)]
    counts = [int(c) for c in re.findall(r'<span class="gsc_g_al">(\d+)</span>', page)]
    return [{"year": y, "citations": c} for y, c in zip(years, counts)] if len(years) == len(counts) else []


def parse_papers(page):
    out = []
    for row in re.findall(r'<tr class="gsc_a_tr">(.*?)</tr>', page, re.S):
        t = re.search(r'class="gsc_a_at">(.*?)</a>', row, re.S)
        c = re.search(r'class="gsc_a_ac gs_ibl">(.*?)</a>', row, re.S)
        y = re.search(r'class="gsc_a_h[^"]*">(\d{4})?</span>', row)
        if t:
            cs = text(c.group(1)) if c else ""
            out.append({"title": text(t.group(1)), "citations": int(cs) if cs.isdigit() else 0,
                        "year": int(y.group(1)) if y and y.group(1) else None})
    return out


def from_scholar():
    first = fetch(0)
    stats = parse_stats(first)
    if not stats:
        raise RuntimeError("metrics table missing (blocked or layout changed)")
    papers, start = parse_papers(first), 100
    while len(papers) == start:
        time.sleep(3)
        more = parse_papers(fetch(start))
        if not more:
            break
        papers += more
        start += 100
    return stats, parse_history(first), papers


def from_serpapi(key):
    def get(start):
        q = urllib.parse.urlencode({"engine": "google_scholar_author", "author_id": SCHOLAR_ID,
                                    "hl": "en", "num": 100, "start": start, "api_key": key})
        with urllib.request.urlopen("https://serpapi.com/search.json?" + q, timeout=60) as r:
            return json.load(r)
    first = get(0)
    if first.get("error"):
        raise RuntimeError(first["error"])
    stats = {}
    for row in first.get("cited_by", {}).get("table", []):
        for name, vals in row.items():
            since = next((k for k in vals if k.startswith("since_")), None)
            stats[name] = {"all": int(vals.get("all", 0)), "recent": int(vals.get(since, 0)) if since else 0}
    if not {"citations", "h_index", "i10_index"} <= stats.keys():
        raise RuntimeError("response had no metrics table")
    history = [{"year": int(g["year"]), "citations": int(g.get("citations", 0))}
               for g in first.get("cited_by", {}).get("graph", [])]

    def arts(p):
        return [{"title": a.get("title", "").strip(),
                 "citations": int((a.get("cited_by") or {}).get("value") or 0),
                 "year": int(a["year"]) if str(a.get("year", "")).isdigit() else None} for a in p.get("articles", [])]
    papers, page, start = arts(first), first, 100
    while page.get("serpapi_pagination", {}).get("next") and start < 1000:
        page = get(start)
        if not page.get("articles"):
            break
        papers += arts(page)
        start += 100
    return stats, history, papers


def main():
    try:
        stats, history, papers = from_scholar()
    except Exception as e:
        key = os.environ.get("SERPAPI_KEY", "").strip()
        if not key:
            warn(f"Could not read Google Scholar ({e}) and no SERPAPI_KEY secret is set; keeping previous scholar.json")
            return 0
        print(f"Google Scholar refused the request ({e}); using SerpApi instead.")
        try:
            stats, history, papers = from_serpapi(key)
        except Exception as e2:
            warn(f"SerpApi also failed ({e2}); keeping previous scholar.json")
            return 0

    papers = [p for p in papers if not EXCLUDE.search(p["title"])]
    data = {
        "source": f"https://scholar.google.com/citations?user={SCHOLAR_ID}",
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "citations": stats["citations"]["all"], "h_index": stats["h_index"]["all"], "i10_index": stats["i10_index"]["all"],
        "recent": {"label": "Since 2021", "citations": stats["citations"]["recent"],
                   "h_index": stats["h_index"]["recent"], "i10_index": stats["i10_index"]["recent"]},
        "history": history,
        "papers": sorted(papers, key=lambda p: -p["citations"]),
    }
    if OUT.exists():
        old = json.loads(OUT.read_text(encoding="utf-8"))
        if {k: v for k, v in old.items() if k != "updated"} == {k: v for k, v in data.items() if k != "updated"}:
            print("No change in Scholar metrics.")
            return 0
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated: {data['citations']} citations, h-index {data['h_index']}, i10 {data['i10_index']}, {len(papers)} papers")
    return 0


if __name__ == "__main__":
    sys.exit(main())
