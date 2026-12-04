/* Only Bridges: the new header, visitor photos, Bridges near me, rankings and place pages, the condition history and the
   faster inventory files → Tenshi CMS.
   Run in a tab signed in to the CMS:
     window.OFN = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OFN.raw + "tools/cms-fan.js")).text())
   Options: split: false skips re-cutting the inventory (nbi/s/<ST>/<k>.json shards with the condition history, and the
   one-degree nbi/t/<lat>_<lon>.json tiles; the same shard() as cms/bridges.js); pages: false skips the 128 list pages;
   osm: [ISO, …] uploads those osm/<ISO>.json files again (with osm/index.json and osm/search.json).
   Progress: window.OFN_LOG, window.OFN_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true, split: true, pages: true, osm: [] }, window.OFN || {});
  const LOG = (window.OFN_LOG = []); window.OFN_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OFN]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body) {
    for (let i = 0; i < 6; i++) {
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
  const keepEssay = async (pid, blocks) => { try { const d = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + pid, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent); return blocks.concat((d.blocks || []).filter((b) => b.type === "html" && /ob-essay-page/.test((b.data || {}).html || ""))); } catch (e) { return blocks; } };

  // 1. the template: Atlas + our files, then the other sessions' labelled blocks, then our header (OBHDR) last
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  const withBlocks = async (tplName, path, base) => {
    const live = await (await fetch("/t/" + tplName + "/" + path, { cache: "no-store" })).text();
    const blocks = [...live.matchAll(/\/\* ([A-Z]{2,8})-START \*\/[\s\S]*?\/\* \1-END \*\//g)].filter((m) => m[1] !== "OBHDR" && m[1] !== "OBSOC").map((m) => m[0]);
    const ext = path === "style.css" ? "css" : "js", own = [];
    // our community code (cms/social.*) and our header (cms/header.*), each as a labelled block the other installers keep
    for (const [tag, file] of [["OBSOC", "social"], ["OBHDR", "header"]]) {
      const r = await fetch(O.raw + "cms/" + file + "." + ext, { cache: "no-store" });
      if (!r.ok) throw new Error("cms/" + file + "." + ext + " " + r.status);
      own.push("/* " + tag + "-START */\n" + (await r.text()) + "\n/* " + tag + "-END */");
    }
    return [base].concat(blocks, own).join("\n") + "\n";
  };
  await put("style.css", await withBlocks(TPL, "style.css", atlasCss + "\n" + await (await raw("cms/bridges.css")).text()));
  await put("site.js", await withBlocks(TPL, "site.js", atlasJs + "\n" + await (await raw("cms/bridges.js")).text() + "\n" + await (await raw("cms/world.js")).text()));
  say("template written");

  // 2. the inventory in small pieces
  if (O.split) {
    const shard = (sn) => { let h = 0; for (let i = 0; i < sn.length; i++) h = (h * 31 + sn.charCodeAt(i)) % 8; return h; };
    const low = (r) => { let m = -1; for (let i = 21; i <= 24; i++) if (/^\d$/.test(r[i])) m = m < 0 ? +r[i] : Math.min(m, +r[i]); return m; };
    const summary = await (await raw("data/site/nbi/summary.json")).json();
    const tiles = {};
    for (const st of Object.keys(summary.states).sort()) {
      let d; try { d = await (await raw("data/site/nbi/" + st + ".json")).json(); } catch (e) { say(st + ": " + e.message); continue; }
      let hist = {}; try { hist = (await (await raw("data/site/nbi/hist/" + st + ".json")).json()).h || {}; } catch (e) {}
      const parts = [[], [], [], [], [], [], [], []];
      for (const r of d.rows) {
        parts[shard(r[0])].push(r.concat([hist[r[0]] || ""]));
        if (r[1] && r[2]) (tiles[Math.floor(r[1]) + "_" + Math.floor(r[2])] = tiles[Math.floor(r[1]) + "_" + Math.floor(r[2])] || [])
          .push([st, r[0], r[1], r[2], r[3], r[6], r[11], low(r), r[13], r[14], d.counties[r[12]] || ""]);
      }
      for (let k = 0; k < 8; k++) await put("nbi/s/" + st + "/" + k + ".json", JSON.stringify({ state: st, counties: d.counties, rows: parts[k] }));
      say(st + ": 8 shards, " + Object.keys(hist).length + " with history");
    }
    const keys = Object.keys(tiles); let n = 0;
    for (let i = 0; i < keys.length; i += 4) {
      await Promise.all(keys.slice(i, i + 4).map((k) => put("nbi/t/" + k + ".json", JSON.stringify({ rows: tiles[k] }))));
      n += Math.min(4, keys.length - i); if (n % 100 < 4) say("tiles " + n + " / " + keys.length);
    }
    const ix = {}; keys.sort().forEach((k) => { ix[k] = tiles[k].length; });
    await put("nbi/t/index.json", JSON.stringify(ix));
    say(keys.length + " tiles");
  }
  if (O.osm.length) {
    for (const iso of O.osm) await put("osm/" + iso + ".json", await (await raw("data/site/osm/" + iso + ".json")).text());
    await put("osm/index.json", await (await raw("data/site/osm/index.json")).text());
    await put("osm/search.json", await (await raw("data/site/osm/search.json")).text());
    say("OpenStreetMap files: " + O.osm.length);
  }

  // 3. the place search on Bridges near me, and the webcam list from GitHub
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st0 = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st0.extra_hosts || []).concat(["nominatim.openstreetmap.org", "raw.githubusercontent.com", "onlybridges-wall.jcali0351.workers.dev"]))], report_only: !!st0.report_only });
  say("security hosts set");

  // 4. the pages
  const P = {};
  const loadPages = async () => { (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; }); };
  await loadPages();
  async function page(slug, title, html, seoT, seoD, essay) {
    let id = P[slug];
    if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; P[slug] = id; }
    const blocks = [nb("html", { html })];
    await api("PATCH", "/api/pages/" + id, { title, in_menu: false, blocks: essay ? await keepEssay(id, blocks) : blocks, seo_title: seoT, seo_description: seoD });
    return id;
  }
  await page("near", "Bridges near me", "<h1>Bridges near me</h1><p>Every bridge around you: the U.S. National Bridge Inventory with each bridge's condition, the world catalogue and OpenStreetMap's named bridges. Share your location or type a town, address or landmark anywhere in the world.</p><div class=\"ob-nearme\"></div>",
    "Bridges near me: find every bridge around you | Only Bridges", "Find the bridges near you or any place in the world, with their condition, age and type, on a map.", true);
  await page("mod", "Moderation", "<h1>Moderation</h1><p>For the site's moderators: hide, restore or delete visitor photos, photo comments and graffiti. The moderator key stays in this browser tab.</p><div class=\"ob-mod\"></div>",
    "Moderation | Only Bridges", "Moderation for Only Bridges.");
  say("near and mod pages");
  await page("forum", "Forum", "<h1>The bridge forum</h1><p>Talk bridges with people who love them: spotting, engineering, history, photography, road trips and bridges in trouble.</p><div class=\"ob-forum\"></div>",
    "The bridge forum | Only Bridges", "Talk bridges: spotting, engineering, history, photography, road trips and bridge condition, with travellers from everywhere.");
  await page("profile", "Traveller", "<div class=\"ob-profile\"></div>", "Traveller | Only Bridges", "A traveller's bridges, photos and forum posts on Only Bridges.");
  await page("passport", "Bridge passport", "<h1>Your bridge passport</h1><div class=\"ob-passport\"></div>",
    "Your bridge passport: collect the bridges you cross | Only Bridges", "Keep a passport of every bridge you cross: a map, your list and badges for covered bridges, old bridges, states and countries.");
  await page("alerts", "Email alerts", "<h1>Your bridge alerts</h1><div class=\"ob-alerts\"></div>",
    "Email alerts | Only Bridges", "Follow bridges and counties and get one short weekly email when there are new photos, forum threads, graffiti or inspection ratings.");
  const G = await (await raw("data/cms/guides.json")).json();
  for (const g of G) await page(g.slug, g.title, g.html, g.seo_title, g.seo_description);
  say("forum, profile, passport and " + G.length + " guides");
  if (O.pages) {
    const L = await (await raw("data/cms/lists.json")).json();
    let n = 0;
    for (const p of L) { await page(p.slug, p.title, p.html, p.seo_title, p.seo_description); if (++n % 10 === 0) say("list pages " + n + " / " + L.length); }
    say(L.length + " list pages");
  }

  // 5. the footer: Rankings and Bridges near me
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  // a footer column holds at most 10 links: use the first one with room
  const has = (l) => (ch.footer.columns || []).some((c) => (c.links || []).some((x) => x.link === l));
  const room = () => (ch.footer.columns || []).find((c) => (c.links || []).length < 10);
  for (const [label, link] of [["Bridges near me", "near"], ["Bridge rankings", "rankings"], ["Forum", "forum"], ["Bridge passport", "passport"], ["How bridges work", "how-bridges-work"], ["Bridge disasters", "bridge-disasters"], ["Bridge trips", "bridge-trips"], ["Buying a bridge", "buying-a-bridge"]]) {
    const c = room(); if (has(link)) continue; if (c) c.links.push({ label, link }); else say("no footer room for " + label);
  }
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: new header, visitor photos, near me, rankings, history, faster files" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OFN_DONE = true;
})().catch((e) => { (window.OFN_LOG = window.OFN_LOG || []).push("STOPPED: " + e.message); window.OFN_DONE = true; });
