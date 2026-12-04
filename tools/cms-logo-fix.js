/* Only Bridges: replace the squished header logo with correctly
   proportioned webp variants of the 1804x429 wordmark (202x48 and 404x96).
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.LF = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(LF.raw + "tools/cms-logo-fix.js")).text());

   Publish (makes onlybridges.tenshisystems.com live):
     window.LF = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(LF.raw + "tools/cms-logo-fix.js")).text());

   Progress is in window.LF_LOG; window.LF_DONE turns true at the end.
   It never creates a site. Pass LF.siteId if the subdomain lookup fails,
   and LF.template if the template name can't be read from the site.
   It uploads the new logo files (reuses them on later runs by title), points
   the header logo_media at the 404x96 file with 404x96 width/height, and
   writes only a /* LF-START *​/ … /* LF-END *​/ CSS block (plus it
   drops aspect-ratio: 320 / 107 in any existing GM block). It does not
   rewrite style.css, does not touch header.links (the five-item nav from
   tools/cms-nav-five.js stays), and does not change the footer. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.LF || {});
  const LOG = (window.LF_LOG = []); window.LF_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[LF]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!O.raw) throw new Error("Set window.LF.raw to the pinned raw.githubusercontent.com URL first.");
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
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r; };

  const BLOCK_RE = /\/\* LF-START \*\/[\s\S]*?\/\* LF-END \*\//;
  let BLOCK = "";
  try {
    const t = await (await raw("cms/logo-fix.css")).text();
    if (BLOCK_RE.test(t)) BLOCK = t.trim();
  } catch (e) { /* use the copy baked into this file */ }
  if (!BLOCK) BLOCK = String.raw`/* LF-START */
/* Only Bridges · header logo aspect (tools/cms-logo-fix.js).
   The wordmark source is 1804×429; the header files are 202×48 and 404×96.
   This sits after the GM block and drops its aspect-ratio: 320 / 107, which
   was for the old squished 320×107 file. Sizing stays height-based, width auto.
   Does not change the header menu, colours, or article CSS. */
.top .brand img,
.brand img {
  height: 48px;
  width: auto !important;
  max-width: none;
  object-fit: contain;
  object-position: left center;
  aspect-ratio: auto;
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
/* LF-END */`.trim();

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
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass LF.siteId.");
  window.LF_SITE = sid;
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass LF.template.");
  window.LF_TEMPLATE = tpl;
  say("template " + tpl);

  // 2. upload the new variants (reuse by title on later runs)
  const mediaByTitle = {};
  for (const item of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) {
    if (item.title) mediaByTitle[item.title] = item;
  }
  async function upload(title, path, alt, caption, width, height) {
    const existing = mediaByTitle[title];
    if (existing) {
      const patch = { alt: alt.slice(0, 480), caption: caption.slice(0, 480), category: "Brand", tags: "logo" };
      if (width) patch.width = width;
      if (height) patch.height = height;
      try { await api("PATCH", "/api/media/" + existing.id, patch); } catch (e) { say("media patch skipped for " + title + ": " + e.message); }
      say("already in library: " + title + " (" + existing.id + ")");
      return existing.id;
    }
    const blob = await (await raw(path)).blob();
    const name = path.split("/").pop();
    const fd = new FormData();
    fd.append("files", new File([blob], name, { type: "image/webp" }));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) throw new Error("upload refused " + title + ": " + ((res.errors || []).join("; ")));
    const id = res.items[0].id;
    const patch = { title, alt: alt.slice(0, 480), caption: caption.slice(0, 480), category: "Brand", tags: "logo" };
    if (width) patch.width = width;
    if (height) patch.height = height;
    const it = await api("PATCH", "/api/media/" + id, patch);
    mediaByTitle[title] = Object.assign(res.items[0], it || {}, { id });
    say("uploaded " + title + " (" + id + ")");
    return id;
  }
  await upload("only-bridges-logo-v3", "img/brand/only-bridges-logo.webp", "Only Bridges", "Only Bridges wordmark, full 1804x429 source, transparent, for the black header", 1804, 429);
  await upload("only-bridges-logo-v3-48", "img/brand/only-bridges-logo-48.webp", "Only Bridges", "Only Bridges wordmark, 202x48 (1x header height)", 202, 48);
  const logoId = await upload("only-bridges-logo-v3-96", "img/brand/only-bridges-logo-96.webp", "Only Bridges", "Only Bridges wordmark, 404x96 (2x header height)", 404, 96);
  await upload("only-bridges-logo-v3-192", "img/brand/only-bridges-logo-192.webp", "Only Bridges", "Only Bridges wordmark, 808x192 (4x header height)", 808, 192);
  window.LF_LOGO = logoId;
  say("header will use only-bridges-logo-v3-96 (" + logoId + "), 404x96");

  // 3. point the header and the business profile at the new logo.
  //    GET chrome first and only set logo fields — do not touch header.links
  //    (cms-nav-five.js will already have set Home, About, Bridges, How To, Contact).
  try {
    const bizPage = await (await fetch("/sites/" + sid + "/business")).text();
    const biz = bizPage.match(/<script id="biz-data" type="application\/json">([\s\S]*?)<\/script>/);
    if (biz) {
      const profile = JSON.parse(biz[1]).profile || {};
      profile.company = Object.assign({}, profile.company || {}, { logo_media: logoId });
      await api("POST", "/api/sites/" + sid + "/profile", profile);
      say("profile logo_media = " + logoId);
    } else {
      say("business profile script not found; profile logo left as is");
    }
  } catch (e) {
    say("profile logo patch skipped: " + e.message);
  }

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const linksBefore = JSON.stringify((ch.header && ch.header.links) || []);
  ch.header = ch.header || {};
  ch.header.logo_media = logoId;
  ch.header.show_name = false;
  ch.header.enabled = true;
  if (ch.header.logo && typeof ch.header.logo === "object") {
    ch.header.logo.width = 404;
    ch.header.logo.height = 96;
  }
  if ("logo_width" in ch.header) ch.header.logo_width = 404;
  if ("logo_height" in ch.header) ch.header.logo_height = 96;
  const linksAfter = JSON.stringify((ch.header && ch.header.links) || []);
  if (linksAfter !== linksBefore) throw new Error("refused to write chrome: header.links would have changed; the five-item nav must stay");
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header logo_media = " + logoId + " (links unchanged, " + ((ch.header.links || []).length) + " items)");

  // 4. CSS: drop the 320/107 aspect-ratio in the GM block, then replace or append LF-START/END.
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
  const cssText = await readLiveCss();
  let out = cssText.replace(/aspect-ratio:\s*320\s*\/\s*107/g, "aspect-ratio: auto");
  if (out !== cssText) say("dropped aspect-ratio: 320 / 107 in style.css (now auto, for the new file)");
  if (BLOCK_RE.test(out)) {
    out = out.replace(BLOCK_RE, BLOCK);
    say("replaced existing LF-START/LF-END block in style.css");
  } else {
    out = out.replace(/\s*$/, "\n\n") + BLOCK + "\n";
    say("appended LF-START/LF-END block to style.css");
  }
  if (out === cssText) {
    say("style.css already had this block; left as is");
  } else {
    await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out });
    say("wrote style.css (" + cssText.length + " → " + out.length + " bytes)");
  }

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: correctly proportioned header wordmark (202x48 / 404x96)" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.LF_DONE = true;
})().catch((e) => { (window.LF_LOG = window.LF_LOG || []).push("STOPPED: " + e.message); window.LF_DONE = true; console.error(e); });
