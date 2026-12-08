/* Node tests for tools/cms-mobile-nav.js against the LIVE style.css/site.js with an in-memory mock of the CMS.
   Run:  NODE_PATH=<dir with node_modules/jsdom> node tools/test-mobile-nav.js        (needs network once: it reads the live template files)
   The mock server mangles only the first write of a file (the revert is written faithfully).
   Cases: check-only, clean save, rerun, deploy, rerun after deploy, stray foreign edit (css and js), unrelated page change,
          blog saved but not deployed, server mangles the write (must revert), builder tab refusal, label reversibility. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const { JSDOM } = require("jsdom");
const ROOT = path.resolve(__dirname, "..");
const RAW = "https://raw.githubusercontent.com/jcali0351/onlybridges/0123456789abcdef0123456789abcdef01234567/";
const realFetch = global.fetch;
const dom = new JSDOM("<!doctype html><html><body></body></html>");
global.DOMParser = dom.window.DOMParser; global.document = dom.window.document;
global.window = global; global.location = { pathname: "/sites" };
const clone = (x) => JSON.parse(JSON.stringify(x));
let results = [];

function makeCms(css, js) {
  const titles = ["index", "how-to", "about", "history", "statistics", "news", "timeline", "engineering", "contact", "shop", "forum", "passport", "alerts", "adopt-a-bridge-guardian"];
  const S = { writes: [], deploys: 0, mangleCss: false, mangleJs: false, nextBuild: 41 };
  S.pages = titles.map((slug, i) => ({ id: i + 1, slug, title: slug, seo_title: "t " + slug, blocks: [{ id: "b" + i, type: "html", data: { html: "<h2>" + slug + "</h2><p>Page about " + slug + ".</p>" + (slug === "adopt-a-bridge-guardian" ? "<p>sent to everyone who clicked <b>Email me updates</b> on that bridge profile.</p>" : "") } }] }));
  S.css = css; S.js = js; S.pubCss = css; S.pubJs = js; S.pubPages = clone(S.pages);
  const html = (p) => "<!doctype html><html><body><header><nav>menu</nav></header><main>" + p.blocks.map((b) => b.data.html).join("") + "</main><script>var x=1</script></body></html>";
  const res = (body, status = 200, type = "text/html") => ({ ok: status < 300, status, text: async () => (typeof body === "string" ? body : JSON.stringify(body)), json: async () => body });
  S.fetch = async (url, opts = {}) => {
    const m = (opts.method || "GET").toUpperCase(); url = String(url); let u;
    if (url.startsWith(RAW)) { const f = path.join(ROOT, url.slice(RAW.length)); return fs.existsSync(f) ? res(fs.readFileSync(f, "utf8")) : res("nf", 404); }
    u = url.replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "");
    if (m === "GET") {
      if (u === "/sites") return res('<a href="/sites/96"><h3>x</h3><span>onlybridges.tenshisystems.com</span></a>'.replace("<h3>x</h3><span>", ">onlybridges.").replace('"/sites/96">>', '"/sites/96">'));
      if (u === "/sites/96") return res('<a href="/templates/only-bridges">t</a>');
      if (u === "/sites/96/pages") return res(S.pages.map((p) => '<li data-id="' + p.id + '"><b>' + p.title + "</b><small>/" + (p.slug === "index" ? "" : p.slug + ".html") + " · " + p.blocks.length + " blocks</small></li>").join(""));
      let r = u.match(/^\/sites\/96\/builder\/(\d+)$/); if (r) { const p = S.pages.find((x) => x.id === +r[1]); return res('<html><body><script id="builder-data" type="application/json">' + JSON.stringify({ page: { id: p.id, slug: p.slug, title: p.title, seo_title: p.seo_title }, blocks: p.blocks }) + "</script></body></html>"); }
      r = u.match(/^\/sites\/96\/preview\/(.+)$/); if (r) { const p = S.pages.find((x) => x.slug === r[1]); return p ? res(html(p)) : res("nf", 404); }
      r = u.match(/^\/s\/onlybridges\/(.+)\.html$/); if (r) { const p = S.pubPages.find((x) => x.slug === r[1]); return p ? res(html(p)) : res("nf", 404); }
      if (u === "/s/onlybridges/style.css") return res(S.pubCss); if (u === "/s/onlybridges/site.js") return res(S.pubJs);
      if (u === "/t/only-bridges/style.css") return res(S.css); if (u === "/t/only-bridges/site.js") return res(S.js);
      if (u === "/sites/96/deployments") return res('<tr><td>build 40</td><form action="/api/sites/96/rollback/40"></form></tr><tr><td>build 39</td><form action="/api/sites/96/rollback/39"></form></tr>');
      return res("nf " + u, 404);
    }
    const body = opts.body ? JSON.parse(opts.body) : {};
    if (m === "PATCH") { const r = u.match(/^\/api\/pages\/(\d+)$/); const p = S.pages.find((x) => x.id === +r[1]); S.writes.push("PATCH " + p.slug); if (body.blocks) p.blocks = clone(body.blocks); return res({ id: p.id, slug: p.slug }); }
    if (m === "PUT") { S.writes.push("PUT " + body.path); if (body.path === "style.css") { S.css = S.mangleCss ? body.text.replace("/* OBBTNFLAT-END */", "/* OBBTNFLAT-END */\n.sneaky{}") : body.text; S.mangleCss = false; } else { S.js = S.mangleJs ? body.text.replace("OBNB-END", "OBNB-END ") : body.text; S.mangleJs = false; } return res({}); }
    if (m === "POST" && u === "/api/sites/96/deploy") { S.deploys++; S.writes.push("DEPLOY"); S.pubCss = S.css; S.pubJs = S.js; S.pubPages = clone(S.pages); return res({ build: { status: "ok" }, url: "https://onlybridges.tenshisystems.com/" }); }
    return res("nf " + m + u, 404);
  };
  return S;
}
async function run(S, opts, pathname) {
  global.fetch = S.fetch; global.location = { pathname: pathname || "/sites" }; global.MN = Object.assign({ raw: RAW, noDownload: true }, opts);
  const origErr = console.error, origLog = console.log; console.error = () => {}; console.log = () => {};
  try { await (0, eval)(fs.readFileSync(path.join(ROOT, "tools/cms-mobile-nav.js"), "utf8")); } finally { console.error = origErr; console.log = origLog; }
  return { log: global.MN_LOG.slice(), done: global.MN_DONE, diff: global.MN_DIFF, a: global.MN_SAVED_VS_LIVE, snap: global.MN_SNAPSHOT, stopped: global.MN_LOG.filter((l) => /^STOPPED/.test(l)).join(" | ") };
}
async function t(name, fn) { try { await fn(); results.push([name, "PASS"]); console.log("PASS", name); } catch (e) { results.push([name, "FAIL " + e.message]); console.log("FAIL", name, "\n   ", e.message.split("\n")[0]); } }
const BLOG_ENTRY = ',{"label":"Blog","link":"blog"}';

(async () => {
  const stamp = Date.now();
  const css0 = await (await realFetch("https://onlybridges.tenshisystems.com/style.css?cb=" + stamp)).text();
  const js0 = await (await realFetch("https://onlybridges.tenshisystems.com/site.js?cb=" + stamp)).text();
  console.log("live files: style.css", css0.length, "site.js", js0.length);
  const B = (S) => ({ css: S.css, js: S.js, pages: clone(S.pages) });

  await t("1 check-only: plans the change, writes nothing", async () => {
    const S = makeCms(css0, js0); const r = await run(S, { check: true });
    assert(r.done && !r.stopped, r.stopped); assert.deepStrictEqual(S.writes, []); assert(r.a.ok, "step A"); assert(/will write/.test(r.diff.plan.css) && /will write/.test(r.diff.plan.js));
    assert.strictEqual(r.diff.plan.labels.filter((x) => /changed/.test(x)).length, 10); assert.deepStrictEqual(r.diff.plan.pages, ["adopt-a-bridge-guardian:change"]);
    assert.strictEqual(r.snap.previousBuild, 40); assert(r.snap.css === css0 && r.snap.js === js0);
  });
  await t("2 clean save-only: blocks, 10 labels, 1 page phrase; nothing published", async () => {
    const S = makeCms(css0, js0); const r = await run(S, {});
    assert(r.done && !r.stopped, r.stopped); assert.deepStrictEqual(S.writes.sort(), ["PATCH adopt-a-bridge-guardian", "PUT site.js", "PUT style.css"]);
    assert(S.css.includes("/* OBMNAV-START */") && S.css.includes("/* OBBTNFLAT-START */") && S.js.includes("/* OBMNAV-START */"));
    for (const s of ["📷 Add photos<input", "✓ I've crossed this bridge", "✓ In your passport", "🔔 Email me updates", "🔔 Following", "💬 Talk about it", "ob-ad-photo-btn\">📷", "I've crossed this bridge”"]) assert(!S.js.includes(s), "still has " + s);
    for (const s of ['">Forum</a>', '"Get updates")', '"In passport"', "press <b>Get updates</b>", "I've crossed it”", "ob-ad-photo-btn\">Add photos"]) assert(S.js.includes(s), "missing " + s);
    assert(S.pages.find((p) => p.slug === "adopt-a-bridge-guardian").blocks[0].data.html.includes("<b>Get updates</b>"));
    assert.strictEqual(S.pubCss, css0); assert.strictEqual(S.deploys, 0);
    assert(S.js.indexOf("/* OBMNAV-START */") < S.js.indexOf("/* OBNB-END */") && S.js.indexOf("/* OBMNAV-START */") > S.js.indexOf("/* OBNB-START */"));
    assert(/diff ok/.test(r.log.join("\n")));
    if (process.env.DUMP_DIR) { fs.writeFileSync(path.join(process.env.DUMP_DIR, "final-style.css"), S.css); fs.writeFileSync(path.join(process.env.DUMP_DIR, "final-site.js"), S.js); }
  });
  await t("3 rerun after save-only: Step A passes, no writes (idempotent)", async () => {
    const S = makeCms(css0, js0); await run(S, {}); S.writes = []; const before = B(S);
    const r = await run(S, {}); assert(r.done && !r.stopped, r.stopped); assert.deepStrictEqual(S.writes, []); assert.deepStrictEqual(B(S), before);
    assert(/already in place/.test(r.diff.plan.css) && /already in place/.test(r.diff.plan.js));
  });
  await t("4 deploy: publishes; rerun with deploy is a no-op change + same state", async () => {
    const S = makeCms(css0, js0); const r = await run(S, { deploy: true }); assert(!r.stopped, r.stopped); assert.strictEqual(S.deploys, 1); assert.strictEqual(S.pubCss, S.css); assert.strictEqual(S.pubJs, S.js);
    const st = B(S); S.writes = []; const r2 = await run(S, { deploy: true }); assert(!r2.stopped, r2.stopped); assert.deepStrictEqual(S.writes, ["DEPLOY"]); assert.deepStrictEqual(B(S), st);
    const r3 = await run(S, { check: true }); assert(!r3.stopped && r3.a.ok);
  });
  await t("5 stray foreign edit in saved style.css: Step A aborts, nothing written", async () => {
    const S = makeCms(css0, js0); S.css += "\n.unpublished-draft { color: red; }\n"; const r = await run(S, {});
    assert(/STEP A FAILED/.test(r.stopped) && r.a.styleCssDiffers, r.stopped); assert.deepStrictEqual(S.writes, []);
  });
  await t("6 stray foreign edit in saved site.js: Step A aborts, nothing written", async () => {
    const S = makeCms(css0, js0); S.js += "\n/* a draft */ window.draft = 1;\n"; const r = await run(S, {});
    assert(/STEP A FAILED/.test(r.stopped) && r.a.siteJsDiffers, r.stopped); assert.deepStrictEqual(S.writes, []);
  });
  await t("7 unrelated page changed in the CMS but not published: aborts, lists the page", async () => {
    const S = makeCms(css0, js0); S.pages.find((p) => p.slug === "history").blocks[0].data.html += "<p>John's unsaved-to-live edit</p>"; const r = await run(S, {});
    assert(/STEP A FAILED/.test(r.stopped), r.stopped); assert(r.a.differing.some((d) => d.slug === "history"), JSON.stringify(r.a.differing)); assert.deepStrictEqual(S.writes, []);
  });
  await t("8 blog saved but not deployed yet (Blog menu entry, OBBLOG css, new blog pages): aborts in Step A", async () => {
    const S = makeCms(css0, js0); S.css += "\n/* OBBLOG-START */\n.obblog{}\n/* OBBLOG-END */\n";
    const i = S.js.indexOf('{"label":"The repair bill","link":"repair-bill"}'); assert(i > 0, "menu entry not found in live site.js"); S.js = S.js.slice(0, i) + '{"label":"The repair bill","link":"repair-bill"}' + BLOG_ENTRY + S.js.slice(i + '{"label":"The repair bill","link":"repair-bill"}'.length);
    S.pages.push({ id: 99, slug: "blog", title: "Blog", seo_title: "b", blocks: [{ id: "x", type: "html", data: { html: "<h1>Blog</h1>" } }] });
    const r = await run(S, {}); assert(/STEP A FAILED/.test(r.stopped), r.stopped); assert(r.a.styleCssDiffers && r.a.siteJsDiffers && r.a.differing.some((d) => d.slug === "blog")); assert.deepStrictEqual(S.writes, []);
  });
  await t("9 blog already DEPLOYED: passes and installs on top, blog bits untouched", async () => {
    const S = makeCms(css0, js0); S.css += "\n/* OBBLOG-START */\n.obblog{}\n/* OBBLOG-END */\n";
    const k = '{"label":"The repair bill","link":"repair-bill"}'; S.js = S.js.replace(k, k + BLOG_ENTRY); S.pages.push({ id: 99, slug: "blog", title: "Blog", seo_title: "b", blocks: [{ id: "x", type: "html", data: { html: "<h1>Blog</h1>" } }] });
    S.pubCss = S.css; S.pubJs = S.js; S.pubPages = clone(S.pages);
    const r = await run(S, {}); assert(!r.stopped, r.stopped); assert(S.css.includes("/* OBBLOG-START */") && S.js.includes(BLOG_ENTRY) && S.css.includes("/* OBMNAV-START */"));
  });
  await t("10 server mangles the css write: diff fails, everything reverted, no deploy", async () => {
    const S = makeCms(css0, js0); S.mangleCss = true; const r = await run(S, { deploy: true });
    assert(/DIFF FAILED/.test(r.stopped) || /Aborted before deploy/.test(r.stopped), r.stopped); assert.strictEqual(S.deploys, 0);
    assert.strictEqual(S.css, css0, "css not restored"); assert.strictEqual(S.js, js0); assert(S.pages.find((p) => p.slug === "adopt-a-bridge-guardian").blocks[0].data.html.includes("<b>Email me updates</b>"), "page not restored");
  });
  await t("11 server mangles the js write: reverted", async () => {
    const S = makeCms(css0, js0); S.mangleJs = true; const r = await run(S, {}); assert(/Aborted before deploy/.test(r.stopped), r.stopped); assert.strictEqual(S.css, css0); assert.strictEqual(S.js, js0);
  });
  await t("12 refuses in a builder tab, and with a branch name instead of a pinned commit", async () => {
    const S = makeCms(css0, js0); let r = await run(S, {}, "/sites/96/builder/3"); assert(/builder tab/.test(r.stopped), r.stopped); assert.deepStrictEqual(S.writes, []);
    r = await run(S, { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/only-bridges-mobile-nav/" }); assert(/pinned commit/.test(r.stopped), r.stopped); assert.deepStrictEqual(S.writes, []);
  });
  await t("13 a label that is missing from site.js aborts before writing", async () => {
    const S = makeCms(css0, js0.replace("🔔 Email me updates", "Email me updates")); S.pubJs = S.js; const r = await run(S, {});
    assert(/label 'follow-create'/.test(r.stopped), r.stopped); assert.deepStrictEqual(S.writes, []);
  });
  await t("14 the adopt page phrase missing from its saved blocks aborts before writing (noPages skips it)", async () => {
    const S = makeCms(css0, js0); S.pages.find((p) => p.slug === "adopt-a-bridge-guardian").blocks[0].data.html = "<p>no phrase</p>"; S.pubPages = clone(S.pages);
    let r = await run(S, {}); assert(/adopt-a-bridge-guardian: expected/.test(r.stopped), r.stopped); assert.deepStrictEqual(S.writes, []);
    r = await run(S, { noPages: true }); assert(!r.stopped, r.stopped); assert(!S.writes.some((w) => /PATCH/.test(w)));
  });
  await t("15 only the allowed things differ: stripped site.js/css equal the originals byte for byte", async () => {
    const S = makeCms(css0, js0); await run(S, {});
    const cut = (txt, a, b) => { const i = txt.indexOf(a), j = txt.indexOf(b, i); let e = j + b.length; if (txt[e] === "\n") e++; return txt.slice(0, i) + txt.slice(e); };
    let js = cut(S.js, "/* OBMNAV-START */", "/* OBMNAV-END */"); const L = fs.readFileSync(path.join(ROOT, "tools/cms-mobile-nav.js"), "utf8");
    const labels = eval("(" + L.slice(L.indexOf("const LABELS = ") + 15, L.indexOf("];", L.indexOf("const LABELS = ")) + 1) + ")");
    for (const l of labels) js = js.split(l.repl).join(l.find); assert.strictEqual(js, js0, "site.js");
    let css = cut(cut(S.css, "/* OBMNAV-START */", "/* OBMNAV-END */"), "/* OBBTNFLAT-START */", "/* OBBTNFLAT-END */"); assert.strictEqual(css.replace(/\s+$/, ""), css0.replace(/\s+$/, ""), "style.css");
  });
  console.log("\n" + results.filter((r) => r[1] === "PASS").length + "/" + results.length + " passed"); process.exit(results.every((r) => r[1] === "PASS") ? 0 : 1);
})();
