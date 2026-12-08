/* Only Bridges: home hero photo (night cable-stayed bridge). Run in a tab signed in to cms.tenshisystems.com:
     window.HI = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(HI.raw + "tools/cms-hero-night.js")).text());
   Flags window.HI_DONE / window.HI_LOG. Replaces or inserts only the OBHERO block in style.css (before OBBTN). */
(async () => {
  const O = Object.assign({ deploy: false }, window.HI || {});
  const LOG = (window.HI_LOG = []); window.HI_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[HI]", m); };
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
    if (!O.raw) throw new Error("Pass HI.raw (the pinned raw GitHub base URL).");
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
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass HI.siteId.");
  window.HI_SITE = sid; say("site " + sid);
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass HI.template.");
  window.HI_TEMPLATE = tpl; say("template " + tpl);

  async function current(name) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store", credentials: "same-origin" });
    if (r.ok) { const t = await r.text(); if (t.length > 200) return t; }
    const page = await (await fetch("/templates/" + tpl + "?file=" + name, { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && ta.value.length > 200) return ta.value;
    throw new Error("Could not read the live template " + name + "; nothing was changed");
  }

  // 2. CSS block
  let body = await (await raw("cms/obhero.css")).text();
  const START = "/* OBHERO-START */";
  const END = "/* OBHERO-END */";
  if (body.indexOf(START) >= 0 || body.indexOf(END) >= 0) throw new Error("cms/obhero.css contains OBHERO markers; refused to nest them.");
  const block = START + "\n" + body.trim() + "\n" + END;

  const live = await current("style.css");
  const keep = [];
  for (const mk of ["OBBTN-START", "OBHCOLOR-START", "GM-START"]) if (live.indexOf("/* " + mk + " */") >= 0) keep.push(mk.replace("-START", ""));
  let base = live.replace(/\n?\/\* OBHERO-START \*\/[\s\S]*?\/\* OBHERO-END \*\/\n?/g, "\n");
  const removed = (live.match(/\/\* OBHERO-START \*\//g) || []).length;
  let out;
  const btnAt = base.indexOf("/* OBBTN-START */");
  if (btnAt >= 0) {
    out = base.slice(0, btnAt).replace(/\s*$/, "\n\n") + block + "\n" + base.slice(btnAt);
  } else {
    out = base.replace(/\s*$/, "\n\n") + block + "\n";
  }
  if (out === live) {
    say("style.css already has the OBHERO block in place; nothing written");
  } else {
    await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out });
    say((removed ? "replaced " + removed + " OBHERO block(s)" : "added the OBHERO block") + (btnAt >= 0 ? ", just before OBBTN" : ", at the end of style.css"));
  }
  if (keep.length) say("left intact: " + keep.join(", "));

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: night bridge photo in the home hero" });
    say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.HI_DONE = true;
})().catch((e) => {
  (window.HI_LOG = window.HI_LOG || []).push("STOPPED: " + e.message);
  window.HI_DONE = true;
  console.error(e);
});
