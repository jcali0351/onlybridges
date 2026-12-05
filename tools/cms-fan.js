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
  const DOWNLOADS = [["longest-bridges-usa.csv", "The 1,000 longest U.S. bridges"], ["oldest-bridges-usa.csv", "The 1,000 oldest U.S. bridges"], ["busiest-bridges-usa.csv", "The 1,000 busiest U.S. bridges"],
    ["poor-bridges-usa.csv", "Every U.S. bridge rated poor, busiest first"], ["states-usa.csv", "Every state: bridges, condition and the repair estimate"], ["counties-usa.csv", "Every county: bridges, poor bridges and the repair estimate"],
    ["longest-bridges-world.csv", "The 1,000 longest bridges in the world"], ["oldest-bridges-world.csv", "The 1,000 oldest bridges in the world"], ["famous-bridges-world.csv", "Every famous bridge with its own page"]];
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });
  const keepEssay = async (pid, blocks) => { try { const d = JSON.parse(new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/builder/" + pid, { cache: "no-store" })).text(), "text/html").querySelector("#builder-data").textContent); return blocks.concat((d.blocks || []).filter((b) => b.type === "html" && /ob-essay-page/.test((b.data || {}).html || ""))); } catch (e) { return blocks; } };

  // 1. the template: Atlas + our files, then the other sessions' labelled blocks, then our header (OBHDR) last
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  const withBlocks = async (tplName, path, base) => {
    const live = await (await fetch("/t/" + tplName + "/" + path, { cache: "no-store" })).text();
    const blocks = [...live.matchAll(/\/\* ([A-Z]{2,8})-START \*\/[\s\S]*?\/\* \1-END \*\//g)].filter((m) => !["OBHDR", "OBSOC", "OBFUN", "OBLIVE", "OBEXP", "OBRD", "OBWOW", "OBADP", "OBSTO", "OBFOR"].includes(m[1])).map((m) => m[0]);
    const ext = path === "style.css" ? "css" : "js", own = [];
    // our community code (cms/social.*) and our header (cms/header.*), each as a labelled block the other installers keep
    for (const [tag, file] of [["OBSOC", "social"], ["OBFUN", "fun"], ["OBLIVE", "live"], ["OBEXP", "explore"], ["OBRD", "roads"], ["OBWOW", "wow"], ["OBADP", "adopt"], ["OBSTO", "store"], ["OBFOR", "forum"], ["OBHDR", "header"]]) {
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

  // the games' data (tools/build_fun.py) and the free downloads
  if (O.fun !== false) {
    for (const f of ["bridgle", "bracket", "repair", "films"]) await put("fun/" + f + ".json", await (await raw("data/site/fun/" + f + ".json")).text());
    for (const f of DOWNLOADS) await put("downloads/" + f[0], await (await raw("data/site/downloads/" + f[0])).text());
    say("games data and " + DOWNLOADS.length + " downloads");
  }

  // 3. the place search on Bridges near me, and the webcam list from GitHub
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st0 = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st0.extra_hosts || []).concat(["nominatim.openstreetmap.org", "raw.githubusercontent.com", "onlybridges-wall.jcali0351.workers.dev", "server.arcgisonline.com", "wayback.maptiles.arcgis.com", "s3.amazonaws.com", "router.project-osrm.org"]))], report_only: !!st0.report_only });
  say("security hosts set");

  // 4. the pages
  const P = {};
  const loadPages = async () => { (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; }); };
  await loadPages();
  // the game and extras pages carry their card (tools/build_cards.py) as a hidden first picture: the CMS makes it the link preview
  const CARDS = ["bridgle", "bridge-madness", "truss-builder", "repair-bill", "bridges-in-film", "downloads", "extras", "forum", "passport", "near", "alerts"];
  async function page(slug, title, html, seoT, seoD, essay) {
    if (CARDS.includes(slug)) html = '<img src="https://onlybridges-wall.jcali0351.workers.dev/card/' + slug + '.jpg" alt="' + title.replace(/"/g, "") + ' on Only Bridges" width="1200" height="630" hidden loading="lazy">' + html;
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
  await page("bridgle", "Bridgle", "<h1>Bridgle</h1><p>One famous bridge a day. Guess it from a close-up photo that zooms out with every wrong guess: six tries, hints from the third. Share your score and come back tomorrow.</p><div class=\"ob-bridgle\"></div>",
    "Bridgle: the daily guess-the-bridge game | Only Bridges", "Guess today's famous bridge from a zoomed-in photo in six tries. A new bridge every day.");
  await page("bridge-madness", "Bridge Madness", "<h1>Bridge Madness</h1><p>Sixty-four of the world's best-known bridges, one winner. Vote in every match; each round lasts three days, and the bridges with the most votes go through until a champion is crowned. Then a new season begins.</p><div class=\"ob-bracket\"></div>",
    "Bridge Madness: vote for the world's greatest bridge | Only Bridges", "64 famous bridges go head to head. Vote in every round until one is crowned the world's greatest bridge.");
  await page("truss-builder", "Truss builder", "<h1>Truss builder</h1><p>Can you get the truck across? Build a bridge over the gap from wood and steel beams, then drive a truck over it and watch the forces flow: green beams are relaxed, red ones are close to snapping. Triangles are your friend. Learn why on <a href=\"how-bridges-work.html#truss\">how bridges work</a>.</p><div class=\"ob-truss\"></div>",
    "Truss builder: build a bridge and test it with a truck | Only Bridges", "A free bridge-building game: lay wood and steel beams, drive a truck over your truss and see whether it holds.");
  await page("repair-bill", "The repair bill", "<h1>The repair bill</h1><p>What would it cost to replace every bridge rated poor in the United States? A rough estimate for every state and county, from each poor bridge's size in the National Bridge Inventory.</p><div class=\"ob-repair\"></div>",
    "The bridge repair bill: what fixing every poor bridge would cost | Only Bridges", "A rough estimate of what replacing every bridge rated poor would cost, state by state and county by county.");
  await page("bridges-in-film", "Bridges in film", "<h1>Bridges in film</h1><p>Famous scenes shot on real bridges, from Vertigo under the Golden Gate to Inception on the Pont de Bir-Hakeim, on a map.</p><div class=\"ob-films\"></div>",
    "Bridges in film: famous movie scenes on real bridges | Only Bridges", "Famous film scenes on real bridges, from Vertigo and Superman on the Golden Gate to Inception in Paris, on a map.");
  await page("downloads", "Free data downloads", "<h1>Free data downloads</h1><p>The rankings and tables behind Only Bridges as CSV files, free to use. U.S. data comes from the FHWA National Bridge Inventory (public domain) and world data from Wikidata (CC0). A credit to Only Bridges is appreciated but not required.</p><ul class=\"ob-dl-list\">" +
    DOWNLOADS.map((d) => '<li><a href="downloads/' + d[0] + '" download>' + d[1] + "<small>" + d[0] + "</small></a></li>").join("") + "</ul>" +
    "<h2>Embed a bridge's condition</h2><p>Every U.S. bridge record has an <b>Embed this bridge's condition</b> box with one line of code: paste it into any web page and it shows the bridge's latest inspection rating, linked back to its record. Handy for local news stories about a bridge.</p>",
    "Free bridge data downloads (CSV) | Only Bridges", "Download the longest, oldest, busiest and poor bridges, and every state and county, as free CSV files.");
  const EXTRAS = [["adopt", "🛡", "Adopt a bridge", "Become a bridge's guardian: log visits, earn badges and a certificate."], ["bridgle", "🧩", "Bridgle", "Guess the day's famous bridge from a close-up photo, in six tries."], ["bridge-madness", "🏆", "Bridge Madness", "64 famous bridges, one champion. Vote in every round."],
    ["truss-builder", "🚚", "Truss builder", "Build a bridge from wood and steel and drive a truck over it."], ["passport", "🛂", "Bridge passport", "Collect the bridges you cross and earn badges."],
    ["repair-bill", "💸", "The repair bill", "What fixing every poor U.S. bridge would cost, state by state."], ["bridges-in-film", "🎬", "Bridges in film", "Famous movie scenes on real bridges, on a map."],
    ["downloads", "📊", "Free data", "The rankings and tables as free CSV files, and the embed badge."], ["news", "🚧", "Bridge news", "Closures, collapses, openings and demolitions, updated every few hours."],
    ["challenge", "🏁", "Spotter challenge", "A new theme every month and a leaderboard. Get crossing."], ["inspection-changes", "📉", "Inspection changes", "Which bridges got worse, and which got better, in the newest inventory."],
    ["timeline", "⏳", "The bridge timeline", "Watch America's bridges appear, decade by decade."], ["engineering", "📐", "The engineer's view", "How each bridge type carries its load, animated."],
    ["bridge-or-not", "🤔", "Bridge or not?", "Ten photos: a bridge, or a dam, pier or lock? Beat the leaderboard."], ["street-view", "🌐", "Bridge Street View", "Stand on famous bridges in 360° and look around."],
    ["camwall", "📹", "Live bridge wall", "Two thousand live webcams pointed at bridges, refreshing."], ["city", "🏙", "Your city's bridge story", "Every bridge in your town: oldest, worst, when they were built."],
    ["poster", "🖼", "Bridge posters", "Make a free print-ready poster of any bridge."], ["sounds", "🔊", "Bridge sounds", "Listen to bridges hum, sing and rumble, and add your own."]];
  await page("extras", "Games & Extras", "<h1>Games &amp; Extras</h1><p>Play, vote, build and dig into the numbers.</p><div class=\"ob-extras\">" +
    EXTRAS.map((e) => '<a href="' + e[0] + '.html"><span aria-hidden="true">' + e[1] + "</span><b>" + e[2] + "</b><small>" + e[3] + "</small></a>").join("") + "</div>",
    "Games & Extras: bridge games, votes and free data | Only Bridges", "Bridgle, Bridge Madness, the truss builder, the bridge passport, the repair bill, bridges in film and free data downloads.");
  say("games and extras pages");
  // the living parts (cms/live.*): bridge news, the spotter challenge, the latest inspection changes
  await put("live/changes.json", await (await raw("data/site/live/changes.json")).text());
  await page("news", "Bridge news", "<h1>Bridge news</h1><p>Bridge closures, crashes and collapses, openings, demolitions and repairs from around the world, gathered every few hours.</p><div class=\"ob-news\"></div>",
    "Bridge news: closures, collapses, openings and demolitions | Only Bridges", "The latest bridge news from around the world: closures, crashes and collapses, openings, demolitions and repairs, updated every few hours.");
  await page("challenge", "Spotter challenge", "<h1>The spotter challenge</h1><p>A new theme every month. Cross bridges that fit it, add them to your bridge passport and climb the leaderboard.</p><div class=\"ob-challenge\"></div>",
    "The monthly bridge spotter challenge | Only Bridges", "A new bridge-spotting theme every month: cross bridges that fit, add them to your passport and climb the leaderboard.");
  await page("low-clearance", "Truck & RV bridge checker", "<h1>Truck &amp; RV bridge checker</h1><p class=\"ob-lead\">Too tall for that bridge? Enter your trip and your vehicle's height, and we'll check every low bridge, weight-limited and closed bridge on up to three routes, and point you to the one without any.</p><div class=\"ob-lowbridge\"></div>",
    "Truck & RV low bridge checker: find low clearances on your route | Only Bridges", "Check your route for low bridges, weight limits and closed bridges before you go. Free, for trucks, RVs, buses and box trucks, from federal bridge data and OpenStreetMap.");
  await page("life", "Bridges of your life", "<h1>Bridges of your life</h1><p class=\"ob-lead\">How many times have you crossed your bridges? Add the trips you make every week, now or years ago, and see every bridge on them, how often you have crossed each one, and the one you have crossed most.</p><div class=\"ob-life\"></div>",
    "Bridges of your life: how many bridges have you crossed? | Only Bridges", "Add your regular trips and find out how many times you've crossed each bridge, your most-crossed bridge and the oldest one on your way.");
  await put("live/lifts.json", await (await raw("data/site/live/lifts.json")).text());
  await page("strikes", "Bridge strikes", "<h1>Bridge strikes</h1><p class=\"ob-lead\">Trucks that don't fit, barges that drift, floods that rise: a live map of bridges that have been hit, reported by people who saw it, with the most-struck bridges and the latest crashes in the news.</p><div class=\"ob-strikes\"></div>",
    "Bridge strikes: a live map of bridges hit by trucks, boats and floods | Only Bridges", "Report a bridge hit by a truck, bus, RV, boat or flood, see the most-struck bridges and the latest bridge crashes in the news.");
  await page("is-it-up", "Is the drawbridge up?", "<h1>Is the drawbridge up?</h1><p class=\"ob-lead\">The busiest drawbridges, lift bridges and swing bridges in the United States, with their latest status reported by drivers. Stuck at one? Tell everyone behind you.</p><div class=\"ob-lifts\"></div>",
    "Is the drawbridge up? Live status of the busiest U.S. drawbridges | Only Bridges", "Live, driver-reported status of America's 150 busiest drawbridges, lift and swing bridges. See if it's up before you go, and report it when you're there.");
  const STP = await (await raw("data/cms/statistics.json")).json();
  await page(STP.slug, STP.title, STP.html, STP.seo_title, STP.seo_description);
  const CH = await (await raw("data/cms/changes.json")).json();
  await page(CH.slug, CH.title, CH.html, CH.seo_title, CH.seo_description);
  say("news, challenge and inspection changes pages");
  // explore (cms/explore.*): the timeline, the force diagrams and 3D
  for (const f of ["maplibre-gl-csp.js", "maplibre-gl-csp-worker.js", "maplibre-gl.css", "maplibre-gl-LICENSE.txt"]) await put("vendor/" + f, await (await raw("vendor/" + f)).text());
  await put("live/timeline.json", await (await raw("data/site/live/timeline.json")).text());
  await put("nbi/pages.json", await (await raw("data/cms/seo/pages.json")).text());
  await page("timeline", "The bridge timeline", "<h1>How America built its bridges</h1><p>Watch the U.S. highway bridge network grow, decade by decade, from the stone arches of the 1800s through the interstate boom. Press play, or drag through the decades.</p><div class=\"ob-timeline\"></div>",
    "How America built its bridges: a decade-by-decade map | Only Bridges", "Watch more than 620,000 U.S. highway bridges appear on the map, decade by decade, from the 1800s to today.");
  await page("engineering", "How bridge types carry loads", "<h1>The engineer's view</h1><p>Every bridge does one job: carry a load across a gap and down into the ground. Each type does it differently. Pick one and watch a truck cross: blue parts are being squeezed, red parts stretched, and the dashes show the load flowing to the supports.</p><div class=\"ob-forces\"></div><p>More on <a href=\"how-bridges-work.html\">how bridges work</a>, or try building one in the <a href=\"truss-builder.html\">truss builder</a>.</p>",
    "How bridges carry loads: beam, truss, arch, suspension and cable-stayed | Only Bridges", "Animated diagrams of how each bridge type carries its load: which parts are squeezed, which are stretched, and where the weight goes.");
  say("explore pages");
  // wow (cms/wow.*): the bridge wall, posters, city stories, Bridge or not?, street view and sounds
  for (const f of ["pannellum.js", "pannellum.css", "pannellum-LICENSE.txt"]) await put("vendor/" + f, await (await raw("vendor/" + f)).text());
  for (const f of ["wall", "panos", "sounds", "game"]) await put("wow/" + f + ".json", await (await raw("data/site/wow/" + f + ".json")).text());
  await page("camwall", "Live bridge wall", "<h1>The live bridge wall</h1><p class=\"ob-lead\">Right now, on bridges everywhere: every public webcam we know that looks at a bridge, refreshed every minute. Filter by bridge, road or state, or put it on full screen.</p><div class=\"ob-camwall\"></div>",
    "Live bridge webcams: 2,000 cameras on bridges right now | Only Bridges", "A wall of live traffic and port webcams pointed at bridges across the United States, refreshed every minute.");
  await page("poster", "Bridge posters", "<h1>Make a bridge poster</h1><p class=\"ob-lead\">Your bridge, from above, ready to print and frame. Search any bridge in the world, pick a style and download it free. Every bridge page has a <b>Make a poster</b> button too.</p><div class=\"ob-poster\"></div>",
    "Free bridge posters: print any bridge from above | Only Bridges", "Make a free print-ready poster of any bridge in the world from satellite imagery, in satellite, blueprint or minimal style.");
  await page("city", "Your city's bridge story", "<h1>Your city's bridge story</h1><p class=\"ob-lead\">Every town is held together by its bridges. Type a U.S. city or town to see how many it has, when they were built, the oldest one still standing and the ones that need help, then take the tour.</p><div class=\"ob-city\"></div>",
    "Your city's bridge story: every bridge in your town | Only Bridges", "How many bridges does your city have, how old are they and which need repair? A bridge story for any U.S. city or town, with a map tour.");
  await page("bridge-or-not", "Bridge or not?", "<h1>Bridge or not?</h1><p class=\"ob-lead\">Ten photos. Some are famous bridges; some are dams, piers, locks and weirs dressed up as bridges. How sharp is your eye? Fastest perfect score tops the leaderboard.</p><div class=\"ob-bornot\"></div>",
    "Bridge or not? The photo game | Only Bridges", "Can you tell a bridge from a dam, pier or lock? Ten photos, one leaderboard.");
  await page("street-view", "Bridge Street View", "<h1>Bridge Street View</h1><p class=\"ob-lead\">Stand in the middle of famous bridges and look around: 360° photos taken on and around bridges, shared by photographers on Wikimedia Commons.</p><div class=\"ob-street\"></div>",
    "Bridge Street View: 360° panoramas of famous bridges | Only Bridges", "Look around from the middle of famous bridges in 360° panoramas from Wikimedia Commons.");
  await page("sounds", "Bridge sounds", "<h1>Bridge sounds</h1><p class=\"ob-lead\">Bridges are never silent. The Golden Gate sings in the wind, steel grates hum under tires, trains thunder over the Øresund. Listen on the map, and record the bridges near you.</p><div class=\"ob-sounds\"></div>",
    "Bridge sounds: a map of what bridges sound like | Only Bridges", "Listen to bridges: the singing Golden Gate, humming grated decks, trains and horses crossing. Add your own recordings to the map.");
  say("wow pages");
  await page("adopt", "Adopt a bridge", "<h1>Adopt a bridge</h1><p class=\"ob-lead\">Every bridge deserves someone who cares. Become a bridge's guardian: visit it, keep its logbook, raise the alarm when it needs help, and earn points, badges and a certificate to frame. Free, and open to everyone.</p><div class=\"ob-adopt-hub\"></div>",
    "Adopt a bridge: become a bridge's guardian | Only Bridges", "Adopt any bridge for free: keep its logbook, report its condition, earn badges and a guardian certificate, and find the bridges near you that need someone.");
  say("adopt page");
  // the bridge shop (cms/store.*; tools/build_store.py): its artwork module and data, and its pages
  await put("store/art.js", await (await raw("cms/store-art.js")).text());
  for (const f of ["catalog", "products"]) await put("store/" + f + ".json", await (await raw("data/site/store/" + f + ".json")).text());
  await page("shop", "The bridge shop", "<h1>The bridge shop</h1><div class=\"ob-shop\"></div>",
    "The bridge shop: T-shirts, mugs, magnets and posters of any bridge | Only Bridges", "Bridge T-shirts, coffee mugs, fridge magnets and posters of almost 900,000 bridges, drawn from each bridge's real data, printed to order and shipped worldwide.");
  await page("product", "Bridge gifts", "<h1>Bridge gifts</h1><div class=\"ob-product\"></div>",
    "Bridge T-shirts, mugs, magnets and posters | Only Bridges", "Your bridge on a T-shirt, coffee mug, fridge magnet or poster, in blueprint, line drawing or badge style. Printed to order and shipped worldwide.");
  await page("cart", "Your cart", "<h1>Your cart</h1><div class=\"ob-cart\"></div>", "Your cart | Only Bridges", "Your bridge shop cart.");
  await page("order", "Your order", "<h1>Your order</h1><div class=\"ob-order\"></div>", "Your order | Only Bridges", "Your Only Bridges order.");
  await page("shop-admin", "Shop orders", "<h1>Shop orders</h1><p>For the site's moderators: every order, its payment and its progress at Printful. The moderator key stays in this browser tab.</p><div class=\"ob-shop-admin\"></div>", "Shop orders | Only Bridges", "Shop orders for moderators.");
  say("shop pages");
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
  for (const [label, link] of [["Bridges near me", "near"], ["Bridge rankings", "rankings"], ["Forum", "forum"], ["Bridge passport", "passport"], ["How bridges work", "how-bridges-work"], ["Bridge disasters", "bridge-disasters"], ["Bridge trips", "bridge-trips"], ["Buying a bridge", "buying-a-bridge"], ["Bridgle", "bridgle"], ["Bridge Madness", "bridge-madness"], ["Truss builder", "truss-builder"], ["The repair bill", "repair-bill"], ["Bridges in film", "bridges-in-film"], ["Free data", "downloads"]]) {
    const c = room(); if (has(link)) continue; if (c) c.links.push({ label, link }); else say("no footer room for " + label);
  }
  // the main menu: Games & Extras before Forum (header.js turns it into a dropdown)
  const hl = ch.header.links || (ch.header.links = []);
  if (!hl.some((x) => x.link === "shop")) { const ei = hl.findIndex((x) => x.link === "extras" || x.link === "forum"); hl.splice(ei < 0 ? hl.length : ei, 0, { label: "Shop", link: "shop" }); }
  if (!hl.some((x) => x.link === "extras")) { const fi = hl.findIndex((x) => x.link === "forum"); hl.splice(fi < 0 ? hl.length : fi, 0, { label: "Games & Extras", link: "extras" }); }
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("footer and menu set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: new header, visitor photos, near me, rankings, history, faster files" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OFN_DONE = true;
})().catch((e) => { (window.OFN_LOG = window.OFN_LOG || []).push("STOPPED: " + e.message); window.OFN_DONE = true; });
