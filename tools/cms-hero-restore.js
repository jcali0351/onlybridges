/* Only Bridges: put the home hero back at the top of the home page.
   Someone removed the hero block from the home page in the CMS. This puts it back as a Custom HTML block
   holding the exact hero section from before the removal (eyebrow "Bridges of the world", h1 "Facebook but
   for Bridges", the paragraph, "Explore the world map" and "Visit Forum", and the
   media/golden-gate-bridge-dusk-29fafd-1600.webp background that the live OBHERO CSS swaps for the night photo).
   Run in a tab signed in to https://cms.tenshisystems.com:
     window.HR = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(HR.raw + "tools/cms-hero-restore.js")).text());
   deploy defaults to false (saves the page in the CMS, does not publish).
   Flags: window.HR_DONE, window.HR_LOG, window.HR_SNAPSHOT (home blocks JSON + every page's block count, taken
   before anything is written).
   Reads:  GET /sites/<sid>/pages (page ids + block counts), GET /sites/<sid>/builder/<homeId> (#builder-data blocks)
   Writes: PATCH /api/pages/<homeId> { blocks }   (only the home page; a native "hero" block already there is left alone)
           PUT /api/templates/<tpl>/file style.css (only its own OBHWRAP block, which cancels the Custom HTML
               wrapper's padding and width limit around the hero)
           POST /api/sites/<sid>/deploy (only with deploy: true)
   Safe to run twice: if a hero is already on the page nothing is added. */
(async () => {
  const O = Object.assign({ deploy: false }, window.HR || {});
  const LOG = (window.HR_LOG = []); window.HR_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[HR]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, {
        method,
        headers: { "X-Tenshi": "1", "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        credentials: "same-origin",
      });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }
    throw new Error(method + " " + url + " failed after retries");
  }

  // The exact hero section from /workspace/ob-home-restore/before.html
  const HERO_HTML = "<section class=\"hero at-hero hero-background obhero-night\">\n  <div class=\"wrap hero-in\">\n    <div class=\"hero-text\">\n      <p class=\"kicker\" data-edit=\"kicker\">Bridges of the world</p>\n      <h1 data-edit=\"heading\">Facebook but for Bridges</h1>\n      <p class=\"lead\" data-edit=\"text\">Connect with 273,177 bridges in 231 countries, from Roman aqueducts and medieval stone arches to the longest suspension spans on Earth. Search them, map them, see their photographs and blueprints, and check the inspection rating of every highway bridge in the United States. Also leave your mark on the bridges with graffiti for all to see. This is the most important website on bridges ever made.</p>\n      <div class=\"actions\">\n<a class=\"btn\" href=\"world-map.html\" data-edit=\"button_text\">Explore the world map</a>        <a class=\"btn btn-forum\" href=\"forum.html\">Visit Forum</a>\n      </div>\n    </div>\n  </div>\n</section>";

  // CSS: the Custom HTML block renders as <section class="band html-block"><div class="wrap">…</div></section>.
  // This cancels that wrapper's band padding and 1160px width so the hero is full-bleed like the native hero.
  const WRAP_CSS = [
    "/* Only Bridges: hero restored inside a Custom HTML block, full-bleed like the native hero. */",
    "html body main > section.band.html-block:has(> .wrap > section.hero.at-hero) { padding: 0 !important; background: none !important; }",
    "html body main > section.band.html-block:has(> .wrap > section.hero.at-hero) > .wrap { width: 100% !important; max-width: none !important; padding: 0 !important; margin: 0 !important; }",
    "html body section.hero.at-hero.obhero-night { --hero-img: url(\"https://raw.githubusercontent.com/jcali0351/onlybridges/fdabdea44cffda3f10cc4100dd8764b95906d210/img/hero/night-bridge-1920.webp\") !important; background-position: center, 50% 55% !important; min-height: calc(100vh - 72px) !important; min-height: calc(100svh - 72px) !important; display: flex !important; align-items: center !important; }",
    "@media (max-width: 1280px) { html body section.hero.at-hero.obhero-night { --hero-img: url(\"https://raw.githubusercontent.com/jcali0351/onlybridges/fdabdea44cffda3f10cc4100dd8764b95906d210/img/hero/night-bridge-1280.webp\") !important; } }",
    "@media (max-width: 700px) { html body section.hero.at-hero.obhero-night { --hero-img: url(\"https://raw.githubusercontent.com/jcali0351/onlybridges/fdabdea44cffda3f10cc4100dd8764b95906d210/img/hero/night-bridge-800.webp\") !important; background-position: center, 35% 50% !important; } }",
    "html body section.hero.at-hero.obhero-night > .hero-in { width: 100%; }",
  ].join("\n");
  const W_START = "/* OBHWRAP-START */", W_END = "/* OBHWRAP-END */";

  const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x))
    ? Object.keys(x).sort().reduce((o, kk) => { o[kk] = x[kk]; return o; }, {}) : x);

  // 1. site + template
  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const html = await (await fetch("/sites", { cache: "no-store", credentials: "same-origin" })).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi;
    let m;
    while ((m = re.exec(html))) { if (m[2] === "onlybridges") { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass HR.siteId = 96.");
  window.HR_SITE = sid; say("site " + sid);
  if (!tpl) {
    const ov = await (await fetch("/sites/" + sid, { cache: "no-store", credentials: "same-origin" })).text();
    const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/);
    if (tm) tpl = tm[1];
  }
  if (!tpl) tpl = "only-bridges";
  window.HR_TEMPLATE = tpl; say("template " + tpl);

  // 2. pages and their block counts
  async function listPages() {
    const html = await (await fetch("/sites/" + sid + "/pages", { cache: "no-store", credentials: "same-origin" })).text();
    const out = [];
    const re = /data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? · (\d+) blocks?/g;
    let m;
    while ((m = re.exec(html))) out.push({ id: +m[1], slug: m[2] || "index", blocks: +m[3] });
    return out;
  }
  const builder = async (id) => JSON.parse(new DOMParser().parseFromString(
    await (await fetch("/sites/" + sid + "/builder/" + id, { cache: "no-store", credentials: "same-origin" })).text(), "text/html")
    .querySelector("#builder-data").textContent);

  const pagesBefore = await listPages();
  const home = pagesBefore.find((p) => p.slug === "index");
  if (!home) throw new Error("Could not find the home page (index) of site " + sid + "; nothing was changed");
  const homeData = await builder(home.id);
  const before = Array.isArray(homeData.blocks) ? homeData.blocks : [];

  // SNAPSHOT before writing anything
  window.HR_SNAPSHOT = {
    takenAt: new Date().toISOString(),
    siteId: sid,
    homePageId: home.id,
    homeBlocks: JSON.parse(JSON.stringify(before)),
    homeBlocksJson: JSON.stringify(before),
    pages: pagesBefore.map((p) => ({ id: p.id, slug: p.slug, blocks: p.blocks })),
  };
  say("snapshot: home page " + home.id + " has " + before.length + " blocks; " + pagesBefore.length + " pages total");
  say("home block types before: " + before.map((b) => b.type).join(", "));

  // 3. is a hero already there?
  const isHero = (b) => b && (b.type === "hero" ||
    (b.type === "html" && /<section[^>]*class="[^"]*\bhero\b[^"]*at-hero/i.test((b.data && b.data.html) || "")) ||
    (b.type === "html" && /Facebook but for Bridges/.test((b.data && b.data.html) || "")));
  const heroIdx = before.findIndex(isHero);

  let wrote = false, expected = before;
  if (heroIdx >= 0) {
    say("a hero block is already on the home page (position " + (heroIdx + 1) + ", type " + before[heroIdx].type + "); nothing added");
  } else {
    const heroBlock = { id: "hrhero01", type: "html", data: { html: HERO_HTML } };
    expected = [heroBlock].concat(before);
    await api("PATCH", "/api/pages/" + home.id, { blocks: expected });
    wrote = true;
    say("saved the home page with the hero (Custom HTML block) at the top");
  }

  // 4. read back and diff against the snapshot
  const after = (await builder(home.id)).blocks || [];
  const pagesAfter = await listPages();
  const problems = [];
  const beforeStr = before.map(stable);
  if (heroIdx >= 0) {
    if (stable(after) !== stable(before)) problems.push("home blocks changed although a hero was already there");
  } else {
    if (after.length !== before.length + 1) problems.push("home block count is " + after.length + ", expected " + (before.length + 1));
    const first = after[0];
    if (!isHero(first)) problems.push("the first home block is not the hero");
    const storedHtml = (first && first.data && first.data.html) || "";
    if (storedHtml.indexOf("obhero-night") < 0) problems.push("the stored hero lost its obhero-night class (the night photo CSS needs it)");
    if (storedHtml.indexOf("Visit Forum") < 0 || storedHtml.indexOf("Explore the world map") < 0) problems.push("the stored hero lost a button");
    const rest = after.slice(1).map(stable);
    if (rest.length !== beforeStr.length || rest.some((s, i) => s !== beforeStr[i])) problems.push("a home block other than the new hero differs from the snapshot");
  }
  for (const p of pagesBefore) {
    if (p.id === home.id) continue;
    const q = pagesAfter.find((x) => x.id === p.id);
    if (!q) problems.push("page " + p.slug + " is missing after the change");
    else if (q.blocks !== p.blocks) problems.push("page " + p.slug + " block count changed " + p.blocks + " → " + q.blocks);
  }
  window.HR_DIFF = { before: before.map((b) => b.type), after: after.map((b) => b.type), problems };
  if (problems.length) {
    say("DIFF FAILED: " + problems.join("; "));
    if (wrote) {
      await api("PATCH", "/api/pages/" + home.id, { blocks: window.HR_SNAPSHOT.homeBlocks });
      say("put the home page back to the snapshot; not published");
    }
    throw new Error("Aborted before deploy: " + problems.join("; "));
  }
  say(heroIdx >= 0 ? "diff: no change to page blocks" :
    "diff: only change is the new hero block at the top; the other " + before.length + " home blocks are identical; other pages unchanged");

  // 5. CSS for the Custom HTML wrapper (own OBHWRAP block only)
  const heroIsHtml = isHero(after[0]) && after[0].type === "html";
  if (heroIsHtml) {
    let live = "";
    const r = await fetch("/t/" + tpl + "/style.css", { cache: "no-store", credentials: "same-origin" });
    if (r.ok) live = await r.text();
    if (live.length < 200) {
      const page = await (await fetch("/templates/" + tpl + "?file=style.css", { cache: "no-store", credentials: "same-origin" })).text();
      const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
      live = ta ? ta.value : "";
    }
    if (live.length < 200) {
      say("could not read style.css; skipped the OBHWRAP full-bleed CSS (hero is restored but may sit inside the wrapper's padding)");
    } else {
      const block = W_START + "\n" + WRAP_CSS + "\n" + W_END;
      let base = live.replace(/\n?\/\* OBHWRAP-START \*\/[\s\S]*?\/\* OBHWRAP-END \*\/\n?/g, "\n");
      const out = base.replace(/\s*$/, "\n\n") + block + "\n";
      if (out === live) say("style.css already has the OBHWRAP block");
      else { await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out }); say("added the OBHWRAP block at the end of style.css"); }
    }
  }

  // 6. deploy only when asked
  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: restore the home hero" });
    say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.HR_DONE = true;
})().catch((e) => {
  (window.HR_LOG = window.HR_LOG || []).push("STOPPED: " + e.message);
  window.HR_DONE = true;
  console.error(e);
});
