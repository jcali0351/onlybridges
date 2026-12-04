/* Only Bridges: the page features (tools/build_page_essays.py → data/cms/essays/<slug>.html) → Tenshi CMS.
   Run in a tab signed in to the CMS:
     window.OES = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OES.raw + "tools/cms-essays.js")).text())
   It updates the template's style.css/site.js (Atlas + bridges.css / Atlas + bridges.js + world.js, as the other installers do),
   then on each page puts the feature at the end, replacing an earlier version of it (a block holding "ob-essay-page") and leaving
   every other block as it is. cms-osm.js, cms-world.js, cms-media.js and cms-live.js keep the feature when they rewrite a page.
   Progress: window.OES_LOG, window.OES_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true }, window.OES || {});
  const LOG = (window.OES_LOG = []); window.OES_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OES]", m); };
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
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r; };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const sid = O.siteId, TPL = "only-bridges";
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });
  const TOP = ["world", "bridges"];   // pages whose feature goes first, before the long list of bridges
  const SLUGS = ["world-map", "world-directory", "world", "map", "directory", "bridges", "historic", "blueprints", "webcams"];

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

  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  for (const slug of SLUGS) {
    if (!P[slug]) { say("no page " + slug + ", skipped"); continue; }
    const html = await (await raw("data/cms/essays/" + slug + ".html")).text();
    const d = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + P[slug], { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent);
    let blocks = (d.blocks || []).filter((b) => !(b.type === "html" && /ob-essay-page/.test((b.data || {}).html || "")));
    if (TOP.includes(slug)) {
      // the famous-bridges pages open with the feature (it replaces their short intro) and the bridge cards follow
      blocks = blocks.filter((b) => b.type !== "text");
      blocks.unshift(nb("html", { html }));
    } else blocks.push(nb("html", { html }));
    await api("PATCH", "/api/pages/" + P[slug], { blocks });
    say("feature on " + slug + " (" + blocks.length + " blocks)");
  }

  if (O.deploy) { const r = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: a feature on every main page" }); say("deployed: " + (r.build && r.build.status) + " " + (r.url || "")); }
  window.OES_DONE = true;
})().catch((e) => { (window.OES_LOG = window.OES_LOG || []).push("STOPPED: " + e.message); window.OES_DONE = true; });
