/* Only Bridges: live weather, rivers and webcams → Tenshi CMS.
   Run in a tab signed in to the CMS:
     window.OLV = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OLV.raw + "tools/cms-live.js")).text())
   It updates the template's style.css/site.js (Atlas + bridges.css / Atlas + bridges.js + world.js, as the other installers do),
   uploads live/webcams.json (tools/webcams.py), lets pages reach Open-Meteo, USGS and the camera servers, and adds the Webcams
   page (webcams.html, .ob-camdir) to the menu and footer. Progress: window.OLV_LOG, window.OLV_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true }, window.OLV || {});
  const LOG = (window.OLV_LOG = []); window.OLV_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OLV]", m); };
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
  const camText = await (await raw("data/site/live/webcams.json")).text(), CAMS = JSON.parse(camText);
  await put("live/webcams.json", camText);
  say("template and webcams ready (" + CAMS.cams.length + " cameras)");

  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["api.open-meteo.com", "flood-api.open-meteo.com", "waterservices.usgs.gov", "cwwp2.dot.ca.gov", "webcams.nyctmc.org"]))], report_only: !!st.report_only });
  say("security hosts set");

  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  let id = P.webcams;
  if (!id) id = (await api("POST", "/api/sites/" + sid + "/pages", { title: "Webcams", slug: "webcams" })).id;
  const nb_br = Object.keys(CAMS.by).length;
  await api("PATCH", "/api/pages/" + id, { title: "Webcams", in_menu: false, blocks: await keepEssay(id, [nb("html", { html:
    "<h1>Bridge webcams</h1><p>" + fmt(CAMS.cams.length) + " live cameras watching " + fmt(nb_br) + " bridges: the Brooklyn, Queensboro and Williamsburg bridges in New York, the Bay Bridge and the San Mateo Bridge in California, and bridges from Norway to Croatia with webcams of their own. The pictures come straight from the cameras' servers and refresh every minute. Every bridge page also shows its weather, wind and river right now.</p>" +
    '<div class="ob-camdir"></div>' })]),
    seo_title: "Live bridge webcams | Only Bridges", seo_description: fmt(CAMS.cams.length) + " live webcams on " + fmt(nb_br) + " bridges, from the Brooklyn Bridge to the San Mateo Bridge, refreshed every minute." });
  say("webcams page " + id);

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const links = (ch.header && ch.header.links) || [];
  if (!links.some((l) => l.link === "webcams")) { const at = links.findIndex((l) => l.link === "history"); links.splice(at < 0 ? links.length : at, 0, { label: "Webcams", link: "webcams" }); ch.header.links = links; }
  const col = (ch.footer.columns || []).find((c) => c.heading === "The world") || (ch.footer.columns || [])[0];
  if (col && !(ch.footer.columns || []).some((c) => (c.links || []).some((l) => l.link === "webcams"))) col.links.push({ label: "Bridge webcams", link: "webcams" });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("menu and footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: live weather, rivers and webcams" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OLV_DONE = true;
})().catch((e) => { (window.OLV_LOG = window.OLV_LOG || []).push("STOPPED: " + e.message); window.OLV_DONE = true; });
