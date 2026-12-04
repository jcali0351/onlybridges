/* Only Bridges: the History of bridges page (history.html) → Tenshi CMS.
   Run in a tab signed in to the CMS:
     window.OHI = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OHI.raw + "tools/cms-history.js")).text())
   It updates the template's style.css/site.js (Atlas + bridges.css / Atlas + bridges.js + world.js, as the other installers do),
   writes the page from data/cms/history.html (tools/build_history.py), and adds History to the menu and the footer.
   Progress: window.OHI_LOG, window.OHI_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true }, window.OHI || {});
  const LOG = (window.OHI_LOG = []); window.OHI_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OHI]", m); };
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
  let id = P.history;
  if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title: "History", slug: "history" })).id; }
  await api("PATCH", "/api/pages/" + id, { title: "History", in_menu: false, blocks: [nb("html", { html: await (await raw("data/cms/history.html")).text() })],
    seo_title: "A history of bridges: from fallen logs to two-kilometre spans | Only Bridges",
    seo_description: "The history of bridges in a timeline with photographs: Roman arches, medieval bridges, the iron age of the railway, the great suspension and cable-stayed spans, the failures that taught engineers, and how each type of bridge stands up." });
  say("history page " + id);

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const links = (ch.header && ch.header.links) || [];
  if (!links.some((l) => l.link === "history")) {
    const at = links.findIndex((l) => l.link === "blueprints");
    links.splice(at < 0 ? links.length : at + 1, 0, { label: "History", link: "history" });
    ch.header.links = links;
  }
  const col = (ch.footer.columns || []).find((c) => c.heading === "The world") || (ch.footer.columns || [])[0];
  if (col && !(ch.footer.columns || []).some((c) => (c.links || []).some((l) => l.link === "history"))) col.links.push({ label: "A history of bridges", link: "history" });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("menu and footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: a history of bridges" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OHI_DONE = true;
})().catch((e) => { (window.OHI_LOG = window.OHI_LOG || []).push("STOPPED: " + e.message); window.OHI_DONE = true; });
