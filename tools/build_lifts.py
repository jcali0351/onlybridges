"""The busiest drawbridges for "Is the drawbridge up?" (is-it-up.html, cms/roads.js): data/site/live/lifts.json.

  python tools/build_lifts.py

For every movable bridge in the National Bridge Inventory (design 15 vertical lift, 16 bascule, 17 swing), busiest first:
  - spans of the same bridge (same crossing, within 600 m) merged into one card, keeping the busiest span's id
  - the Coast Guard's operating rule (33 CFR Part 117, eCFR, data/cms/cfr117.xml): the section for the bridge's state and
    waterway, the paragraph that names the bridge (or the section's general rule), and the time windows in it when the draw
    need not open ("closures"), read from phrases like "Monday through Friday ... 7 a.m. to 9 a.m." (our reading, shown with
    the rule's own text)
  - live webcams within 600 m (data/site/live/webcams.json)
  - the owner's page where we know one, and the Coast Guard's Local Notices to Mariners for temporary changes
  - how often boats pass (data/cms/ais_lifts.json from tools/build_ais.py, if present)
Rows (objects): id, name, place, lat, lon, kind, year, adt, page, ids, tz, cfr {sec, url, water, text, closures, named}, cams, links, ais.
"""
import glob, html, json, math, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from build_bridge_pages import STATES, name  # noqa: E402

KIND = {15: "Lift bridge", 16: "Bascule (drawbridge)", 17: "Swing bridge"}
EAST, CENT = "America/New_York", "America/Chicago"
TZ = {**{s: EAST for s in "CT DE DC FL GA ME MD MA NH NJ NY NC PA RI SC VT VA WV OH KY".split()}, "MI": "America/Detroit", "IN": "America/Indiana/Indianapolis",
      **{s: CENT for s in "AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI".split()},
      "AZ": "America/Phoenix", "CO": "America/Denver", "ID": "America/Boise", "MT": "America/Denver", "NM": "America/Denver", "UT": "America/Denver", "WY": "America/Denver",
      "CA": "America/Los_Angeles", "NV": "America/Los_Angeles", "OR": "America/Los_Angeles", "WA": "America/Los_Angeles", "AK": "America/Anchorage", "HI": "Pacific/Honolulu",
      "PR": "America/Puerto_Rico", "VI": "America/St_Thomas"}
LNM = ["Coast Guard notices to mariners (temporary schedule changes)", "https://www.navcen.uscg.gov/local-notices-to-mariners"]
OWNERS = [(lambda st, place: st == "OR" and "Multnomah" in place, ["Multnomah County bridges (Portland)", "https://www.multco.us/bridges"]),
          (lambda st, place: st == "WA" and "King County" in place, ["Seattle Department of Transportation bridges", "https://www.seattle.gov/transportation/projects-and-programs/programs/bridges-stairs-and-other-structures/bridges"])]
STOP = {"river", "creek", "bay", "channel", "canal", "waterway", "harbor", "inlet", "sound", "the", "of", "and", "branch", "north", "south", "east", "west", "main", "intracoastal", "slough", "cut", "lake"}


def words(s):
    return [w for w in re.sub(r"[^a-z0-9 ]+", " ", str(s or "").lower()).split() if w]


# ------------------------------------------------------------------ the Coast Guard rules
def cfr():
    s = open(os.path.join(ROOT, "data", "cms", "cfr117.xml"), encoding="utf-8").read()
    secs = []
    for g in re.finditer(r'<DIV7[^>]*TYPE="SUBJGRP"[^>]*>\s*<HEAD>([^<]*)</HEAD>([\s\S]*?)</DIV7>', s):
        state = html.unescape(g.group(1)).strip()
        st = next((k for k, v in STATES.items() if v == state), None)
        for d in re.finditer(r'<DIV8 N="(117\.\d+)"[^>]*>\s*<HEAD>([^<]*)</HEAD>([\s\S]*?)</DIV8>', g.group(2)):
            head = html.unescape(d.group(2)).strip()
            water = re.sub(r"^§\s*117\.\d+\s*", "", head).rstrip(".").strip()
            paras = [re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", p))).strip() for p in re.findall(r"<P>([\s\S]*?)</P>", d.group(3))]
            secs.append({"st": st, "sec": d.group(1), "water": water, "paras": [p for p in paras if p]})
    return secs


def blocks(paras):
    """Top-level paragraphs (a), (b), … with their sub-paragraphs."""
    # only the next letter in sequence starts a new block: "(i)" after "(2)" is a sub-point, not paragraph (i)
    out, cur, nxt = [], [], "a"
    for p in paras:
        m = re.match(r"^\(([a-z])\)\s", p)
        if m and m.group(1) == nxt:
            if cur: out.append(cur)
            cur = []; nxt = chr(ord(nxt) + 1)
        cur.append(p)
    if cur: out.append(cur)
    return out


TIME = r"(\d{1,2})(?::(\d\d))?\s*(a\.m\.|p\.m\.)|(noon)|(12\s*midnight|midnight)"


def minutes(m, base):
    if m.group(base + 3): return 720
    if m.group(base + 4): return 1440
    h, mm, ap = int(m.group(base)), int(m.group(base + 1) or 0), m.group(base + 2)
    if ap == "p.m." and h != 12: h += 12
    if ap == "a.m." and h == 12: h = 0
    return h * 60 + mm


def closures(text):
    """No-opening windows read from the rule: [days, from, to] with days "wk" (Mon–Fri), "we" (Sat, Sun, holidays) or "all"."""
    # Times are read only from a clause that itself says the draw need not open (or is closed), or from the (i), (ii)
    # sub-points listed under a clause ending "except:". Rules tied to particular dates or events (races, a month) are skipped.
    out, inherit = [], False
    DATED = r"\b(of every year|each year|annual|annually|races?|regatta|parade|marathon|fireworks|(first|second|third|fourth|last) (saturday|sunday|monday|friday))\b"
    for sent in re.split(r"\s(?=\((?:\d+|[ivx]+|[a-z])\)\s)", text):   # the rule's own numbering, not full stops ("5 a.m.")
        low, s0 = sent.lower(), sent.strip()
        roman = bool(re.match(r"^\((?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\)", s0))
        own = bool(re.search(r"need not (?:be )?open|closed to navigation|shall remain closed", low))
        use = own or (roman and inherit)
        if not roman:
            inherit = bool(re.search(r"except:\s*$|except as follows:?\s*$|following times:?\s*$", low.strip())) and bool(re.search(r"open", low))
        if not use or re.search(DATED, low):
            continue
        days = "wk" if re.search(r"monday through friday|weekdays", low) else "we" if re.search(r"saturday|sunday|weekends", low) and "monday" not in low else "all"
        for m in re.finditer("(" + TIME + r")\s*(?:to|and|-|until)\s*(" + TIME + ")", sent):
            a, b = minutes(m, 2), minutes(m, 8)
            if a != b and [days, a, b] not in out:
                out.append([days, a, b])
    return out[:8]


def match_rule(secs, st, crosses, carries, anywhere=False):
    cw = [w for w in words(crosses) if w not in STOP and len(w) > 2]
    best = None
    for s in secs:
        if s["st"] != st and not anywhere: continue
        ww = [w for w in words(s["water"]) if w not in STOP and len(w) > 2]
        if not ww: continue
        hit = sum(1 for w in ww if any(c.startswith(w[:6]) or w.startswith(c[:6]) for c in cw if len(c) >= 4))
        if hit and (not best or hit > best[0]): best = (hit, s)
    if not best: return None
    s = best[1]
    keys = set(w for w in words(carries) if len(w) > 2 or w.isdigit()) - STOP - {"over", "rte", "route", "is", "us", "sr", "bridge"}
    bl = blocks(s["paras"])
    scored = sorted(((sum(1 for k in keys if re.search(r"\b" + re.escape(k) + r"\b", " ".join(b).lower())), i) for i, b in enumerate(bl)), reverse=True)
    pick = bl[scored[0][1]] if scored and scored[0][0] > 0 else bl[0]
    text = " ".join(pick)
    return {"sec": s["sec"], "url": "https://www.ecfr.gov/current/title-33/section-" + s["sec"], "water": s["water"], "text": text[:1600], "closures": closures(text),
            "named": bool(scored and scored[0][0] > 0)}


def main():
    pages = json.load(open(os.path.join(ROOT, "data", "cms", "seo", "pages.json"), encoding="utf-8"))
    feat = {f[7]: f[3] for f in json.load(open(os.path.join(ROOT, "data", "site", "nbi", "featured.json"), encoding="utf-8"))}
    rows = []
    for f in glob.glob(os.path.join(ROOT, "data", "site", "nbi", "*.json")):
        st = os.path.basename(f)[:-5]
        if st not in STATES: continue
        d = json.load(open(f, encoding="utf-8"))
        for r in d["rows"]:
            if r[6] in KIND and r[1]:
                k = st + "-" + r[0]
                rows.append({"id": k, "st": st, "name": name(r), "carries": r[13], "crosses": r[14], "place": (d["counties"].get(r[12], "") + ", " if d["counties"].get(r[12]) else "") + STATES[st],
                             "lat": r[1], "lon": r[2], "kind": KIND[r[6]], "year": r[3] or 0, "adt": r[16] or 0, "page": feat.get(k) or pages.get(k) or "bridge.html?id=" + k.replace(" ", "%20")})
    rows.sort(key=lambda x: -x["adt"])
    # spans of the same bridge: same crossing, within 600 m
    merged = []
    for r in rows:
        def km(m): return math.hypot((m["lat"] - r["lat"]) * 111, (m["lon"] - r["lon"]) * 111 * math.cos(math.radians(r["lat"])))
        nums = lambda x: set(re.findall(r"\d+", x["carries"] or ""))
        twin = next((m for m in merged if words(m["crosses"])[:2] == words(r["crosses"])[:2] and
                     ((m["st"] == r["st"] and km(m) < .6) or (km(m) < 3 and (words(m["carries"]) == words(r["carries"]) or (nums(m) and nums(m) == nums(r)))))), None)
        # traffic: the spans in one state add up (northbound + southbound); the same bridge listed by two states doesn't
        if twin:
            twin["ids"].append(r["id"]); twin["_by"][r["st"]] = twin["_by"].get(r["st"], 0) + r["adt"]; twin["adt"] = max(twin["_by"].values())
        else: r["ids"] = [r["id"]]; r["_by"] = {r["st"]: r["adt"]}; merged.append(r)
    top = merged[:150]
    secs = cfr()
    cams = json.load(open(os.path.join(ROOT, "data", "site", "live", "webcams.json"), encoding="utf-8"))["cams"]
    aisp = os.path.join(ROOT, "data", "cms", "ais_lifts.json")
    ais = json.load(open(aisp, encoding="utf-8")) if os.path.exists(aisp) else {}
    n_rule = n_named = n_cam = 0
    for r in top:
        r["tz"] = TZ.get(r["st"], EAST)
        r["cfr"] = match_rule(secs, r["st"], r["crosses"], r["carries"])
        if not r["cfr"]:
            # waterways on a state line are filed under one state (the Potomac under the District of Columbia): any state, if the rule names the bridge
            x = match_rule(secs, r["st"], r["crosses"], r["carries"], anywhere=True)
            r["cfr"] = x if x and x["named"] else None
        n_rule += bool(r["cfr"]); n_named += bool(r["cfr"] and r["cfr"]["named"])
        near = sorted(((math.hypot((c[3] - r["lat"]) * 111, (c[4] - r["lon"]) * 111 * math.cos(math.radians(r["lat"]))), c) for c in cams
                       if abs(c[3] - r["lat"]) < .01 and abs(c[4] - r["lon"]) < .015), key=lambda x: x[0])
        r["cams"] = [[c[2], c[5], c[6], round(dk * 1000)] for dk, c in near if dk < .6][:3]
        n_cam += bool(r["cams"])
        r["links"] = [o[1] for o in OWNERS if o[0](r["st"], r["place"])] + [LNM]
        r["ais"] = next((ais[i] for i in r["ids"] if i in ais), None)
        for k in ("st", "carries", "crosses", "_by"): r.pop(k)
    json.dump(top, open(os.path.join(ROOT, "data", "site", "live", "lifts.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(rows), "movable bridges,", len(merged), "after merging spans;", len(top), "listed:", n_rule, "with a Coast Guard rule (", n_named, "naming the bridge ),", n_cam, "with a webcam,",
          sum(1 for r in top if r["ais"]), "with boat counts")


if __name__ == "__main__":
    main()
