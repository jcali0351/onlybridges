/* Only Bridges: pictures at the top of the six home stat cards (orange band).
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.SI = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(SI.raw + "tools/cms-stat-images.js")).text());

   Publish:
     window.SI = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(SI.raw + "tools/cms-stat-images.js")).text());

   Progress: window.SI_LOG. window.SI_DONE turns true at the end.
   Finds the Only Bridges site by subdomain (site 96) and never creates one.
   Uploads the six pictures (img/stats/*.webp) to the CMS media library once, by title "statimg-…",
   then reads the live template style.css and replaces or inserts only the
   /* OBSTATIMG-START *​/ … /* OBSTATIMG-END *​/ block, just before the OBBTN block when that block
   is present (so OBBTN stays last), otherwise at the end. The pictures are drawn with a CSS
   ::before on each .ob-stats card, so no page content is edited.
   Does not touch the logo, nav, GM, OBHCOLOR, OBBTN, footer or page blocks. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.SI || {});
  const LOG = (window.SI_LOG = []); window.SI_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[SI]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, {
        method,
        headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" },
        body: form || (body ? JSON.stringify(body) : undefined),
        credentials: "same-origin",
      });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const raw = async (p) => {
    if (!O.raw) throw new Error("Pass SI.raw (the pinned raw GitHub base URL).");
    for (let i = 0; i < 4; i++) {
      const r = await fetch(O.raw + p, { cache: "no-store" });
      if (r.ok) return r;
      if (r.status !== 429 && r.status < 500) throw new Error(p + " " + r.status);
      await sleep(1500 * (i + 1));
    }
    throw new Error(p + " failed after retries");
  };

  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const html = await (await fetch("/sites")).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi;
    let m;
    while ((m = re.exec(html))) { if (m[2] === "onlybridges") { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass SI.siteId.");
  window.SI_SITE = sid; say("site " + sid);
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass SI.template.");
  window.SI_TEMPLATE = tpl; say("template " + tpl);

  async function current(name) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store", credentials: "same-origin" });
    if (r.ok) { const t = await r.text(); if (t.length > 200) return t; }
    const page = await (await fetch("/templates/" + tpl + "?file=" + name, { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && ta.value.length > 200) return ta.value;
    throw new Error("Could not read the live template " + name + "; nothing was changed");
  }

  // 1. pictures: reuse by title, upload the rest
  const PICS = [
    { key: "world", title: "statimg-world", alt: "The Earth seen from space (Apollo 17)" },
    { key: "countries", title: "statimg-countries", alt: "Political map of the world" },
    { key: "unesco", title: "statimg-unesco", alt: "The Pont du Gard, a Roman aqueduct in a UNESCO World Heritage Site" },
    { key: "heritage", title: "statimg-heritage", alt: "The Roman bridge of Salamanca" },
    { key: "highway", title: "statimg-highway", alt: "The Golden Gate Bridge, a U.S. highway bridge" },
    { key: "blueprints", title: "statimg-blueprints", alt: "HAER blueprint sheet of bridge piers" },
  ];
  const media = {};
  for (const it of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (it.title) media[it.title] = it;
  const fileOf = (it) => {
    const v = it.variants || {};
    const pick = v["320"] || v["400"] || v["800"] || v["1600"] || it.url;
    if (!pick) throw new Error("media item " + (it.title || it.id) + " has no file URL");
    return String(pick).split("/").pop().split("?")[0];
  };
  const urls = {};
  for (const p of PICS) {
    let it = media[p.title];
    if (it) {
      say("already in library: " + p.title);
    } else {
      const blob = await (await raw("img/stats/" + p.key + ".webp")).blob();
      const fd = new FormData();
      fd.append("files", new File([blob], p.title + ".webp", { type: "image/webp" }));
      const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
      if (!res.items || !res.items[0]) throw new Error("upload refused " + p.title + ": " + ((res.errors || []).join("; ") || "no item"));
      const patched = await api("PATCH", "/api/media/" + res.items[0].id, { title: p.title, alt: p.alt, category: "Home stats", tags: "stats, home" });
      it = Object.assign({}, res.items[0], patched && patched.id ? patched : {});
      say("uploaded " + p.title);
    }
    urls[p.key] = "media/" + fileOf(it);
    say(p.key + " → " + urls[p.key]);
  }

  // 2. CSS block
  let body = await (await raw("cms/obstatimg.css")).text();
  body = body.replace(/\{\{media:([a-z]+)\}\}/g, (_, k) => {
    if (!urls[k]) throw new Error("no media for " + k);
    return urls[k];
  });
  if (body.indexOf("{{media:") >= 0) throw new Error("unresolved media placeholder");
  const START = "/* OBSTATIMG-START */";
  const END = "/* OBSTATIMG-END */";
  if (body.indexOf(START) >= 0 || body.indexOf(END) >= 0) throw new Error("cms/obstatimg.css contains OBSTATIMG markers; refused to nest them.");
  const block = START + "\n" + body.trim() + "\n" + END;

  const live = await current("style.css");
  const keep = [];
  for (const mk of ["OBBTN-START", "OBHCOLOR-START", "GM-START"]) if (live.indexOf("/* " + mk + " */") >= 0) keep.push(mk.replace("-START", ""));
  let base = live.replace(/\n?\/\* OBSTATIMG-START \*\/[\s\S]*?\/\* OBSTATIMG-END \*\/\n?/g, "\n");
  const removed = (live.match(/\/\* OBSTATIMG-START \*\//g) || []).length;
  let out;
  const btnAt = base.indexOf("/* OBBTN-START */");
  if (btnAt >= 0) {
    out = base.slice(0, btnAt).replace(/\s*$/, "\n\n") + block + "\n" + base.slice(btnAt);
  } else {
    out = base.replace(/\s*$/, "\n\n") + block + "\n";
  }
  if (out === live) {
    say("style.css already has the OBSTATIMG block in place; nothing written");
  } else {
    await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out });
    say((removed ? "replaced " + removed + " OBSTATIMG block(s)" : "added the OBSTATIMG block") + (btnAt >= 0 ? ", just before OBBTN" : ", at the end of style.css"));
  }
  if (keep.length) say("left intact: " + keep.join(", "));

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: pictures on the home stat cards" });
    say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.SI_DONE = true;
})().catch((e) => {
  (window.SI_LOG = window.SI_LOG || []).push("STOPPED: " + e.message);
  window.SI_DONE = true;
  console.error(e);
});
