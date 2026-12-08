/* Only Bridges: add the bridge engineering careers guide (ONE Custom HTML page) to the CMS and put it at the end of the About dropdown.
   Run in a tab signed in to https://cms.tenshisystems.com ON THE /sites PAGE (never a builder tab). The one-liners (with the
   pinned commit) are printed by:  python3 tools/build-careers.py --oneliner
     window.CR = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", check: true };   // check only, no writes
     window.CR = { raw: "..." };                                                                              // save in the CMS, do not publish
     window.CR = { raw: "...", deploy: true };                                                                // save + publish
     eval(await (await fetch(CR.raw + "tools/cms-careers.js")).text());
   Flags set by the run: window.CR_DONE, window.CR_LOG, window.CR_DIFF, window.CR_SNAPSHOT (every page's blocks, style.css, site.js,
   page list, taken before anything is written), window.CR_SITE.
   What it changes (and nothing else):
     1. creates/rewrites ONE page  bridge-engineering-careers  (13 Custom HTML blocks, 13 figures, hidden from the menu; images are
        pinned raw.githubusercontent URLs);
     2. site.js: {"label":"Bridge engineering careers","link":"bridge-engineering-careers"} appended at the END of MENU.about inside the
        OBNB block. The blog deploy adds {"label":"Blog","link":"blog"} at the end of MENU.about first, so this lands after Blog; if Blog
        is not there yet the careers entry is still appended at the end (either case works);
     3. style.css: its own OBCAREERS-START/OBCAREERS-END block (figures, captions, the salary table with sideways scrolling, Sources links).
   Safety:
     A. Saved vs published: before writing anything, every CMS page's saved state (/sites/<id>/preview/<slug>) is compared with the
        published build served by the CMS itself (/s/<subdomain>/<slug>.html, same origin: the live onlybridges domain is never fetched
        from the CMS tab, it sends no CORS header), and the template's style.css and site.js are compared with the published ones. Any
        difference means an unpublished change (a draft, e.g. John's pending edit) exists: the run stops before writing and lists it.
        The careers page, the OBCAREERS css block and the careers menu entry are left out of the comparison (they are this script's own).
     B. API only. Refuses to run in a builder tab.
     C. Snapshot -> write -> read back -> diff. Only the careers page, the OBCAREERS block and the one menu entry may differ; anything
        else (another page changed, a stripped element, ...) puts everything back and stops before deploy.
     D. Refuses unless raw is a pinned commit, the data is complete (13 images) and every image URL answers HEAD 200.
     E. Deploys (POST /api/sites/96/deploy) only with deploy: true.  F. Idempotent: a second run rewrites in place, never duplicates.
   Reads:  /sites, /sites/<sid>/pages, /sites/<sid>/builder/<id> (data only), /sites/<sid>/preview/<slug>, /s/<sub>/<slug>.html,
           /t/<tpl>/style.css|site.js, the pinned raw data and images
   Writes: POST /api/sites/<sid>/pages, PATCH /api/pages/<id>, DELETE /api/pages/<id> (only a page this run created, on failure),
           PUT /api/templates/<tpl>/file, POST /api/sites/<sid>/deploy (only with deploy: true). None of these in check mode. */
(async () => {
  const O = Object.assign({ deploy: false, check: false, subdomain: "onlybridges", allowDiff: [] }, window.CR || {});
  const LOG = (window.CR_LOG = []); window.CR_DONE = false; window.CR_DIFF = null;
  const say = (m) => { LOG.push(m); console.log("[CR]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, y) => (o[y] = x[y], o), {}) : x);
  if (/\/builder\//.test(location.pathname) || !/^\/sites(\/|$)/.test(location.pathname)) throw new Error("Run this on the CMS /sites page (not a builder tab). Nothing changed.");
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
  const SLUG = "bridge-engineering-careers", N_IMG = 13;
  const ENTRY = { label: "Bridge engineering careers", link: SLUG };
  const css0 = "/* OBCAREERS-START */", css1 = "/* OBCAREERS-END */";
  const cssRe = /\n?\/\* OBCAREERS-START \*\/[\s\S]*?\/\* OBCAREERS-END \*\/\n?/g;
  const CSS = [css0,
    "/* OBCAREERS: Only Bridges bridge engineering careers guide (About submenu). Scoped to .obcr / .obcr-fig. Classes only, no image links. */",
    ".obcr figure.obcr-fig { margin: 1.6rem 0; }",
    ".obcr figure.obcr-fig img { display: block; width: 100%; max-width: 100%; height: auto; border-radius: 10px; background: #ECE8DF; }",
    ".obcr figure.obcr-fig figcaption { font-size: .92rem; line-height: 1.5; color: #4A5560; margin-top: .6rem; }",
    ".obcr .obcr-table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; margin: 1.4rem 0; border: 1px solid #D9E1EA; border-radius: 10px; background: #fff; }",
    ".obcr table.obcr-table { width: 100%; min-width: 560px; border-collapse: collapse; margin: 0; font-size: .95rem; line-height: 1.45; }",
    ".obcr table.obcr-table thead th { background: #1f2a36; color: #fff; text-align: right; font-weight: 600; padding: 10px 14px; white-space: nowrap; border: 0; }",
    ".obcr table.obcr-table thead th:first-child { text-align: left; }",
    ".obcr table.obcr-table tbody th, .obcr table.obcr-table td { padding: 10px 14px; border: 0; border-top: 1px solid #E6ECF2; vertical-align: top; }",
    ".obcr table.obcr-table tbody th { text-align: left; font-weight: 600; color: #1f2a36; }",
    ".obcr table.obcr-table td { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }",
    ".obcr table.obcr-table tbody tr:nth-child(even) th, .obcr table.obcr-table tbody tr:nth-child(even) td { background: #F4F8FC; }",
    ".obcr p a[href^=\"http\"], .obcr li a[href^=\"http\"] { color: #1c6fb0; text-decoration: underline; text-underline-offset: 2px; overflow-wrap: anywhere; }",
    ".obcr p a[href^=\"http\"]:hover, .obcr li a[href^=\"http\"]:hover { color: #E07B39; }",
    "@media (max-width: 600px) {",
    "  .obcr figure.obcr-fig { margin: 1.2rem 0; }",
    "  .obcr figure.obcr-fig figcaption { font-size: .86rem; }",
    "  .obcr table.obcr-table { font-size: .86rem; min-width: 520px; }",
    "  .obcr table.obcr-table thead th, .obcr table.obcr-table tbody th, .obcr table.obcr-table td { padding: 8px 10px; }",
    "}",
    css1].join("\n");

  // ---- 0. the pinned raw URL, the data, and every image URL must answer HEAD 200 ----
  if (!O.raw || !/^https:\/\/raw\.githubusercontent\.com\/jcali0351\/onlybridges\/[0-9a-f]{7,40}\/$/.test(O.raw)) throw new Error("CR.raw must be https://raw.githubusercontent.com/jcali0351/onlybridges/<commit hash>/ (a pinned commit, not a branch). Nothing changed.");
  const dataRes = await fetch(O.raw + "data/cms/careers/index.json", { cache: "no-store" });
  if (!dataRes.ok) throw new Error("data/cms/careers/index.json is not in that commit (" + dataRes.status + "); run tools/build-careers.py and commit first. Nothing changed.");
  const data = await dataRes.json();
  const P = data.page || {};
  if (!data.complete || data.total_images !== N_IMG || !P.blocks_html || !P.images || P.images.length !== N_IMG) throw new Error("the careers data is incomplete (13 images expected); nothing changed");
  if (P.slug !== SLUG || !Array.isArray(P.block_ids) || P.block_ids.length !== P.blocks_html.length) throw new Error("unexpected page address or block ids in the data; nothing changed");
  if (!data.nav || data.nav.link !== SLUG || data.nav.label !== ENTRY.label) throw new Error("unexpected nav entry in the data; nothing changed");
  const figsIn = P.blocks_html.join("\n");
  if ((figsIn.match(/<figure class="obcr-fig"/g) || []).length !== N_IMG || /Illustration:/.test(figsIn.replace(/<figure[\s\S]*?<\/figure>/g, ""))) throw new Error("the careers data does not hold exactly 13 figures or still has a marker; nothing changed");
  const uniq = Array.from(new Set(P.images.map((i) => O.raw + i.path))), badUrls = [];
  if (P.images.some((i) => !i.width || !i.height)) throw new Error("an image has no size in the data; nothing changed");
  for (let i = 0; i < uniq.length; i += 8) await Promise.all(uniq.slice(i, i + 8).map(async (u) => { try { const r = await fetch(u, { method: "HEAD", cache: "no-store" }); if (!r.ok) badUrls.push(u + " " + r.status); } catch (e) { badUrls.push(u + " " + e.message); } }));
  if (badUrls.length) throw new Error(badUrls.length + " image URL(s) would 404, nothing written: " + badUrls.slice(0, 5).join(" | "));
  say("data ok: 1 page (" + SLUG + "), " + P.blocks_html.length + " blocks, 13 images; all " + uniq.length + " image URLs answer 200 at the pinned commit");
  const fill = (s) => s.split("{{RAW}}").join(O.raw);
  const nb = (id, h) => ({ id, type: "html", data: { html: h } });
  const wantBlocks = P.blocks_html.map((h, i) => nb(P.block_ids[i], fill(h)));

  // ---- 1. site, template, snapshot ----
  if (!sid) {
    const h = await (await get("/sites")).text(); const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi; let m;
    while ((m = re.exec(h))) { if (m[2] === O.subdomain) { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain " + O.subdomain + "). Pass CR.siteId = 96. Nothing changed.");
  if (!tpl) { const ov = await (await get("/sites/" + sid)).text(); const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/); if (tm) tpl = tm[1]; }
  if (!tpl) tpl = "only-bridges";
  window.CR_SITE = sid; say("site " + sid + ", template " + tpl + (O.check ? "  [CHECK ONLY: nothing will be written]" : ""));
  async function listPages() {
    const h = await (await get("/sites/" + sid + "/pages")).text(); const out = []; const re = /data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? · (\d+) blocks?/g; let m;
    while ((m = re.exec(h))) out.push({ id: +m[1], slug: m[2] || "index", blocks: +m[3] });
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
  window.CR_SNAPSHOT = { takenAt: new Date().toISOString(), siteId: sid, pages: pagesBefore, blocks: JSON.parse(JSON.stringify(blocksBefore)), css: cssBefore, js: jsBefore };
  say("snapshot: " + pagesBefore.length + " pages, style.css " + cssBefore.length + " chars, site.js " + jsBefore.length + " chars");
  const existed = pagesBefore.some((p) => p.slug === SLUG);
  if (existed) say(SLUG + " already exists (will be rewritten in place)");

  // ---- 2. Step A: saved state vs the published site (same origin, /s/<subdomain>/) ----
  const liveBase = O.liveBase || ("/s/" + O.subdomain + "/");
  const normHref = (h) => { h = String(h || "").trim().replace(/^https?:\/\/onlybridges\.tenshisystems\.com/i, "").replace(/^\/sites\/\d+\/preview\//, "").replace(/^\/s\/[a-z0-9-]+\//, "").replace(/\?[^#]*/, "").replace(/^\//, "").replace(/\.html(?=#|$)/, ""); return h === "index" ? "" : h; };
  const normImg = (s) => String(s || "").replace(/[?#].*$/, "").split("/").pop().replace(/-(320|800|1600)(?=\.[a-z0-9]+$)/i, "").replace(/\.[a-z0-9]+$/i, "");
  function fp(h) {
    const doc = new DOMParser().parseFromString(h, "text/html");
    doc.querySelectorAll("script,style,noscript,template,iframe,svg").forEach((n) => n.remove());
    const root = doc.querySelector("main") || doc.body;
    const q = (s) => Array.from(root.querySelectorAll(s));
    return { text: root.textContent.replace(/\s+/g, " ").trim(), imgs: q("img").map((i) => normImg(i.getAttribute("src"))), links: q("a[href]").map((a) => normHref(a.getAttribute("href"))),
             counts: ["h1", "h2", "h3", "section", "article", "figure", "table", "li", "p"].map((t) => q(t).length) };
  }
  const diffParts = (a, b) => ["text", "imgs", "links", "counts"].filter((k) => stable(a[k]) !== stable(b[k]));
  const oursEntry = ',{"label":"' + ENTRY.label + '","link":"' + SLUG + '"}';
  const normCss = (t) => t.replace(cssRe, "\n").replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  const normJs = (t) => t.split(oursEntry).join("").replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  async function stepA() {
    const differing = [], skipped = [], bad = [];
    const todo = pagesBefore.filter((p) => { if (p.slug === SLUG || O.allowDiff.indexOf(p.slug) >= 0) { skipped.push(p.slug); return false; } return true; });
    async function one(p) {
      try {
        const [pv, lv] = await Promise.all([get("/sites/" + sid + "/preview/" + p.slug), get(liveBase + p.slug + ".html?cb=" + Date.now())]);
        if (!pv.ok || !lv.ok) { differing.push({ slug: p.slug, parts: ["unreadable (saved " + pv.status + ", published " + lv.status + ")"] }); return; }
        const parts = diffParts(fp(await pv.text()), fp(await lv.text()));
        if (parts.length) differing.push({ slug: p.slug, parts });
      } catch (e) { differing.push({ slug: p.slug, parts: ["error: " + e.message] }); }
    }
    for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(one));
    let cssDiff = false, jsDiff = false;
    try {
      const [lc, lj] = await Promise.all([get(liveBase + "style.css"), get(liveBase + "site.js")]);
      if (!lc.ok || !lj.ok) bad.push("could not read the published style.css/site.js (" + lc.status + "/" + lj.status + ")");
      else { cssDiff = normCss(cssBefore) !== normCss(await lc.text()); jsDiff = normJs(jsBefore) !== normJs(await lj.text()); }
    } catch (e) { bad.push("published css/js: " + e.message); }
    return { compared: todo.length, skipped, differing, cssDiff, jsDiff, bad };
  }
  const A = await stepA();
  const aOk = !A.differing.length && !A.cssDiff && !A.jsDiff && !A.bad.length;
  window.CR_DIFF = { check: O.check, stepA: { ok: aOk, compared: A.compared, ours_skipped: A.skipped, differing: A.differing, styleCssDiffers: A.cssDiff, siteJsDiffers: A.jsDiff, problems: A.bad } };
  if (!aOk) {
    const why = [];
    if (A.differing.length) why.push(A.differing.length + " page(s) differ between the saved CMS state and the published site: " + A.differing.slice(0, 40).map((d) => d.slug + " [" + d.parts.join("/") + "]").join(", ") + (A.differing.length > 40 ? " ..." : ""));
    if (A.cssDiff) why.push("style.css saved != published"); if (A.jsDiff) why.push("site.js saved != published"); why.push.apply(why, A.bad);
    throw new Error("STEP A FAILED, nothing written: an unpublished change (a draft) may exist, or the comparison needs calibrating. " + why.join(" | "));
  }
  say("step A ok: " + A.compared + " pages, style.css and site.js: saved state equals the published site" + (A.skipped.length ? " (" + A.skipped.join(", ") + " skipped)" : ""));
  if (O.check) { say("check only: no writes, no deploy"); window.CR_DONE = true; return; }

  // ---- 3. expected end state ----
  const cssExpected = cssBefore.replace(cssRe, "\n").replace(/\s*$/, "\n\n") + CSS + "\n";
  const mi = jsBefore.indexOf("/* OBNB-START */"), me = jsBefore.indexOf("/* OBNB-END */");
  const vi = jsBefore.indexOf("var MENU = {", mi);
  if (mi < 0 || me < 0 || vi < 0 || vi > me) throw new Error("could not find the OBNB MENU in site.js; nothing written");
  const span = (s, from, open, close, limit) => { let d = 0, inStr = false; for (let i = from; i < limit; i++) { const c = s[i]; if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; } else if (c === '"') inStr = true; else if (c === open) d++; else if (c === close) { d--; if (d === 0) return i + 1; } } return -1; };
  const jStart = vi + "var MENU = ".length, jEnd = span(jsBefore, jStart, "{", "}", me);
  if (jEnd < 0) throw new Error("could not parse the OBNB MENU in site.js; nothing written");
  const menuText = jsBefore.slice(jStart, jEnd), menuObj = JSON.parse(menuText);
  if (!Array.isArray(menuObj.about)) throw new Error("MENU has no About list; nothing written");
  const ak = menuText.indexOf('"about":'), as = menuText.indexOf("[", ak), ae = span(menuText, as, "[", "]", menuText.length);
  if (ak < 0 || as < 0 || ae < 0) throw new Error("could not locate MENU.about in site.js; nothing written");
  const aboutExpected = menuObj.about.filter((x) => !(x && x.link === SLUG)).concat([ENTRY]);
  const jsExpected = jsBefore.slice(0, jStart) + menuText.slice(0, as) + JSON.stringify(aboutExpected) + menuText.slice(ae) + jsBefore.slice(jEnd);
  const menuBefore = JSON.parse(JSON.stringify(menuObj));
  const blogAt = aboutExpected.findIndex((x) => x && x.link === "blog");
  say("About dropdown will be: " + aboutExpected.map((x) => x.label).join(" | ") + (blogAt >= 0 ? "  (after Blog)" : "  (no Blog entry yet)"));

  // ---- 4. write ----
  const created = []; let cssWritten = false, jsWritten = false, pageRewritten = false;
  async function revert(why) {
    say("REVERTING: " + why);
    try { if (cssWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssBefore }); say("style.css restored"); } } catch (e) { say("could not restore style.css: " + e.message); }
    try { if (jsWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsBefore }); say("site.js restored"); } } catch (e) { say("could not restore site.js: " + e.message); }
    for (const id of created) { try { await api("DELETE", "/api/pages/" + id); say("deleted new page " + id); } catch (e) { say("could not delete page " + id + ": " + e.message); } }
    if (pageRewritten) { const pg = pagesBefore.find((p) => p.slug === SLUG); try { await api("PATCH", "/api/pages/" + pg.id, { blocks: blocksBefore[SLUG] }); say("restored " + SLUG); } catch (e) { say("could not restore " + SLUG + ": " + e.message); } }
  }
  const problems = [];
  const sig = (h) => { const tags = {}; (h.match(/<[a-zA-Z][a-zA-Z0-9]*/g) || []).forEach((t) => { tags[t.toLowerCase()] = (tags[t.toLowerCase()] || 0) + 1; });
    const el = new DOMParser().parseFromString(h, "text/html").body; return { tags, text: (el.textContent || "").replace(/\s+/g, ""), imgs: (h.match(/<img [^>]*src="[^"]*"/g) || []).map((x) => x.replace(/^.*src="/, "")) }; };
  try {
    let id = (pagesBefore.find((x) => x.slug === SLUG) || {}).id;
    if (!id) { const r = await api("POST", "/api/sites/" + sid + "/pages", { title: P.title, slug: SLUG }); id = r.id; created.push(id); } else pageRewritten = true;
    const r = await api("PATCH", "/api/pages/" + id, { title: P.title, slug: SLUG, in_menu: false, blocks: wantBlocks, seo_title: P.seo_title, seo_description: P.seo_description });
    if (r && r.slug && r.slug !== SLUG) problems.push("page " + SLUG + " got the address " + r.slug);
    say("saved page " + SLUG + " (" + wantBlocks.length + " blocks)");
    if (cssExpected !== cssBefore) { cssWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssExpected }); say("style.css: OBCAREERS block written"); } else say("style.css: OBCAREERS block already in place");
    if (jsExpected !== jsBefore) { jsWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsExpected }); say("site.js: careers entry appended to the end of the About dropdown"); } else say("site.js: careers entry already in place");

    // ---- 5. read back and diff ----
    const pagesAfter = await listPages(), after = await readAll(pagesAfter);
    for (const p of pagesBefore) {
      if (!pagesAfter.some((x) => x.id === p.id)) problems.push("page " + p.slug + " disappeared");
      if (p.slug === SLUG) continue;
      if (stable(after[p.slug]) !== stable(blocksBefore[p.slug])) problems.push("page " + p.slug + " changed");
    }
    const extra = pagesAfter.filter((p) => !pagesBefore.some((x) => x.id === p.id)).map((p) => p.slug).sort();
    const wantExtra = existed ? [] : [SLUG];
    if (stable(extra) !== stable(wantExtra)) problems.push("new pages are [" + extra + "], expected [" + wantExtra + "]");
    const got = after[SLUG] || [];
    if (got.length !== wantBlocks.length) problems.push(SLUG + ": " + got.length + " blocks stored, expected " + wantBlocks.length);
    else wantBlocks.forEach((b, i) => {
      const g = (got[i].data && got[i].data.html) || "";
      const want = sig(b.data.html), have = sig(g);
      if (got[i].id !== b.id) problems.push(SLUG + ": block " + (i + 1) + " id changed");
      if (stable(want.tags) !== stable(have.tags)) problems.push(SLUG + ": block " + (i + 1) + " lost or gained an element");
      if (want.text !== have.text) problems.push(SLUG + ": block " + (i + 1) + " text differs");
      if (stable(want.imgs) !== stable(have.imgs)) problems.push(SLUG + ": block " + (i + 1) + " image URLs differ");
      if (/url\s*\(|\sstyle=/.test(g)) problems.push(SLUG + ": block " + (i + 1) + " holds style/url()");
    });
    const allGot = got.map((b) => (b.data && b.data.html) || "").join("\n");
    if ((allGot.match(/<figure class="obcr-fig"/g) || []).length !== N_IMG) problems.push(SLUG + ": figures stored != 13");
    if ((allGot.match(/<figcaption>/g) || []).length !== N_IMG) problems.push(SLUG + ": a figcaption was lost");
    const cssAfter = await tplFile("style.css"), jsAfter = await tplFile("site.js");
    if (cssAfter.replace(cssRe, "\n").replace(/\s+$/, "") !== cssBefore.replace(cssRe, "\n").replace(/\s+$/, "")) problems.push("style.css differs outside the OBCAREERS block");
    if ((cssAfter.match(/\/\* OBCAREERS-START \*\//g) || []).length !== 1 || cssAfter.indexOf(CSS) < 0) problems.push("style.css does not hold exactly one exact OBCAREERS block");
    if (jsAfter !== jsExpected) problems.push("site.js is not exactly the expected text");
    const jEnd2 = span(jsAfter, jStart, "{", "}", jsAfter.length);
    const mAfter = JSON.parse(jsAfter.slice(jStart, jEnd2));
    for (const k of Object.keys(menuBefore)) if (k !== "about" && stable(mAfter[k]) !== stable(menuBefore[k])) problems.push("menu group " + k + " changed");
    if (stable(mAfter.about) !== stable(aboutExpected)) problems.push("MENU.about is not the old list plus the careers entry at the end");
    window.CR_DIFF = Object.assign(window.CR_DIFF, { newPages: extra, rewritten: pageRewritten ? [SLUG] : [], problems, aboutMenu: mAfter.about.map((x) => x.label) });
    if (problems.length) throw new Error("DIFF FAILED: " + problems.join("; "));
    say("diff ok: only the careers page, the OBCAREERS css block and the careers menu entry changed; " + (pagesBefore.length - (existed ? 1 : 0)) + " other pages are identical");
  } catch (e) {
    window.CR_DIFF = window.CR_DIFF || {}; window.CR_DIFF.problems = window.CR_DIFF.problems || [e.message];
    await revert(e.message);
    throw new Error("Aborted before deploy: " + e.message);
  }

  // ---- 6. deploy only when asked ----
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: bridge engineering careers guide (About menu entry)" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "")); }
  else say("not published (pass deploy: true to publish)");
  window.CR_DONE = true;
})().catch((e) => { (window.CR_LOG = window.CR_LOG || []).push("STOPPED: " + e.message); window.CR_DONE = true; console.error(e); });
