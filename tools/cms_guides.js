/* Only Bridges: the How To guides (index how-to.html + one page per guide) → Tenshi CMS.
   Run in a browser tab signed in to https://cms.tenshisystems.com (the browser console, NOT a server terminal):

   Staging only (writes the CMS, does not publish):
     window.OBGS = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(OBGS.raw + "tools/cms_guides.js")).text());
   Publish:
     window.OBGS = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OBGS.raw + "tools/cms_guides.js")).text());

   What it does (safe to run again; it never creates a site):
   1. finds the Only Bridges site by its subdomain (onlybridges) and its template;
   2. uploads each guide's pictures once (Media Center titles "guide-<slug>-<key>", reused on later runs);
   3. creates or rewrites the pages listed in data/cms/guides/index.json (how-to + how-to-<guide>), leaving every other page alone;
   4. adds "How To" to the top menu (before About) and "How To guides" to the footer, if they are missing;
   5. keeps its CSS (cms/guides.css) and the How To dropdown (cms/guides.js) between /* OBG-START *​/ … /* OBG-END *​/ markers in the
      template's style.css and site.js: it reads the template's current files and swaps only that section, so it does not undo the
      logo, essay or other installers. Run it again after any installer that rewrites style.css/site.js from scratch;
   6. writes small redirect files how-to/<guide>.html and how-to/index.html into the template, so /how-to/<guide> also works
      (the CMS gives pages flat addresses only: /how-to-<guide>.html);
   7. publishes only when OBGS.deploy is true.
   Progress: window.GUIDES_LOG; window.GUIDES_DONE turns true at the end (check GUIDES_LOG for a "STOPPED:" line). */
(async () => {
  const O = Object.assign({ deploy: false }, window.OBGS || {});
  const LOG = (window.GUIDES_LOG = []); window.GUIDES_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[Only Bridges How To]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!O.raw) throw new Error("Set window.OBGS.raw to the pinned raw.githubusercontent.com URL first.");
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined), credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r; };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });

  // 1. the site (by subdomain, never created) and its template
  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const h = await (await fetch("/sites", { cache: "no-store" })).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi; let m;
    while ((m = re.exec(h))) if (m[2] === "onlybridges") { sid = +m[1]; break; }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass OBGS.siteId.");
  if (!tpl) { const ov = await (await fetch("/sites/" + sid)).text(); const tm = ov.match(/href="\/templates\/([a-z0-9-]+)"/); if (tm) tpl = tm[1]; }
  if (!tpl) for (const c of ["only-bridges", "onlybridges"]) { if ((await fetch("/templates/" + c)).ok) { tpl = c; break; } }
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass OBGS.template.");
  window.GUIDES_SITE = sid; say("site " + sid + ", template " + tpl);

  const idx = await (await raw("data/cms/guides/index.json")).json();

  // 2. pictures (upload once, by title)
  const media = {};
  for (const it of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (it.title) media[it.title] = it;
  const fileOf = (it) => ((it.variants && it.variants["1600"]) || it.url).split("/").pop();   // the file the image block publishes
  async function upload(im) {
    if (media[im.title]) return media[im.title];
    const blob = await (await raw(im.path)).blob(); const name = im.path.split("/").pop();
    const fd = new FormData(); fd.append("files", new File([blob], im.title + name.slice(name.lastIndexOf(".")), { type: name.endsWith(".svg") ? "image/svg+xml" : "image/webp" }));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) throw new Error("upload refused " + im.title + ": " + (res.errors || []).join("; "));
    const it = await api("PATCH", "/api/media/" + res.items[0].id, { title: im.title, alt: im.alt.slice(0, 480), caption: im.caption.slice(0, 480), category: "How To guides", tags: "guides, how to" });
    media[im.title] = Object.assign(res.items[0], it || {}); return media[im.title];
  }
  const pageData = {}, files = {};
  for (const slug of idx.pages) {
    const d = await (await raw("data/cms/guides/" + slug + ".json")).json(); pageData[slug] = d;
    let n = 0;
    for (const im of d.images || []) { const it = await upload(im); files[slug + "/" + im.key] = { id: it.id, file: fileOf(it) }; n++; }
    if (n) say(slug + ": " + n + " pictures ready");
  }

  // 3. pages (create if missing, then rewrite their blocks)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  for (const slug of idx.pages) {
    const d = pageData[slug];
    const blocks = d.blocks.map((b) => {
      if (b.type === "image") { const f = files[slug + "/" + b.key]; return nb("image", { image: f.id, caption: b.caption, width: b.width || "wide" }); }
      const html = b.html.replace(/\{\{media:([^}]+)\}\}/g, (_, k) => {
        const s = k.split("/")[0], key = k.split("/")[1], f = files["how-to-" + s + "/" + key];
        return f ? "media/" + f.file : "";
      });
      return nb("html", { html });
    });
    let id = P[slug];
    if (!id) { const r = await api("POST", "/api/sites/" + sid + "/pages", { title: d.title, slug }); id = r.id; P[slug] = id; say("created page " + slug); }
    const r = await api("PATCH", "/api/pages/" + id, { title: d.title, in_menu: false, blocks, seo_title: d.seo_title, seo_description: d.seo_description });
    if (r.slug && r.slug !== slug) say("WARNING: page " + slug + " got the address " + r.slug);
    say("page " + slug + " (" + blocks.length + " blocks)");
  }

  // 4. menu and footer (only add what is missing)
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.header = ch.header || {}; const links = ch.header.links || [];
  if (!links.some((l) => l.link === "how-to")) {
    const at = links.findIndex((l) => l.link === "about");
    links.splice(at < 0 ? links.length : at, 0, { label: "How To", link: "how-to" }); ch.header.links = links;
  }
  const cols = (ch.footer && ch.footer.columns) || [];
  if (cols.length && !cols.some((c) => (c.links || []).some((l) => l.link === "how-to"))) {
    const col = cols.find((c) => c.heading === "The world") || cols[0]; col.links = col.links || []; col.links.push({ label: "How To guides", link: "how-to" });
  }
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("menu and footer set");

  // 5. template: swap only the OBG section of style.css and site.js
  const put = (path, text) => api("PUT", "/api/templates/" + tpl + "/file", { path, text });
  const cssNew = await (await raw("cms/guides.css")).text();
  const jsNew = (await (await raw("cms/guides.js")).text()).replace("/*OBG_MENU*/[]", JSON.stringify(idx.menu));
  async function current(name, fallback) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store" });
    if (r.ok) { const t = await r.text(); if (t.length > 1000) return t; }
    const a = await (await fetch("/t/atlas/" + name)).text(); return a + "\n" + (await fallback());
  }
  const strip = (t) => t.replace(/\n?\/\* OBG-START \*\/[\s\S]*?\/\* OBG-END \*\/\n?/g, "");
  const css = await current("style.css", async () => (await (await raw("cms/bridges.css")).text()));
  const js = await current("site.js", async () => (await (await raw("cms/bridges.js")).text()) + "\n" + (await (await raw("cms/world.js")).text()));
  await put("style.css", strip(css) + "\n/* OBG-START */\n" + cssNew + "\n/* OBG-END */\n");
  await put("site.js", strip(js) + "\n/* OBG-START */\n" + jsNew + "\n/* OBG-END */\n");
  say("template style.css and site.js: How To section updated");

  // 6. /how-to/<guide> redirect files
  const stub = (to) => '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Only Bridges · How To</title><meta name="robots" content="noindex">' +
    '<link rel="canonical" href="https://onlybridges.tenshisystems.com/' + to + '"><meta http-equiv="refresh" content="0; url=../' + to + '">' +
    '<script>location.replace("../' + to + '" + location.hash)</script></head><body><p><a href="../' + to + '">Continue to the guide</a></p></body></html>';
  for (const [g, page] of Object.entries(idx.stubs || {})) await put("how-to/" + g + ".html", stub(page + ".html"));
  await put("how-to/index.html", stub("how-to.html"));
  say("redirects for /how-to/<guide> written (" + Object.keys(idx.stubs || {}).length + ")");

  // 7. publish only on request
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: How To guides" }); say("deployed: " + JSON.stringify(d.build && d.build.status) + " " + (d.url || "")); }
  else say("not published (OBGS.deploy is not true). Run again with deploy: true to make it live.");
  window.GUIDES_DONE = true;
})().catch((e) => { (window.GUIDES_LOG = window.GUIDES_LOG || []).push("STOPPED: " + e.message); window.GUIDES_DONE = true; console.error(e); });
