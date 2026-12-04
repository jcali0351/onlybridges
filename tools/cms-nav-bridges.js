/* Only Bridges: nest every current top-menu link under a "Bridges" dropdown.
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.NB = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(NB.raw + "tools/cms-nav-bridges.js")).text());

   Publish:
     window.NB = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(NB.raw + "tools/cms-nav-bridges.js")).text());

   Progress is in window.NB_LOG; window.NB_DONE turns true at the end.
   It never creates a site. Pass NB.siteId if the subdomain lookup fails,
   and NB.template if the template name can't be read from the site.
   It reads the live header, then writes a single "Bridges" item and patches
   the live style.css / site.js in place (OBNB markers) so the logo, footer,
   How To CSS and header colour are left alone. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.NB || {});
  const LOG = (window.NB_LOG = []); window.NB_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[NB]", m); };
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
  const slug = (l) => String(l || "").replace(/\.html$/i, "").replace(/^.*\//, "");
  const isBridges = (l) => ((l && l.label) || "").trim().toLowerCase() === "bridges";
  function parseArray(text, marker) {
    const at = text.indexOf(marker);
    if (at < 0) return null;
    const start = text.indexOf("[", at);
    if (start < 0) return null;
    let n = 0;
    for (let i = start; i < text.length; i++) {
      if (text[i] === "[") n++;
      else if (text[i] === "]") { n--; if (!n) { try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return null; } } }
    }
    return null;
  }

  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const html = await (await fetch("/sites")).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi;
    let m; while ((m = re.exec(html))) { if (m[2] === "onlybridges") { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass NB.siteId.");
  window.NB_SITE = sid; say("site " + sid);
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass NB.template.");
  window.NB_TEMPLATE = tpl; say("template " + tpl);

  async function current(name) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store", credentials: "same-origin" });
    if (r.ok) { const t = await r.text(); if (t.length > 200) return t; }
    const page = await (await fetch("/templates/" + tpl + "?file=" + name, { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && ta.value.length > 200) return ta.value;
    throw new Error("Could not read the live template " + name + "; nothing was changed");
  }

  const HOWTO_FALLBACK = [
    { label: "How to build a bridge", link: "how-to-build-a-bridge" },
    { label: "Popsicle-stick truss bridge", link: "how-to-popsicle-stick-truss-bridge" },
    { label: "Spaghetti bridge", link: "how-to-spaghetti-bridge" },
    { label: "Paper and cardboard beam bridge", link: "how-to-paper-cardboard-beam-bridge" },
    { label: "Balsa Warren truss bridge", link: "how-to-balsa-warren-truss-bridge" },
    { label: "String-and-dowel suspension bridge", link: "how-to-string-dowel-suspension-bridge" },
    { label: "LEGO arch bridge", link: "how-to-lego-arch-bridge" },
    { label: "Leonardo da Vinci stick bridge", link: "how-to-leonardo-da-vinci-bridge" },
    { label: "Backyard garden footbridge", link: "how-to-backyard-garden-footbridge" }
  ];
  const DEFAULT_TOP = [
    { label: "World map", link: "world-map" },
    { label: "Famous bridges", link: "world" },
    { label: "Countries", link: "world-directory" },
    { label: "United States", link: "map" },
    { label: "Blueprints", link: "blueprints" },
    { label: "Webcams", link: "webcams" },
    { label: "History", link: "history" },
    { label: "How To", link: "how-to" },
    { label: "About", link: "about" }
  ];

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const header = ch.header || {};
  const liveLinks = (header.links || []).filter((l) => l && (l.label || l.link));
  {
    const labs = liveLinks.map((l) => (l.label || "").trim().toLowerCase());
    if (labs.indexOf("home") >= 0 && labs.indexOf("about") >= 0 && labs.indexOf("bridges") >= 0 && labs.indexOf("contact") >= 0) {
      say("five-item nav (Home, About, Bridges, How To, Contact) is in place; tools/cms-nav-five.js owns it. Not reverting.");
      if (O.deploy) {
        const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: left five-item nav in place" });
        say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
      } else say("not published (pass deploy: true to publish)");
      window.NB_DONE = true;
      return;
    }
  }
  const liveJs = await current("site.js");
  const liveCss = await current("style.css");
  const howTo = parseArray(liveJs, "/*OBG_MENU*/") || parseArray(liveJs, "window.OBGS_MENU") || HOWTO_FALLBACK;
  const prev = parseArray(liveJs, "/*OBNB_MENU*/");
  const already = liveLinks.length && liveLinks.every(isBridges);

  function flatten(list) {
    const out = [];
    let howInserted = false;
    const insertHow = () => {
      if (howInserted) return;
      out.push({ type: "label", label: "How To" });
      const kids = (howTo || []).slice();
      kids.sort((a, b) => (a.link === "how-to-build-a-bridge" ? -1 : b.link === "how-to-build-a-bridge" ? 1 : 0));
      kids.forEach((k) => { if (k.link && k.link !== "how-to") out.push({ label: k.label, link: slug(k.link) }); });
      out.push({ label: "All How To guides", link: "how-to" });
      howInserted = true;
    };
    (list || []).forEach((l) => {
      if (isBridges(l) || l.type === "label") return;
      const s = slug(l.link);
      if (s === "how-to" || (l.label || "").trim().toLowerCase() === "how to") { insertHow(); return; }
      if (s && (s.indexOf("how-to") === 0)) return; // already handled in the How To group
      if (header.cta_link && s === slug(header.cta_link) && /search/i.test(l.label || "")) return;
      out.push({ label: l.label || l.link, link: s });
    });
    if (!howInserted && (howTo || []).length) insertHow();
    // de-dupe by link, keep first
    const seen = new Set();
    return out.filter((it) => {
      if (it.type === "label") return true;
      if (!it.link || seen.has(it.link)) return false;
      seen.add(it.link); return true;
    });
  }

  let items;
  if (already && prev && prev.length) {
    items = flatten(prev.some((x) => x.link === "how-to" || x.type === "label") ? prev : prev.concat([{ label: "How To", link: "how-to" }]));
    say("header already has the Bridges parent; refreshing the dropdown list (" + items.filter((x) => x.link).length + " links)");
  } else if (liveLinks.length && !already) {
    items = flatten(liveLinks);
    say("captured " + liveLinks.length + " live header links");
  } else {
    items = flatten(DEFAULT_TOP);
    say("used the last-known live menu (World map … About, plus How To guides)");
  }
  if (!items.some((x) => x.link)) throw new Error("No menu items to put under Bridges; stopped without writing.");

  // 1. chrome: one top-level item, custom menu. Logo, CTA, footer untouched.
  header.menu = "custom";
  header.links = [{ label: "Bridges", link: "index" }];
  ch.header = header;
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header set to a single Bridges item (logo, Search CTA and footer left as they were)");

  // 2. patch live CSS/JS in place between OBNB markers
  const cssNew = await (await raw("cms/nav-bridges.css")).text();
  const jsNew = (await (await raw("cms/nav-bridges.js")).text()).replace("/*OBNB_MENU*/[]", JSON.stringify(items));
  const strip = (t) => t.replace(/\n?\/\* OBNB-START \*\/[\s\S]*?\/\* OBNB-END \*\/\n?/g, "");
  const put = (path, text) => api("PUT", "/api/templates/" + tpl + "/file", { path, text });
  await put("style.css", strip(liveCss) + "\n/* OBNB-START */\n" + cssNew + "\n/* OBNB-END */\n");
  await put("site.js", strip(liveJs) + "\n/* OBNB-START */\n" + jsNew + "\n/* OBNB-END */\n");
  say("template patched (OBNB section only; " + liveCss.length + " → style.css, " + liveJs.length + " → site.js kept)");

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: top menu nested under Bridges" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.NB_DONE = true;
})().catch((e) => { (window.NB_LOG = window.NB_LOG || []).push("STOPPED: " + e.message); window.NB_DONE = true; console.error(e); });
