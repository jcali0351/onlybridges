/* Only Bridges: set the header background to black (#000000).
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.HB = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(HB.raw + "tools/cms-header-black.js")).text());

   Publish (makes onlybridges.tenshisystems.com live):
     window.HB = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(HB.raw + "tools/cms-header-black.js")).text());

   Progress is in window.HB_LOG; window.HB_DONE turns true at the end.
   It never creates a site. Pass HB.siteId if the subdomain lookup fails,
   and HB.template if the template name can't be read from the site.
   It reads the live template style.css and only patches the header colour
   (#1E2430 → #000000 on --ob-header and the same-colour fallbacks). It does
   not rewrite the file from the repository, so the current logo, the guide
   CSS, the How To menu CSS and everything else stay as they are. Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.HB || {});
  const LOG = (window.HB_LOG = []); window.HB_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[HB]", m); };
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
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass HB.siteId.");
  window.HB_SITE = sid;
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass HB.template.");
  window.HB_TEMPLATE = tpl;
  say("template " + tpl);

  // 2. read the live template CSS (not the copy in git), then patch only the header colour
  async function readLiveCss() {
    const r = await fetch("/t/" + tpl + "/style.css", { cache: "no-store", credentials: "same-origin" });
    if (r.ok) return await r.text();
    const page = await (await fetch("/templates/" + tpl + "?file=style.css", { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value) return ta.value;
    throw new Error("Could not read the live template style.css");
  }
  function patch(css) {
    // --ob-header and any same-colour fallbacks / comments. All current #1E2430
    // uses on the live file are the header token. Do not touch --ob-girder,
    // the orange border, the logo rules, or any other CSS.
    let n = 0;
    let out = css.replace(/#1[Ee]2430/g, () => { n += 1; return "#000000"; });
    out = out.replace(/--ob-header\s*:\s*#000(?![0-9A-Fa-f])/g, "--ob-header: #000000");
    return { out, n };
  }

  const css = await readLiveCss();
  const { out, n } = patch(css);
  const already = /--ob-header\s*:\s*#000000/i.test(css) && n === 0;
  if (already && out === css) {
    say("header already #000000, CSS left as is");
  } else if (n === 0 && !/--ob-header\s*:\s*#/i.test(css)) {
    throw new Error("Live style.css has no --ob-header token; refused to write a guess.");
  } else {
    if (out === css) say("no #1E2430 left to replace; --ob-header already black");
    else {
      await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out });
      say("patched style.css: replaced " + n + " #1E2430 with #000000 (header token and fallbacks only)");
    }
  }

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: header background #000000" });
    say("deployed: " + (d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.HB_DONE = true;
})().catch((e) => { (window.HB_LOG = window.HB_LOG || []).push("STOPPED: " + e.message); window.HB_DONE = true; console.error(e); });
