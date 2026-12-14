/* Only Bridges: a crawlable way in to the state, county and bridge pages -> Tenshi CMS. Run in a tab signed in to the CMS:
     window.OB = { siteId: 96, deploy: true };
     eval(await (await fetch("https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/tools/cms-states.js")).text())
   Search Console (2026-12-13) showed ~22,700 pages "Discovered - currently not indexed" and ~3,700 "Alternate page with proper
   canonical tag": nothing on the site linked to the 51 state pages (bridges-in-<state>.html, which link every county page,
   which link the bridge pages), so Google only knew them from sitemaps, and the static pages' links into the interactive
   record (bridge.html?id=...) led crawlers to thousands of copies of one canonical page.
   1. the page bridges-by-state.html: every state, linked, plus the condition-by-state page
   2. "Bridges by state" first in the footer's United States column (on every page)
   3. robots.txt: crawlers skip the interactive records' query URLs (the real pages are in the sitemaps)
   4. deploy */
(async () => {
  const O = Object.assign({ deploy: true }, window.OB || {});
  const LOG = (window.OB_LOG = []); window.OB_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OB-STATES]", m); };
  const sid = O.siteId || 96, TPL = "only-bridges";
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: { "X-Tenshi": "1", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 2500 * (i + 1))); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed");
  }
  const STATES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia", "Florida",
    "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan",
    "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina",
    "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Puerto Rico", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas",
    "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming"];
  const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  const have = STATES.filter((s) => P["bridges-in-" + slug(s)]);
  const missing = STATES.filter((s) => !P["bridges-in-" + slug(s)]);
  if (missing.length) say("no state page for: " + missing.join(", "));
  // 1. the index page
  const groups = {};
  have.forEach((s) => (groups[s[0]] = groups[s[0]] || []).push(s));
  const html = '<p class="ob-kicker">United States</p><h1>U.S. bridges by state</h1>' +
    "<p>Every highway bridge in the National Bridge Inventory, state by state. Each state's page lists its counties, and each county's page lists its oldest, longest, busiest and poorest-rated bridges, each with its own page.</p>" +
    Object.keys(groups).sort().map((L) => "<h2>" + L + "</h2><ul>" + groups[L].map((s) => '<li><a href="bridges-in-' + slug(s) + '.html">Bridges in ' + s + "</a></li>").join("") + "</ul>").join("") +
    (P["poor-bridges-by-state"] ? '<h2>Condition by state</h2><p><a href="poor-bridges-by-state.html">Which states have the most bridges in poor condition</a></p>' : "");
  let id = P["bridges-by-state"];
  if (!id) id = (await api("POST", "/api/sites/" + sid + "/pages", { title: "Bridges by state", slug: "bridges-by-state" })).id;
  await api("PATCH", "/api/pages/" + id, { title: "Bridges by state", in_menu: false, blocks: [{ id: Math.random().toString(16).slice(2, 10), type: "html", data: { html } }],
    seo_title: "U.S. bridges by state: every county and bridge | Only Bridges",
    seo_description: "Every U.S. highway bridge by state and county: condition, age, length and traffic from the National Bridge Inventory." });
  say("page bridges-by-state: " + have.length + " states");
  // 2. the footer link
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const col = (ch.footer.columns || []).find((c) => /United States/i.test(c.heading));
  if (col && !(col.links || []).some((l) => l.link === "bridges-by-state")) { col.links.unshift({ label: "Bridges by state", link: "bridges-by-state" }); await api("PUT", "/api/sites/" + sid + "/chrome", ch); say("footer link"); }
  // 3. robots.txt
  let rb = await (await fetch("/t/" + TPL + "/robots.txt", { cache: "no-store" })).text();
  const rules = ["Disallow: /bridge.html?", "Disallow: /world-bridge.html?", "Disallow: /osm-bridge.html?"];
  const add = rules.filter((r) => !rb.includes(r));
  if (add.length) {
    rb = rb.replace(/(Disallow: \/mod\.html\n)/, "$1" + add.join("\n") + "\n");
    await api("PUT", "/api/templates/" + TPL + "/file", { path: "robots.txt", text: rb });
    say("robots.txt: " + add.length + " rules");
  }
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: bridges by state, crawl rules" }); say("deployed: " + (d.build && d.build.status)); }
  window.OB_DONE = true;
})().catch((e) => { (window.OB_LOG = window.OB_LOG || []).push("STOPPED: " + e.message); window.OB_DONE = true; });
