/* Only Bridges: add the Blog (listing page + posts, Custom HTML pages) to the CMS and put it at the end of the About dropdown.
   Run in a tab signed in to https://cms.tenshisystems.com ON THE /sites PAGE (never a builder tab). The one-liners (with the
   pinned commit) are printed by:  python3 tools/build-blog.py --oneliner   (or  --oneliner --check)
     window.BL = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", check: true };      // check only, no writes
     window.BL = { raw: "...", deploy: true };                                                                       // save + publish
     eval(await (await fetch(BL.raw + "tools/cms-blog.js")).text());
   Flags set by the run: window.BL_DONE, window.BL_LOG, window.BL_DIFF, window.BL_SNAPSHOT (every page's blocks, style.css, site.js).
   Options: BL.check (stop after the snapshot and Step A, no writes), BL.deploy (publish; default false = save only),
            BL.siteId, BL.template, BL.subdomain (default "onlybridges"), BL.liveBase (default "/s/<subdomain>/", the published build
            served by the CMS itself, same origin), BL.allowDiff (array of page slugs to ignore in Step A; leave empty).
   What it changes (and nothing else):
     1. creates/rewrites pages  blog  and  blog-<slug> x N  (Custom HTML blocks, hidden from the menu; images are pinned raw URLs);
     2. style.css: its own OBBLOG-START/OBBLOG-END comment block (cms/obblog.css);
     3. site.js: {"label":"Blog","link":"blog"} at the END of MENU.about inside the OBNB block.
   Safety:
     A. Saved vs published: before writing anything, every CMS page's saved state (/sites/<id>/preview/<slug>) is compared with the
        published build (<slug>.html), after normalising the known preview-vs-hosted differences (text, images by file name, links,
        element counts), and the template's style.css and site.js are compared with the published ones. Any difference means a draft
        or other unpublished change exists (a deploy would publish it): the run stops before writing and lists the pages.
     B. API only (fetch from /sites). It never opens, loads or saves a builder tab.
     C. Snapshot -> write -> read back -> diff. Only the new pages, the OBBLOG block and the one menu entry may differ; anything else
        (a stripped element, another page changed, ...) puts everything back and stops before deploy.
     D. Refuses unless raw is a pinned commit and every image URL answers HEAD 200.
     E. Deploys only with deploy: true.  F. Safe to run twice (pages, css block and menu entry are replaced in place).
   Reads:  /sites, /sites/<sid>/pages, /sites/<sid>/builder/<id> (data only), /sites/<sid>/preview/<slug>, /s/<sub>/<slug>.html, /t/<tpl>/style.css|site.js
   Writes: POST /api/sites/<sid>/pages, PATCH /api/pages/<id>, DELETE /api/pages/<id> (only pages this run created, on failure),
           PUT /api/templates/<tpl>/file, POST /api/sites/<sid>/deploy (only with deploy: true). None of these in check mode. */
(async () => {
  const O = Object.assign({ deploy: false, check: false, subdomain: "onlybridges", allowDiff: [] }, window.BL || {});
  const LOG = (window.BL_LOG = []); window.BL_DONE = false; window.BL_DIFF = null;
  const say = (m) => { LOG.push(m); console.log("[BL]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, y) => (o[y] = x[y], o), {}) : x);
  if (/\/builder\//.test(location.pathname) || !/^\/sites/.test(location.pathname)) throw new Error("Run this on the CMS /sites page (not a builder tab). Nothing changed.");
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
  // Live-check list after a deploy: data.live_check = ["blog.html", "blog-<slug>.html" x4]
  let sid = O.siteId, tpl = O.template;
  const css0 = "/* OBBLOG-START */", css1 = "/* OBBLOG-END */";
  const cssRe = /\n?\/\* OBBLOG-START \*\/[\s\S]*?\/\* OBBLOG-END \*\/\n?/g;
  const ENTRY = { label: "Blog", link: "blog" };
  const ours = (s) => s === "blog" || s.indexOf("blog-") === 0;
  if (!O.raw || !/^https:\/\/raw\.githubusercontent\.com\/jcali0351\/onlybridges\/[0-9a-f]{7,40}\/$/.test(O.raw)) throw new Error("BL.raw must be https://raw.githubusercontent.com/jcali0351/onlybridges/<commit hash>/ (a pinned commit, not a branch).");

  // ---- 1. site, template, snapshot ----
  if (!sid) {
    const h = await (await get("/sites")).text(); const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi; let m;
    while ((m = re.exec(h))) { if (m[2] === O.subdomain) { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain " + O.subdomain + "). Pass BL.siteId = 96.");
  if (!tpl) { const ov = await (await get("/sites/" + sid)).text(); const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/); if (tm) tpl = tm[1]; }
  if (!tpl) tpl = "only-bridges";
  window.BL_SITE = sid; say("site " + sid + ", template " + tpl + (O.check ? "  [CHECK ONLY: nothing will be written]" : ""));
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
  window.BL_SNAPSHOT = { takenAt: new Date().toISOString(), siteId: sid, pages: pagesBefore, blocks: JSON.parse(JSON.stringify(blocksBefore)), css: cssBefore, js: jsBefore };
  say("snapshot: " + pagesBefore.length + " pages, style.css " + cssBefore.length + " chars, site.js " + jsBefore.length + " chars");

  // ---- 2. Step A: saved state vs the published site ----
  const liveBase = O.liveBase || ("/s/" + O.subdomain + "/");
  const normHref = (h) => { h = String(h || "").trim().replace(/^https?:\/\/onlybridges\.tenshisystems\.com/i, "").replace(/^\/sites\/\d+\/preview\//, "").replace(/^\/s\/[a-z0-9-]+\//, "").replace(/\?[^#]*/, "").replace(/^\//, "").replace(/\.html(?=#|$)/, ""); return h === "index" ? "" : h; };
  const normImg = (s) => String(s || "").replace(/[?#].*$/, "").split("/").pop().replace(/-(320|800|1600)(?=\.[a-z0-9]+$)/i, "").replace(/\.[a-z0-9]+$/i, "");
  function fp(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script,style,noscript,template,iframe,svg").forEach((n) => n.remove());
    const root = doc.querySelector("main") || doc.body;
    const q = (s) => Array.from(root.querySelectorAll(s));
    return { text: root.textContent.replace(/\s+/g, " ").trim(), imgs: q("img").map((i) => normImg(i.getAttribute("src"))), links: q("a[href]").map((a) => normHref(a.getAttribute("href"))),
             counts: ["h1", "h2", "h3", "section", "article", "figure", "table", "li", "p"].map((t) => q(t).length) };
  }
  const diffParts = (a, b) => ["text", "imgs", "links", "counts"].filter((k) => stable(a[k]) !== stable(b[k]));
  const normCss = (t) => t.replace(cssRe, "\n").replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  const normJs = (t) => t.split(',{"label":"Blog","link":"blog"}').join("").replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  async function stepA() {
    const differing = [], skipped = [], bad = [];
    const todo = pagesBefore.filter((p) => { if (ours(p.slug) || O.allowDiff.indexOf(p.slug) >= 0) { skipped.push(p.slug); return false; } return true; });
    async function one(p) {
      try {
        const [pv, lv] = await Promise.all([get("/sites/" + sid + "/preview/" + p.slug), get(liveBase + p.slug + ".html?cb=" + Date.now())]);
        if (!pv.ok || !lv.ok) { differing.push({ slug: p.slug, parts: ["unreadable (saved " + pv.status + ", published " + lv.status + ")"] }); return; }
        const parts = diffParts(fp(await pv.text()), fp(await lv.text()));
        if (parts.length) differing.push({ slug: p.slug, parts });
      } catch (e) { differing.push({ slug: p.slug, parts: ["error: " + e.message] }); }
    }
    for (let i = 0; i < todo.length; i += 6) { await Promise.all(todo.slice(i, i + 6).map(one)); if (i % 120 === 0 && i) say("step A: compared " + i + " of " + todo.length + " pages"); }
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
  window.BL_DIFF = { check: O.check, stepA: { ok: aOk, compared: A.compared, ours_skipped: A.skipped, differing: A.differing, styleCssDiffers: A.cssDiff, siteJsDiffers: A.jsDiff, problems: A.bad } };
  if (!aOk) {
    const why = [];
    if (A.differing.length) why.push(A.differing.length + " page(s) differ between the saved CMS state and the published site: " + A.differing.slice(0, 40).map((d) => d.slug + " [" + d.parts.join("/") + "]").join(", ") + (A.differing.length > 40 ? " ..." : ""));
    if (A.cssDiff) why.push("style.css saved != published"); if (A.jsDiff) why.push("site.js saved != published"); why.push.apply(why, A.bad);
    throw new Error("STEP A FAILED, nothing written: an unpublished change (a draft) may exist, or the comparison needs calibrating. " + why.join(" | "));
  }
  say("step A ok: " + A.compared + " pages, style.css and site.js: saved state equals the published site (" + A.skipped.length + " blog page(s) skipped as ours)");
  if (O.check) { say("check only: no writes, no deploy"); window.BL_DONE = true; return; }

  // ---- 3. data, css, images ----
  const dataRes = await fetch(O.raw + "data/cms/blog/index.json", { cache: "no-store" });
  if (!dataRes.ok) throw new Error("data/cms/blog/index.json is not in that commit (" + dataRes.status + "); run tools/build-blog.py and commit first. Nothing written.");
  const data = await dataRes.json();
  if (!data.complete || !data.posts || !data.posts.length || !data.listing) throw new Error("the blog data is incomplete (posts or images missing?); nothing written");
  const EXPECT_POSTS = O.posts || 4;                     // the blog launches with 4 posts = 5 pages (blog + 4 posts)
  if (data.posts.length !== EXPECT_POSTS) throw new Error("the blog data holds " + data.posts.length + " posts, expected " + EXPECT_POSTS + "; nothing written");
  const cssRes = await fetch(O.raw + "cms/obblog.css", { cache: "no-store" });
  if (!cssRes.ok) throw new Error("cms/obblog.css is not in that commit; nothing written");
  const cssSrc = await cssRes.text(), ci = cssSrc.indexOf(css0), cj = cssSrc.indexOf(css1);
  if (ci < 0 || cj < ci || /url\s*\(/.test(cssSrc)) throw new Error("cms/obblog.css must hold the OBBLOG-START/END block and no url(); nothing written");
  const CSS = cssSrc.slice(ci, cj + css1.length);
  const urls = [];
  for (const p of data.posts) for (const i of p.images) { if (!i.width || !i.height) throw new Error(p.slug + ": image " + i.key + " has no size; nothing written"); urls.push(O.raw + i.path); }
  const uniq = Array.from(new Set(urls)), badUrls = [];
  for (let i = 0; i < uniq.length; i += 8) await Promise.all(uniq.slice(i, i + 8).map(async (u) => { try { const r = await fetch(u, { method: "HEAD", cache: "no-store" }); if (!r.ok) badUrls.push(u + " " + r.status); } catch (e) { badUrls.push(u + " " + e.message); } }));
  if (badUrls.length) throw new Error(badUrls.length + " image URL(s) would 404, nothing written: " + badUrls.slice(0, 5).join(" | "));
  say("data ok: listing + " + data.posts.length + " posts, " + uniq.length + " images all answer 200 at the pinned commit");
  const fill = (s) => s.split("{{RAW}}").join(O.raw);
  const nb = (id, html) => ({ id, type: "html", data: { html } });
  const pageDefs = [{ slug: data.listing.slug, title: data.listing.title, seo_title: data.listing.seo_title, seo_description: data.listing.seo_description,
                      blocks: data.listing.blocks_html.map((h, i) => nb("blogidx" + String(i + 1).padStart(2, "0"), fill(h))) }]
    .concat(data.posts.map((p) => ({ slug: p.slug, title: p.title, seo_title: p.title, seo_description: p.seo_description,
                      blocks: p.blocks_html.map((h, i) => nb("blogp" + String(p.n).padStart(2, "0") + "b" + String(i + 1).padStart(2, "0"), fill(h))) })));
  const slugs = pageDefs.map((p) => p.slug);
  if (slugs.some((s) => !ours(s) || s.length > 40)) throw new Error("unexpected page address in the data; nothing written");
  if (slugs.length !== EXPECT_POSTS + 1 || new Set(slugs).size !== slugs.length || slugs[0] !== "blog") throw new Error("expected exactly " + (EXPECT_POSTS + 1) + " blog pages (blog + " + EXPECT_POSTS + " posts), the data lists [" + slugs + "]; nothing written");
  const existed = slugs.filter((s) => pagesBefore.some((p) => p.slug === s));
  if (existed.length) say("already exist (will be rewritten in place): " + existed.join(", "));

  // ---- 4. expected end state ----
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
  const aboutExpected = menuObj.about.filter((x) => x.link !== ENTRY.link).concat([ENTRY]);
  const jsExpected = jsBefore.slice(0, jStart) + menuText.slice(0, as) + JSON.stringify(aboutExpected) + menuText.slice(ae) + jsBefore.slice(jEnd);
  const menuBefore = JSON.parse(JSON.stringify(menuObj));

  // ---- 5. write ----
  const created = []; let cssWritten = false, jsWritten = false; const rewritten = [];
  async function revert(why) {
    say("REVERTING: " + why);
    try { if (cssWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssBefore }); say("style.css restored"); } } catch (e) { say("could not restore style.css: " + e.message); }
    try { if (jsWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsBefore }); say("site.js restored"); } } catch (e) { say("could not restore site.js: " + e.message); }
    for (const id of created) { try { await api("DELETE", "/api/pages/" + id); say("deleted new page " + id); } catch (e) { say("could not delete page " + id + ": " + e.message); } }
    for (const s of rewritten) { const pg = pagesBefore.find((p) => p.slug === s); try { await api("PATCH", "/api/pages/" + pg.id, { blocks: blocksBefore[s] }); say("restored " + s); } catch (e) { say("could not restore " + s + ": " + e.message); } }
  }
  const problems = [];
  const sig = (h) => { const tags = {}; (h.match(/<[a-zA-Z][a-zA-Z0-9]*/g) || []).forEach((t) => { tags[t.toLowerCase()] = (tags[t.toLowerCase()] || 0) + 1; });
    const el = new DOMParser().parseFromString(h, "text/html").body; return { tags, text: (el.textContent || "").replace(/\s+/g, ""), imgs: (h.match(/<img [^>]*src="[^"]*"/g) || []).map((x) => x.replace(/^.*src="/, "")), classes: (h.match(/\sclass="/g) || []).length }; };
  try {
    for (const p of pageDefs) {
      let id = (pagesBefore.find((x) => x.slug === p.slug) || {}).id;
      if (!id) { const r = await api("POST", "/api/sites/" + sid + "/pages", { title: p.title, slug: p.slug }); id = r.id; created.push(id); } else rewritten.push(p.slug);
      const r = await api("PATCH", "/api/pages/" + id, { title: p.title, slug: p.slug, in_menu: false, blocks: p.blocks, seo_title: p.seo_title, seo_description: p.seo_description });
      if (r && r.slug && r.slug !== p.slug) problems.push("page " + p.slug + " got the address " + r.slug);
      say("saved page " + p.slug + " (" + p.blocks.length + " blocks)");
    }
    if (cssExpected !== cssBefore) { cssWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssExpected }); say("style.css: OBBLOG block written"); } else say("style.css: OBBLOG block already in place");
    if (jsExpected !== jsBefore) { jsWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsExpected }); say("site.js: Blog added to the end of the About dropdown"); } else say("site.js: Blog entry already in place");

    // ---- 6. read back and diff ----
    const pagesAfter = await listPages(), after = await readAll(pagesAfter);
    for (const p of pagesBefore) {
      if (!pagesAfter.some((x) => x.id === p.id)) problems.push("page " + p.slug + " disappeared");
      if (ours(p.slug)) continue;
      if (stable(after[p.slug]) !== stable(blocksBefore[p.slug])) problems.push("page " + p.slug + " changed");
    }
    const extra = pagesAfter.filter((p) => !pagesBefore.some((x) => x.id === p.id)).map((p) => p.slug).sort();
    const strayBlog = pagesAfter.filter((p) => ours(p.slug) && slugs.indexOf(p.slug) < 0).map((p) => p.slug);
    if (strayBlog.length) problems.push("the CMS has blog page(s) that are not in this build: " + strayBlog.join(", "));
    if (slugs.filter((s) => after[s] !== undefined).length !== EXPECT_POSTS + 1) problems.push("not all " + (EXPECT_POSTS + 1) + " blog pages exist after writing");
    const wantExtra = slugs.filter((s) => existed.indexOf(s) < 0).sort();
    if (stable(extra) !== stable(wantExtra)) problems.push("new pages are [" + extra + "], expected [" + wantExtra + "]");
    for (const p of pageDefs) {
      const got = after[p.slug] || [];
      if (got.length !== p.blocks.length) { problems.push(p.slug + ": " + got.length + " blocks stored, expected " + p.blocks.length); continue; }
      p.blocks.forEach((b, i) => {
        const want = sig(b.data.html), have = sig((got[i].data && got[i].data.html) || "");
        if (got[i].id !== b.id) problems.push(p.slug + ": block " + (i + 1) + " id changed");
        if (stable(want.tags) !== stable(have.tags)) problems.push(p.slug + ": block " + (i + 1) + " lost or gained an element (" + stable(want.tags) + " vs " + stable(have.tags) + ")");
        if (want.text !== have.text) problems.push(p.slug + ": block " + (i + 1) + " text differs");
        if (stable(want.imgs) !== stable(have.imgs)) problems.push(p.slug + ": block " + (i + 1) + " image URLs differ");
        if (want.classes !== have.classes) problems.push(p.slug + ": block " + (i + 1) + " lost a class");
        if (/url\s*\(|\sstyle=/.test((got[i].data && got[i].data.html) || "")) problems.push(p.slug + ": block " + (i + 1) + " holds style/url()");
      });
    }
    const cssAfter = await tplFile("style.css"), jsAfter = await tplFile("site.js");
    if (cssAfter.replace(cssRe, "\n").replace(/\s+$/, "") !== cssBefore.replace(cssRe, "\n").replace(/\s+$/, "")) problems.push("style.css differs outside the OBBLOG block");
    if ((cssAfter.match(/\/\* OBBLOG-START \*\//g) || []).length !== 1 || cssAfter.indexOf(CSS) < 0) problems.push("style.css does not hold exactly one exact OBBLOG block");
    if (jsAfter !== jsExpected) problems.push("site.js is not exactly the expected text");
    const mAfter = JSON.parse(jsAfter.slice(jStart, span(jsAfter, jStart, "{", "}", jsAfter.length)));
    for (const k of Object.keys(menuBefore)) if (k !== "about" && stable(mAfter[k]) !== stable(menuBefore[k])) problems.push("menu group " + k + " changed");
    if (stable(mAfter.about) !== stable(aboutExpected)) problems.push("MENU.about is not the old list plus Blog at the end");
    window.BL_DIFF = Object.assign(window.BL_DIFF, { newPages: extra, rewritten: existed, problems, aboutMenu: mAfter.about.map((x) => x.label) });
    if (problems.length) throw new Error("DIFF FAILED: " + problems.join("; "));
    say("diff ok: only the " + slugs.length + " blog pages, the OBBLOG css block and the Blog menu entry changed; " + (pagesBefore.length - pageDefs.filter((p) => existed.indexOf(p.slug) >= 0).length) + " other pages are identical");
  } catch (e) {
    window.BL_DIFF = window.BL_DIFF || {}; window.BL_DIFF.problems = window.BL_DIFF.problems || [e.message];
    await revert(e.message);
    throw new Error("Aborted before deploy: " + e.message);
  }

  // ---- 7. deploy only when asked ----
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: Blog (listing, " + data.posts.length + " posts, About menu entry)" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "")); }
  else say("not published (pass deploy: true to publish)");
  window.BL_DONE = true;
})().catch((e) => { (window.BL_LOG = window.BL_LOG || []).push("STOPPED: " + e.message); window.BL_DONE = true; console.error(e); });
