/* Only Bridges: mobile menu + header fit + flat bridge-page buttons, installed into the CMS template (site 96, template only-bridges).
   Run in a tab signed in to https://cms.tenshisystems.com ON THE /sites PAGE (never a builder tab). The one-liners (with the
   pinned commit) are printed by:  python3 tools/mobile-nav-oneliner.py   (prints check-only, save-only and deploy lines)
     window.MN = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", check: true };      // check only, no writes
     window.MN = { raw: "...", };                                                                              // save only (default)
     window.MN = { raw: "...", deploy: true };                                                                 // save + publish
     eval(await (await fetch(MN.raw + "tools/cms-mobile-nav.js")).text());
   Flags set by the run: window.MN_DONE, window.MN_LOG, window.MN_DIFF, window.MN_SAVED_VS_LIVE, window.MN_SNAPSHOT
   (the snapshot is also downloaded as mn-snapshot-<time>.json unless MN.noDownload).
   Options: MN.check (stop after the snapshot and Step A: no writes), MN.deploy (publish; default false = save only),
            MN.siteId, MN.template, MN.subdomain (default "onlybridges"), MN.liveBase (default "/s/<subdomain>/", the published build
            served by the CMS itself, same origin), MN.noPages (skip the one page-text edit), MN.noDownload.
   What it changes (and nothing else):
     1. style.css: two comment blocks appended at the end: OBMNAV-START/END (cms/obmnav.css: phone menu panel, centered items, header fit,
        Cart link, no duplicate Search button) and OBBTNFLAT-START/END (cms/obbtnflat.css: flat Visitor photos buttons);
     2. site.js: one block OBMNAV-START/END (cms/obmnav.js) just before the OBNB-END marker, and the exact label strings in LABELS below
        (no emoji, shorter: "Add photos", "I've crossed it", "In passport", "Get updates", "Following", "Forum", and the sentences on
        the passport and alerts pages that name those buttons);
     3. CMS page adopt-a-bridge-guardian: the one phrase "Email me updates" (PAGE_STRINGS), inside its saved blocks.
   Safety:
     A. Saved vs published: before writing anything, every CMS page's saved state (/sites/<id>/preview/<slug>) is compared with the
        published build (<slug>.html), after normalising the known preview-vs-hosted differences, and the template's style.css and site.js
        are compared with the published ones (our own blocks and labels are normalised away on both sides, so a rerun passes). Any other
        difference means an unpublished change exists (a draft, John's edit, a blog that is saved but not deployed): the run stops before
        writing and lists it.
     B. API only (fetch from /sites). It never opens, loads or saves a builder tab.
     C. Snapshot -> write -> read back -> diff. Only the two CSS blocks, the JS block, the LABELS strings and the PAGE_STRINGS phrase may
        differ; anything else puts everything back and stops before deploy.
     D. Refuses unless raw is a pinned commit. E. Deploys only with deploy: true. F. Idempotent: blocks are replaced in place, labels and
        the page phrase already in place are left alone.
   Reads:  /sites, /sites/<sid>/pages, /sites/<sid>/builder/<id> (data only), /sites/<sid>/preview/<slug>, /sites/<sid>/deployments,
           /s/<sub>/<slug>.html, /t/<tpl>/style.css|site.js
   Writes: PATCH /api/pages/<id> ({blocks} of the one page), PUT /api/templates/<tpl>/file, POST /api/sites/<sid>/deploy (only deploy: true).
           None of these in check mode. */
(async () => {
  const O = Object.assign({ deploy: false, check: false, subdomain: "onlybridges", allowDiff: [], noPages: false, noDownload: false }, window.MN || {});
  const LOG = (window.MN_LOG = []); window.MN_DONE = false; window.MN_DIFF = null; window.MN_SAVED_VS_LIVE = null;
  const say = (m) => { LOG.push(m); console.log("[MN]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, y) => (o[y] = x[y], o), {}) : x);

  // The exact strings this tool changes in site.js. Each "find" must occur exactly once (or its "repl" already be there).
  const LABELS = [
    { id: "add-photos",          find: '<label class="ob-fan-add">📷 Add photos<input',                          repl: '<label class="ob-fan-add">Add photos<input' },
    { id: "crossed-create",      find: '"✓ I\'ve crossed this bridge");',                                         repl: '"I\'ve crossed it");' },
    { id: "crossed-paint",       find: 'j.mine ? "✓ In your passport" : "✓ I\'ve crossed this bridge"',           repl: 'j.mine ? "In passport" : "I\'ve crossed it"' },
    { id: "follow-create",       find: '"class": "ob-follow" }, "🔔 Email me updates");',                         repl: '"class": "ob-follow" }, "Get updates");' },
    { id: "follow-on",           find: 'b.textContent = "🔔 Following";',                                         repl: 'b.textContent = "Following";' },
    { id: "forum",               find: '">💬 Talk about it on the forum</a>\'',                                   repl: '">Forum</a>\'' },
    { id: "guardian-add-photos", find: 'class="ob-lb-unit ob-ad-photo-btn">📷 Add photos</button>',               repl: 'class="ob-lb-unit ob-ad-photo-btn">Add photos</button>' },
    { id: "passport-empty",      find: 'press “I\'ve crossed this bridge”." :',                                   repl: 'press “I\'ve crossed it”." :' },
    { id: "passport-intro",      find: 'press “I\\\'ve crossed this bridge”: it lands',                           repl: 'press “I\\\'ve crossed it”: it lands' },
    { id: "alerts-howto",        find: 'press <b>🔔 Email me updates</b> to follow it',                           repl: 'press <b>Get updates</b> to follow it' },
  ];
  // The one CMS page that names the old button in its text (found by scanning the 80 non-generated published pages).
  const PAGE_STRINGS = [{ slug: "adopt-a-bridge-guardian", find: "Email me updates", repl: "Get updates", expect: 1 }];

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
  if (/\/builder\//.test(location.pathname) || !/^\/sites/.test(location.pathname)) throw new Error("Run this on the CMS /sites page (not a builder tab). Nothing changed.");
  if (!O.raw || !/^https:\/\/raw\.githubusercontent\.com\/jcali0351\/onlybridges\/[0-9a-f]{7,40}\/$/.test(O.raw)) throw new Error("MN.raw must be https://raw.githubusercontent.com/jcali0351/onlybridges/<commit hash>/ (a pinned commit, not a branch).");
  let sid = O.siteId, tpl = O.template;

  // ---- block helpers (exact marker slicing, so a rerun restores the pre-install text) ----
  const CSS_MARKS = [["/* OBMNAV-START */", "/* OBMNAV-END */"], ["/* OBBTNFLAT-START */", "/* OBBTNFLAT-END */"]];
  const JS_MARK = ["/* OBMNAV-START */", "/* OBMNAV-END */"];
  function cutBlock(text, m) {            // remove one marked block (and the single newline after it) if present
    const i = text.indexOf(m[0]); if (i < 0) return text;
    const j = text.indexOf(m[1], i); if (j < 0) throw new Error("found " + m[0] + " without " + m[1]);
    let e = j + m[1].length; if (text[e] === "\n") e++;
    return text.slice(0, i) + text.slice(e);
  }
  const count = (t, s) => { let n = 0, i = -1; while ((i = t.indexOf(s, i + 1)) >= 0) n++; return n; };
  const stripCss = (c) => CSS_MARKS.reduce((t, m) => cutBlock(t, m), c).replace(/\s+$/, "");
  const stripJs = (j) => cutBlock(j, JS_MARK);
  const unLabels = (j) => LABELS.reduce((t, l) => t.split(l.repl).join(l.find), j);          // new -> old (for comparing)
  const normMine = (j) => unLabels(stripJs(j));
  function applyLabels(js) {
    let t = js; const done = [];
    for (const l of LABELS) {
      const n = count(t, l.find), r = count(t, l.repl);
      if (n === 1 && r === 0) { t = t.replace(l.find, () => l.repl); done.push(l.id + ":changed"); }
      else if (n === 0 && r === 1) done.push(l.id + ":already");
      else throw new Error("label '" + l.id + "': expected the old text once (or the new text once) in site.js, found old " + n + ", new " + r + "; nothing written");
    }
    return { text: t, done };
  }
  function insertJs(js, block) {
    const i = js.indexOf("/* OBNB-END */"); if (i < 0 || js.indexOf("/* OBNB-START */") < 0 || js.indexOf("/* OBNB-START */") > i) throw new Error("could not find the OBNB block in site.js; nothing written");
    return js.slice(0, i) + block + "\n" + js.slice(i);
  }
  function walkStrings(v, fn) {            // calls fn(string) -> string for every string leaf, returns a new value
    if (typeof v === "string") return fn(v);
    if (Array.isArray(v)) return v.map((x) => walkStrings(x, fn));
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) o[k] = walkStrings(v[k], fn); return o; }
    return v;
  }
  function countIn(v, s) { let n = 0; walkStrings(v, (x) => { n += count(x, s); return x; }); return n; }
  function editPage(blocks, ps) {
    const n = countIn(blocks, ps.find), r = countIn(blocks, ps.repl);
    if (n === ps.expect && r === 0) return { blocks: walkStrings(blocks, (x) => x.split(ps.find).join(ps.repl)), changed: true };
    if (n === 0 && r >= ps.expect) return { blocks, changed: false };
    throw new Error("page " + ps.slug + ": expected '" + ps.find + "' " + ps.expect + " time(s) in its saved blocks, found " + n + " (new text " + r + "); nothing written");
  }

  // ---- 1. site, template, snapshot ----
  if (!sid) {
    const h = await (await get("/sites")).text(); const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi; let m;
    while ((m = re.exec(h))) { if (m[2] === O.subdomain) { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain " + O.subdomain + "). Pass MN.siteId = 96.");
  if (!tpl) { const ov = await (await get("/sites/" + sid)).text(); const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/); if (tm) tpl = tm[1]; }
  if (!tpl) tpl = "only-bridges";
  window.MN_SITE = sid; say("site " + sid + ", template " + tpl + (O.check ? "  [CHECK ONLY: nothing will be written]" : (O.deploy ? "  [save + deploy]" : "  [save only]")));
  async function listPages() {
    const html = await (await get("/sites/" + sid + "/pages")).text(); const out = []; const re = /data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? · (\d+) blocks?/g; let m;
    while ((m = re.exec(html))) out.push({ id: +m[1], slug: m[2] || "index", blocks: +m[3] });
    return out;
  }
  const builderData = async (id) => JSON.parse(new DOMParser().parseFromString(await (await get("/sites/" + sid + "/builder/" + id)).text(), "text/html").querySelector("#builder-data").textContent);
  const blocksOf = async (id) => { const b = (await builderData(id)).blocks; if (!Array.isArray(b)) throw new Error("could not read blocks of page " + id); return b; };
  async function readAll(pages) { const out = {}; for (let i = 0; i < pages.length; i += 6) await Promise.all(pages.slice(i, i + 6).map(async (p) => { out[p.slug] = await blocksOf(p.id); })); return out; }
  async function tplFile(name) { const r = await get("/t/" + tpl + "/" + name); const t = r.ok ? await r.text() : ""; if (t.length < 1000) throw new Error("could not read the template's " + name + " (" + r.status + "); nothing changed"); return t; }
  async function latestBuild() {
    try {
      const r = await get("/sites/" + sid + "/deployments"); if (!r.ok) return { id: null, note: "deployments page " + r.status };
      const h = await r.text(); const ids = (h.match(/rollback\/(\d+)/g) || []).map((x) => +x.replace(/\D/g, ""));
      const m2 = h.match(/data-build(?:-id)?="(\d+)"/); const id = ids.length ? Math.max.apply(null, ids) : (m2 ? +m2[1] : null);
      return { id, note: id ? "" : "no build id found on /sites/" + sid + "/deployments (read it there before deploying: it is the rollback target)" };
    } catch (e) { return { id: null, note: "could not read deployments: " + e.message }; }
  }

  const pagesBefore = await listPages();
  if (pagesBefore.length < 10 || !pagesBefore.some((p) => p.slug === "index") || !pagesBefore.some((p) => p.slug === "how-to")) throw new Error("page list looks wrong (" + pagesBefore.length + " pages, need index and how-to); nothing changed");
  const blocksBefore = await readAll(pagesBefore);
  const cssBefore = await tplFile("style.css"), jsBefore = await tplFile("site.js");
  const prevBuild = await latestBuild();
  const pageTargets = O.noPages ? [] : PAGE_STRINGS;
  const dataBefore = {};                     // the whole builder data of the page(s) we may edit (to prove nothing but blocks changes)
  for (const ps of pageTargets) { const p = pagesBefore.find((x) => x.slug === ps.slug); if (!p) throw new Error("page " + ps.slug + " not found in the CMS page list; nothing changed (pass MN.noPages = true to skip it)"); dataBefore[ps.slug] = await builderData(p.id); }
  window.MN_SNAPSHOT = { takenAt: new Date().toISOString(), siteId: sid, template: tpl, previousBuild: prevBuild.id, previousBuildNote: prevBuild.note, pages: pagesBefore,
                         blocks: JSON.parse(JSON.stringify(blocksBefore)), pageData: JSON.parse(JSON.stringify(dataBefore)), css: cssBefore, js: jsBefore };
  say("snapshot: " + pagesBefore.length + " pages, style.css " + cssBefore.length + " chars, site.js " + jsBefore.length + " chars, latest build " + (prevBuild.id || "UNKNOWN") + (prevBuild.note ? " (" + prevBuild.note + ")" : ""));
  if (!O.noDownload) {
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(window.MN_SNAPSHOT)], { type: "application/json" })); a.download = "mn-snapshot-" + Date.now() + ".json"; document.body.appendChild(a); a.click(); a.remove(); say("snapshot downloaded"); }
    catch (e) { say("snapshot download skipped: " + e.message); }
  }

  // ---- 2. Step A: saved state vs the published site ----
  const liveBase = O.liveBase || ("/s/" + O.subdomain + "/");
  const normHref = (h) => { h = String(h || "").trim().replace(/^https?:\/\/onlybridges\.tenshisystems\.com/i, "").replace(/^\/sites\/\d+\/preview\//, "").replace(/^\/s\/[a-z0-9-]+\//, "").replace(/\?[^#]*/, "").replace(/^\//, "").replace(/\.html(?=#|$)/, ""); return h === "index" ? "" : h; };
  const normImg = (s) => String(s || "").replace(/[?#].*$/, "").split("/").pop().replace(/-(320|800|1600)(?=\.[a-z0-9]+$)/i, "").replace(/\.[a-z0-9]+$/i, "");
  function fp(slug, html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script,style,noscript,template,iframe,svg").forEach((n) => n.remove());
    const root = doc.querySelector("main") || doc.body;
    const q = (s) => Array.from(root.querySelectorAll(s));
    let text = root.textContent.replace(/\s+/g, " ").trim();
    for (const ps of PAGE_STRINGS) if (ps.slug === slug) text = text.split(ps.repl).join(ps.find);     // our own phrase change is not a foreign edit
    return { text, imgs: q("img").map((i) => normImg(i.getAttribute("src"))), links: q("a[href]").map((a) => normHref(a.getAttribute("href"))),
             counts: ["h1", "h2", "h3", "section", "article", "figure", "table", "li", "p"].map((t) => q(t).length) };
  }
  const diffParts = (a, b) => ["text", "imgs", "links", "counts"].filter((k) => stable(a[k]) !== stable(b[k]));
  const normCss = (t) => stripCss(t).replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  const normJsA = (t) => normMine(t).replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  async function stepA() {
    const differing = [], bad = [];
    const todo = pagesBefore.filter((p) => O.allowDiff.indexOf(p.slug) < 0);
    async function one(p) {
      try {
        const [pv, lv] = await Promise.all([get("/sites/" + sid + "/preview/" + p.slug), get(liveBase + p.slug + ".html?cb=" + Date.now())]);
        if (!pv.ok || !lv.ok) { differing.push({ slug: p.slug, parts: ["unreadable (saved " + pv.status + ", published " + lv.status + ")"] }); return; }
        const parts = diffParts(fp(p.slug, await pv.text()), fp(p.slug, await lv.text()));
        if (parts.length) differing.push({ slug: p.slug, parts });
      } catch (e) { differing.push({ slug: p.slug, parts: ["error: " + e.message] }); }
    }
    for (let i = 0; i < todo.length; i += 6) { await Promise.all(todo.slice(i, i + 6).map(one)); if (i % 120 === 0 && i) say("step A: compared " + i + " of " + todo.length + " pages"); }
    let cssDiff = false, jsDiff = false;
    try {
      const [lc, lj] = await Promise.all([get(liveBase + "style.css"), get(liveBase + "site.js")]);
      if (!lc.ok || !lj.ok) bad.push("could not read the published style.css/site.js (" + lc.status + "/" + lj.status + ")");
      else { cssDiff = normCss(cssBefore) !== normCss(await lc.text()); jsDiff = normJsA(jsBefore) !== normJsA(await lj.text()); }
    } catch (e) { bad.push("published css/js: " + e.message); }
    return { compared: todo.length, differing, cssDiff, jsDiff, bad };
  }
  const A = await stepA();
  const aOk = !A.differing.length && !A.cssDiff && !A.jsDiff && !A.bad.length;
  window.MN_SAVED_VS_LIVE = { ok: aOk, compared: A.compared, differing: A.differing, styleCssDiffers: A.cssDiff, siteJsDiffers: A.jsDiff, problems: A.bad };
  window.MN_DIFF = { check: O.check, stepA: window.MN_SAVED_VS_LIVE };
  if (!aOk) {
    const why = [];
    if (A.differing.length) why.push(A.differing.length + " page(s) differ between the saved CMS state and the published site: " + A.differing.slice(0, 40).map((d) => d.slug + " [" + d.parts.join("/") + "]").join(", ") + (A.differing.length > 40 ? " ..." : ""));
    if (A.cssDiff) why.push("style.css saved != published"); if (A.jsDiff) why.push("site.js saved != published"); why.push.apply(why, A.bad);
    throw new Error("STEP A FAILED, nothing written: something is saved in the CMS but not published (a draft, an unpublished blog, a stray edit), or the comparison needs calibrating. " + why.join(" | "));
  }
  say("step A ok: " + A.compared + " pages, style.css and site.js: saved state equals the published site");

  // ---- 3. our files from the pinned commit ----
  async function raw(path, marks, isCss) {
    const r = await fetch(O.raw + path, { cache: "no-store" }); if (!r.ok) throw new Error(path + " is not in that commit (" + r.status + "); nothing written");
    const t = await r.text(), i = t.indexOf(marks[0]), j = t.indexOf(marks[1]);
    if (i < 0 || j < i || count(t, marks[0]) !== 1) throw new Error(path + " must hold exactly one " + marks[0] + " ... " + marks[1] + " block; nothing written");
    const block = t.slice(i, j + marks[1].length);
    if (isCss && /url\s*\(/.test(block)) throw new Error(path + " must not hold url(); nothing written");
    if (!isCss) { try { new Function(block); } catch (e) { throw new Error(path + " does not parse as JavaScript: " + e.message + "; nothing written"); } }
    return block;
  }
  const CSS1 = await raw("cms/obmnav.css", CSS_MARKS[0], true), CSS2 = await raw("cms/obbtnflat.css", CSS_MARKS[1], true), JSB = await raw("cms/obmnav.js", JS_MARK, false);

  // ---- 4. expected end state ----
  const cssExpected = stripCss(cssBefore) + "\n\n" + CSS1 + "\n\n" + CSS2 + "\n";
  const lab = applyLabels(stripJs(jsBefore));          // old text restored from a previous install first, so a rerun re-applies cleanly
  const jsExpected = insertJs(lab.text, JSB);
  const pageExpected = {}; const pageChanges = [];
  for (const ps of pageTargets) { const e = editPage(blocksBefore[ps.slug], ps); pageExpected[ps.slug] = e.blocks; pageChanges.push(ps.slug + (e.changed ? ":change" : ":already")); }
  window.MN_DIFF.plan = { css: cssExpected === cssBefore ? "already in place" : "will write blocks OBMNAV + OBBTNFLAT", js: jsExpected === jsBefore ? "already in place" : "will write the OBMNAV block + labels", labels: lab.done, pages: pageChanges };
  say("plan: " + stable(window.MN_DIFF.plan));
  if (O.check) { say("check only: no writes, no deploy"); window.MN_DONE = true; return; }

  // ---- 5. write ----
  let cssWritten = false, jsWritten = false; const pagesWritten = [];
  async function revert(why) {
    say("REVERTING: " + why);
    try { if (cssWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssBefore }); say("style.css restored"); } } catch (e) { say("could not restore style.css: " + e.message); }
    try { if (jsWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsBefore }); say("site.js restored"); } } catch (e) { say("could not restore site.js: " + e.message); }
    for (const s of pagesWritten) { const pg = pagesBefore.find((p) => p.slug === s); try { await api("PATCH", "/api/pages/" + pg.id, { blocks: blocksBefore[s] }); say("restored page " + s); } catch (e) { say("could not restore page " + s + ": " + e.message); } }
  }
  const problems = [];
  try {
    for (const ps of pageTargets) {
      if (stable(pageExpected[ps.slug]) === stable(blocksBefore[ps.slug])) { say("page " + ps.slug + ": phrase already in place"); continue; }
      const p = pagesBefore.find((x) => x.slug === ps.slug); pagesWritten.push(ps.slug);
      await api("PATCH", "/api/pages/" + p.id, { blocks: pageExpected[ps.slug] }); say("page " + ps.slug + ": '" + ps.find + "' -> '" + ps.repl + "'");
    }
    if (cssExpected !== cssBefore) { cssWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssExpected }); say("style.css: OBMNAV and OBBTNFLAT blocks written"); } else say("style.css: blocks already in place");
    if (jsExpected !== jsBefore) { jsWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: jsExpected }); say("site.js: OBMNAV block and labels written"); } else say("site.js: block and labels already in place");

    // ---- 6. read back and diff ----
    const pagesAfter = await listPages(), after = await readAll(pagesAfter);
    if (stable(pagesAfter.map((p) => [p.id, p.slug]).sort()) !== stable(pagesBefore.map((p) => [p.id, p.slug]).sort())) problems.push("the page list changed (pages added or removed)");
    for (const p of pagesBefore) {
      const want = pageExpected[p.slug] || blocksBefore[p.slug];
      if (stable(after[p.slug]) !== stable(want)) problems.push("page " + p.slug + " differs from the expected saved state");
    }
    for (const ps of pageTargets) {
      const p = pagesBefore.find((x) => x.slug === ps.slug), d = await builderData(p.id);
      const strip = (o) => { const c = Object.assign({}, o); delete c.blocks; return c; };
      if (stable(strip(d)) !== stable(strip(dataBefore[ps.slug]))) problems.push("page " + ps.slug + ": something other than its blocks changed");
    }
    const cssAfter = await tplFile("style.css"), jsAfter = await tplFile("site.js");
    if (cssAfter !== cssExpected) problems.push("style.css is not exactly the expected text");
    if (stripCss(cssAfter) !== stripCss(cssBefore)) problems.push("style.css differs outside the OBMNAV and OBBTNFLAT blocks");
    for (const m of CSS_MARKS) if (count(cssAfter, m[0]) !== 1 || count(cssAfter, m[1]) !== 1) problems.push("style.css does not hold exactly one " + m[0]);
    if (jsAfter !== jsExpected) problems.push("site.js is not exactly the expected text");
    if (normMine(jsAfter) !== normMine(jsBefore)) problems.push("site.js differs outside the OBMNAV block and the label strings");
    if (count(jsAfter, JS_MARK[0]) !== 1 || count(jsAfter, JS_MARK[1]) !== 1) problems.push("site.js does not hold exactly one OBMNAV block");
    for (const l of LABELS) if (count(jsAfter, l.find) !== 0) problems.push("label '" + l.id + "': the old text is still in site.js");
    window.MN_DIFF = Object.assign(window.MN_DIFF, { problems, pagesEdited: pagesWritten, labelsApplied: lab.done });
    if (problems.length) throw new Error("DIFF FAILED: " + problems.join("; "));
    say("diff ok: only the OBMNAV css block, the OBBTNFLAT css block, the OBMNAV js block, " + LABELS.length + " label strings and " + pageTargets.length + " page phrase changed; " + (pagesBefore.length - pagesWritten.length) + " pages are identical");
  } catch (e) {
    window.MN_DIFF = window.MN_DIFF || {}; window.MN_DIFF.problems = window.MN_DIFF.problems || [e.message];
    await revert(e.message);
    throw new Error("Aborted before deploy: " + e.message);
  }

  // ---- 7. deploy only when asked ----
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: mobile menu, header fit, flat bridge-page buttons" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "") + (prevBuild.id ? "  (rollback target: build " + prevBuild.id + ")" : "")); }
  else say("not published (pass deploy: true to publish)");
  window.MN_DONE = true;
})().catch((e) => { (window.MN_LOG = window.MN_LOG || []).push("STOPPED: " + e.message); window.MN_DONE = true; console.error(e); });
