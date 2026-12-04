"""Thirty years of inspections for every U.S. highway bridge → data/site/nbi/hist/<ST>.json (the condition chart on records).

  python tools/nbi_history.py     (downloads FHWA's delimited NBI files for every other year 1996-2024, cached in
                                   data/nbi_hist/.cache; the 2025 ratings come from data/site/nbi/<ST>.json)

For each bridge and year it keeps one character: the lowest of the deck, superstructure, substructure and culvert ratings
(0-9, the number the overall good/fair/poor condition comes from), or "." when the bridge was not in that year's file or had
no rating. Output: {"years": [1996, ..., 2025], "h": {"<site id>": "7777766655544.44"}}. Bridges are matched by structure
number with leading zeros dropped, the way tools/nbi.py shortens them.
"""
import concurrent.futures as cf, csv, io, json, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nbi import FIPS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "data", "nbi_hist", ".cache")
OUT = os.path.join(ROOT, "data", "site", "nbi", "hist")
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
YEARS = list(range(1996, 2025, 2))
STATES = sorted(set(FIPS.values()))
csv.field_size_limit(10 ** 7)


def fetch(year, st):
    yy = str(year)[2:]
    path = os.path.join(CACHE, str(year), st + yy + ".txt")
    if os.path.exists(path) and os.path.getsize(path) > 0: return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    url = "https://www.fhwa.dot.gov/bridge/nbi/%d/delimited/%s%s.txt" % (year, st, yy)
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300) as r: data = r.read()
            open(path, "wb").write(data); return path
        except urllib.error.HTTPError as e:
            if e.code == 404: open(path, "wb").close(); return path   # empty marker: that state has no file that year
            time.sleep(5 * (i + 1))
        except Exception:
            time.sleep(5 * (i + 1))
    return None


def low(vals):
    d = [int(v) for v in vals if v.strip().isdigit()]
    return str(min(d)) if d else "."


def parse(path):
    """structure number (leading zeros dropped) → lowest rating, for one state and year"""
    out = {}
    if not path or not os.path.getsize(path): return out
    text = open(path, "rb").read().decode("latin-1")
    rd = csv.reader(io.StringIO(text), quotechar="'")
    head = next(rd, None)
    if not head: return out
    ix = {h.strip(): i for i, h in enumerate(head)}
    try: s, a, b, c, d = (ix["STRUCTURE_NUMBER_008"], ix["DECK_COND_058"], ix["SUPERSTRUCTURE_COND_059"], ix["SUBSTRUCTURE_COND_060"], ix["CULVERT_COND_062"])
    except KeyError: return out
    for r in rd:
        if len(r) <= max(s, a, b, c, d): continue
        key = r[s].strip().strip("'").strip().lstrip("0") or "0"
        out[key] = low([r[a], r[b], r[c], r[d]])
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = [(y, st) for y in YEARS for st in STATES]
    done = 0
    with cf.ThreadPoolExecutor(6) as ex:
        for f in cf.as_completed([ex.submit(fetch, y, st) for y, st in jobs]):
            done += 1
            if done % 50 == 0: print("downloaded", done, "/", len(jobs), file=sys.stderr, flush=True)
    for st in STATES:
        p = os.path.join(ROOT, "data", "site", "nbi", st + ".json")
        if not os.path.exists(p): continue
        cur = json.load(open(p, encoding="utf-8"))["rows"]
        years = {y: parse(os.path.join(CACHE, str(y), st + str(y)[2:] + ".txt")) for y in YEARS}
        h = {}
        for r in cur:
            key = r[0].lstrip("0") or "0"
            s = "".join(years[y].get(key, ".") for y in YEARS) + low([r[21] or "", r[22] or "", r[23] or "", r[24] or ""])
            if s.strip(".") and len(s.replace(".", "")) >= 2: h[r[0]] = s
        json.dump({"years": YEARS + [2025], "h": h}, open(os.path.join(OUT, st + ".json"), "w", encoding="utf-8"), separators=(",", ":"))
        print(st, len(cur), "bridges,", len(h), "with history", file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
