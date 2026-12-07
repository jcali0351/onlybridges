/* Only Bridges: top nav Home · About · Bridges ▾ · How To ▾ · Contact.
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only:
     window.N5 = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(N5.raw + "tools/cms-nav-five.js")).text());

   Publish:
     window.N5 = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(N5.raw + "tools/cms-nav-five.js")).text());

   Progress: window.N5_LOG, window.N5_DONE.
   Finds the site by the onlybridges subdomain and never creates one.
   Reads the live header and the live OBNB menu, writes five chrome links,
   and patches only the OBNB block of the live style.css / site.js.
   Logo, footer, article CSS, margin CSS and the Search CTA are left alone.
   Contact is the existing contact.html page. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.N5 || {});
  const LOG = (window.N5_LOG = []); window.N5_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[N5]", m); };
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
  const slug = (l) => String(l || "").replace(/\.html$/i, "").replace(/^.*\//, "").replace(/^\/$/, "index");
  const lab = (l) => ((l && l.label) || "").trim().toLowerCase();
  function parseJSON(text, marker) {
    const at = text.indexOf(marker);
    if (at < 0) return null;
    const start = Math.max(text.indexOf("{", at), text.indexOf("[", at));
    if (start < 0) return null;
    const open = text[start], close = open === "[" ? "]" : "}";
    let n = 0;
    for (let i = start; i < text.length; i++) {
      if (text[i] === open) n++;
      else if (text[i] === close) { n--; if (!n) { try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return null; } } }
    }
    return null;
  }

  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const html = await (await fetch("/sites")).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi;
    let m; while ((m = re.exec(html))) { if (m[2] === "onlybridges") { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass N5.siteId.");
  window.N5_SITE = sid; say("site " + sid);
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass N5.template.");
  window.N5_TEMPLATE = tpl; say("template " + tpl);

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
  const BRIDGES_FALLBACK = [
    { label: "World map", link: "world-map" },
    { label: "Famous bridges", link: "world" },
    { label: "Countries", link: "world-directory" },
    { label: "United States", link: "map" },
    { label: "Blueprints", link: "blueprints" },
    { label: "Webcams", link: "webcams" },
    { label: "History", link: "history" }
  ];
  const TOP = ["home", "about", "bridges", "how to", "how-to", "contact", "index"];
  const isGuide = (s) => s === "how-to" || s.indexOf("how-to-") === 0;
  const isTop = (it) => TOP.indexOf(lab(it)) >= 0 || TOP.indexOf(slug(it.link)) >= 0;

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const header = ch.header || {};
  const liveLinks = (header.links || []).filter((l) => l && (l.label || l.link));
  const liveJs = await current("site.js");
  const liveCss = await current("style.css");
  const prev = parseJSON(liveJs, "/*OBNB_MENU*/");
  const howFromGuides = parseJSON(liveJs, "/*OBG_MENU*/") || parseJSON(liveJs, "window.OBGS_MENU =");
  const prevList = Array.isArray(prev) ? prev : [].concat((prev && prev.bridges) || [], (prev && prev.howto) || []);
  const pool = [];
  function add(it) { if (it && (it.label || it.link) && it.type !== "label") pool.push({ label: it.label || it.link, link: slug(it.link) }); }
  liveLinks.forEach(add);
  prevList.forEach(add);

  const seenB = new Set(), bridges = [];
  function addBridge(it) {
    const s = slug(it.link);
    if (!s || seenB.has(s) || isGuide(s) || isTop(it)) return;
    if (header.cta_link && s === slug(header.cta_link) && /search/i.test(it.label || "")) return;
    seenB.add(s); bridges.push({ label: it.label || it.link, link: s });
  }
  pool.forEach(addBridge);
  if (!bridges.length) BRIDGES_FALLBACK.forEach(addBridge);
  // keep the usual order if we captured the known set
  const preferred = BRIDGES_FALLBACK.map((x) => x.link);
  bridges.sort((a, b) => {
    const ia = preferred.indexOf(a.link), ib = preferred.indexOf(b.link);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1; if (ib >= 0) return 1; return 0;
  });

  let howto = (howFromGuides || []).map((x) => ({ label: x.label, link: slug(x.link) })).filter((x) => x.link && x.link !== "how-to");
  if (!howto.length) {
    howto = pool.filter((x) => isGuide(slug(x.link)) && slug(x.link) !== "how-to")
      .concat(HOWTO_FALLBACK).reduce((acc, it) => { if (!acc.some((x) => x.link === it.link)) acc.push(it); return acc; }, []);
  }
  howto.sort((a, b) => (a.link === "how-to-build-a-bridge" ? -1 : b.link === "how-to-build-a-bridge" ? 1 : 0));
  howto = howto.filter((x) => x.link !== "how-to");
  howto.push({ label: "All How To guides", link: "how-to" });

  const menu = { bridges, howto };
  say("Bridges dropdown: " + bridges.map((x) => x.label).join(", "));
  say("How To dropdown: " + howto.map((x) => x.label).join(", "));

  // 1. chrome: exactly five items, in this order. Logo, CTA and footer untouched.
  header.menu = "custom";
  const five = [
    { label: "Home", link: "index" },
    { label: "About", link: "about" },
    { label: "Bridges", link: "world-map" },
    { label: "How To", link: "how-to" },
    { label: "Contact", link: "contact" }
  ];
  const core = new Set(["index", "about", "world-map", "how-to", "contact", "bridges", "home"]);
  const extras = liveLinks.filter((l) => !core.has(slug(l.link)) && !core.has(lab(l)));
  header.links = five.slice(0, 4).concat(extras, five.slice(4));
  ch.header = header;
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header set to Home, About, Bridges, How To" + (extras.length ? ", " + extras.map((x) => x.label).join(", ") : "") + ", Contact (Search CTA, logo and footer left as they were)");

  // 2. replace the OBNB block on the live template (the previous single Bridges dropdown goes away)
  const cssNew = await (await raw("cms/nav-five.css")).text();
  const jsNew = (await (await raw("cms/nav-five.js")).text()).replace("/*OBNB_MENU*/{}", JSON.stringify(menu));
  const strip = (t) => t.replace(/\n?\/\* OBNB-START \*\/[\s\S]*?\/\* OBNB-END \*\/\n?/g, "");
  const put = (path, text) => api("PUT", "/api/templates/" + tpl + "/file", { path, text });

  // Keep the header/heading colour block (OBHCOLOR) last, so a rerun that
  // re-appends OBNB or OBGS cannot land after it and repaint the header black.
  const pinObhcolor = (css) => {
    const start = "/* OBHCOLOR-START */";
    const end = "/* OBHCOLOR-END */";
    const a = css.indexOf(start);
    const b = css.indexOf(end);
    if (a < 0 || b < a) return css;
    const block = css.slice(a, b + end.length);
    const rest = css.slice(0, a) + css.slice(b + end.length);
    return rest.replace(/\s*$/, "\n") + "\n" + block + "\n";
  };
  await put("style.css", pinObhcolor(strip(liveCss) + "\n/* OBNB-START */\n" + cssNew + "\n/* OBNB-END */\n"));
  await put("site.js", strip(liveJs) + "\n/* OBNB-START */\n" + jsNew + "\n/* OBNB-END */\n");
  say("template patched (OBNB section only; logo/article/margin CSS not touched)");

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: Home, About, Bridges, How To, Contact nav" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.N5_DONE = true;
})().catch((e) => { (window.N5_LOG = window.N5_LOG || []).push("STOPPED: " + e.message); window.N5_DONE = true; console.error(e); });
