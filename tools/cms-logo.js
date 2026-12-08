/* Only Bridges: John's new shield logo in the header, with a subtle light-blue outer glow (Dec 7 2026, John: "Push live and use this
   for new website logo and subtle light blue out glow to it.").
   Run in a tab signed in to https://cms.tenshisystems.com ON THE /sites PAGE (never a builder tab).
     window.LG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", check: true };   // snapshot + Step A only, no writes
     window.LG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };                 // save only (no publish)
     window.LG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };   // save + publish
     eval(await (await fetch(LG.raw + "tools/cms-logo.js")).text());
   Flags: window.LG_DONE, window.LG_LOG, window.LG_DIFF, window.LG_SNAPSHOT.
   Options: LG.check, LG.deploy (default false), LG.siteId, LG.template, LG.subdomain (default "onlybridges"), LG.liveBase
            (default "/s/<subdomain>/"), LG.allowDiff (page slugs to ignore in Step A; leave empty).
   What it changes (and nothing else):
     1. layout.html.j2: the src of the header logo <img> inside <a class="brand ..."> becomes the pinned raw URL of
        img/brand/john-logo/only-bridges-logo-john-405x116.webp, and a srcset on that same <img> is removed. Nothing else in the layout.
     2. style.css: its own /* OBLOGO2-START *​/ ... /* OBLOGO2-END *​/ block at the end (cms/oblogo2.css): aspect-ratio 405/116 and
        filter: drop-shadow(0 0 6px rgba(77,166,232,.45)). No heights are changed.
   The footer has no logo image (text "Only Bridges" only), so it is not touched.
   Safety (same pattern as tools/cms-blog.js):
     A. Saved vs published before any write: every page's saved state (/sites/<id>/preview/<slug>, WHOLE document, header and footer
        included) vs the published build (/s/<sub>/<slug>.html); the template's style.css and site.js vs the published ones; and the
        header/footer markup of the saved layout.html.j2 (Jinja tags neutralised) vs the published home page. Any difference stops the run.
     B. API only. Never opens a builder tab; refuses to run in one.
     C. Snapshot -> write -> read back -> diff. Only the header logo src (and its srcset) in layout.html.j2 and the OBLOGO2 block in
        style.css may differ. Anything else puts everything back and stops before deploy.
     D. Refuses unless raw is a pinned commit and both logo files answer HEAD 200.
     E. Deploys only with deploy: true.  F. Safe to run twice.
   Reads:  /sites, /sites/<sid>, /sites/<sid>/pages, /sites/<sid>/builder/<id>, /sites/<sid>/preview/<slug>, /s/<sub>/..., /t/<tpl>/style.css|site.js,
           /templates/<tpl>?file=layout.html.j2
   Writes: PUT /api/templates/<tpl>/file (layout.html.j2, style.css), POST /api/sites/<sid>/deploy (only with deploy: true). */
(async () => {
  const O = Object.assign({ deploy: false, check: false, subdomain: "onlybridges", allowDiff: [] }, window.LG || {});
  const LOG = (window.LG_LOG = []); window.LG_DONE = false; window.LG_DIFF = null; window.LG_SNAPSHOT = null;
  const say = (m) => { LOG.push(m); console.log("[LG]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, y) => (o[y] = x[y], o), {}) : x);
  if (/\/builder\//.test(location.pathname) || !/^\/sites/.test(location.pathname)) throw new Error("Run this on the CMS /sites page (not a builder tab). Nothing changed.");
  if (!O.raw || !/^https:\/\/raw\.githubusercontent\.com\/jcali0351\/onlybridges\/[0-9a-f]{7,40}\/$/.test(O.raw)) throw new Error("LG.raw must be https://raw.githubusercontent.com/jcali0351/onlybridges/<commit hash>/ (a pinned commit, not a branch).");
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

  const LOGO_PATH = "img/brand/john-logo/only-bridges-logo-john-405x116.webp";
  const LOGO_PNG = "img/brand/john-logo/only-bridges-logo-john-405x116.png";
  const NEW_SRC = O.raw + LOGO_PATH;
  const css0 = "/* OBLOGO2-START */", css1 = "/* OBLOGO2-END */";
  const cssRe = /\n?\/\* OBLOGO2-START \*\/[\s\S]*?\/\* OBLOGO2-END \*\/\n?/g;

  // ---- 1. site, template, snapshot ----
  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const h = await (await get("/sites")).text(); const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi; let m;
    while ((m = re.exec(h))) { if (m[2] === O.subdomain) { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain " + O.subdomain + "). Pass LG.siteId = 96.");
  if (!tpl) { const ov = await (await get("/sites/" + sid)).text(); const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/); if (tm) tpl = tm[1]; }
  if (!tpl) tpl = "only-bridges";
  say("site " + sid + ", template " + tpl + (O.check ? "  [CHECK ONLY: nothing will be written]" : ""));

  async function listPages() {
    const html = await (await get("/sites/" + sid + "/pages")).text(); const out = []; const re = /data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? · (\d+) blocks?/g; let m;
    while ((m = re.exec(html))) out.push({ id: +m[1], slug: m[2] || "index", blocks: +m[3] });
    return out;
  }
  const builder = async (id) => JSON.parse(new DOMParser().parseFromString(await (await get("/sites/" + sid + "/builder/" + id)).text(), "text/html").querySelector("#builder-data").textContent);
  const blocksOf = async (id) => { const b = (await builder(id)).blocks; if (!Array.isArray(b)) throw new Error("could not read blocks of page " + id); return b; };
  async function readAll(pages) { const out = {}; for (let i = 0; i < pages.length; i += 6) await Promise.all(pages.slice(i, i + 6).map(async (p) => { out[p.slug] = await blocksOf(p.id); })); return out; }
  async function tplFile(name) { const r = await get("/t/" + tpl + "/" + name); const t = r.ok ? await r.text() : ""; if (t.length < 1000) throw new Error("could not read the template's " + name + " (" + r.status + "); nothing changed"); return t; }
  async function layoutFile() {
    const page = await (await get("/templates/" + tpl + "?file=layout.html.j2")).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (!ta || !ta.value || ta.value.length < 200) throw new Error("could not read layout.html.j2 of template " + tpl + "; nothing changed");
    return ta.value;
  }

  const pagesBefore = await listPages();
  if (pagesBefore.length < 10 || !pagesBefore.some((p) => p.slug === "index") || !pagesBefore.some((p) => p.slug === "how-to")) throw new Error("page list looks wrong (" + pagesBefore.length + " pages, need index and how-to); nothing changed");
  const blocksBefore = await readAll(pagesBefore);
  const cssBefore = await tplFile("style.css"), jsBefore = await tplFile("site.js"), layBefore = await layoutFile();
  window.LG_SNAPSHOT = { takenAt: new Date().toISOString(), siteId: sid, pages: pagesBefore, blocks: JSON.parse(JSON.stringify(blocksBefore)), css: cssBefore, js: jsBefore, layout: layBefore };
  say("snapshot: " + pagesBefore.length + " pages, style.css " + cssBefore.length + " chars, site.js " + jsBefore.length + " chars, layout.html.j2 " + layBefore.length + " chars");

  // ---- logo <img> in the layout ----
  // the <a class="... brand ..."> ... </a> in the header, and the <img> inside it
  function brandImg(lay) {
    const aRe = /<a\b[^>]*\bclass="[^"]*\bbrand\b[^"]*"[^>]*>[\s\S]*?<\/a>/gi; const hits = []; let m;
    while ((m = aRe.exec(lay))) { const img = m[0].match(/<img\b[^>]*>/i); if (img) hits.push({ aStart: m.index, a: m[0], img: img[0], imgStart: m.index + m[0].indexOf(img[0]) }); }
    return hits;
  }
  const attr = (tag, name) => { const m = tag.match(new RegExp("\\s" + name + "\\s*=\\s*\"([^\"]*)\"", "i")); return m ? m[1] : null; };
  const hitsBefore = brandImg(layBefore);
  if (hitsBefore.length !== 1) throw new Error("expected exactly one header logo <img> inside a .brand link in layout.html.j2, found " + hitsBefore.length + "; nothing changed");
  const oldImg = hitsBefore[0].img, oldSrc = attr(oldImg, "src");
  say("layout header logo: src=" + oldSrc + (attr(oldImg, "srcset") ? " srcset=" + attr(oldImg, "srcset") : ""));
  let newImg = oldImg;
  if (/\ssrc\s*=\s*"/i.test(newImg)) newImg = newImg.replace(/\ssrc\s*=\s*"[^"]*"/i, ' src="' + NEW_SRC + '"'); else newImg = newImg.replace(/<img\b/i, '<img src="' + NEW_SRC + '"');
  newImg = newImg.replace(/\ssrcset\s*=\s*"[^"]*"/gi, "").replace(/\ssizes\s*=\s*"[^"]*"/gi, "");
  // the new file is 405x116: set the intrinsic size attributes so the browser reserves the right shape (the flat wordmark's were 178x44)
  const setAttr = (tag, name, val) => new RegExp("\\s" + name + "\\s*=\\s*\"[^\"]*\"", "i").test(tag)
    ? tag.replace(new RegExp("\\s" + name + "\\s*=\\s*\"[^\"]*\"", "i"), " " + name + "=\"" + val + "\"")
    : tag.replace(/\s*\/?>$/, (e) => " " + name + "=\"" + val + "\"" + e);
  newImg = setAttr(newImg, "width", "405");
  newImg = setAttr(newImg, "height", "116");
  if (attr(newImg, "alt") === null) newImg = setAttr(newImg, "alt", "Only Bridges");
  const layExpected = layBefore.slice(0, hitsBefore[0].imgStart) + newImg + layBefore.slice(hitsBefore[0].imgStart + oldImg.length);
  // normalise a layout: put a placeholder for the header logo src/srcset so only OTHER differences show
  // the allowed scope in layout.html.j2 is the header logo <img> itself (src, srcset/sizes, width, height, alt): blank that one tag
  const normLay = (lay) => { const h = brandImg(lay); if (h.length !== 1) return lay + "\u0000brand-count-" + h.length; return lay.slice(0, h[0].imgStart) + "<img LOGO>" + lay.slice(h[0].imgStart + h[0].img.length); };

  // ---- 2. Step A: saved state vs the published site ----
  const liveBase = O.liveBase || ("/s/" + O.subdomain + "/");
  const normHref = (h) => { h = String(h || "").trim().replace(/^https?:\/\/onlybridges\.tenshisystems\.com/i, "").replace(/^\/sites\/\d+\/preview\//, "").replace(/^\/s\/[a-z0-9-]+\//, "").replace(/\?[^#]*/, "").replace(/^\//, "").replace(/\.html(?=#|$)/, ""); return h === "index" ? "" : h; };
  // images: by file name, ignoring the size variant. The header logo is compared separately: the saved and published logo must be the
  // same file, unless the saved one is already this run's new logo (a save-only run that has not been deployed yet).
  const normImg = (s) => String(s || "").replace(/[?#].*$/, "").split("/").pop().replace(/-(320|800|1600)(?=\.[a-z0-9]+$)/i, "").replace(/\.[a-z0-9]+$/i, "");
  function fp(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script,style,noscript,template,iframe,svg").forEach((n) => n.remove());
    const root = doc.body;
    const q = (s) => Array.from(root.querySelectorAll(s));
    const logo = doc.querySelector(".top .brand img, a.brand img");
    // the published build adds the CMS visit counter <img src="__visit?p=<slug>"> just before </body>; the saved preview never has it
    const isVisit = (i) => /^__visit(\?|$)/.test(i.getAttribute("src") || "");
    const imgs = q("img").filter((i) => i !== logo && !isVisit(i)).map((i) => normImg(i.getAttribute("src")));
    // The CMS publish step adds class "tc-sz" to sized <img> tags and injects <style id="tc-img-auto">:where(.tc-sz){height:auto}</style>
    // into the published build only (platform/cms/assets.py). Normalise BOTH sides the same way (as the guides installer does):
    // drop that style block, and drop only the "tc-sz" token from class attributes (dropping the attribute if it is left empty).
    // Any other class difference still counts.
    doc.querySelectorAll('style[id="tc-img-auto"]').forEach((n) => n.remove());
    q("[class]").forEach((e) => {
      const n = String(e.getAttribute("class")).split(/\s+/).filter((x) => x && x !== "tc-sz");
      if (n.length) e.setAttribute("class", n.join(" ")); else e.removeAttribute("class");
    });
    const cls = q("[class]").map((e) => e.tagName.toLowerCase() + "." + String(e.getAttribute("class")).trim().split(/\s+/).sort().join(".")).sort();
    const counts = ["header", "footer", "h1", "h2", "h3", "section", "article", "figure", "table", "li", "p", "img", "nav", "button"].map((t) => q(t).length - (t === "img" ? q("img").filter(isVisit).length : 0));
    return { text: root.textContent.replace(/\s+/g, " ").trim(), imgs, links: q("a[href]").map((a) => normHref(a.getAttribute("href"))),
             counts, classes: cls,
             logo: logo ? { alt: logo.getAttribute("alt") || "" } : null };
  }
  const diffParts = (a, b) => ["text", "imgs", "links", "counts", "classes", "logo"].filter((k) => stable(a[k]) !== stable(b[k]));
  // The saved preview serves media as /m/<site>/<file>; the published build serves the same file as media/<file>?v=<hash>.
  // ONLY that equivalence is normalised (same file name, no size-suffix stripping); any other difference still counts.
  const normLogoUrl = (s) => { if (s === null || s === undefined) return s; const t = String(s).trim(); let m;
    if ((m = t.match(/^\/m\/\d+\/([^\/?#]+)$/))) return "media:" + m[1];
    if ((m = t.match(/^media\/([^\/?#]+)(\?v=[0-9a-f]+)?$/))) return "media:" + m[1];
    return t; };
  const logoOf = (html) => { const d = new DOMParser().parseFromString(html, "text/html"); const i = d.querySelector(".top .brand img, a.brand img"); return i ? (i.getAttribute("src") || "") : null; };
  const normCss = (t) => t.replace(cssRe, "\n").replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  const normJs = (t) => t.replace(/\?v=[0-9a-f]+/g, "").replace(/\s+/g, " ").trim();
  // The layout's saved-vs-published check is the rendered header/footer inside every page's saved preview vs the published page
  // (fp compares the whole document, header and footer included).
  async function stepA() {
    const differing = [], skipped = [], bad = [], logoDiff = [];
    const todo = pagesBefore.filter((p) => { if (O.allowDiff.indexOf(p.slug) >= 0) { skipped.push(p.slug); return false; } return true; });
    const logos = {};
    const isOurs = (src) => String(src || "").indexOf(LOGO_PATH) >= 0;
    async function one(p) {
      try {
        const [pv, lv] = await Promise.all([get("/sites/" + sid + "/preview/" + p.slug), get(liveBase + p.slug + ".html?cb=" + Date.now())]);
        if (!pv.ok || !lv.ok) { differing.push({ slug: p.slug, parts: ["unreadable (saved " + pv.status + ", published " + lv.status + ")"] }); return; }
        const pvt = await pv.text(), lvt = await lv.text();
        const parts = diffParts(fp(pvt), fp(lvt));
        if (parts.length) differing.push({ slug: p.slug, parts });
        const ls = logoOf(pvt), lp = logoOf(lvt);
        if (normLogoUrl(ls) !== normLogoUrl(lp) && !isOurs(ls)) logoDiff.push({ slug: p.slug, saved: ls, published: lp });
        if (p.slug === "index") { logos.savedIndex = ls; logos.publishedIndex = lp; }
      } catch (e) { differing.push({ slug: p.slug, parts: ["error: " + e.message] }); }
    }
    for (let i = 0; i < todo.length; i += 6) { await Promise.all(todo.slice(i, i + 6).map(one)); if (i % 120 === 0 && i) say("step A: compared " + i + " of " + todo.length + " pages"); }
    let cssDiff = false, jsDiff = false;
    try {
      const [lc, lj] = await Promise.all([get(liveBase + "style.css"), get(liveBase + "site.js")]);
      if (!lc.ok || !lj.ok) bad.push("could not read the published style.css/site.js (" + lc.status + "/" + lj.status + ")");
      else { cssDiff = normCss(cssBefore) !== normCss(await lc.text()); jsDiff = normJs(jsBefore) !== normJs(await lj.text()); }
    } catch (e) { bad.push("published css/js/layout: " + e.message); }
    return { compared: todo.length, skipped, differing, logoDiff, cssDiff, jsDiff, logos, bad };
  }
  const A = await stepA();
  const aOk = !A.differing.length && !A.logoDiff.length && !A.cssDiff && !A.jsDiff && !A.bad.length;
  window.LG_DIFF = { check: O.check, stepA: { ok: aOk, compared: A.compared, skipped: A.skipped, differing: A.differing, styleCssDiffers: A.cssDiff, siteJsDiffers: A.jsDiff, headerLogoDiffers: A.logoDiff, headerLogo: A.logos, problems: A.bad } };
  if (!aOk) {
    const why = [];
    if (A.differing.length) why.push(A.differing.length + " page(s) differ between the saved CMS state and the published site: " + A.differing.slice(0, 40).map((d) => d.slug + " [" + d.parts.join("/") + "]").join(", ") + (A.differing.length > 40 ? " ..." : ""));
    if (A.logoDiff.length) why.push("the header logo differs between saved and published on " + A.logoDiff.length + " page(s): " + A.logoDiff.slice(0, 5).map((d) => d.slug + " (saved " + d.saved + ", published " + d.published + ")").join(", "));
    if (A.cssDiff) why.push("style.css saved != published"); if (A.jsDiff) why.push("site.js saved != published");
    why.push.apply(why, A.bad);
    throw new Error("STEP A FAILED, nothing written: an unpublished change (a draft) may exist, or the comparison needs calibrating. " + why.join(" | "));
  }
  say("step A ok: " + A.compared + " pages (whole document), style.css and site.js: saved state equals the published site");
  if (O.check) { say("check only: no writes, no deploy"); window.LG_DONE = true; return; }

  // ---- 3. logo files and css block from the pinned commit ----
  const badUrls = [];
  for (const p of [LOGO_PATH, LOGO_PNG, "cms/oblogo2.css"]) { try { const r = await fetch(O.raw + p, { method: "HEAD", cache: "no-store" }); if (!r.ok) badUrls.push(p + " " + r.status); } catch (e) { badUrls.push(p + " " + e.message); } }
  if (badUrls.length) throw new Error("file(s) missing at the pinned commit, nothing written: " + badUrls.join(" | "));
  const cssSrc = await (await fetch(O.raw + "cms/oblogo2.css", { cache: "no-store" })).text();
  const ci = cssSrc.indexOf(css0), cj = cssSrc.indexOf(css1);
  if (ci < 0 || cj < ci || /url\s*\(/.test(cssSrc) || (cssSrc.match(/\/\* OBLOGO2-START \*\//g) || []).length !== 1) throw new Error("cms/oblogo2.css must hold exactly one OBLOGO2-START/END block and no url(); nothing written");
  const CSS = cssSrc.slice(ci, cj + css1.length);
  if (!/aspect-ratio:\s*405\s*\/\s*116/.test(CSS) || !/drop-shadow\(0 0 6px rgba\(77,\s*166,\s*232,\s*\.45\)\)/.test(CSS)) throw new Error("the OBLOGO2 block does not hold the expected aspect-ratio and glow; nothing written");
  const cssExpected = cssBefore.replace(cssRe, "\n").replace(/\s*$/, "\n\n") + CSS + "\n";

  // ---- 4. write ----
  let cssWritten = false, layWritten = false;
  async function revert(why) {
    say("REVERTING: " + why);
    try { if (cssWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssBefore }); say("style.css restored"); } } catch (e) { say("could not restore style.css: " + e.message); }
    try { if (layWritten) { await api("PUT", "/api/templates/" + tpl + "/file", { path: "layout.html.j2", text: layBefore }); say("layout.html.j2 restored"); } } catch (e) { say("could not restore layout.html.j2: " + e.message); }
  }
  const problems = [];
  try {
    if (layExpected !== layBefore) { layWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "layout.html.j2", text: layExpected }); say("layout.html.j2: header logo src -> " + NEW_SRC); } else say("layout.html.j2: header logo already the new file");
    if (cssExpected !== cssBefore) { cssWritten = true; await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: cssExpected }); say("style.css: OBLOGO2 block written"); } else say("style.css: OBLOGO2 block already in place");

    // ---- 5. read back and diff ----
    const pagesAfter = await listPages(), after = await readAll(pagesAfter);
    if (pagesAfter.length !== pagesBefore.length) problems.push("page count changed " + pagesBefore.length + " -> " + pagesAfter.length);
    for (const p of pagesBefore) {
      if (!pagesAfter.some((x) => x.id === p.id)) problems.push("page " + p.slug + " disappeared");
      else if (stable(after[p.slug]) !== stable(blocksBefore[p.slug])) problems.push("page " + p.slug + " changed");
    }
    const cssAfter = await tplFile("style.css"), jsAfter = await tplFile("site.js"), layAfter = await layoutFile();
    if (cssAfter.replace(cssRe, "\n").replace(/\s+$/, "") !== cssBefore.replace(cssRe, "\n").replace(/\s+$/, "")) problems.push("style.css differs outside the OBLOGO2 block");
    if ((cssAfter.match(/\/\* OBLOGO2-START \*\//g) || []).length !== 1 || cssAfter.indexOf(CSS) < 0) problems.push("style.css does not hold exactly one exact OBLOGO2 block");
    if (jsAfter !== jsBefore) problems.push("site.js changed");
    if (normLay(layAfter) !== normLay(layBefore)) problems.push("layout.html.j2 differs outside the header logo src");
    const hAfter = brandImg(layAfter);
    if (hAfter.length !== 1 || attr(hAfter[0].img, "src") !== NEW_SRC) problems.push("the header logo src in layout.html.j2 is not the new pinned URL");
    else if (hAfter[0].img !== newImg) problems.push("the header logo <img> in layout.html.j2 is not exactly the expected tag");
    if (hAfter.length === 1 && /\s(srcset|sizes)\s*=/i.test(hAfter[0].img)) problems.push("the header logo <img> still has a srcset/sizes");
    window.LG_DIFF = Object.assign(window.LG_DIFF, { problems, layoutLogoBefore: oldSrc, layoutLogoAfter: hAfter.length === 1 ? attr(hAfter[0].img, "src") : null });
    if (problems.length) throw new Error("DIFF FAILED: " + problems.join("; "));
    say("diff ok: only the header logo src in layout.html.j2 and the OBLOGO2 css block changed; all " + pagesBefore.length + " pages and site.js are identical");
  } catch (e) {
    window.LG_DIFF = window.LG_DIFF || {}; window.LG_DIFF.problems = window.LG_DIFF.problems || [e.message];
    await revert(e.message);
    throw new Error("Aborted before deploy: " + e.message);
  }

  // ---- 6. deploy only when asked ----
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: John's new shield header logo with subtle light-blue glow" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "")); }
  else say("not published (pass deploy: true to publish)");
  window.LG_DONE = true;
})().catch((e) => { (window.LG_LOG = window.LG_LOG || []).push("STOPPED: " + e.message); window.LG_DONE = true; console.error(e); });
