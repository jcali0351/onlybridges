/* Only Bridges: How to Build a Bridge (how-to-build-a-bridge.html) → Tenshi CMS.
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.OBG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(OBG.raw + "tools/cms-guide.js")).text());

   Publish (makes onlybridges.tenshisystems.com live):
     window.OBG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OBG.raw + "tools/cms-guide.js")).text());

   Progress is in window.OBG_LOG; window.OBG_DONE turns true at the end.
   It never creates a site. Pass OBG.siteId if the subdomain lookup fails,
   and OBG.template if the template name can't be read from the site.
   Safe to run twice: already-uploaded pictures titled "guide-…" are reused,
   and the page is updated in place. It does not change the top menu.
   A footer link is also kept by tools/cms-world-first.js. */
(async () => {
  const O = Object.assign({ deploy: false }, window.OBG || {});
  const LOG = (window.OBG_LOG = []); window.OBG_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OBG]", m); };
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
  const raw = async (p) => {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(O.raw + p, { cache: "no-store" });
      if (r.ok) return r;
      if (r.status !== 429 && r.status < 500) throw new Error(p + " " + r.status);
      await sleep(1500 * (i + 1));
    }
    throw new Error(p + " failed after retries");
  };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });

  if (!O.raw) throw new Error('Set window.OBG = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" }');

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
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass OBG.siteId.");
  window.OBG_SITE = sid;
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass OBG.template.");
  window.OBG_TEMPLATE = tpl;
  say("template " + tpl);

  // 2. template: Atlas + bridges.css / Atlas + bridges.js + world.js (same as the other installers)
  const atlasCss = await (await fetch("/t/atlas/style.css")).text();
  const atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: atlasCss + "\n" + await (await raw("cms/bridges.css")).text() });
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: atlasJs + "\n" + await (await raw("cms/bridges.js")).text() + "\n" + await (await raw("cms/world.js")).text() });
  say("template updated");

  // 3. pictures: reuse by title (guide-…), upload the rest
  const page = await (await raw("data/cms/guide.json")).json();
  const media = {};
  for (const item of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (item.title) media[item.title] = item.id;
  const ids = {};
  for (const pic of page.images) {
    const title = pic.title;
    if (media[title]) {
      ids[pic.slug] = media[title];
      await api("PATCH", "/api/media/" + media[title], { alt: (pic.alt || "").slice(0, 480), caption: (pic.caption || "").slice(0, 480), category: "Guide", tags: "guide" });
      say("already in library: " + title + " (" + media[title] + ")");
      continue;
    }
    const blob = await (await raw(pic.file)).blob();
    const name = pic.file.split("/").pop();
    const fd = new FormData();
    fd.append("files", new File([blob], name, { type: "image/webp" }));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) throw new Error("upload refused " + title + ": " + ((res.errors || []).join("; ") || "no item"));
    media[title] = res.items[0].id;
    ids[pic.slug] = media[title];
    await api("PATCH", "/api/media/" + media[title], { title, alt: (pic.alt || "").slice(0, 480), caption: (pic.caption || "").slice(0, 480), category: "Guide", tags: "guide" });
    say("uploaded " + title + " (" + media[title] + ")");
  }

  // 4. the page, found or created by slug, updated in place (not added to the top menu)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  let id = P["how-to-build-a-bridge"];
  if (!id) {
    id = (await api("POST", "/api/sites/" + sid + "/pages", { title: page.title, slug: page.slug })).id;
    say("created page " + id);
  }
  const blocks = page.blocks.map((b) => {
    if (b.type === "html") return nb("html", { html: b.html });
    if (b.type === "image") {
      const mid = ids[b.slug];
      if (!mid) throw new Error("no media for image " + b.slug);
      return nb("image", { image: mid, caption: b.caption || "", width: b.width || "wide" });
    }
    throw new Error("unexpected block type " + b.type);
  });
  await api("PATCH", "/api/pages/" + id, { title: page.title, in_menu: false, blocks,
    seo_title: page.seo_title, seo_description: page.seo_description });
  say("guide page " + id);

  // 5. footer link only (the top menu is left alone so a How To dropdown installer can own it)
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const cols = (ch.footer && ch.footer.columns) || [];
  const already = cols.some((c) => (c.links || []).some((l) => l.link === "how-to-build-a-bridge"));
  if (!already) {
    const col = cols.find((c) => c.heading === "The world") || cols[0];
    if (!col) throw new Error("Could not find a footer column to add the guide link.");
    col.links = col.links || [];
    col.links.push({ label: "How to build a bridge", link: "how-to-build-a-bridge" });
    await api("PUT", "/api/sites/" + sid + "/chrome", ch);
    say("footer link added");
  } else {
    say("footer link already present");
  }

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: How to Build a Bridge" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.OBG_DONE = true;
})().catch((e) => { (window.OBG_LOG = window.OBG_LOG || []).push("STOPPED: " + e.message); window.OBG_DONE = true; console.error(e); });
