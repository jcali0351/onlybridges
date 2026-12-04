/* Only Bridges: center the How To guide column, keep pictures and heading/step
   bars inside it, and stop the header logo from looking squashed.
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.GM = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(GM.raw + "tools/cms-guide-margins.js")).text());

   Publish (makes onlybridges.tenshisystems.com live):
     window.GM = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(GM.raw + "tools/cms-guide-margins.js")).text());

   Progress is in window.GM_LOG; window.GM_DONE turns true at the end.
   It never creates a site. Pass GM.siteId if the subdomain lookup fails,
   and GM.template if the template name can't be read from the site.
   It reads the live template style.css and replaces or appends only the
   /* GM-START *​/ … /* GM-END *​/ block, so the black header, the logo file,
   John's .obg CSS, the How To guides CSS and the nav stay as they are.
   It also sets the header logo img width/height to the live file's 320×107
   if those attributes (or the chrome/media fields they come from) are still
   the old 132×44. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.GM || {});
  const LOG = (window.GM_LOG = []); window.GM_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[GM]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined), credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }
    throw new Error(method + " " + url + " failed after retries");
  }

  const BLOCK_RE = /\/\* GM-START \*\/[\s\S]*?\/\* GM-END \*\//;
  let BLOCK = "";
  if (O.raw) {
    try {
      const r = await fetch(O.raw + "cms/guide-margins.css", { cache: "no-store" });
      if (r.ok) {
        const t = await r.text();
        if (BLOCK_RE.test(t)) BLOCK = t.trim();
      }
    } catch (e) { /* fall through to the copy baked into this file */ }
  }
  if (!BLOCK) BLOCK = String.raw`/* GM-START */
/* Only Bridges · guide article column + header logo aspect (tools/cms-guide-margins.js).
   Safe to replace this whole block. Does not change colours, the How To menu, or nav. */

/* Header logo: the live file media/bridge-logo-770d3a-320.webp is 320×107.
   The img still has the old logo's width=132 height=44, which forces a 3:1 used-size
   and squishes the wordmark. Size from height; keep the file's own aspect. */
.top .brand img,
.brand img {
  height: 48px;
  width: auto !important;
  max-width: none;
  object-fit: contain;
  object-position: left center;
  aspect-ratio: 320 / 107;
  display: block;
  padding: 15px 0;
  box-sizing: content-box;
  flex-shrink: 0;
}
@media (max-width: 420px) {
  .top .brand img,
  .brand img {
    height: 40px;
    max-width: calc(100vw - 150px);
    object-fit: contain;
    object-position: left center;
  }
}

/* Guide pages (the 8 How To guides, the How To index, and John's /how-to-build-a-bridge):
   one centered column on the same measure as .wrap and the header:
   width: min(1160px, 100% - 40px), margin-inline: auto.
   Photos, SVG drawings, figures, heading/step bars and tables stay inside that column.
   No 100vw or negative-margin breakouts, no left-hug, no horizontal scroll. */
main:has(.obgs-head) .band,
main:has(.obg) .band {
  overflow-x: clip;
  background: none;
}
main:has(.obgs-head) .band:first-child { padding-top: 36px; }
main:has(.obg) .band { padding-left: 0; padding-right: 0; }

/* Every direct child of a band (the .wrap, a figure.wrap, or a stray heading/step bar)
   is the same centered column as the header. This is what pulled images and the dark
   "step N" bars to the viewport's left edge: figure.wrap had its auto margins zeroed. */
main:has(.obgs-head) .band > *,
main:has(.obg) .band > * {
  width: min(1160px, calc(100% - 40px)) !important;
  max-width: calc(100% - 40px) !important;
  margin-left: auto !important;
  margin-right: auto !important;
  box-sizing: border-box !important;
}

/* Text, TOC, facts and "more guides" fill that column, so they share edges with pictures. */
.obgs-head,
.obgs-body,
.obgs-more {
  max-width: none;
  width: 100%;
  margin-left: 0;
  margin-right: 0;
}
.obgs-index { max-width: none; }
.obgs-body p,
.obgs-body li,
.obgs-body h1,
.obgs-body h2,
.obgs-body h3,
.obgs-body h4 {
  max-width: none;
}

/* John's guide text also fills the same column; pictures were a different width. */
main:has(.obg) .obg.ob-essay {
  max-width: none;
  width: 100%;
  margin-left: 0;
  margin-right: 0;
}

/* Pictures, figures and SVGs: stay in the column, never edge-bleed, keep vertical rhythm. */
main:has(.obgs-head) .image-block figure,
main:has(.obg) .image-block figure {
  width: min(1160px, calc(100% - 40px)) !important;
  max-width: calc(100% - 40px) !important;
  margin-left: auto !important;
  margin-right: auto !important;
  box-sizing: border-box !important;
}
main:has(.obgs-head) .image-block img,
main:has(.obgs-head) .image-block svg,
main:has(.obgs-head) .obgs-body img,
main:has(.obgs-head) .obgs-body svg,
main:has(.obg) .image-block img,
main:has(.obg) .image-block svg,
main:has(.obg) img,
main:has(.obg) svg {
  max-width: 100%;
  height: auto;
  display: block;
}

/* Dark step/stage heading bars: same left and right edge as the text, never 100vw. */
main:has(.obgs-head) .obgs-body h2,
main:has(.obgs-head) .obgs-body h3,
main:has(.obg) .obg-h,
main:has(.obg) .obg-num,
main:has(.obgs-head) [class*="step"],
main:has(.obg) [class*="step"],
main:has(.obgs-head) [class*="stage"],
main:has(.obg) [class*="stage"] {
  max-width: 100%;
  box-sizing: border-box;
  left: auto;
  right: auto;
}
main:has(.obgs-head) .band [style*="100vw"],
main:has(.obg) .band [style*="100vw"],
main:has(.obgs-head) .band [style*="100VW"],
main:has(.obg) .band [style*="100VW"] {
  width: 100% !important;
  max-width: 100% !important;
  margin-left: 0 !important;
  margin-right: 0 !important;
  left: auto !important;
  right: auto !important;
}

/* Tables scroll inside the column instead of blowing the page out. */
main:has(.obgs-head) .obgs-table-wrap,
main:has(.obg) .obgs-table-wrap {
  max-width: 100%;
  overflow-x: auto;
  box-sizing: border-box;
}
main:has(.obgs-head) table,
main:has(.obg) table {
  max-width: 100%;
  box-sizing: border-box;
}

/* Long links and any leftover wide descendants. */
main:has(.obgs-head) a,
main:has(.obg) a {
  overflow-wrap: anywhere;
  word-break: break-word;
}
main:has(.obgs-head) .band *,
main:has(.obg) .band * {
  box-sizing: border-box;
  max-width: 100%;
}
/* Keep the column itself at the wrap width (the * rule above would otherwise cap it). */
main:has(.obgs-head) .band > *,
main:has(.obg) .band > * {
  max-width: calc(100% - 40px) !important;
}
/* GM-END */
`.trim();

  // 1. find the existing Only Bridges site by subdomain (never create one)
  let sid = O.siteId;
  let tpl = O.template;
  if (!sid) {
    const html = await (await fetch("/sites")).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi;
    let m;
    while ((m = re.exec(html))) {
      if (m[2] === "onlybridges") { sid = +m[1]; break; }
    }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass GM.siteId.");
  window.GM_SITE = sid;
  say("site " + sid);

  if (!tpl) {
    const ov = await (await fetch("/sites/" + sid)).text();
    const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/);
    if (tm) tpl = tm[1];
  }
  if (!tpl) {
    for (const cand of ["only-bridges", "onlybridges", "bridges"]) {
      const r = await fetch("/templates/" + cand, { credentials: "same-origin" });
      if (r.ok) { tpl = cand; break; }
    }
  }
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass GM.template.");
  window.GM_TEMPLATE = tpl;
  say("template " + tpl);

  // 2. read the live template CSS and replace or append only the GM block
  async function readLiveCss() {
    const r = await fetch("/t/" + tpl + "/style.css", { cache: "no-store", credentials: "same-origin" });
    if (r.ok) {
      const t = await r.text();
      if (t.length >= 1000) return t;
    }
    const page = await (await fetch("/templates/" + tpl + "?file=style.css", { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && ta.value.length >= 1000) return ta.value;
    throw new Error("Could not read the live template style.css; nothing was changed");
  }

  const css = await readLiveCss();
  let out;
  if (BLOCK_RE.test(css)) {
    out = css.replace(BLOCK_RE, BLOCK);
    say("replaced existing GM-START/GM-END block in style.css");
  } else {
    out = css.replace(/\s*$/, "\n\n") + BLOCK + "\n";
    say("appended GM-START/GM-END block to style.css");
  }
  if (out === css) {
    say("style.css already had this block; left as is");
  } else {
    await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out });
    say("wrote style.css (" + css.length + " → " + out.length + " bytes)");
  }

  // 3. header logo attributes: the live file is 320×107; the published <img> still
  //    has width=132 height=44 from the old logo. Patch chrome, media, and the
  //    layout template when those fields are present. CSS above is the reliable fix.
  const LOGO_W = 320, LOGO_H = 107, OLD_W = 132, OLD_H = 44;
  function fixDims(obj, via) {
    if (!obj || typeof obj !== "object") return 0;
    let n = 0;
    for (const key of Object.keys(obj)) {
      const lk = key.toLowerCase();
      if ((lk === "width" || lk === "logo_width" || lk === "img_width") && (obj[key] == OLD_W || obj[key] === String(OLD_W))) { obj[key] = LOGO_W; n++; }
      if ((lk === "height" || lk === "logo_height" || lk === "img_height") && (obj[key] == OLD_H || obj[key] === String(OLD_H))) { obj[key] = LOGO_H; n++; }
    }
    if (n) say("updated " + n + " dimension field(s) on " + via);
    return n;
  }
  try {
    const ch = await api("GET", "/api/sites/" + sid + "/chrome");
    const before = JSON.stringify(ch);
    fixDims(ch, "chrome");
    fixDims(ch.header, "chrome.header");
    if (ch.header && ch.header.logo) fixDims(ch.header.logo, "chrome.header.logo");
    if (JSON.stringify(ch) !== before) {
      await api("PUT", "/api/sites/" + sid + "/chrome", ch);
      say("wrote site chrome (logo dimensions)");
    } else {
      say("chrome had no 132×44 logo fields to patch; CSS will still size the img");
    }
  } catch (e) {
    say("chrome logo patch skipped: " + e.message);
  }
  try {
    const media = (await api("GET", "/api/sites/" + sid + "/media")).items || [];
    const logos = media.filter((it) => /bridge-logo|only-bridges-logo/i.test(((it.title || "") + " " + (it.url || "") + " " + (it.file || ""))));
    for (const it of logos) {
      const patch = {};
      if (it.width == OLD_W) patch.width = LOGO_W;
      if (it.height == OLD_H) patch.height = LOGO_H;
      if (Object.keys(patch).length) {
        await api("PATCH", "/api/media/" + it.id, patch);
        say("patched media " + it.id + " " + (it.title || "") + " " + JSON.stringify(patch));
      }
    }
    if (!logos.length) say("no logo media items found to dimension-patch");
  } catch (e) {
    say("media logo patch skipped: " + e.message);
  }
  try {
    const page = await (await fetch("/templates/" + tpl + "?file=layout.html.j2", { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && /width=["']132["']/.test(ta.value) && /height=["']44["']/.test(ta.value)) {
      const next = ta.value.replace(/width="132"/g, 'width="320"').replace(/height="44"/g, 'height="107"').replace(/width='132'/g, "width='320'").replace(/height='44'/g, "height='107'");
      if (next !== ta.value) {
        await api("PUT", "/api/templates/" + tpl + "/file", { path: "layout.html.j2", text: next });
        say("patched layout.html.j2 logo width/height 132×44 → 320×107");
      }
    } else {
      say("layout.html.j2 has no hardcoded 132×44 logo attrs (the img is built at publish time)");
    }
  } catch (e) {
    say("layout logo patch skipped: " + e.message);
  }

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: center How To guide column, fix logo aspect" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.GM_DONE = true;
})().catch((e) => { (window.GM_LOG = window.GM_LOG || []).push("STOPPED: " + e.message); window.GM_DONE = true; console.error(e); });
