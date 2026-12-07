/* Only Bridges: header background #1f2a36, and headings #1f2a36 on light backgrounds.
   Run in a tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.HC2 = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(HC2.raw + "tools/cms-header-headings.js")).text());

   Publish:
     window.HC2 = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(HC2.raw + "tools/cms-header-headings.js")).text());

   Progress: window.HC2_LOG. window.HC2_DONE turns true at the end.
   Finds the Only Bridges site by subdomain (site 96) and never creates one.
   Reads the live template style.css and replaces or appends only the
   /* OBHCOLOR-START *​/ … /* OBHCOLOR-END *​/ block, placed at the end of the file.
   Does not touch the logo, nav links, GM block, footer, or other marked sections.
   Safe to run twice. */
(async () => {
  const O = Object.assign({ deploy: false }, window.HC2 || {});
  const LOG = (window.HC2_LOG = []); window.HC2_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[HC2]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, {
        method,
        headers: { "X-Tenshi": "1", "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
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
    if (!O.raw) throw new Error("Pass HC2.raw (the pinned raw GitHub base URL).");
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
    while ((m = re.exec(html))) {
      if (m[2] === "onlybridges") { sid = +m[1]; break; }
    }
  }
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass HC2.siteId.");
  window.HC2_SITE = sid;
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass HC2.template.");
  window.HC2_TEMPLATE = tpl;
  say("template " + tpl);

  async function current(name) {
    const r = await fetch("/t/" + tpl + "/" + name, { cache: "no-store", credentials: "same-origin" });
    if (r.ok) { const t = await r.text(); if (t.length > 200) return t; }
    const page = await (await fetch("/templates/" + tpl + "?file=" + name, { cache: "no-store", credentials: "same-origin" })).text();
    const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
    if (ta && ta.value && ta.value.length > 200) return ta.value;
    throw new Error("Could not read the live template " + name + "; nothing was changed");
  }

  const START = "/* OBHCOLOR-START */";
  const END = "/* OBHCOLOR-END */";
  function stripAll(css) {
    const re = /\n?\/\* OBHCOLOR-START \*\/[\s\S]*?\/\* OBHCOLOR-END \*\/\n?/g;
    let n = 0;
    const out = css.replace(re, () => { n += 1; return "\n"; });
    return { out, n };
  }
  function pinEnd(css, blockBody) {
    const stripped = stripAll(css);
    const body = blockBody.replace(/^\s+/, "").replace(/\s+$/, "");
    const block = START + "\n" + body + "\n" + END + "\n";
    const base = stripped.out.replace(/\s*$/, "\n");
    return { out: base + "\n" + block, removed: stripped.n };
  }

  const snippet = await (await raw("cms/obhcolor.css")).text();
  if (snippet.indexOf(START) >= 0 || snippet.indexOf(END) >= 0) {
    throw new Error("cms/obhcolor.css unexpectedly contains OBHCOLOR markers; refused to nest them.");
  }
  const live = await current("style.css");
  const { out, removed } = pinEnd(live, snippet);
  if (out === live) {
    say("style.css already ends with the OBHCOLOR block; nothing written");
  } else {
    await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: out });
    say(removed
      ? "replaced " + removed + " OBHCOLOR block(s) and placed one copy at the end of style.css"
      : "appended the OBHCOLOR block at the end of style.css");
  }

  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: header and light-background headings #1f2a36" });
    say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || ""));
  } else {
    say("not published (pass deploy: true to publish)");
  }
  window.HC2_DONE = true;
})().catch((e) => {
  (window.HC2_LOG = window.HC2_LOG || []).push("STOPPED: " + e.message);
  window.HC2_DONE = true;
  console.error(e);
});
