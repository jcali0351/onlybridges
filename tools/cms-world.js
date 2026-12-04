/* Only Bridges: the world → Tenshi CMS (additive: leaves the U.S. pages and anything edited in the CMS alone).
   Run in a tab signed in to the CMS:
     window.OW = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OW.raw + "tools/cms-world.js")).text())
   It updates the template's style.css/site.js (bridges.js + world.js) and uploads world/*.json, makes the World bridges
   collection (photos uploaded only when missing, entries created only when missing; refresh: true rewrites them), the
   pages world, world-map, world-directory and world-bridge, a World section on the homepage, and the menu and footer links.
   Options: skipData (no world/*.json upload), pagesOnly. Progress: window.OW_LOG, window.OW_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true, refresh: false, thumb: 960 }, window.OW || {});
  const LOG = (window.OW_LOG = []); window.OW_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OW]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined) });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed");
  }
  const pool = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k]); } catch (e) { say("error: " + e.message); } } })); };
  const raw = async (p) => { for (let i = 0; i < 4; i++) { const r = await fetch(O.raw + p, { cache: "no-store" }); if (r.ok) return r; if (r.status !== 429 && r.status < 500) throw new Error(p + " " + r.status); await sleep(3000 * (i + 1)); } throw new Error(p + " failed"); };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const sid = O.siteId, TPL = "only-bridges";
  // a page's feature (tools/cms-essays.js) survives this installer rewriting the page
  const keepEssay = async (pid, blocks) => { try { const d = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + pid, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent); return blocks.concat((d.blocks || []).filter((b) => b.type === "html" && /ob-essay-page/.test((b.data || {}).html || ""))); } catch (e) { return blocks; } };
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });

  // 1. template: styles, scripts and the world catalogue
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
  await put("favicon.svg", await (await raw("img/brand/favicon.svg")).text());   // the logo badge (tools/cms_logo.js)
  const WC = await (await raw("data/cms/world_counts.json")).json();
  if (!O.skipData) {
    const pts = await (await raw("data/site/world/points.json")).text();
    const files = ["pages", "search"].concat(JSON.parse(pts).countries.map((c) => c[0])).map((s) => "world/" + s + ".json");
    await put("world/points.json", pts);
    let n = 0;
    await pool(files, 4, async (f) => { await put(f, await (await raw("data/site/" + f)).text()); if (++n % 25 === 0) say("world files " + n + " / " + files.length); });
    say("world data: " + (files.length + 1) + " files");
  }
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["tile.openstreetmap.org", "upload.wikimedia.org", "commons.wikimedia.org", "en.wikipedia.org", "tile.loc.gov"]))], report_only: !!st.report_only });
  say("template and security ready");

  // 2. the World bridges collection
  const FIELDS = [
    { name: "picture", label: "Picture", type: "media" },
    { name: "summary", label: "Overview", type: "textarea", show: false },
    { name: "country", label: "Country", type: "text", filter: true, show: true },
    { name: "place", label: "Place", type: "text", show: true },
    { name: "year", label: "Year built", type: "text", show: true },
    { name: "era", label: "Era", type: "select", options: ["Before 1900", "1900–1929", "1930–1959", "1960–1989", "1990 and later", "Unknown"], filter: true, show: false },
    { name: "type", label: "Type", type: "select", options: ["Beam or girder bridge", "Truss bridge", "Arch bridge", "Suspension bridge", "Cable-stayed bridge", "Movable bridge", "Covered bridge", "Culvert", "Other bridge"], filter: true, show: true },
    { name: "heritage", label: "Heritage", type: "select", options: ["World Heritage Site", "Protected heritage", "Not listed"], filter: true, show: true },
    { name: "designations", label: "Designations", type: "text", show: false },
    { name: "length", label: "Length", type: "text", show: false },
    { name: "crosses", label: "Crosses", type: "text", show: false },
    { name: "lat", label: "Latitude", type: "text", show: false },
    { name: "lon", label: "Longitude", type: "text", show: false },
    { name: "about", label: "About the bridge", type: "rich", show: false },
    { name: "photo_credit", label: "Picture credit", type: "rich", show: false },
    { name: "sources", label: "Sources", type: "rich", show: false } ];
  const ctHtml = await (await fetch("/sites/" + sid + "/content", { cache: "no-store" })).text();
  const m = ctHtml.match(new RegExp("/sites/" + sid + "/content/(\\d+)\"><b>World bridges</b>"));
  const body = { name: "World bridges", singular: "World bridge", slug: "world-bridges", detail_pages: true, fields: FIELDS };
  const saved = m ? await api("PUT", "/api/content-types/" + m[1], body) : await api("POST", "/api/sites/" + sid + "/content-types", body);
  const tid = saved.id || +m[1];
  say("World bridges collection " + tid);
  const media = {};
  for (const x of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (x.title) media[x.title] = x.id;
  if (!O.pagesOnly) {
    const list = await (await raw("data/cms/world.json")).json();
    const up = list.filter((e) => e.photo && !media[e.photo.title]);
    let done = 0;
    await pool(up, 3, async (e) => {
      let blob = null;
      for (let i = 0; i < 5 && !blob; i++) { const r = await fetch(e.photo.url.replace(/\/(960|1280)px-/, "/" + O.thumb + "px-")); if (r.ok) blob = await r.blob(); else if (r.status === 404) break; else await sleep(4000 * (i + 1)); }
      if (!blob) { say("picture not fetched " + e.photo.file); return; }
      const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
      const fd = new FormData(); fd.append("files", new File([blob], e.photo.title + "." + ext, { type: blob.type || "image/jpeg" }));
      const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
      if (!res.items || !res.items[0]) { say("picture refused " + e.photo.title); return; }
      media[e.photo.title] = res.items[0].id;
      await api("PATCH", "/api/media/" + media[e.photo.title], { title: e.photo.title, alt: e.photo.alt.slice(0, 480), caption: e.photo.caption.slice(0, 480), category: "Wikimedia Commons", tags: "world bridges" });
      if (++done % 100 === 0) say("pictures " + done + " / " + up.length);
    });
    const doc = new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/content/" + tid, { cache: "no-store" })).text(), "text/html");
    const have = {}; for (const e of (JSON.parse((doc.querySelector("#en-data") || {}).textContent || "{}").entries || [])) have[e.slug] = e.id;
    let n = 0, u = 0;
    await pool(list, 4, async (e) => {
      const data = Object.assign({ picture: e.photo ? String(media[e.photo.title] || "") : "" }, e.data);
      const b = { title: e.title, slug: e.slug, data, status: "published" };
      if (!have[e.slug]) { await api("POST", "/api/content-types/" + tid + "/entries", b); n++; if (n % 250 === 0) say("entries " + n); }
      else if (O.refresh) { await api("PUT", "/api/entries/" + have[e.slug], b); u++; }
    });
    say("world bridges: " + list.length + " (" + up.length + " pictures uploaded, " + n + " new" + (u ? ", " + u + " refreshed" : "") + ")");
  }

  // 3. pages (new ones only, unless refresh)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  const ALWAYS = new Set(["world-map", "world-directory"]);     // the installer's own pages whose text carries the counts
  async function page(slug, title, blocks, opts) {
    let id = P[slug], isNew = !id;
    if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; P[slug] = id; }
    if (isNew || O.refresh || ALWAYS.has(slug)) await api("PATCH", "/api/pages/" + id, Object.assign({ title, blocks: isNew ? blocks : await keepEssay(id, blocks), in_menu: false }, opts || {}));
  }
  const top = WC.top.slice(0, 6).map((c) => c[1] + " (" + fmt(c[2]) + ")").join(", ");
  await page("world", "World bridges", [nb("text", { heading: "Bridges of the world", body: "<p>" + fmt(WC.pages) + " of the best-known bridges outside the United States, each with a photograph from Wikimedia Commons and the opening of its Wikipedia article: Roman aqueducts and medieval stone arches, the great suspension and cable-stayed spans, swing and bascule bridges, covered bridges and viaducts. Filter by country, era, type or heritage status, or search by name. For every one of the " + fmt(WC.world) + " bridges in the world catalogue, use the <a href=\"world-directory.html\">world directory</a> or the <a href=\"world-map.html\">world map</a>.</p>" }),
    nb("collection", { type_id: tid, layout: "cards", columns: "3", sort: "manual", limit: 0, filters: true, search: true })],
    { seo_title: "Famous bridges of the world | Only Bridges", seo_description: fmt(WC.pages) + " famous bridges around the world with photographs: suspension, arch, cable-stayed, truss and movable bridges, World Heritage bridges and more." });
  await page("world-map", "World map", [nb("html", { html: "<h1>Bridges of the world</h1><p>" + fmt(WC.world) + " bridges in " + fmt(WC.countries) + " countries and territories, from Wikidata. Rust dots are heritage-listed, dark red ones part of a World Heritage Site, gold ones have their own page. Click a dot for its photograph and record; filter by country, era, type and heritage. For the United States, see the <a href=\"map.html\">U.S. map</a> of every highway bridge.</p>" +
    '<div class="ob-wmap" role="region" aria-label="World map of bridges"></div>' })],
    { seo_title: "World map of bridges | Only Bridges", seo_description: "An interactive map of " + fmt(WC.world) + " bridges in " + fmt(WC.countries) + " countries, with heritage bridges highlighted." });
  await page("world-directory", "World directory", [nb("html", { html: "<h1>Search every bridge</h1><p>Search all " + fmt(WC.world) + " bridges in " + fmt(WC.countries) + " countries at once, by name, river, city or country (accents don't matter), or choose a country to browse it. The largest collections: " + top + ".</p><div class=\"ob-wdir\"></div>" })],
    { seo_title: "Search every bridge in the world | Only Bridges", seo_description: "Search and browse " + fmt(WC.world) + " bridges by country, with photographs, searchable by name, river and place, and filterable by era, type and heritage." });
  await page("world-bridge", "World bridge record", [nb("html", { html: '<div class="ob-wrecord"><p>Open a bridge from the <a href="world-map.html">world map</a> or the <a href="world-directory.html">world directory</a> to see its record.</p></div>' })],
    { seo_title: "Bridge record | Only Bridges", seo_description: "A bridge's record: when it was built, its type, length and heritage status, with its photograph and the bridges near it." });
  // the homepage gets a World section after the map (once)
  const home = P.index;
  const bd = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + home, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent);
  if (!JSON.stringify(bd.blocks).includes("world-map")) {
    const blocks = bd.blocks.slice(), at = blocks.findIndex((b) => b.type === "html" && /ob-map/.test(b.data.html || ""));
    blocks.splice(at + 1, 0, nb("columns", { heading: "And the rest of the world", style: "cards", areas: [
      { heading: fmt(WC.world) + " bridges", text: "<p>Every bridge outside the U.S. on Wikidata with a location, in " + fmt(WC.countries) + " countries and territories, " + fmt(WC.with_photo) + " of them with a photograph.</p>", button_text: "World map", button_link: "world-map" },
      { heading: fmt(WC.pages) + " famous bridges", text: "<p>The best-known bridges abroad, from the Pont du Gard to the Millau Viaduct, each with a photograph and its story.</p>", button_text: "World bridges", button_link: "world" },
      { heading: fmt(WC.whs) + " World Heritage bridges", text: "<p>Bridges inside UNESCO World Heritage Sites, and " + fmt(WC.heritage) + " protected heritage bridges in all.</p>", button_text: "By country", button_link: "world-directory" } ] }));
    await api("PATCH", "/api/pages/" + home, { blocks });
    say("homepage: World section added");
  }
  // and a search box for every bridge right under the hero (once)
  const bd2 = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + home, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent);
  if (!JSON.stringify(bd2.blocks).includes("ob-search")) {
    const blocks = bd2.blocks.slice(), at = blocks.findIndex((b) => b.type === "hero");
    blocks.splice(at + 1, 0, nb("html", { html: '<h2 class="ob-sr">Search</h2><div class="ob-search"></div><p class="ob-small" style="text-align:center">Every bridge in the catalogue, in ' + fmt(WC.countries) + ' countries. For U.S. highway bridges by road or structure number, use the <a href="directory.html">U.S. directory</a>.</p>' }));
    await api("PATCH", "/api/pages/" + home, { blocks });
    say("homepage: search box added");
  }
  say("pages: " + Object.keys(P).join(", "));

  // 4. menu and footer
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const links = (ch.header && ch.header.links) || [];
  if (!links.some((l) => l.link === "world-map")) {
    const at = links.findIndex((l) => l.link === "about");
    links.splice(at < 0 ? links.length : at, 0, { label: "World", link: "world-map" });
    ch.header.links = links;
  }
  ch.header.cta_text = "Search"; ch.header.cta_link = "world-directory";
  ch.footer = ch.footer || {}; ch.footer.columns = ch.footer.columns || [];
  if (!ch.footer.columns.some((c) => c.heading === "The world")) {
    ch.footer.columns.splice(1, 0, { heading: "The world", links: [["World map", "world-map"], ["Search every bridge", "world-directory"], ["Famous world bridges", "world"]].map(([label, link]) => ({ label, link })) });
  }
  ch.footer.copyright = "© {year} Tenshi Systems · Bridge data: FHWA National Bridge Inventory (public domain) and Wikidata (CC0) · Text from Wikipedia under CC BY-SA 4.0 · Pictures under the licence on each file";
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("menu and footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: bridges of the world" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OW_DONE = true;
})().catch((e) => { (window.OW_LOG = window.OW_LOG || []).push("STOPPED: " + e.message); window.OW_DONE = true; });
