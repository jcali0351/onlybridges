/* Only Bridges: OpenStreetMap's named bridges → Tenshi CMS (data from tools/osm_bridges.py).
   Run in a tab signed in to the CMS:
     window.OSMI = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OSMI.raw + "tools/cms-osm.js")).text())
   It updates the template's style.css/site.js (Atlas + bridges.css / Atlas + bridges.js + world.js, as the other installers do),
   uploads osm/index.json, osm/search.json and osm/<ISO>.json (about 21 MB: give it a few minutes; skipData leaves them),
   makes the record page osm-bridge (.ob-orecord) and rewrites the intros of world-map and world-directory with the new totals.
   Then run tools/cms-world-first.js for the homepage and About counts. Progress: window.OSMI_LOG, window.OSMI_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true }, window.OSMI || {});
  const LOG = (window.OSMI_LOG = []); window.OSMI_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OSMI]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: { "X-Tenshi": "1", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed");
  }
  const raw = async (p) => { for (let i = 0; i < 4; i++) { const r = await fetch(O.raw + p, { cache: "no-store" }); if (r.ok) return r; if (r.status !== 429 && r.status < 500) throw new Error(p + " " + r.status); await sleep(3000 * (i + 1)); } throw new Error(p + " failed"); };
  const pool = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k]); } catch (e) { say("error: " + e.message); } } })); };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const sid = O.siteId, TPL = "only-bridges";
  // a page's feature (tools/cms-essays.js) survives this installer rewriting the page
  const keepEssay = async (pid, blocks) => { try { const d = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + pid, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent); return blocks.concat((d.blocks || []).filter((b) => b.type === "html" && /ob-essay-page/.test((b.data || {}).html || ""))); } catch (e) { return blocks; } };
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });

  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  // Other sessions keep features in the template as labelled blocks (/* NAME-START */ ... /* NAME-END */) after our code:
  // the How To guides, the dropdown menu. Carry them over untouched, then put our own header block (OBHDR, from
  // cms/header.css and cms/header.js) last, so a rebuild never wipes anyone's work.
  const withBlocks = async (tplName, path, base) => {
    const live = await (await fetch("/t/" + tplName + "/" + path, { cache: "no-store" })).text();
    const blocks = [...live.matchAll(/\/\* ([A-Z]{2,8})-START \*\/[\s\S]*?\/\* \1-END \*\//g)].filter((m) => m[1] !== "OBHDR").map((m) => m[0]);
    let own = "";
    try { const r = await fetch(O.raw + "cms/header." + (path === "style.css" ? "css" : "js"), { cache: "no-store" }); if (r.ok) own = "/* OBHDR-START */\n" + (await r.text()) + "\n/* OBHDR-END */"; } catch (e) {}
    return [base].concat(blocks, own ? [own] : []).join("\n") + "\n";
  };
  await put("style.css", await withBlocks(TPL, "style.css", atlasCss + "\n" + await (await raw("cms/bridges.css")).text()));
  await put("site.js", await withBlocks(TPL, "site.js", atlasJs + "\n" + await (await raw("cms/bridges.js")).text() + "\n" + await (await raw("cms/world.js")).text()));
  say("template updated");

  const IDX = await (await raw("data/site/osm/index.json")).json();
  const osmN = IDX.reduce((s, c) => s + c[2], 0);
  if (!O.skipData) {
    const files = ["osm/index.json", "osm/search.json"].concat(IDX.map((c) => "osm/" + c[0] + ".json"));
    let n = 0;
    await pool(files, 4, async (f) => { await put(f, await (await raw("data/site/" + f)).text()); if (++n % 25 === 0) say("osm files " + n + " / " + files.length); });
    say("osm data: " + files.length + " files, " + fmt(osmN) + " bridges");
  }

  // totals: the catalogue plus OpenStreetMap, and the countries of both
  const WC = await (await raw("data/cms/world_counts.json")).json();
  const wc = (await (await raw("data/site/world/countries.json")).json()).map((c) => c[0]);
  const NC = new Set(wc.concat(IDX.map((c) => c[0]))).size, TOTAL = WC.world + osmN;

  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  const page = async (slug, title, blocks, opts) => {
    let id = P[slug]; if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; P[slug] = id; }
    await api("PATCH", "/api/pages/" + id, Object.assign({ title, blocks: await keepEssay(id, blocks), in_menu: false }, opts || {}));
  };
  await page("osm-bridge", "Bridge record", [nb("html", { html: '<div class="ob-orecord"><p>Open a bridge from the <a href="world-map.html">world map</a> or the <a href="world-directory.html">search</a> to see its record.</p></div>' })],
    { seo_title: "Bridge record | Only Bridges", seo_description: "A bridge mapped by OpenStreetMap: where it is, what it carries, its type and the bridges near it." });
  await page("world-map", "World map", [nb("html", { html: "<h1>Bridges of the world</h1><p>" + fmt(TOTAL) + " bridges in " + fmt(NC) + " countries and territories. Rust dots are heritage-listed, dark red ones part of a World Heritage Site, gold ones have their own page; zoom in and " + fmt(osmN) + " more named bridges from OpenStreetMap appear in teal. Click a dot for its record; filter by country, era, type and heritage. For the United States, see the <a href=\"map.html\">U.S. map</a> of every highway bridge.</p>" +
    '<div class="ob-wmap" role="region" aria-label="World map of bridges"></div>' })],
    { seo_title: "World map of bridges | Only Bridges", seo_description: "An interactive map of " + fmt(TOTAL) + " bridges in " + fmt(NC) + " countries, with heritage bridges highlighted." });
  await page("world-directory", "World directory", [nb("html", { html: "<h1>Search every bridge</h1><p>Search all " + fmt(TOTAL) + " bridges in " + fmt(NC) + " countries at once, by name, river, city or country (accents don't matter), or choose a country to browse it: " + fmt(WC.world) + " from the Wikidata catalogue and " + fmt(osmN) + " more mapped by OpenStreetMap's volunteers.</p><div class=\"ob-wdir\"></div>" })],
    { seo_title: "Search every bridge in the world | Only Bridges", seo_description: "Search and browse " + fmt(TOTAL) + " bridges in " + fmt(NC) + " countries by name, river and place, and filter by era, type and heritage." });
  say("pages: osm-bridge, world-map, world-directory");

  // OpenStreetMap's licence asks for credit wherever its data appears: the footer says so on every page
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.footer.copyright = "© {year} Tenshi Systems · Data: Wikidata (CC0), FHWA NBI (public domain), © OpenStreetMap contributors (ODbL) · Text: Wikipedia, CC BY-SA 4.0 · Pictures: licence on each file";  // the CMS allows 200 characters
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("footer credit set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: " + fmt(osmN) + " bridges from OpenStreetMap" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OSMI_DONE = true;
})().catch((e) => { (window.OSMI_LOG = window.OSMI_LOG || []).push("STOPPED: " + e.message); window.OSMI_DONE = true; });
