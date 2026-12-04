"""Changed inspection ratings → email alerts. Run once a year, after tools/nbi.py has rebuilt data/site/nbi with a new
National Bridge Inventory and before committing it, or afterwards against the commit that held the old year.

  python tools/nbi_alerts.py <old commit>            writes data/alerts/condition-<date>.json (what changed) and prints a summary
  python tools/nbi_alerts.py <old commit> --post     also posts it to the wall Worker's /alerts/events, using the moderator key in
                                                     ~/onlybridges-moderator-key.txt; the weekly digests then tell everyone who
                                                     follows those bridges or their counties

A change is a different overall condition (good, fair, poor) or a different lowest rating (deck, superstructure, substructure or
culvert). Bridges with a Wikidata page get the event under that key too, so followers of either page hear about it.
"""
import datetime, json, os, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
WORKER = "https://onlybridges-wall.jcali0351.workers.dev/alerts/events"
COND = {"G": "good", "F": "fair", "P": "poor"}
RATING = {9: "excellent", 8: "very good", 7: "good", 6: "satisfactory", 5: "fair", 4: "poor", 3: "serious", 2: "critical", 1: "imminent failure", 0: "failed"}


def low(r):
    d = [int(r[i]) for i in range(21, 25) if isinstance(r[i], str) and len(r[i]) == 1 and r[i].isdigit()]
    return min(d) if d else None


def old_rows(commit, st):
    try: out = subprocess.run(["git", "show", commit + ":data/site/nbi/" + st + ".json"], cwd=ROOT, capture_output=True, check=True).stdout
    except subprocess.CalledProcessError: return {}
    return {r[0]: r for r in json.loads(out.decode("utf-8"))["rows"]}


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    commit, post = sys.argv[1], "--post" in sys.argv
    links = json.load(open(os.path.join(NBI, "links.json"), encoding="utf-8"))
    wd_of = {}
    for q, v in (links.get("wd") or {}).items():
        if v and v[0]: wd_of[v[0]] = q
    events = []
    for name in sorted(os.listdir(NBI)):
        if len(name) != 7 or not name.endswith(".json") or not name[:2].isupper(): continue
        st = name[:2]
        new = json.load(open(os.path.join(NBI, name), encoding="utf-8"))
        old = old_rows(commit, st)
        if not old: continue
        seen = {}
        for r in new["rows"]: seen[r[0]] = seen.get(r[0], 0) + 1
        for r in new["rows"]:
            if seen[r[0]] > 1: continue   # a few states repeat a structure number: no way to tell which is which
            o = old.get(r[0])
            if not o: continue
            c0, c1, l0, l1 = o[11], r[11], low(o), low(r)
            if c0 == c1 and l0 == l1: continue
            label = (r[13] or "Bridge") + (" over " + r[14] if r[14] else "")
            if c0 != c1 and c0 in COND and c1 in COND: text = "New inspection: condition went from %s to %s" % (COND[c0], COND[c1])
            else: text = "New inspection: condition stays %s" % COND.get(c1, "unrated")
            if l0 is not None and l1 is not None and l0 != l1: text += "; lowest rating %d (%s) → %d (%s)" % (l0, RATING[l0], l1, RATING[l1])
            text += " (inspected %s)." % (r[19] or "recently")
            key, url = st + "-" + r[0], "bridge.html?id=" + st + "-" + r[0].replace(" ", "%20")
            county = st + "-" + r[12] if isinstance(r[12], str) and len(r[12]) == 3 else ""
            events.append({"target": "nbi:" + key, "county": county, "kind": "condition", "text": text, "label": label, "url": url})
            if key in wd_of: events.append({"target": wd_of[key], "county": "", "kind": "condition", "text": text, "label": label, "url": url})
    os.makedirs(os.path.join(ROOT, "data", "alerts"), exist_ok=True)
    out = os.path.join(ROOT, "data", "alerts", "condition-%s.json" % datetime.date.today().isoformat())
    json.dump(events, open(out, "w", encoding="utf-8"), ensure_ascii=False)
    print(len(events), "changes written to", out)
    if not post: return
    key = open(os.path.expanduser("~/onlybridges-moderator-key.txt"), encoding="utf-8").read().strip()
    for i in range(0, len(events), 500):
        req = urllib.request.Request(WORKER, data=json.dumps(events[i:i + 500]).encode("utf-8"), method="POST",
                                     headers={"Content-Type": "application/json", "X-Mod-Key": key, "Origin": "https://onlybridges.tenshisystems.com"})
        with urllib.request.urlopen(req, timeout=120) as r: print("posted", json.loads(r.read()).get("added"))


if __name__ == "__main__":
    main()
