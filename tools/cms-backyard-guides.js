/* Only Bridges: add the five backyard bridge how-to guides (Custom HTML pages) to the CMS.
   Run in a tab signed in to https://cms.tenshisystems.com ON THE /sites PAGE (never a builder tab). The one-liners (with the
   pinned commit that holds the images) are printed by:  python3 tools/build-backyard-guides.py --oneliner
     window.BG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", check: true };   // check only, no writes
     window.BG = { raw: "..." };                                                                              // save in the CMS, do not publish
     window.BG = { raw: "...", deploy: true };                                                                // save + publish
     eval(await (await fetch(BG.raw + "tools/cms-backyard-guides.js")).text());
   Flags set by the run: window.BG_DONE, window.BG_LOG, window.BG_DIFF, window.BG_SAVED_VS_LIVE, window.BG_SNAPSHOT (every page's
   blocks, style.css and site.js, taken before anything is written; also downloaded as bg-snapshot-<time>.json unless BG.noDownload).
   Options: BG.check (stop after Step A and the plan: no writes), BG.deploy (publish; default false = save only), BG.siteId,
            BG.template, BG.subdomain (default "onlybridges"), BG.liveBase (default "/s/<subdomain>/", the published build served by
            the CMS itself, same origin), BG.allowDiff (page slugs to leave out of Step A), BG.noDownload.
   What it changes (and nothing else):
     1. creates 5 pages how-to-<guide> (Custom HTML blocks, images are pinned raw.githubusercontent URLs, hidden from the menu);
     2. how-to page: appends ONE Custom HTML block (id bgindex01, class obby-index) with 5 cards; the existing blocks are untouched;
     3. style.css: its own OBBY-START/OBBY-END comment block at the end (figure/card CSS);
     4. site.js: the 5 guides appended at the end of the children of "Build Construction Project" in the OBNB How To dropdown (MENU.howto).
   Every edit is an anchor-based insert into the CURRENT saved content: the OBBY css block is cut out by its own markers and
   re-appended at the end; the menu edit replaces only the text of that one children array (found by the anchor
   "label":"Build Construction Project","children":) and refuses unless re-serialising that array reproduces it byte for byte.
   Nothing is rebuilt from an old copy, so the blog, mobile nav (OBMNAV/OBBTNFLAT), logo (OBLOGO2) and later careers changes stay.
   Safety:
     A. Saved vs published (Step A, the same-origin compare used by tools/cms-mobile-nav.js and tools/cms-careers.js): before writing
        anything, every CMS page's saved state (/sites/<id>/preview/<slug>) is compared with the published build served by the CMS
        itself (/s/<subdomain>/<slug>.html; the live onlybridges domain is never fetched from the CMS tab, it sends no CORS header), and
        the template's style.css and site.js are compared with the published ones. The 5 guide pages, the bgindex01 how-to block, the
        OBBY css block and the 5 menu entries are left out of the comparison (they are this script's own). Any other difference means an
        unpublished change (a draft, e.g. John's pending edit) exists: the run stops before writing and lists it. No revert, no publish.
     B. API only. Refuses to run in a builder tab. Refuses unless raw is a pinned commit, the data has 5 pages and 61 images, and
        every image URL answers HEAD 200.
     C. Snapshot -> write -> read back -> diff. Only the 5 guide pages, the one added how-to block, the OBBY css block and the 5 menu
        entries may differ; anything else puts everything this run wrote back to the snapshot and stops before deploy.
     D. Deploys (POST /api/sites/<sid>/deploy) only with deploy: true.
     E. Idempotent: a second run rewrites the same pages/block/css block/menu entries in place, never duplicates.
   Reads:  /sites, /sites/<sid>/pages, /sites/<sid>/builder/<id> (data only), /sites/<sid>/preview/<slug>, /s/<sub>/<slug>.html,
           /t/<tpl>/style.css|site.js, the pinned raw data and images
   Writes: POST /api/sites/<sid>/pages, PATCH /api/pages/<id>, DELETE /api/pages/<id> (only pages this run created, on failure),
           PUT /api/templates/<tpl>/file, POST /api/sites/<sid>/deploy (only with deploy: true). None of these in check mode. */
(async () => {
  const O = Object.assign({ deploy: false, check: false, subdomain: "onlybridges", allowDiff: [], noDownload: false }, window.BG || {});
  const LOG = (window.BG_LOG = []); window.BG_DONE = false; window.BG_DIFF = null; window.BG_SAVED_VS_LIVE = null;
  if (/\/builder\//.test(location.pathname) || !/^\/sites(\/|$)/.test(location.pathname)) throw new Error("Run this on the CMS /sites page (not a builder tab). Nothing changed.");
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
  if (!O.raw || !/^https:\/\/raw\.githubusercontent\.com\/jcali0351\/onlybridges\/[0-9a-f]{7,40}\/$/.test(O.raw)) throw new Error("BG.raw must be https://raw.githubusercontent.com/jcali0351/onlybridges/<commit hash>/ (a pinned commit, not a branch). Nothing changed.");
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
  window.BG_SITE = sid; say("site " + sid + ", template " + tpl + (O.check ? "  [CHECK ONLY: nothing will be written]" : (O.deploy ? "  [save + deploy]" : "  [save only]")));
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
  if (!O.noDownload) {
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(window.BG_SNAPSHOT)], { type: "application/json" })); a.download = "bg-snapshot-" + Date.now() + ".json"; document.body.appendChild(a); a.click(); a.remove(); say("snapshot downloaded"); }
    catch (e) { say("snapshot download skipped: " + e.message); }
  }
  const slugs = data.pages.map((p) => p.slug);
  const existed = slugs.filter((s) => pagesBefore.some((p) => p.slug === s));
  if (existed.length) say("already exist (will be rewritten in place): " + existed.join(", "));


  // ---- 1b. Step A: saved state vs the published site (same origin, /s/<subdomain>/) ----
  // Same approach as tools/cms-mobile-nav.js (3ef39f0) and tools/cms-careers.js (e84bfac).
  const liveBase = O.liveBase || ("/s/" + O.subdomain + "/");
  const normHref = (h) => { h = String(h || "").trim().replace(/^https?:\/\/onlybridges\.tenshisystems\.com/i, "").replace(/^\/sites\/\d+\/preview\//, "").replace(/^\/s\/[a-z0-9-]+\//, "").replace(/\?[^#]*/, "").replace(/^\//, "").replace(/\.html(?=#|$)/, ""); return h === "index" ? "" : h; };
  const normImg = (s) => String(s || "").replace(/[?#].*$/, "").split("/").pop().replace(/-(320|800|1600)(?=\.[a-z0-9]+$)/i, "").replace(/\.[a-z0-9]+$/i, "");
  function fp(h, slug) {
    const doc = new DOMParser().parseFromString(h, "text/html");
    doc.querySelectorAll("script,style,noscript,template,iframe,svg").forEach((n) => n.remove());
    if (slug === "how-to") Array.from(doc.querySelectorAll(".obby-index")).forEach((n) => {
      let top = n, p = n.parentElement;                         // climb through wrappers (e.g. div.wrap) that hold nothing else
      while (p && !/^(MAIN|BODY)$/.test(p.tagName) && p.textContent.trim() === n.textContent.trim() && p.querySelectorAll("img").length === n.querySelectorAll("img").length) { top = p; p = p.parentElement; }
      top.remove();
    });
    const root = doc.querySelector("main") || doc.body;
    const q = (s) => Array.from(root.querySelectorAll(s));
    return { text: root.textContent.replace(/\s+/g, " ").trim(), imgs: q("img").map((i) => normImg(i.getAttribute("src"))), links: q("a[href]").map((a) => normHref(a.getAttribute("href"))),
             counts: ["h1", "h2", "h3", "section", "article", "figure", "table", "li", "p"].map((t) => q(t).length) };
  }
  const diffParts = (a, b) => ["text", "imgs", "links", "counts"].filter((k) => stable(a[k]) !== stable(b[k]));
  const cssRe = /\n?\/\* OBBY-START \*\/[\s\S]*?\/\* OBBY-END \*\/\n?/g;
  const normCss = (t) => t.replace(cssRe, "\n").replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  const ourEntries = data.pages.map((p) => ({ label: p.label, link: p.slug }));
  const normJs = (t) => { for (const e of ourEntries) { const s = JSON.stringify(e); t = t.split("," + s).join("").split(s + ",").join("").split(s).join(""); } return t.replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim(); };
  async function stepA() {
    const differing = [], skipped = [], bad = [];
    const todo = pagesBefore.filter((p) => { if (slugs.indexOf(p.slug) >= 0 || O.allowDiff.indexOf(p.slug) >= 0) { skipped.push(p.slug); return false; } return true; });
    async function one(p) {
      try {
        const [pv, lv] = await Promise.all([get("/sites/" + sid + "/preview/" + p.slug), get(liveBase + p.slug + ".html?cb=" + Date.now())]);
        if (!pv.ok || !lv.ok) { differing.push({ slug: p.slug, parts: ["unreadable (saved " + pv.status + ", published " + lv.status + ")"] }); return; }
        const parts = diffParts(fp(await pv.text(), p.slug), fp(await lv.text(), p.slug));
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
  window.BG_SAVED_VS_LIVE = { ok: aOk, compared: A.compared, ours_skipped: A.skipped, differing: A.differing, styleCssDiffers: A.cssDiff, siteJsDiffers: A.jsDiff, problems: A.bad };
  window.BG_DIFF = { check: O.check, stepA: window.BG_SAVED_VS_LIVE };
  if (!aOk) {
    const why = [];
    if (A.differing.length) why.push(A.differing.length + " page(s) differ between the saved CMS state and the published site: " + A.differing.slice(0, 40).map((d) => d.slug + " [" + d.parts.join("/") + "]").join(", ") + (A.differing.length > 40 ? " ..." : ""));
    if (A.cssDiff) why.push("style.css saved != published"); if (A.jsDiff) why.push("site.js saved != published"); why.push.apply(why, A.bad);
    throw new Error("STEP A FAILED, nothing written: an unpublished change (a draft) may exist, or the comparison needs calibrating. " + why.join(" | "));
  }
  say("step A ok: " + A.compared + " pages, style.css and site.js: saved state equals the published site" + (A.skipped.length ? " (left out, this script's own: " + A.skipped.join(", ") + ")" : ""));

  // ---- 2. expected end state (anchor-based inserts into the CURRENT saved content) ----
  const count = (t, s) => { let n = 0, i = -1; while ((i = t.indexOf(s, i + 1)) >= 0) n++; return n; };
  const span = (s, from, open, close, limit) => { let d = 0, inStr = false; for (let i = from; i < limit; i++) { const c = s[i]; if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; } else if (c === '"') inStr = true; else if (c === open) d++; else if (c === close) { d--; if (d === 0) return i + 1; } } return -1; };
  const howId = pagesBefore.find((p) => p.slug === "how-to").id, howBefore = blocksBefore["how-to"];
  // how-to page: the existing blocks, in their current order, plus our one bgindex01 block at the end
  const howExpected = howBefore.filter((b) => !(b && b.id === IDX_ID)).concat([nb(IDX_ID, idxHtml())]);
  // style.css: cut out our own OBBY block by its markers (if a previous run left one), keep everything else byte for byte, append it at the end
  function cutCss(text) {
    const n = count(text, css0);
    if (n !== count(text, css1)) throw new Error("style.css has an OBBY-START without its OBBY-END (or the reverse); nothing written");
    if (n > 1) throw new Error("style.css has " + n + " OBBY blocks; nothing written");
    const i = text.indexOf(css0); if (i < 0) return text;
    const j = text.indexOf(css1, i); let e = j + css1.length; if (text[e] === "\n") e++;
    return text.slice(0, i) + text.slice(e);
  }
  const cssExpected = cutCss(cssBefore).replace(/\s*$/, "\n\n") + CSS + "\n";
  // site.js: only the children array of "Build Construction Project" in the OBNB MENU is touched
  const mi = jsBefore.indexOf("/* OBNB-START */"), me = jsBefore.indexOf("/* OBNB-END */");
  if (mi < 0 || me < 0 || mi > me || count(jsBefore, "/* OBNB-START */") !== 1) throw new Error("could not find the OBNB block in site.js; nothing written");
  const ANCHOR = '"label":"Build Construction Project","children":';
  if (count(jsBefore.slice(mi, me), ANCHOR) !== 1) throw new Error('expected the anchor ' + ANCHOR + ' exactly once in the OBNB block of site.js, found ' + count(jsBefore.slice(mi, me), ANCHOR) + "; nothing written");
  const cs = jsBefore.indexOf(ANCHOR, mi) + ANCHOR.length;
  if (jsBefore[cs] !== "[") throw new Error("the Build Construction Project children are not a JSON array; nothing written");
  const ce = span(jsBefore, cs, "[", "]", me);
  if (ce < 0) throw new Error("could not parse the Build Construction Project children in site.js; nothing written");
  const childrenText = jsBefore.slice(cs, ce);
  let childrenBefore;
  try { childrenBefore = JSON.parse(childrenText); } catch (e) { throw new Error("could not parse the Build Construction Project children in site.js: " + e.message + "; nothing written"); }
  if (JSON.stringify(childrenBefore) !== childrenText) throw new Error("the Build Construction Project children are not compact JSON, so an in-place insert cannot be proven byte-exact; nothing written");
  const childrenExpected = childrenBefore.filter((c) => !(c && slugs.indexOf(c.link) >= 0)).concat(ourEntries);
  const jsExpected = jsBefore.slice(0, cs) + JSON.stringify(childrenExpected) + jsBefore.slice(ce);
  const menuOf = (js) => { const a = js.indexOf("/* OBNB-START */"), b = js.indexOf("/* OBNB-END */"); const v = js.indexOf("var MENU = ", a); if (v < 0 || v > b) return null; const s = v + "var MENU = ".length, e = span(js, s, "{", "}", b); return e < 0 ? null : JSON.parse(js.slice(s, e)); };
  const menuBefore = menuOf(jsBefore);
  if (!menuBefore || !Array.isArray(menuBefore.howto)) throw new Error("could not read the OBNB MENU in site.js; nothing written");
  const plan = { pages: slugs.map((s) => s + (existed.includes(s) ? ":rewrite" : ":create")),
                 howTo: stable(howExpected) === stable(howBefore) ? "index block already in place" : "will append the 5-card bgindex01 block",
                 css: cssExpected === cssBefore ? "OBBY block already in place" : "will write the OBBY block at the end",
                 js: jsExpected === jsBefore ? "5 menu entries already in place" : "will append the 5 guides to Build Construction Project" };
  window.BG_DIFF = Object.assign(window.BG_DIFF || {}, { plan, constructionMenu: childrenExpected.map((c) => c.label) });
  say("plan: " + stable(plan));
  say("Build Construction Project will be: " + childrenExpected.map((c) => c.label).join(" | "));
  if (O.check) { say("check only: no writes, no deploy"); window.BG_DONE = true; return; }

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
    if (cutCss(cssAfter).replace(/\s+$/, "") !== cutCss(cssBefore).replace(/\s+$/, "")) problems.push("style.css differs outside the OBBY block");
    if (count(cssAfter, css0) !== 1 || count(cssAfter, css1) !== 1 || cssAfter.indexOf(CSS) < 0) problems.push("style.css does not hold exactly one exact OBBY block");
    if (jsAfter !== jsExpected) problems.push("site.js is not exactly the expected text");
    // site.js outside the one children array must be byte-identical to the snapshot
    const outside = (js) => { const a = js.indexOf(ANCHOR, js.indexOf("/* OBNB-START */")); if (a < 0) return null; const s = a + ANCHOR.length, e = span(js, s, "[", "]", js.indexOf("/* OBNB-END */")); return e < 0 ? null : js.slice(0, s) + js.slice(e); };
    if (outside(jsAfter) === null || outside(jsAfter) !== outside(jsBefore)) problems.push("site.js differs outside the Build Construction Project children");
    const mAfter = menuOf(jsAfter);
    if (!mAfter) problems.push("could not read the OBNB MENU after the write");
    else {
      for (const k of Object.keys(menuBefore)) if (k !== "howto" && stable(mAfter[k]) !== stable(menuBefore[k])) problems.push("menu group " + k + " changed");
      const strip5 = (l) => (l || []).map((x) => (x && Array.isArray(x.children)) ? Object.assign({}, x, { children: x.children.filter((c) => !(c && slugs.indexOf(c.link) >= 0)) }) : x);
      if (stable(strip5(mAfter.howto)) !== stable(strip5(menuBefore.howto))) problems.push("MENU.howto differs outside the 5 guide entries");
    }
    window.BG_DIFF = Object.assign(window.BG_DIFF || {}, { newPages: extra, problems, constructionMenu: childrenExpected.map((c) => c.label) });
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
