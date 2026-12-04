/* Only Bridges: graffiti and star ratings on every bridge page (server: tools/wall-worker) → Tenshi CMS.
   Run in a tab signed in to the CMS:
     window.OWL = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OWL.raw + "tools/cms-wall.js")).text())
   It updates the template's style.css/site.js (Atlas + bridges.css / Atlas + bridges.js + world.js), lets pages reach the
   Worker, adds the page graffiti.html (.ob-wallfeed) and its footer link. Progress: window.OWL_LOG, window.OWL_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true, worker: "onlybridges-wall.jcali0351.workers.dev" }, window.OWL || {});
  const LOG = (window.OWL_LOG = []); window.OWL_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OWL]", m); };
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

  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat([O.worker]))], report_only: !!st.report_only });
  say("security: " + O.worker + " allowed");

  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  let id = P.graffiti;
  if (!id) id = (await api("POST", "/api/sites/" + sid + "/pages", { title: "Graffiti", slug: "graffiti" })).id;
  await api("PATCH", "/api/pages/" + id, { title: "Graffiti", in_menu: false, blocks: [nb("html", { html:
    "<h1>Bridge graffiti</h1><p>Every bridge on Only Bridges has a wall. Visitors spray messages on it and rate the bridge from one to five stars. Here is the newest graffiti from every bridge, the best-rated bridges and the most-tagged ones. To leave your own mark, open any bridge and scroll to Leave your mark.</p>" +
    '<div class="ob-wallfeed"></div><p class="ob-small">Graffiti goes up for everyone at once and can say anything; links are not allowed, and tags that three visitors report are taken down.</p>' })],
    seo_title: "Bridge graffiti and ratings | Only Bridges", seo_description: "Messages and star ratings left by visitors on bridges around the world: the newest graffiti, the best-rated and the most-tagged bridges." });
  say("graffiti page " + id);

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const col = (ch.footer.columns || []).find((c) => c.heading === "The world") || (ch.footer.columns || [])[0];
  if (col && !(ch.footer.columns || []).some((c) => (c.links || []).some((l) => l.link === "graffiti"))) col.links.push({ label: "Bridge graffiti", link: "graffiti" });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("footer link set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: graffiti and ratings on every bridge" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OWL_DONE = true;
})().catch((e) => { (window.OWL_LOG = window.OWL_LOG || []).push("STOPPED: " + e.message); window.OWL_DONE = true; });
