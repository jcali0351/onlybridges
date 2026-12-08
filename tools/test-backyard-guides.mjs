// Node mock of the CMS for tools/cms-backyard-guides.js, against the CURRENT live style.css / site.js (and real live page HTML).
// Run:  REPO=<repo> JSDOM_PATH=<dir>/node_modules/jsdom LIVE_DIR=<dir with live style.css, site.js, *.html> LOGO2=<cms/oblogo2.css> node tools/test-backyard-guides.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
const JSDOM = (process.env.JSDOM_PATH ? createRequire(process.env.JSDOM_PATH + "/../x.js")("jsdom") : await import("jsdom")).JSDOM;
const REPO = process.env.REPO || "/tmp/obguides";
const INSTALLER = process.env.INSTALLER || REPO + "/tools/cms-backyard-guides.js";
const LIVE = process.env.LIVE_DIR || "/workspace/bg-installer/live";   // live style.css, site.js and pages, fetched with a cache-buster
const RAW = "https://raw.githubusercontent.com/jcali0351/onlybridges/" + "b".repeat(40) + "/";
const installer = fs.readFileSync(INSTALLER, "utf8");
const liveCss = fs.readFileSync(LIVE + "/style.css", "utf8");
const liveJs = fs.readFileSync(LIVE + "/site.js", "utf8");
const logo2 = fs.readFileSync(process.env.LOGO2 || "/workspace/bg-installer/oblogo2.css", "utf8");   // cms/oblogo2.css from origin/only-bridges-logo
const livePage = (s) => fs.readFileSync(LIVE + "/" + s + ".html", "utf8");
const clone = (x) => JSON.parse(JSON.stringify(x));

// split a live page's <main> into its top-level block sections
function mainBlocks(html) {
  const doc = new JSDOM(html).window.document;
  const main = doc.querySelector("main");
  return Array.from(main.children).map((el, i) => ({ id: "live" + i, type: "html", data: { html: el.outerHTML } }));
}
function renderDoc(tplDoc, blocks) {   // the live page shell with <main> replaced by the blocks, wrapped the way the CMS wraps them
  const main = blocks.map((b) => '<section class="band html-block"><div class="wrap">' + ((b.data && b.data.html) || "") + "</div></section>").join("\n");
  return tplDoc.replace(/(<main[^>]*>)[\s\S]*?(<\/main>)/, (_, a, b) => a + "\n" + main + "\n" + b);
}

function makeCms(opts = {}) {
  const S = { pages: [], css: liveCss, js: liveJs, writes: [], downloads: 0, nextId: 1000, deploy: 0, hookAfterWrite: null };
  if (opts.logo) S.css = S.css.replace(/\s*$/, "\n\n") + logo2.trim() + "\n";
  const real = { "how-to": "how-to", index: "index", about: "about", blog: "blog", history: "history", statistics: "statistics" };
  const slugs = ["index", "about", "how-to", "history", "statistics", "engineering", "news", "repair-bill", "timeline", "inspection-changes", "world-map", "contact", "blog"];
  slugs.forEach((s, i) => {
    let blocks, shell;
    if (real[s]) { shell = livePage(real[s]); blocks = s === "how-to" ? mainBlocks(shell) : [{ id: "b" + i, type: "html", data: { html: "<h1>" + s + "</h1><p>Saved text for " + s + ".</p>" } }]; }
    else { shell = livePage("about"); blocks = [{ id: "b" + i, type: "html", data: { html: "<h1>" + s + "</h1><p>Saved text for " + s + ".</p>" } }]; }
    S.pages.push({ id: 100 + i, slug: s, title: s, blocks, shell });
  });
  if (opts.blogMenu === false) {}
  const rendered = (p) => renderDoc(p.shell, p.blocks);
  const publish = () => { S.published = { css: S.css, js: S.js, pages: {} }; for (const p of S.pages) S.published.pages[p.slug] = rendered(p); };
  publish();
  if (opts.strayEdit) { const p = S.pages.find((x) => x.slug === "history"); p.blocks[0].data.html += "<p>John's unsaved edit</p>"; }
  if (opts.strayCss) S.css += "\n/* john draft */ .x{color:red}\n";
  const listHtml = () => '<ul id="page-list">' + S.pages.map((p) => '<li draggable="true" data-id="' + p.id + '"><span class="bname"><b>' + p.title + '</b> <small>/' + (p.slug === "index" ? "" : p.slug + ".html") + " · " + p.blocks.length + " block" + (p.blocks.length === 1 ? "" : "s") + ' · edited now</small></span></li>').join("") + "</ul>";
  const res = (status, body, type = "text/html") => new Response(body, { status, headers: { "content-type": type } });
  async function fetchMock(url, init = {}) {
    const method = (init.method || "GET").toUpperCase();
    let u = String(url);
    if (/^https:\/\/onlybridges\.tenshisystems\.com/.test(u)) return res(0, "");   // cross-origin: the browser would block it
    if (u.startsWith(RAW)) {
      const path = u.slice(RAW.length); const f = REPO + "/" + path;
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return res(200, fs.readFileSync(f));
      return res(404, "no");
    }
    u = u.replace(/^https:\/\/cms\.tenshisystems\.com/, "").replace(/\?.*$/, "");
    if (method !== "GET" && method !== "HEAD") S.writes.push(method + " " + u);
    if (u === "/sites") return res(200, '<a href="/sites/96"><span>onlybridges.tenshisystems.com</span></a>');
    if (u === "/sites/96") return res(200, '<a href="/templates/only-bridges">template</a>');
    if (u === "/sites/96/pages") return res(200, listHtml());
    let m;
    if ((m = u.match(/^\/sites\/96\/builder\/(\d+)$/))) { const p = S.pages.find((x) => x.id === +m[1]); return res(200, '<script id="builder-data" type="application/json">' + JSON.stringify({ blocks: p.blocks, page: { id: p.id, slug: p.slug } }).replace(/</g, "\\u003c") + "</script>"); }
    if ((m = u.match(/^\/sites\/96\/preview\/([a-z0-9-]+)$/))) { const p = S.pages.find((x) => x.slug === m[1]); return p ? res(200, rendered(p)) : res(404, ""); }
    if ((m = u.match(/^\/s\/onlybridges\/(.+?)(\.html)?$/))) {
      const n = m[1];
      if (n === "style.css") return res(200, S.published.css); if (n === "site.js") return res(200, S.published.js);
      return S.published.pages[n] ? res(200, S.published.pages[n]) : res(404, "");
    }
    if ((m = u.match(/^\/t\/only-bridges\/(style\.css|site\.js)$/))) return res(200, m[1] === "style.css" ? S.css : S.js);
    const body = init.body ? JSON.parse(init.body) : {};
    const hook = () => { if (S.hookAfterWrite) { const h = S.hookAfterWrite; S.hookAfterWrite = null; h(S); } };
    if (method === "POST" && u === "/api/sites/96/pages") { const id = S.nextId++; S.pages.push({ id, slug: body.slug, title: body.title, blocks: [], shell: livePage("about") }); return res(200, JSON.stringify({ id }), "application/json"); }
    if (method === "PATCH" && (m = u.match(/^\/api\/pages\/(\d+)$/))) {
      const p = S.pages.find((x) => x.id === +m[1]); if (body.blocks) p.blocks = clone(body.blocks); if (body.slug) p.slug = body.slug;
      hook(); return res(200, JSON.stringify({ id: p.id, slug: p.slug }), "application/json");
    }
    if (method === "DELETE" && (m = u.match(/^\/api\/pages\/(\d+)$/))) { S.pages = S.pages.filter((x) => x.id !== +m[1]); return res(200, "{}"); }
    if (method === "PUT" && u === "/api/templates/only-bridges/file") { if (body.path === "style.css") { S.css = body.text; if (S.hookAfterCss) { const h = S.hookAfterCss; S.hookAfterCss = null; h(S); } } else if (body.path === "site.js") S.js = body.text; hook(); return res(200, "{}"); }
    if (method === "POST" && u === "/api/sites/96/deploy") { S.deploy++; publish(); return res(200, JSON.stringify({ build: { status: "ok" } })); }
    return res(404, "unmocked " + method + " " + u);
  }
  S.fetch = fetchMock; S.publish = publish; S.rendered = rendered;
  return S;
}

async function run(S, BG, path = "/sites/96/pages") {
  const dom = new JSDOM("<html><body></body></html>", { url: "https://cms.tenshisystems.com" + path, runScripts: "outside-only" });
  const w = dom.window; w.BG = BG; w.fetch = S.fetch;
  const errs = []; w.console = { log() {}, error(e) { errs.push(String(e && e.message || e)); } };
  await w.eval(installer);
  for (let i = 0; i < 400 && !w.BG_DONE; i++) await new Promise((r) => setTimeout(r, 25));
  return { done: w.BG_DONE, log: w.BG_LOG || [], diff: w.BG_DIFF, svl: w.BG_SAVED_VS_LIVE, errs };
}
const construction = (js) => { const a = '"label":"Build Construction Project","children":'; const i = js.indexOf(a) + a.length; let d = 0, s = false, e = -1; for (let k = i; k < js.length; k++) { const c = js[k]; if (s) { if (c === "\\") k++; else if (c === '"') s = false; } else if (c === '"') s = true; else if (c === "[") d++; else if (c === "]") { d--; if (d === 0) { e = k + 1; break; } } } return JSON.parse(js.slice(i, e)).map((x) => x.label); };
const results = [];
const ok = (name, cond, detail) => { results.push({ name, pass: !!cond, detail }); console.log((cond ? "PASS " : "FAIL ") + name + (detail ? "  -- " + String(detail).slice(0, 300) : "")); };
const stopped = (r) => r.log.filter((l) => /STOPPED/.test(l)).join(" | ");
const GUIDES = ["how-to-flat-plank-ditch-bridge", "how-to-arched-garden-bridge", "how-to-railed-footbridge-concrete-piers", "how-to-stone-slab-bridge", "how-to-king-post-truss-footbridge"];
const cut = (t, a, b) => { const i = t.indexOf(a); if (i < 0) return t; const j = t.indexOf(b, i); let e = j + b.length; if (t[e] === "\n") e++; return t.slice(0, i) + t.slice(e); };

for (const logo of [false, true]) {
  const tag = logo ? "[logo deployed] " : "[current live] ";
  // 1. check-only
  {
    const S = makeCms({ logo }); const w0 = S.writes.length;
    const r = await run(S, { raw: RAW, check: true });
    ok(tag + "check-only: finishes, Step A ok, plan printed", r.done && !stopped(r) && r.svl && r.svl.ok && r.log.some((l) => /plan:/.test(l)) && r.log.some((l) => /check only/.test(l)), stopped(r) || r.log.slice(-3).join(" | "));
    ok(tag + "check-only: no writes, no deploy", S.writes.length === w0 && S.deploy === 0, S.writes.join(", "));
  }
  // 2. save-only, then rerun
  {
    const S = makeCms({ logo });
    const before = { css: S.css, js: S.js, how: JSON.stringify(S.pages.find((p) => p.slug === "how-to").blocks), pages: S.pages.length };
    const r = await run(S, { raw: RAW });
    const created = S.pages.filter((p) => GUIDES.includes(p.slug));
    ok(tag + "save: finishes without error", r.done && !stopped(r), stopped(r));
    ok(tag + "save: 5 guide pages created, 11 blocks each", created.length === 5 && created.every((p) => p.blocks.length === 11));
    const how = S.pages.find((p) => p.slug === "how-to").blocks;
    ok(tag + "save: how-to = old blocks + one bgindex01 5-card block at the end", how.length === JSON.parse(before.how).length + 1 && how[how.length - 1].id === "bgindex01" && (how[how.length - 1].data.html.split('class="obgs-card"').length - 1) === 5 && JSON.stringify(how.slice(0, -1)) === before.how);
    ok(tag + "save: one OBBY css block at the end; rest of style.css byte-identical", (S.css.match(/\/\* OBBY-START \*\//g) || []).length === 1 && cut(S.css, "/* OBBY-START */", "/* OBBY-END */").replace(/\s+$/, "") === before.css.replace(/\s+$/, "") && (!logo || S.css.indexOf("/* OBLOGO2-END */") < S.css.indexOf("/* OBBY-START */")));
    const c = construction(S.js);
    ok(tag + "save: 5 guides appended in Build Construction Project", c.length === 7 && c.slice(0, 2).join("|") === "How to Build a Bridge|Backyard Garden Footbridge", c.join(" | "));
    const menuOutside = (js) => { const a = '"label":"Build Construction Project","children":'; const i = js.indexOf(a) + a.length; let d = 0, s = false, e = -1; for (let k = i; k < js.length; k++) { const ch = js[k]; if (s) { if (ch === "\\") k++; else if (ch === '"') s = false; } else if (ch === '"') s = true; else if (ch === "[") d++; else if (ch === "]") { d--; if (d === 0) { e = k + 1; break; } } } return js.slice(0, i) + js.slice(e); };
    ok(tag + "save: site.js outside that children array byte-identical", menuOutside(S.js) === menuOutside(before.js));
    ok(tag + "save: no deploy (save-only)", S.deploy === 0);
    ok(tag + "save: diff ok", r.diff && Array.isArray(r.diff.problems) && r.diff.problems.length === 0, JSON.stringify(r.diff && r.diff.problems));
    // rerun: saved but not published -> Step A must ignore our own changes
    const snap = { pages: JSON.stringify(S.pages.map((p) => ({ id: p.id, slug: p.slug, blocks: p.blocks }))), css: S.css, js: S.js };
    const r2 = await run(S, { raw: RAW });
    ok(tag + "rerun after save-only: Step A passes (own changes ignored)", r2.done && !stopped(r2) && r2.svl && r2.svl.ok, stopped(r2) || JSON.stringify(r2.svl));
    ok(tag + "rerun: state byte-identical (idempotent)", JSON.stringify(S.pages.map((p) => ({ id: p.id, slug: p.slug, blocks: p.blocks }))) === snap.pages && S.css === snap.css && S.js === snap.js);
    ok(tag + "rerun: no duplicates (pages, css block, menu entries)", S.pages.filter((p) => GUIDES.includes(p.slug)).length === 5 && (S.css.match(/\/\* OBBY-START \*\//g) || []).length === 1 && construction(S.js).length === 7);
    // deploy rerun
    const r3 = await run(S, { raw: RAW, deploy: true });
    ok(tag + "rerun with deploy:true: deploys once", r3.done && !stopped(r3) && S.deploy === 1, stopped(r3));
    // check-only after deploy
    const w0 = S.writes.length; const r4 = await run(S, { raw: RAW, check: true });
    ok(tag + "check-only after deploy: passes, no writes", r4.done && !stopped(r4) && S.writes.length === w0, stopped(r4));
  }
}
// 3. precheck mismatch: John's unsaved edit on a page -> abort, nothing written
{
  const S = makeCms({ strayEdit: true });
  const r = await run(S, { raw: RAW, deploy: true });
  ok("precheck mismatch (page): Step A aborts", /STEP A FAILED/.test(stopped(r)), stopped(r));
  ok("precheck mismatch (page): nothing written, no deploy, no revert", S.writes.length === 0 && S.deploy === 0 && !r.log.some((l) => /REVERTING/.test(l)), S.writes.join(", "));
  ok("precheck mismatch (page): lists history", r.svl && r.svl.differing.some((d) => d.slug === "history"));
}
{
  const S = makeCms({ strayCss: true });
  const r = await run(S, { raw: RAW });
  ok("precheck mismatch (style.css): Step A aborts, nothing written", /STEP A FAILED/.test(stopped(r)) && /style\.css/.test(stopped(r)) && S.writes.length === 0, stopped(r));
}
// 4. injected foreign change during the write -> diff guard reverts our writes
{
  const S = makeCms({ logo: true });
  const before = { css: S.css, js: S.js, how: JSON.stringify(S.pages.find((p) => p.slug === "how-to").blocks) };
  S.hookAfterWrite = (S) => { const p = S.pages.find((x) => x.slug === "contact"); p.blocks[0].data.html += "<p>someone else</p>"; };
  const r = await run(S, { raw: RAW, deploy: true });
  ok("foreign page change during write: diff fails and reverts", /REVERTING/.test(r.log.join("\n")) && /contact changed/.test(r.log.join("\n")), r.log.filter((l) => /STOPPED|REVERT|DIFF/.test(l)).join(" | "));
  ok("foreign page change: guide pages removed, how-to/css/js restored", !S.pages.some((p) => GUIDES.includes(p.slug)) && S.css === before.css && S.js === before.js && JSON.stringify(S.pages.find((p) => p.slug === "how-to").blocks) === before.how);
  ok("foreign page change: no deploy", S.deploy === 0);
}
{
  const S = makeCms();
  const before = { css: S.css, js: S.js };
  S.hookAfterCss = (S) => { S.css += "\n/* foreign css */\n"; };
  const r = await run(S, { raw: RAW, deploy: true });
  ok("foreign style.css change after our css write: diff fails, reverts css to snapshot, no deploy", /REVERTING/.test(r.log.join("\n")) && /style\.css differs outside/.test(r.log.join("\n")) && S.css === before.css && S.js === before.js && S.deploy === 0, r.log.filter((l) => /STOPPED|REVERT/.test(l)).join(" | "));
}
// 5. refusals
{
  const S = makeCms();
  const r = await run(S, { raw: RAW, deploy: true }, "/sites/96/builder/101");
  ok("builder tab: refused, nothing written", /not a builder tab/.test(stopped(r)) && S.writes.length === 0, stopped(r));
}
{
  const S = makeCms();
  const r = await run(S, { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/only-bridges-backyard-guides/", deploy: true });
  ok("unpinned raw: refused, nothing written", /pinned commit/.test(stopped(r)) && S.writes.length === 0, stopped(r));
}
const fails = results.filter((x) => !x.pass).length;
console.log("\n" + (results.length - fails) + "/" + results.length + " passed");
process.exit(fails ? 1 : 0);
