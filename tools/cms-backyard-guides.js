/* Only Bridges: add the five backyard bridge how-to guides (Custom HTML pages) to the live CMS.
   Run in a tab signed in to https://cms.tenshisystems.com. The one-liner (with the pinned commit that holds the images)
   is printed by:  python3 tools/build-backyard-guides.py --oneliner
     window.BG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(BG.raw + "tools/cms-backyard-guides.js")).text());
   deploy defaults to false (saves in the CMS, does not publish).
   Flags: window.BG_DONE, window.BG_LOG, window.BG_DIFF, window.BG_SNAPSHOT (every page's blocks, style.css and site.js, taken
   before anything is written).
   What it changes (and nothing else):
     1. creates 5 pages how-to-<guide> (Custom HTML blocks, images are pinned raw.githubusercontent URLs, hidden from the menu);
     2. how-to page: appends ONE Custom HTML block (class obby-index) with 5 cards; the existing index block is untouched;
     3. style.css: its own OBBY-START/OBBY-END comment block (figure/card CSS);
     4. site.js: adds the 5 guides as children of "Build Construction Project" in the OBNB How To dropdown (MENU.howto).
   Safety: refuses to run unless raw is a pinned commit and every image URL answers HEAD 200 (so nothing 404s live); snapshots
   every page; after writing, reads everything back and diffs: only the 5 new pages, the one added how-to block, the OBBY css
   block and the 5 menu entries may differ, all other pages (including the 8 existing guides) must be byte-identical (JSON of
   blocks). Any difference, or a stored page that lost its figures/text, puts everything back and stops before deploy.
   Safe to run twice (existing pages/blocks/menu entries/css are replaced in place, never duplicated).
   Reads:  /sites, /sites/<sid>/pages, /sites/<sid>/builder/<id>, /t/<tpl>/style.css, /t/<tpl>/site.js
   Writes: POST /api/sites/<sid>/pages, PATCH /api/pages/<id>, DELETE /api/pages/<id> (only pages this run created, on failure),
           PUT /api/templates/<tpl>/file, POST /api/sites/<sid>/deploy (only with deploy: true) */
(async () => {
  const O = Object.assign({ deploy: false }, window.BG || {});
  const LOG = (window.BG_LOG = []); window.BG_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[BG]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, y) => (o[y] = x[y], o), {}) : x);
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: { "X-Tenshi": "1", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const get = (u) => fetch(u, { cache: "no-store", credentials: "same-origin" });
  let sid = O.siteId, tpl = O.template;
  const css0 = "/* OBBY-START */", css1 = "/* OBBY-END */";
  const CSS = [css0,
    "/* Only Bridges: backyard bridge guides (figures, index cards). */",
    ".obgs-body figure.obby-fig { margin: 1.6rem 0; }",
    ".obgs-body figure.obby-fig img { display: block; width: 100%; height: auto; border-radius: 10px; background: #ECE8DF; }",
    ".obgs-body figure.obby-fig figcaption { font-size: .92rem; line-height: 1.5; color: #4A5560; margin-top: .6rem; }",
    ".obby-index h2 { font-size: 1.75rem; margin: 2.4rem 0 .6rem; color: #1F2A36; padding-top: .3rem; border-top: 3px solid var(--ob-rust, #C2552B); display: inline-block; }",
    ".obby-index .obgs-card img { aspect-ratio: 16 / 10; object-fit: cover; width: 100%; height: auto; }",
    css1].join("\n");

  // ---- 0. the pinned raw URL, the data, and every image URL must answer 200 ----
  if (!O.raw || !/^https:\/\/raw\.githubusercontent\.com\/jcali0351\/onlybridges\/[0-9a-f]{7,40}\/$/.test(O.raw)) throw new Error("BG.raw must be https://raw.githubusercontent.com/jcali0351/onlybridges/<commit hash>/ (a pinned commit, not a branch).");
  const dataRes = await fetch(O.raw + "data/cms/backyard/index.json", { cache: "no-store" });
  if (!dataRes.ok) throw new Error("data/cms/backyard/index.json is not in that commit (" + dataRes.status + "); run tools/build-backyard-guides.py and commit first");
  const data = await dataRes.json();
  if (!data.pages || data.pages.length !== 5 || data.total_images !== 61) throw new Error("expected 5 pages and 61 images in the data file");
  const urls = [];
  for (const p of data.pages) {
    if (!p.images.length || p.images.some((i) => !i.width || !i.height)) throw new Error(p.slug + ": an image has no size (the images were not all converted)");
    for (const i of p.images) urls.push(O.raw + i.path);
    if (p.hero) urls.push(O.raw + p.hero);
  }
  const uniq = Array.from(new Set(urls)), bad = [];
  for (let i = 0; i < uniq.length; i += 8) {
    await Promise.all(uniq.slice(i, i + 8).map(async (u) => { try { const r = await fetch(u, { method: "HEAD", cache: "no-store" }); if (!r.ok) bad.push(u + " " + r.status); } catch (e) { bad.push(u + " " + e.message); } }));
  }
  if (bad.length) throw new Error(bad.length + " image URL(s) would 404, nothing written: " + bad.slice(0, 5).join(" | "));
  say("data ok: 5 pages, 61 images; all " + uniq.length + " image URLs answer 200 at the pinned commit");
  const fill = (s) => s.split("{{RAW}}").join(O.raw);
  const nb = (id, html) => ({ id, type: "html", data: { html } });
  const newBlocks = (p) => p.blocks_html.map((h, i) => nb("bg" + p.n + "b" + String(i + 1).padStart(2, "0"), fill(h)));
  const idxHtml = () => '<div class="obby-index"><h2>Backyard bridge builds</h2><div class="obgs-cards">' + data.pages.map((p) =>
    '<a class="obgs-card" href="' + p.slug + '.html"><img src="' + O.raw + p.hero + '" loading="lazy" alt="' + p.hero_alt.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" width="' + p.hero_w + '" height="' + p.hero_h + '" decoding="async"><span class="obgs-card-body"><span class="obgs-tag">Backyard bridge guide ' + p.n + ' of 5</span><b>' + p.label + '</b><span>' + p.card_text.replace(/&/g, "&amp;").replace(/</g, "&lt;") + '</span></span></a>').join("") + "</div></div>";
  const IDX_ID = "bgindex01";

  // ---- 1. site, template, snapshot ----
  if (!sid) {
    const h = await (await get("/sites")).text(); const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi; let m;
    while ((m = re.exec(h))) { if (m[2] === "onlybridges") { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass BG.siteId = 96.");
  if (!tpl) { const ov = await (await get("/sites/" + sid)).text(); const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/); if (tm) tpl = tm[1]; }
  if (!tpl) tpl = "only-bridges";
  window.BG_SITE = sid; say("site " + sid + ", template " + tpl);
  async function listPages() {
    const html = await (await get("/sites/" + sid + "/pages")).text(); const out = []; const re = /data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? · (\d+) blocks?/g; let m;
    while ((m = re.exec(html))) out.push({ id: +m[1], slug: m[2] || "index", blocks: +m[3] });
    return out;
  }
  const builder = async (id) => JSON.parse(new DOMParser().parseFromString(await (await get("/sites/" + sid + "/builder/" + id)).text(), "text/html").querySelector("#builder-data").textContent);
  const blocksOf = async (id) => { const b = (await builder(id)).blocks; if (!Array.isArray(b)) throw new Error("could not read blocks of page " + id); return b; };
  async function readAll(pages) { const out = {}; for (let i = 0; i < pages.length; i += 6) await Promise.all(pages.slice(i, i + 6).map(async (p) => { out[p.slug] = await blocksOf(p.id); })); return out; }
  async function tplFile(name) { const r = await get("/t/" + tpl + "/" + name); const t = r.ok ? await r.text() : ""; if (t.length < 1000) throw new Error("could not read the template's " + name + " (" + r.status + "); nothing changed"); return t; }

  const pagesBefore = await listPages();
  if (pagesBefore.length < 10 || !pagesBefore.some((p) => p.slug === "index") || !pagesBefore.some((p) => p.slug === "how-to")) throw new Error("page list looks wrong (" + pagesBefore.length + " pages, need index and how-to); nothing changed");
  const blocksBefore = await readAll(pagesBefore);
  const cssBefore = await tplFile("style.css"), jsBefore = await tplFile("site.js");
  window.BG_SNAPSHOT = { takenAt: new Date().toISOString(), siteId: sid, pages: pagesBefore, blocks: JSON.parse(JSON.stringify(blocksBefore)), css: cssBefore, js: jsBefore };
  say("snapshot: " + pagesBefore.length + " pages, style.css " + cssBefore.length + " chars, site.js " + jsBefore.length + " chars");
  const slugs = data.pages.map((p) => p.slug);
  const existed = slugs.filter((s) => pagesBefore.some((p) => p.slug === s));
  if (existed.length) say("already exist (will be rewritten in place): " + existed.join(", "));

  // ---- 2. expected end state ----
  const howId = pagesBefore.find((p) => p.slug === "how-to").id, howBefore = blocksBefore["how-to"];
  const howExpected = howBefore.filter((b) => !(b && b.id === IDX_ID)).concat([nb(IDX_ID, idxHtml())]);
  const css1Re = /\n?\/\* OBBY-START \*\/[\s\S]*?\/\* OBBY-END \*\/\n?/g;
  const cssExpected = cssBefore.replace(css1Re, "\n").replace(/\s*$/, "\n\n") + CSS + "\n";
  // site.js: add the 5 guides under "Build Construction Project" inside the OBNB MENU
  const mi = jsBefore.indexOf("/* OBNB-START */"), me = jsBefore.indexOf("/* OBNB-END */");
  const vi = jsBefore.indexOf("var MENU = {", mi);
  if (mi < 0 || me < 0 || vi < 0 || vi > me) throw new Error("could not find the OBNB MENU in site.js; nothing changed");
  const jStart = vi + "var MENU = ".length; let depth = 0, jEnd = -1, inStr = false;
  for (let i = jStart; i < me; i++) { const c = jsBefore[i]; if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; } else if (c === '"') inStr = true; else if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) { jEnd = i + 1; break; } } }
  if (jEnd < 0) throw new Error("could not parse the OBNB MENU in site.js; nothing changed");
  const menuObj = JSON.parse(jsBefore.slice(jStart, jEnd));
  const grp = (menuObj.howto || []).find((x) => x.label === "Build Construction Project" && Array.isArray(x.children));
  if (!grp) throw new Error('the How To dropdown has no "Build Construction Project" group; nothing changed');
  const menuBefore = JSON.parse(JSON.stringify(menuObj));
  grp.children = grp.children.filter((c) => slugs.indexOf(c.link) < 0).concat(data.pages.map((p) => ({ label: p.label, link: p.slug })));
  const jsExpected = jsBefore.slice(0, jStart) + JSON.stringify(menuObj) + jsBefore.slice(jEnd);

  // ---- 3. write: pages, index block, template ----
  const created = [], pid = {}; let howWritten = false, cssWritten = false, jsWritten = false;
  async function revert(why) {
    say("REVERTING: " + why);
    try { if (howWritten) { await api("PATCH", "/api/pages/" + howId, { blocks: blocksBefore["how-to"] }); say("how-to page restored"); } } catch (e) { say("could not restore how-to: " + e.message); }
    try { if (cssWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssBefore }); say("style.css restored"); } } catch (e) { say("could not restore style.css: " + e.message); }
    try { if (jsWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsBefore }); say("site.js restored"); } } catch (e) { say("could not restore site.js: " + e.message); }
    for (const id of created) { try { await api("DELETE", "/api/pages/" + id); say("deleted new page " + id); } catch (e) { say("could not delete page " + id + ": " + e.message); } }
    for (const s of existed) { try { await api("PATCH", "/api/pages/" + pagesBefore.find((p) => p.slug === s).id, { blocks: blocksBefore[s] }); } catch (e) { say("could not restore " + s + ": " + e.message); } }
  }
  const problems = [];
  try {
    for (const p of data.pages) {
      let id = (pagesBefore.find((x) => x.slug === p.slug) || {}).id;
      if (!id) { const r = await api("POST", "/api/sites/" + sid + "/pages", { title: p.title, slug: p.slug }); id = r.id; created.push(id); }
      pid[p.slug] = id;
      const r = await api("PATCH", "/api/pages/" + id, { title: p.title, slug: p.slug, in_menu: false, blocks: newBlocks(p), seo_title: p.title, seo_description: p.seo_description });
      if (r && r.slug && r.slug !== p.slug) problems.push("page " + p.slug + " got the address " + r.slug);
      say("saved page " + p.slug + " (" + p.blocks_html.length + " blocks, " + p.images.length + " images)");
    }
    if (stable(howExpected) !== stable(howBefore)) { howWritten = true; await api("PATCH", "/api/pages/" + howId, { blocks: howExpected }); say("how-to: added the 5-card index block (existing block untouched)"); }
    else say("how-to: index block already in place");
    if (cssExpected !== cssBefore) { cssWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssExpected }); say("style.css: added the OBBY block"); }
    if (jsExpected !== jsBefore) { jsWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsExpected }); say("site.js: added the 5 guides to the How To dropdown"); }

    // ---- 4. read back and diff ----
    const pagesAfter = await listPages();
    const after = await readAll(pagesAfter);
    for (const p of pagesBefore) {
      if (!pagesAfter.some((x) => x.id === p.id)) problems.push("page " + p.slug + " disappeared");
      if (slugs.indexOf(p.slug) >= 0 || p.slug === "how-to") continue;
      if (stable(after[p.slug]) !== stable(blocksBefore[p.slug])) problems.push("page " + p.slug + " changed");
    }
    const extra = pagesAfter.filter((p) => !pagesBefore.some((x) => x.id === p.id)).map((p) => p.slug).sort();
    const wantExtra = slugs.filter((s) => !existed.includes(s)).sort();
    if (stable(extra) !== stable(wantExtra)) problems.push("new pages are [" + extra + "], expected [" + wantExtra + "]");
    const strip = (h) => h.replace(/\s+/g, "");
    for (const p of data.pages) {
      const got = after[p.slug] || [];
      if (got.length !== p.blocks_html.length) problems.push(p.slug + ": " + got.length + " blocks stored, expected " + p.blocks_html.length);
      const allHtml = got.map((b) => (b.data && b.data.html) || "").join("\n");
      const figs = (allHtml.match(/<figure class="obby-fig"/g) || []).length, imgs = (allHtml.match(/<img /g) || []).length;
      if (figs !== p.images.length || imgs !== p.images.length) problems.push(p.slug + ": " + figs + " figures / " + imgs + " imgs stored, expected " + p.images.length);
      for (const i of p.images) if (allHtml.indexOf(O.raw + i.path) < 0) problems.push(p.slug + ": image " + i.key + " URL missing after save");
      if ((allHtml.match(/<figcaption>/g) || []).length !== p.images.length) problems.push(p.slug + ": a figcaption was lost");
      if (/Illustration:\s/.test(allHtml.replace(/<figure[\s\S]*?<\/figure>/g, "")) || />\s*🖼/.test(allHtml)) problems.push(p.slug + ": a raw illustration marker is visible");
      p.blocks_html.forEach((h, i) => { const want = strip(fill(h).replace(/<[^>]+>/g, "")), have = strip(((got[i] && got[i].data && got[i].data.html) || "").replace(/<[^>]+>/g, "")); if (want !== have) problems.push(p.slug + ": block " + (i + 1) + " text differs from the source"); });
    }
    const howAfter = after["how-to"] || [];
    if (stable(howAfter.filter((b) => !(b && b.id === IDX_ID))) !== stable(howBefore.filter((b) => !(b && b.id === IDX_ID)))) problems.push("the existing how-to blocks changed");
    if (howAfter.length !== howExpected.length || !howAfter.some((b) => b && b.id === IDX_ID && ((b.data && b.data.html) || "").split('class="obgs-card"').length - 1 === 5)) problems.push("how-to does not hold exactly the old blocks plus the 5-card block");
    const cssAfter = await tplFile("style.css"), jsAfter = await tplFile("site.js");
    if (cssAfter.replace(css1Re, "\n").replace(/\s+$/, "") !== cssBefore.replace(css1Re, "\n").replace(/\s+$/, "")) problems.push("style.css differs outside the OBBY block");
    if (jsAfter !== jsExpected) problems.push("site.js is not exactly the expected text");
    const mAfter = JSON.parse(jsAfter.slice(jStart, jStart + JSON.stringify(menuObj).length));
    for (const k of Object.keys(menuBefore)) if (k !== "howto" && stable(mAfter[k]) !== stable(menuBefore[k])) problems.push("menu group " + k + " changed");
    window.BG_DIFF = { newPages: extra, problems, menu: grp.children.map((c) => c.label) };
    if (problems.length) throw new Error("DIFF FAILED: " + problems.join("; "));
    say("diff ok: only the 5 new pages, the added how-to block, the OBBY css block and 5 menu entries changed; " + (pagesBefore.length - 1) + " other pages are identical (incl. the 8 existing guides)");
  } catch (e) {
    window.BG_DIFF = window.BG_DIFF || { problems: [e.message] };
    await revert(e.message);
    throw new Error("Aborted before deploy: " + e.message);
  }

  // ---- 5. deploy only when asked ----
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: five backyard bridge how-to guides" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "")); }
  else say("not published (pass deploy: true to publish)");
  window.BG_DONE = true;
})().catch((e) => { (window.BG_LOG = window.BG_LOG || []).push("STOPPED: " + e.message); window.BG_DONE = true; console.error(e); });
