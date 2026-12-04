/* Only Bridges: condition first, blueprints and photo galleries → Tenshi CMS (additive).
   Run in a tab signed in to the CMS:
     window.OM = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OM.raw + "tools/cms-media.js")).text())
   It updates the template's style.css/site.js (Atlas + bridges.css / Atlas + bridges.js + world.js, as the other installers do),
   uploads nbi/featured.json, nbi/links.json, nbi/blueprints.json and nbi/haer.json (tools/haer.py, tools/link_nbi.py),
   lets the pages load pictures from the Library of Congress and Wikidata, adds the Blueprints page (blueprints.html, .ob-bpdir)
   and its menu and footer links. Progress: window.OM_LOG, window.OM_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true }, window.OM || {});
  const LOG = (window.OM_LOG = []); window.OM_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OM]", m); };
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
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const sid = O.siteId, TPL = "only-bridges";
  // a page's feature (tools/cms-essays.js) survives this installer rewriting the page
  const keepEssay = async (pid, blocks) => { try { const d = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + pid, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent); return blocks.concat((d.blocks || []).filter((b) => b.type === "html" && /ob-essay-page/.test((b.data || {}).html || ""))); } catch (e) { return blocks; } };
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });

  // 1. template: styles, scripts and data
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
  for (const f of ["featured", "links", "blueprints", "haer", "condition", "drawings"]) {
    // drawings.json (tools/drawings.py) may not be in the repository: then the copy already on the template stays
    let text = null; try { text = await (await raw("data/site/nbi/" + f + ".json")).text(); } catch (e) { say("not in the repository, left as is: nbi/" + f + ".json"); }
    if (text) await put("nbi/" + f + ".json", text);
  }
  await put("world/countries.json", await (await raw("data/site/world/countries.json")).text());   // tools/link_nbi.py
  await put("home/photos.json", await (await raw("data/site/home/photos.json")).text());   // tools/home_photos.py: the homepage cards' photos
  const BP = (await (await raw("data/site/nbi/blueprints.json")).json()).rows;
  const nDraw = BP.filter((b) => b[3]).length, nSheets = BP.reduce((s, b) => s + b[3], 0);
  say("template and data ready (" + nDraw + " surveys with drawings, " + nSheets + " sheets)");

  // 2. pictures: survey sheets from tile.loc.gov, search thumbnails from Wikidata and thumb.wikimedia.org
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["tile.openstreetmap.org", "upload.wikimedia.org", "commons.wikimedia.org", "en.wikipedia.org", "tile.loc.gov", "www.wikidata.org", "thumb.wikimedia.org"]))], report_only: !!st.report_only });
  say("security hosts set");

  // 3. the Blueprints page (its text carries the counts, so it is always rewritten)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  let id = P.blueprints;
  if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title: "Blueprints", slug: "blueprints" })).id; P.blueprints = id; }
  await api("PATCH", "/api/pages/" + id, { title: "Blueprints", in_menu: false, blocks: await keepEssay(id, [nb("html", { html:
    "<h1>Bridge blueprints</h1><p>The measured drawings of " + fmt(nDraw) + " American bridges, " + fmt(nSheets) + " sheets in all: elevations, plans, sections and details drawn by the Historic American Engineering Record and the Historic American Buildings Survey, kept at the Library of Congress and free of copyright. Tap a bridge to page through its sheets; where the bridge still stands, its record carries its latest inspection rating. Search by bridge, river, county or survey number.</p>" +
    '<div class="ob-bpdir"></div>' })]),
    seo_title: "Bridge blueprints: " + fmt(nSheets) + " HAER measured drawings | Only Bridges",
    seo_description: "Measured drawings of " + fmt(nDraw) + " American bridges from the Historic American Engineering Record at the Library of Congress, searchable by state, bridge and river." });
  say("blueprints page " + id);

  // 4. menu and footer
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const links = (ch.header && ch.header.links) || [];
  if (!links.some((l) => l.link === "blueprints")) {
    const at = links.findIndex((l) => l.link === "directory");
    links.splice(at < 0 ? links.length : at + 1, 0, { label: "Blueprints", link: "blueprints" });
    ch.header.links = links;
  }
  ch.footer = ch.footer || {}; ch.footer.columns = ch.footer.columns || [];
  const col = ch.footer.columns.find((c) => (c.links || []).some((l) => l.link === "directory")) || ch.footer.columns[0];
  if (col && !ch.footer.columns.some((c) => (c.links || []).some((l) => l.link === "blueprints"))) col.links.push({ label: "Bridge blueprints", link: "blueprints" });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("menu and footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: condition first, blueprints and photo galleries" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OM_DONE = true;
})().catch((e) => { (window.OM_LOG = window.OM_LOG || []).push("STOPPED: " + e.message); window.OM_DONE = true; });
