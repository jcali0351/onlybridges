/* Only Bridges, world first: rewrites the site's own words so it reads as a site about the bridges of the world,
   with the United States as one (very deep) country in it. Run in a tab signed in to the CMS:
     window.OWF = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OWF.raw + "tools/cms-world-first.js")).text())
   It rewrites: the homepage (hero, search, stats, the world map, the feature "The bridges we cross", famous bridges of the world,
   then the U.S. in depth),
   the About page, the titles and descriptions of the U.S. pages (now "U.S. map", "U.S. directory", "Famous American
   bridges"), the World bridges page, the menu, the footer and the business profile (tagline, description, SEO).
   The counts come from data/cms/world_counts.json and data/cms/counts.json. Progress: window.OWF_LOG, window.OWF_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true }, window.OWF || {});
  const LOG = (window.OWF_LOG = []); window.OWF_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OWF]", m); };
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
  const sid = O.siteId;
  const W = await (await raw("data/cms/world_counts.json")).json(), U = await (await raw("data/cms/counts.json")).json();
  // OpenStreetMap's named bridges (tools/osm_bridges.py) join the totals: every bridge and every country across both
  let OSMI = []; try { OSMI = await (await raw("data/site/osm/index.json")).json(); } catch (e) {}
  const osmN = OSMI.reduce((s, c) => s + c[2], 0), CAT = W.world;
  W.world = CAT + osmN;
  try { const wc = (await (await raw("data/site/world/countries.json")).json()).map((c) => c[0]); W.countries = new Set(wc.concat(OSMI.map((c) => c[0]))).size; } catch (e) {}
  const BP = (await (await raw("data/site/nbi/blueprints.json")).json()).rows;
  const sheets = BP.reduce((s, b) => s + b[3], 0), surveys = BP.filter((b) => b[3]).length;
  // the biggest countries across both sources (the catalogue's top list plus OpenStreetMap's counts)
  const merged = {}; W.top.forEach((c) => { merged[c[0]] = [c[1], c[2]]; });
  OSMI.forEach((c) => { merged[c[0]] = [merged[c[0]] ? merged[c[0]][0] : c[1], (merged[c[0]] ? merged[c[0]][1] : 0) + c[2]]; });
  const big = Object.keys(merged).map((k) => [k, merged[k][0], merged[k][1]]).sort((a, b) => b[2] - a[2]);
  const top = big.filter((c) => c[0] !== "US").slice(0, 8).map((c) => c[1]).join(", ");

  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  const builder = async (id) => JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + id, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent);
  const cards = (heading, areas) => nb("columns", { heading, style: "cards", align: "left", background: "none", picture: "wide", widths: "equal",
    areas: areas.map(([h, text, bt, bl]) => ({ heading: h, text: "<p>" + text + "</p>", button_text: bt, button_link: bl, image: "" })) });

  // 1. the homepage
  const home = await builder(P.index);
  const hero = home.blocks.find((b) => b.type === "hero") || nb("hero", {});
  hero.data = Object.assign({}, hero.data, {
    kicker: "Bridges of the world",
    heading: "Only Bridges",
    text: fmt(W.world) + " bridges in " + fmt(W.countries) + " countries, from Roman aqueducts and medieval stone arches to the longest suspension spans on Earth. Search them, map them, see their photographs and blueprints, and check the inspection rating of every highway bridge in the United States.",
    button_text: "Explore the world map", button_link: "world-map", call_button: false });
  const blocks = [
    hero,
    nb("html", { html: '<h2 class="ob-sr">Search every bridge</h2><div class="ob-search"></div><p class="ob-small" style="text-align:center">Any bridge, any country: type a name, a river or a city. Accents don\'t matter.</p>' }),
    nb("html", { html: '<div class="ob-stats">' +
      '<a href="world-directory.html"><b>' + fmt(W.world) + "</b><span>bridges in the world catalogue</span></a>" +
      '<a href="world-directory.html"><b>' + fmt(W.countries) + "</b><span>countries and territories</span></a>" +
      '<a class="h" href="world-map.html"><b>' + fmt(W.whs) + "</b><span>bridges in UNESCO World Heritage Sites</span></a>" +
      '<a class="h" href="world-map.html"><b>' + fmt(W.heritage) + "</b><span>protected heritage bridges</span></a>" +
      '<a href="map.html"><b>' + fmt(U.nbi) + "</b><span>U.S. highway bridges with inspection ratings</span></a>" +
      '<a href="blueprints.html"><b>' + fmt(sheets) + "</b><span>sheets of bridge blueprints</span></a></div>" }),
    nb("html", { html: "<h2>The world map</h2><p>Every bridge in the catalogue, on one map: rust dots are heritage-listed, dark red ones stand inside a World Heritage Site, gold ones have their own page. Zoom in anywhere, filter by country, era, type and heritage, and click a dot for its photograph and record.</p>" +
      '<div class="ob-wmap" role="region" aria-label="World map of bridges"></div>' }),
    // the feature "The bridges we cross" (tools/build_essay.py), between the map and the famous bridges
    nb("html", { html: await (await raw("data/cms/home_essay.html")).text() }),
    nb("collection", { heading: "Famous bridges of the world", intro: "From the Pont du Gard to the Millau Viaduct: the best-known bridges on every continent, each with a photograph, its story, a map and its blueprints where they exist.",
      type_id: 38, layout: "cards", columns: "3", limit: 6, sort: "manual", filters: false, search: false, with_picture: false }),
    cards("Around the world", [
      [fmt(W.countries) + " countries", "Browse any country, from the " + fmt(big[0][2]) + " bridges of " + big[0][1] + " to the single crossings of the smallest islands. The biggest collections: " + top + ".", "By country", "world-directory"],
      [fmt(W.whs) + " World Heritage bridges", "Bridges inside UNESCO World Heritage Sites, and " + fmt(W.heritage) + " protected heritage bridges in all, highlighted on the map.", "World map", "world-map"],
      [fmt(W.pages * 2) + " bridges with their own page", "Two thousand famous bridges abroad and two thousand in the United States, each with photographs, its story, its condition where it is inspected, and a map.", "Famous bridges", "world"] ]),
    cards("The United States, bridge by bridge", [
      ["Every U.S. highway bridge", fmt(U.nbi) + " bridges from the federal National Bridge Inventory on one map, each with its own record and its latest inspection: good, fair or poor, part by part.", "U.S. map", "map"],
      ["Search by state", "Every bridge in a state by road, river, county or structure number, filtered by era, type, material, condition and historic status.", "U.S. directory", "directory"],
      ["Blueprints and history", fmt(surveys) + " bridges drawn by the Historic American Engineering Record, " + fmt(sheets) + " sheets of measured drawings, and " + fmt(U.listed + U.eligible + U.possibly) + " historic bridges.", "Blueprints", "blueprints"] ]),
    nb("collection", { heading: "Famous American bridges", intro: "Covered bridges, iron trusses, stone arches and suspension giants: the best-known bridges in the United States.",
      type_id: 37, layout: "cards", columns: "3", limit: 6, sort: "manual", filters: false, search: false, with_picture: false }) ];
  await api("PATCH", "/api/pages/" + P.index, { blocks,
    seo_title: "Only Bridges: " + fmt(W.world) + " bridges of the world, on a map and searchable",
    seo_description: "Search and map " + fmt(W.world) + " bridges in " + fmt(W.countries) + " countries, with photographs, blueprints, World Heritage bridges and the inspection ratings of every U.S. highway bridge." });
  say("homepage rewritten");

  // 2. About
  if (P.about) await api("PATCH", "/api/pages/" + P.about, { title: "About", blocks: [nb("text", { heading: "About Only Bridges", body:
    "<p>Only Bridges is a guide to the bridges of the world: " + fmt(W.world) + " of them in " + fmt(W.countries) + " countries and territories, on one map and in one search. It is built entirely from open data and free pictures, and it goes deepest where the public records do: in the United States, every highway bridge comes with its latest inspection.</p>" +
    "<h3>What is in it</h3><ul>" +
    "<li><strong>" + fmt(CAT) + " bridges from Wikidata</strong>, every bridge on Wikidata with a location: road and railway bridges, footbridges, viaducts, aqueducts and covered bridges, " + fmt(W.with_photo) + " of them with a photograph. Each has a record with its place, date, type, length and heritage status.</li>" +
    (osmN ? "<li><strong>" + fmt(osmN) + " more named bridges from OpenStreetMap</strong>, mapped by its volunteers in " + fmt(OSMI.length) + " countries (data &copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap contributors</a>, ODbL). Each has a record with what it carries, and its type and date where they are mapped.</li>" : "") +
    "<li><strong>" + fmt(W.pages * 2) + " famous bridges with their own page</strong>: " + fmt(W.pages) + " around the world and " + fmt(U.featured) + " in the United States, chosen by how well known and well documented they are, each with a photograph, the opening of its Wikipedia article, a map and a gallery.</li>" +
    "<li><strong>" + fmt(W.whs) + " bridges in UNESCO World Heritage Sites</strong> and " + fmt(W.heritage) + " protected heritage bridges.</li>" +
    "<li><strong>" + fmt(U.nbi) + " U.S. highway bridges</strong> from the 2025 National Bridge Inventory, every public-road bridge longer than 20 feet (6.1 m), each with its own record and its condition ratings. No other country publishes its bridge inspections this openly, so ratings appear only for U.S. bridges.</li>" +
    "<li><strong>" + fmt(sheets) + " sheets of blueprints</strong>: the measured drawings of " + fmt(surveys) + " bridges by the Historic American Engineering Record, at the Library of Congress.</li></ul>" +
    "<h3>Finding a bridge</h3><p>Use the search box on any page for any bridge in any country (accents don't matter), the <a href=\"world-map.html\">world map</a>, or browse <a href=\"world-directory.html\">by country</a>. For U.S. highway bridges by road, river or structure number, use the <a href=\"directory.html\">U.S. directory</a>.</p>" +
    "<h3>Where it comes from</h3><p>Wikidata (CC0) for the world catalogue; OpenStreetMap (ODbL) for the further named bridges; Wikipedia (CC BY-SA 4.0) for the stories; Wikimedia Commons for the photographs, each credited with its author and licence; the Federal Highway Administration's National Bridge Inventory and the Library of Congress (public domain) for U.S. records and drawings. See <a href=\"sources.html\">Sources</a>. A free public project from Tenshi Systems, not connected with any government agency.</p>" })],
    seo_title: "About Only Bridges: the bridges of the world", seo_description: "What is in Only Bridges: " + fmt(W.world) + " bridges in " + fmt(W.countries) + " countries, famous bridges with their own pages, World Heritage bridges, U.S. inspection ratings and HAER blueprints." });
  say("about rewritten");

  // 3. the U.S. pages say so, the world page says "of the world"
  const retitle = async (slug, title, seo_title, seo_description, h1) => {
    if (!P[slug]) return;
    const d = await builder(P[slug]);
    const b = d.blocks.map((x) => {
      if (h1 && x.type === "html" && x.data.html) x.data.html = x.data.html.replace(/<h1>[^<]*<\/h1>/, "<h1>" + h1 + "</h1>");
      if (h1 && x.type === "text" && x.data.heading) x.data.heading = h1;
      return x;
    });
    await api("PATCH", "/api/pages/" + P[slug], { title, blocks: b, seo_title, seo_description });
  };
  await retitle("map", "U.S. map", "Map of every U.S. bridge, historic bridges highlighted | Only Bridges", "An interactive map of " + fmt(U.nbi) + " highway bridges in the United States with their inspection ratings, filterable by state, era, type and historic status.", "The U.S. bridge map");
  await retitle("directory", "U.S. directory", "Directory of U.S. bridges by state | Only Bridges", "Search " + fmt(U.nbi) + " U.S. highway bridges by state, county, road, river, era, type, material, condition and historic status.", "The U.S. bridge directory");
  await retitle("bridges", "Famous American bridges", "Famous and historic American bridges | Only Bridges", fmt(U.featured) + " famous and historic U.S. bridges with photographs: covered bridges, trusses, arches, suspension and movable bridges.", "Famous American bridges");
  await retitle("historic", "Historic U.S. bridges", "Historic bridges of the United States | Only Bridges", "U.S. bridges listed on or eligible for the National Register of Historic Places, and Historic American Engineering Record surveys, on a map.", "Historic U.S. bridges");
  if (P.world) {
    const d = await builder(P.world);
    const b = d.blocks.map((x) => { if (x.type === "text") { x.data.heading = "Famous bridges of the world"; x.data.body = "<p>" + fmt(W.pages) + " of the best-known bridges on every continent, each with a photograph from Wikimedia Commons, the opening of its Wikipedia article, a map and a gallery: Roman aqueducts and medieval stone arches, the great suspension and cable-stayed spans, swing and bascule bridges, covered bridges and viaducts. Filter by country, era, type or heritage status, or search by name. For every one of the " + fmt(W.world) + " bridges in the catalogue, use the <a href=\"world-directory.html\">search</a> or the <a href=\"world-map.html\">world map</a>; for the United States, see <a href=\"bridges.html\">famous American bridges</a>.</p>"; } return x; });
    await api("PATCH", "/api/pages/" + P.world, { title: "Famous bridges", blocks: b, seo_title: "Famous bridges of the world | Only Bridges",
      seo_description: fmt(W.pages) + " famous bridges around the world with photographs and maps: suspension, arch, cable-stayed, truss and movable bridges, World Heritage bridges and more." });
  }
  say("page titles set");

  // 4. menu and footer
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.header.menu = "custom";
  const labs = (ch.header.links || []).map((l) => (l.label || "").trim().toLowerCase());
  const hasBridges = labs.indexOf("bridges") >= 0;
  const isFiveNav = labs.indexOf("home") >= 0 && hasBridges && labs.indexOf("contact") >= 0;
  if (isFiveNav || hasBridges) {
    // tools/cms-nav-five.js (or the earlier Bridges-parent installer) owns the top menu; do not flatten it
  } else {
    ch.header.links = [["World map", "world-map"], ["Famous bridges", "world"], ["Countries", "world-directory"], ["United States", "map"], ["Blueprints", "blueprints"], ["Webcams", "webcams"], ["History", "history"], ["About", "about"]].map(([label, link]) => ({ label, link }));
  }
  ch.header.cta_text = "Search"; ch.header.cta_link = "world-directory";
  ch.footer.about = "The bridges of the world: " + fmt(W.world) + " of them in " + fmt(W.countries) + " countries, with photographs, maps and blueprints, and the inspection ratings of every U.S. highway bridge. A free public project from Tenshi Systems, not connected with any government agency.";
  ch.footer.columns = [
    { heading: "The world", text: "", links: [["World map", "world-map"], ["Search every bridge", "world-directory"], ["Famous bridges of the world", "world"], ["Bridge blueprints", "blueprints"], ["Bridge webcams", "webcams"], ["Bridge graffiti", "graffiti"], ["A history of bridges", "history"]] },
    { heading: "United States", text: "", links: [["U.S. map", "map"], ["U.S. directory", "directory"], ["Famous American bridges", "bridges"], ["Historic U.S. bridges", "historic"]] },
    { heading: "About", text: "", links: [["About", "about"], ["Sources", "sources"], ["Contact", "contact"], ["Privacy", "privacy"], ["Terms", "terms"]] }
  ].map((c) => Object.assign(c, { links: c.links.map(([label, link]) => ({ label, link })) }));
  ch.footer.copyright = "© {year} Tenshi Systems · Data: Wikidata (CC0), FHWA NBI (public domain), © OpenStreetMap contributors (ODbL) · Text: Wikipedia, CC BY-SA 4.0 · Pictures: licence on each file";  // the CMS allows 200 characters
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("menu and footer set");

  // 5. the business profile (tagline, description, site-wide SEO); POST replaces it, so read it first
  const bizPage = await (await fetch("/sites/" + sid + "/business")).text();
  const biz = bizPage.match(/<script id="biz-data" type="application\/json">([\s\S]*?)<\/script>/);
  if (biz) {
    const profile = JSON.parse(biz[1]).profile || {};
    profile.company = Object.assign({}, profile.company, { tagline: "Bridges of the world",
      description: "Only Bridges maps and searches " + fmt(W.world) + " bridges in " + fmt(W.countries) + " countries, with photographs, blueprints, World Heritage bridges and the inspection ratings of every U.S. highway bridge. A free public project from Tenshi Systems." });
    profile.seo = Object.assign({}, profile.seo, { title: "Only Bridges: the bridges of the world",
      description: "A map and search of " + fmt(W.world) + " bridges in " + fmt(W.countries) + " countries, with photographs, blueprints and U.S. inspection ratings." });
    await api("POST", "/api/sites/" + sid + "/profile", profile);
    say("profile set");
  }

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: the bridges of the world, world first" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OWF_DONE = true;
})().catch((e) => { (window.OWF_LOG = window.OWF_LOG || []).push("STOPPED: " + e.message); window.OWF_DONE = true; });
