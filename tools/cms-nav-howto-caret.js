/* Only Bridges: remove the duplicate How To dropdown chevron.
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only:
     window.HC = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(HC.raw + "tools/cms-nav-howto-caret.js")).text());

   Publish:
     window.HC = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(HC.raw + "tools/cms-nav-howto-caret.js")).text());

   Progress: window.HC_LOG, window.HC_DONE.
   Finds the site by the onlybridges subdomain and never creates one.
   Reads the live style.css / site.js and patches only the OBNB and OBGS
   marked sections: How To keeps a single caret (the OBNB one). Games,
   Forum, the GM block, the logo, the footer and the header links are
   not touched. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.HC || {});
  const LOG = (window.HC_LOG = []); window.HC_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[HC]", m); };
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

  let sid = O.siteId, tpl = O.template;
  if (!sid) {
    const html = await (await fetch("/sites")).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,1500}?>([a-z0-9-]+)\./gi;
    let m; while ((m = re.exec(html))) { if (m[2] === "onlybridges") { sid = +m[1]; break; } }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass HC.siteId.");
  window.HC_SITE = sid; say("site " + sid);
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass HC.template.");
  window.HC_TEMPLATE = tpl; say("template " + tpl);

  async function current(name) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store", credentials: "same-origin" });
    if (r.ok) { const t = await r.text(); if (t.length > 200) return t; }
    const page = await (await fetch("/templates/" + tpl + "?file=" + name, { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && ta.value.length > 200) return ta.value;
    throw new Error("Could not read the live template " + name + "; nothing was changed");
  }
  function parseJSON(text, marker) {
    const at = text.indexOf(marker);
    if (at < 0) return null;
    let start = -1;
    for (let i = at; i < text.length && i < at + 80; i++) {
      if (text[i] === "{" || text[i] === "[") { start = i; break; }
    }
    if (start < 0) return null;
    const open = text[start], close = open === "[" ? "]" : "}";
    let n = 0;
    for (let i = start; i < text.length; i++) {
      if (text[i] === open) n++;
      else if (text[i] === close) { n--; if (!n) { try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return null; } } }
    }
    return null;
  }

  const liveJs = await current("site.js");
  if (liveJs.indexOf("/* OBNB-START */") < 0) throw new Error("Live site.js has no OBNB section; refused to rewrite the file.");
  if (liveJs.indexOf("/* GM-START */") >= 0) say("GM block present; it will be left as is");

  const obnbA = liveJs.indexOf("/* OBNB-START */"), obnbB = liveJs.indexOf("/* OBNB-END */");
  const obnbChunk = (obnbA >= 0 && obnbB > obnbA) ? liveJs.slice(obnbA, obnbB) : liveJs;
  const menu = parseJSON(obnbChunk, "/*OBNB_MENU*/") || parseJSON(obnbChunk, "var MENU =");
  if (!menu || (!(menu.bridges && menu.bridges.length) && !(menu.howto && menu.howto.length))) {
    throw new Error("Could not read the live Bridges/How To menu from the OBNB block; nothing was changed.");
  }
  say("keeping " + (menu.bridges || []).length + " Bridges links and " + (menu.howto || []).length + " How To links");
  const jsNew = (await (await raw("cms/nav-five.js")).text()).replace("/*OBNB_MENU*/{}", JSON.stringify(menu));
  const replaceBlock = (src, start, end, body) => {
    const a = src.indexOf(start), b = src.indexOf(end);
    if (a < 0 || b < 0 || b < a) throw new Error("Could not find " + start + " in the live file");
    return src.slice(0, a) + start + "\n" + body + "\n" + end + src.slice(b + end.length);
  };

  let nextJs = replaceBlock(liveJs, "/* OBNB-START */", "/* OBNB-END */", jsNew);
  // Cause: the OBGS How To script wraps How To again after OBNB. Teach it to skip when already wrapped.
  const GUARD = "if (link.closest(\".obnb-dd\")) return;";
  if (nextJs.indexOf("/* OBGS-START */") >= 0 && nextJs.indexOf(GUARD) < 0) {
    const needle = "if (!link || !MENU.length) return;";
    const obgsStart = nextJs.indexOf("/* OBGS-START */"), obgsEnd = nextJs.indexOf("/* OBGS-END */");
    const chunk = nextJs.slice(obgsStart, obgsEnd);
    if (chunk.indexOf(needle) < 0) {
      say("note: could not find the OBGS How To guard to patch; OBNB cleanup will still remove the extra caret at runtime");
    } else {
      const patched = chunk.replace(needle, needle + "\n    " + GUARD + " // already wrapped by cms-nav-five.js; do not add a second caret");
      nextJs = nextJs.slice(0, obgsStart) + patched + nextJs.slice(obgsEnd);
      say("OBGS How To script will now skip a How To link already inside .obnb-dd");
    }
  } else if (nextJs.indexOf(GUARD) >= 0) {
    say("OBGS already skips a How To link inside .obnb-dd");
  }

  if (nextJs === liveJs) {
    say("site.js already has the fix; nothing written");
  } else {
    await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: nextJs });
    say("patched site.js (OBNB cleanup + OBGS guard; GM, CSS, chrome, logo and footer not touched)");
  }

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: single How To chevron" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.HC_DONE = true;
})().catch((e) => { (window.HC_LOG = window.HC_LOG || []).push("STOPPED: " + e.message); window.HC_DONE = true; console.error(e); });
