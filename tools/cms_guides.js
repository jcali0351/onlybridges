/* Only Bridges: the How To guides (index how-to.html + one page per guide) → Tenshi CMS.
   Run in a browser tab signed in to https://cms.tenshisystems.com (the browser console, NOT a server terminal):

   Staging only (writes the CMS, does not publish):
     window.OBGS = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(OBGS.raw + "tools/cms_guides.js")).text());
   Publish:
     window.OBGS = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OBGS.raw + "tools/cms_guides.js")).text());

   Flags: OBGS.deploy (publish; default false), OBGS.pages (array of slugs to rewrite; default all pages in
   data/cms/guides/index.json). Example, three guides plus the index only:
     window.OBGS = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", pages: ["how-to","how-to-lego-arch-bridge","how-to-leonardo-da-vinci-bridge","how-to-backyard-garden-footbridge"] };
     eval(await (await fetch(OBGS.raw + "tools/cms_guides.js")).text());

   What it does (safe to run again; it never creates a site):
   1. finds the Only Bridges site by its subdomain (onlybridges) and its template;
   2. uploads each chosen guide's pictures once (Media Center titles "guide-<slug>-<key>", reused on later runs);
   3. creates or rewrites only the pages in OBGS.pages, or all pages listed in data/cms/guides/index.json if pages is omitted,
      leaving every other page alone (John's /how-to-build-a-bridge.html is never in that list);
   4. does not change header links or the logo. If the five-item nav (Home, About, Bridges, How To, Contact; tools/cms-nav-five.js)
      is in place, or How To already sits under a Bridges parent, those header links are left as they are. Otherwise it adds a
      "How To" item only if it is missing. "How To guides" is added to the footer only if it is missing. Chrome is written only
      when a footer (or, in the old menu, a missing How To) change is actually made;
   5. keeps its CSS (cms/guides.css, all classes prefixed .obgs-) and the How To dropdown (cms/guides.js) between
      /* OBGS-START *​/ … /* OBGS-END *​/ markers in the template's style.css and site.js: it reads the template's current files and
      swaps only that section, so John's guide CSS (.obg …), the logo, essay and world code stay. A /* GM-START *​/ … /* GM-END *​/ block (guide column / logo aspect, tools/cms-guide-margins.js) is kept and moved to the end of style.css. It stops instead of writing if it
      can't read the current files. Run it again after any installer that rewrites style.css/site.js from scratch
      (e.g. tools/cms-guide.js, which rebuilds them from Atlas + bridges.*);
   6. publishes only when OBGS.deploy is true.
   Pages have flat addresses: /how-to.html and /how-to-<guide>.html. John's guide (/how-to-build-a-bridge.html, made by
   tools/cms-guide.js) is listed first in the dropdown and on the index, and is never edited by this script.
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
  const pages = (Array.isArray(O.pages) && O.pages.length) ? O.pages : idx.pages;
  say("pages this run: " + pages.join(", "));
  const pageData = {}, files = {};
  for (const slug of pages) {
    const d = await (await raw("data/cms/guides/" + slug + ".json")).json(); pageData[slug] = d;
    let n = 0;
    for (const im of d.images || []) { const it = await upload(im); files[slug + "/" + im.key] = { id: it.id, file: fileOf(it) }; n++; }
    if (n) say(slug + ": " + n + " pictures ready");
  }

  // 3. pages (create if missing, then rewrite their blocks)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  for (const slug of pages) {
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

  // 4. menu and footer (only add what is missing; John's footer link and every other link are kept)
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.header = ch.header || {}; const links = ch.header.links || [];
  if (ch.header.menu && ch.header.menu !== "custom") say("note: header menu mode is '" + ch.header.menu + "', not 'custom'; the How To link may not show until it is custom (tools/cms-world-first.js sets it)");
  const labs = links.map((l) => (l.label || "").trim().toLowerCase());
  const isFiveNav = labs.indexOf("home") >= 0 && labs.indexOf("bridges") >= 0 && labs.indexOf("contact") >= 0;
  const hasHowTo = links.some((l) => l.link === "how-to" || (l.label || "").trim().toLowerCase() === "how to");
  let headerChanged = false;
  if (isFiveNav) {
    say("five-item nav is in place (Home, About, Bridges, How To, Contact); header links and logo left unchanged (tools/cms-nav-five.js)");
  } else if (labs.indexOf("bridges") >= 0 && links.length <= 2) {
    say("How To left under the Bridges parent; header links and logo left unchanged");
  } else if (!hasHowTo) {
    const at = links.findIndex((l) => l.link === "about");
    links.splice(at < 0 ? links.length : at, 0, { label: "How To", link: "how-to" }); ch.header.links = links;
    headerChanged = true;
  } else {
    say("How To already in the header; header links and logo left unchanged");
  }
  const cols = (ch.footer && ch.footer.columns) || [];
  let footerChanged = false;
  if (cols.length && !cols.some((c) => (c.links || []).some((l) => l.link === "how-to"))) {
    const col = cols.find((c) => c.heading === "The world") || cols[0]; col.links = col.links || []; col.links.push({ label: "How To guides", link: "how-to" });
    footerChanged = true;
  }
  if (headerChanged || footerChanged) {
    await api("PUT", "/api/sites/" + sid + "/chrome", ch);
    say("menu and footer set" + (cols.some((c) => (c.links || []).some((l) => l.link === "how-to-build-a-bridge")) ? " (John's footer link kept)" : "") + (headerChanged ? "" : " (header links unchanged)"));
  } else {
    say("chrome unchanged (header links, logo and footer left as they were)" + (cols.some((c) => (c.links || []).some((l) => l.link === "how-to-build-a-bridge")) ? "; John's footer link is present" : ""));
  }

  // 5. template: swap only the How To section of style.css and site.js.
  //    Same endpoints as tools/cms-guide.js (GET /t/<template>/<file>, PUT /api/templates/<template>/file), but instead of
  //    rebuilding the files from Atlas + bridges.* it edits the template's CURRENT files, so John's guide CSS (.obg …),
  //    the logo/essay/world code and anything else already there are kept. If a current file can't be read it stops
  //    rather than overwrite it.
  const put = (path, text) => api("PUT", "/api/templates/" + tpl + "/file", { path, text });
  const cssNew = await (await raw("cms/guides.css")).text();
  const jsNew = (await (await raw("cms/guides.js")).text()).replace("/*OBG_MENU*/[]", JSON.stringify(idx.menu));
  async function current(name) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store", credentials: "same-origin" });
    const t = r.ok ? await r.text() : "";
    if (t.length < 1000) throw new Error("could not read the template's current " + name + " (" + r.status + "); nothing in the template was changed");
    return t;
  }
  const stripObgs = (t) => t.replace(/\n?\/\* OBGS?-START \*\/[\s\S]*?\/\* OBGS?-END \*\/\n?/g, "");
  const takeGm = (t) => {
    const m = t.match(/\/\* GM-START \*\/[\s\S]*?\/\* GM-END \*\//);
    return m ? m[0] : "";
  };
  const stripGm = (t) => t.replace(/\n?\/\* GM-START \*\/[\s\S]*?\/\* GM-END \*\/\n?/g, "");
  const css = await current("style.css"), js = await current("site.js");
  const gm = takeGm(css);
  if (!/\.obg[\s{.,:]/.test(css)) say("note: the template's style.css has no .obg rules (John's guide installer may not have run yet); they are not touched either way");
  await put("style.css", stripGm(stripObgs(css)) + "\n/* OBGS-START */\n" + cssNew + "\n/* OBGS-END */\n" + (gm ? "\n" + gm + "\n" : ""));
  await put("site.js", stripObgs(js) + "\n/* OBGS-START */\n" + jsNew + "\n/* OBGS-END */\n");
  say("template updated (How To section only; " + css.length + " → style.css kept, " + js.length + " → site.js kept; " + (gm ? "GM block kept at the end of style.css" : "no GM block found") + "; logo not edited)");

  // 6. publish only on request
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: How To guides" }); say("deployed: " + JSON.stringify(d.build && d.build.status) + " " + (d.url || "")); }
  else say("not published (OBGS.deploy is not true). Run again with deploy: true to make it live.");
  window.GUIDES_DONE = true;
})().catch((e) => { (window.GUIDES_LOG = window.GUIDES_LOG || []).push("STOPPED: " + e.message); window.GUIDES_DONE = true; console.error(e); });
