// Node mock of the CMS for tools/cms-logo.js: check-only, clean run, rerun, stray edit, header logo changed in saved layout,
// unrelated change during write (style.css / layout), builder tab, unpinned raw.
import fs from "node:fs";
import { JSDOM } from "jsdom";
const REPO = process.env.REPO || require("node:path").resolve(__dirname, "..");
const RAW = "https://raw.githubusercontent.com/jcali0351/onlybridges/" + "a".repeat(40) + "/";
const LOGO = RAW + "img/brand/john-logo/only-bridges-logo-john-405x116.webp";
const installer = fs.readFileSync(REPO + "/tools/cms-logo.js", "utf8");
const liveCss = fs.readFileSync("/workspace/ob-logo/test/live-style.css", "utf8");
const liveJs = fs.readFileSync("/workspace/ob-logo/test/live-site.js", "utf8");
const liveHome = fs.readFileSync("/workspace/ob-logo/test/live-home.html", "utf8");
const header = liveHome.slice(liveHome.indexOf("<header"), liveHome.indexOf("</header>") + 9);
const footer = liveHome.slice(liveHome.indexOf("<footer"), liveHome.indexOf("</footer>") + 9);
const OLDSRC = "media/only-bridges-logo-flat-ada75f-320.webp?v=84eb38e9cb";
const layout0 = '<!doctype html>\n<html lang="en">\n<head>\n  <title>{{ page.seo_title }}</title>\n  <link rel="stylesheet" href="{{ asset(\'style.css\') }}">\n</head>\n<body class="style-{{ theme.style }}">\n  ' +
  header.replace(OLDSRC, "{{ media(company.logo_media, 320) }}").replace('href="index.html"', 'href="{{ link(\'index\') }}"') +
  '\n  <main id="main">{% block content %}{% endblock %}</main>\n  ' + footer + '\n  <script src="{{ asset(\'site.js\') }}" defer></script>\n</body>\n</html>\n';

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const renderBlocks = (blocks) => blocks.map((b) => '<section class="band html-block"><div class="wrap">' + ((b.data && b.data.html) || "") + "</div></section>").join("");
function pageHtml(slug, logoSrc, blocks) {
  return '<!doctype html><html><head><title>' + slug + '</title></head><body class="style-bold">' + header.split(OLDSRC).join(logoSrc) +
    '<main id="main">' + renderBlocks(blocks) + '</main>' + footer + '</body></html>';
}
const PAGE_DIR = process.env.PAGES || "/workspace/ob-logo-fix/live/pages";
// saved preview = the published page minus the publish-only additions: the __visit pixel, the tc-img-auto style, the tc-sz class;
// media served as /m/96/<file> and links as /sites/96/preview/<slug>
const toPreview = (html) => {
  let h = html;
  h = h.replace(/\n?\s*<img src="__visit\?p=[^"]*"[^>]*>/g, "");
  h = h.replace(/<style\b[^>]*id=["']tc-img-auto["'][^>]*>[\s\S]*?<\/style>/gi, "");
  h = h.replace(/<(img|source|video)\b[^>]*>/gi, (tag) => tag.replace(/\sclass=(["'])(.*?)\1/i, (m, q, c) => { const n = c.split(/\s+/).filter((x) => x && x !== "tc-sz").join(" "); return n ? " class=" + q + n + q : ""; }));
  h = h.replace(/(src|srcset)="media\/([^"?]+)(\?v=[0-9a-f]+)?"/g, '$1="/m/96/$2"');
  h = h.replace(/(href|action)="(?!https?:|mailto:|tel:|#|\/)([a-z0-9-]*)\.html(#[^"]*)?"/g, (m, a, s, f) => a + '="/sites/96/preview/' + (s || "index") + (f || "") + '"');
  return h;
};
function makeCms(opts = {}) {
  const S = { pages: [], css: liveCss, js: liveJs, layout: layout0, writes: [], deploy: 0, published: null, hook: null };
  if (opts.realPages) {
    fs.readdirSync(PAGE_DIR).filter((f) => f.endsWith(".html")).sort().forEach((f, i) => {
      const pub = fs.readFileSync(PAGE_DIR + "/" + f, "utf8");
      S.pages.push({ id: 1000 + i, slug: f.replace(/\.html$/, ""), title: f, blocks: [], pub, saved: toPreview(pub) });
    });
  } else ["index", "about", "how-to", "history", "statistics", "engineering", "news", "world-map", "contact", "shop", "forum"].forEach((s, i) =>
    S.pages.push({ id: 100 + i, slug: s, title: s, blocks: [{ id: "b" + i, type: "html", data: { html: "<h1>" + s + " page</h1><p>Text for " + s + ".</p>" } }] }));
  const logoRendered = () => { const m = S.layout.match(/<a\b[^>]*\bclass="[^"]*\bbrand\b[^"]*"[^>]*>[\s\S]*?<\/a>/i)[0].match(/<img\b[^>]*\ssrc="([^"]*)"/i); const s = m[1]; return /\{\{/.test(s) ? OLDSRC : s; };
  const publish = () => { S.published = { css: S.css, js: S.js, logo: logoRendered(), blocks: {} }; for (const p of S.pages) S.published.blocks[p.slug] = JSON.parse(JSON.stringify(p.blocks)); };
  publish();
  if (opts.strayEdit) S.pages.find((p) => p.slug === "history").blocks[0].data.html += "<p>John's unsaved edit</p>";
  if (opts.savedLogoChanged) S.layout = S.layout.replace("{{ media(company.logo_media, 320) }}", "media/some-other-logo-1234-320.webp");
  const listHtml = () => '<ul id="page-list">' + S.pages.map((p) => '<li draggable="true" data-id="' + p.id + '"><span class="bname"><b>' + p.title + '</b> <small>/' + (p.slug === "index" ? "" : p.slug + ".html") + " · " + p.blocks.length + " block</small></span></li>").join("") + "</ul>";
  const res = (status, body, type = "text/html") => new Response(body, { status, headers: { "content-type": type } });
  async function fetchMock(url, init = {}) {
    const method = (init.method || "GET").toUpperCase();
    let u = String(url);
    if (u.startsWith(RAW)) { const f = REPO + "/" + u.slice(RAW.length); return fs.existsSync(f) ? res(200, fs.readFileSync(f)) : res(404, "no"); }
    u = u.replace(/^https:\/\/cms\.tenshisystems\.com/, "").replace(/\?.*$/, "");
    if (method !== "GET" && method !== "HEAD") S.writes.push(method + " " + u + (init.body ? " " + (JSON.parse(init.body).path || "") : ""));
    if (u === "/sites") return res(200, '<a href="/sites/96"><span>onlybridges.tenshisystems.com</span></a>');
    if (u === "/sites/96") return res(200, '<a href="/templates/only-bridges">template</a>');
    if (u === "/sites/96/pages") return res(200, listHtml());
    let m;
    if ((m = u.match(/^\/sites\/96\/builder\/(\d+)$/))) { const p = S.pages.find((x) => x.id === +m[1]); return res(200, '<script id="builder-data" type="application/json">' + JSON.stringify({ blocks: p.blocks }) + "</script>"); }
    if ((m = u.match(/^\/sites\/96\/preview\/([a-z0-9-]+)$/))) { const p = S.pages.find((x) => x.slug === m[1]); if (!p) return res(404, "");
      if (p.saved !== undefined) return res(200, opts.savedMutate ? opts.savedMutate(p.slug, p.saved) : p.saved);
      return res(200, pageHtml(p.slug, logoRendered(), p.blocks)); }
    if ((m = u.match(/^\/s\/onlybridges\/([a-z0-9-]+)\.(html|css|js)$/))) {
      if (m[2] === "css") return res(200, S.published.css); if (m[2] === "js") return res(200, S.published.js);
      { const p = S.pages.find((x) => x.slug === m[1]); if (!p) return res(404, "");
      if (p.pub !== undefined) return res(200, opts.pubMutate ? opts.pubMutate(m[1], p.pub) : p.pub);
      return res(200, pageHtml(m[1], S.published.logo, S.published.blocks[m[1]])); }
    }
    if ((m = u.match(/^\/t\/only-bridges\/(style\.css|site\.js)$/))) return res(200, m[1] === "style.css" ? S.css : S.js);
    if (u === "/templates/only-bridges") return res(200, '<html><body><textarea class="code" id="code">' + esc(S.layout) + "</textarea></body></html>");
    const body = init.body ? JSON.parse(init.body) : {};
    if (method === "PUT" && u === "/api/templates/only-bridges/file") {
      if (body.path === "style.css") { S.css = body.text; if (S.hook === "css") { S.css += "\n/* someone else */\n"; S.hook = null; } }
      else if (body.path === "site.js") S.js = body.text;
      else if (body.path === "layout.html.j2") { S.layout = body.text; if (S.hook === "layout") { S.layout = S.layout.replace("</footer>", "<p>extra</p></footer>"); S.hook = null; } }
      else return res(400, "bad path");
      return res(200, JSON.stringify({ ok: true }), "application/json");
    }
    if (method === "POST" && u === "/api/sites/96/deploy") { S.deploy++; publish(); return res(200, JSON.stringify({ build: { status: "ok" } }), "application/json"); }
    return res(404, "unmocked " + method + " " + u);
  }
  S.fetch = fetchMock;
  return S;
}
async function run(S, LG, path = "/sites/96/pages") {
  const dom = new JSDOM("<html></html>", { url: "https://cms.tenshisystems.com" + path, runScripts: "outside-only" });
  const w = dom.window; w.LG = LG; w.fetch = S.fetch; w.console = { log() {}, error() {} };
  await w.eval(installer);
  for (let i = 0; i < 400 && !w.LG_DONE; i++) await new Promise((r) => setTimeout(r, 25));
  return { done: w.LG_DONE, log: w.LG_LOG || [], diff: w.LG_DIFF };
}
const results = [];
const ok = (name, cond, detail) => { results.push({ name, pass: !!cond }); console.log((cond ? "PASS " : "FAIL ") + name + (detail ? "  -- " + String(detail).slice(0, 300) : "")); };
const stopped = (r) => r.log.filter((l) => /STOPPED/.test(l)).join(" | ");
const logoSrc = (lay) => lay.match(/<a\b[^>]*\bclass="[^"]*\bbrand\b[^"]*"[^>]*>[\s\S]*?<\/a>/i)[0].match(/<img\b[^>]*\ssrc="([^"]*)"/i)[1];

// 0. check-only
{
  const S = makeCms(); const r = await run(S, { raw: RAW, check: true });
  ok("check-only: Step A ok, no writes", r.done && !stopped(r) && S.writes.length === 0 && r.diff.stepA.ok, stopped(r));
}
// 1. clean run, save-only
let saved;
{
  const S = makeCms(); const before = { css: S.css, lay: S.layout };
  const r = await run(S, { raw: RAW });
  ok("clean run: finished", r.done && !stopped(r), stopped(r));
  ok("clean run: layout logo src = pinned new webp", logoSrc(S.layout) === LOGO, logoSrc(S.layout));
  ok("clean run: layout otherwise identical", S.layout.replace(LOGO, "{{ media(company.logo_media, 320) }}") === before.lay);
  ok("clean run: one OBLOGO2 block at end of style.css", (S.css.match(/\/\* OBLOGO2-START \*\//g) || []).length === 1 && S.css.trim().endsWith("/* OBLOGO2-END */"));
  ok("clean run: style.css before = after minus OBLOGO2 block", S.css.replace(/\n?\/\* OBLOGO2-START \*\/[\s\S]*?\/\* OBLOGO2-END \*\/\n?/g, "\n").trim() === before.css.trim());
  ok("clean run: no deploy", S.deploy === 0);
  ok("clean run: diff ok", r.diff && r.diff.problems && r.diff.problems.length === 0, JSON.stringify(r.diff && r.diff.problems));
  // 2. rerun with deploy (saved-but-unpublished new logo must not count as foreign)
  const snap = { css: S.css, lay: S.layout, js: S.js };
  const r2 = await run(S, { raw: RAW, deploy: true });
  ok("rerun: finished, Step A ok", r2.done && !stopped(r2), stopped(r2));
  ok("rerun: byte-identical layout/css/js", S.css === snap.css && S.layout === snap.lay && S.js === snap.js);
  ok("rerun: still one OBLOGO2 block", (S.css.match(/\/\* OBLOGO2-START \*\//g) || []).length === 1);
  ok("rerun deploy:true: deployed once", S.deploy === 1);
  const w0 = S.writes.length; const r3 = await run(S, { raw: RAW, check: true });
  ok("check-only after deploy: no writes", S.writes.length === w0 && !stopped(r3), stopped(r3));
}
// 3. stray page edit
{
  const S = makeCms({ strayEdit: true }); const r = await run(S, { raw: RAW, deploy: true });
  ok("stray edit: Step A aborts", /STEP A FAILED/.test(stopped(r)), stopped(r));
  ok("stray edit: nothing written, no deploy", S.writes.length === 0 && S.deploy === 0);
}
// 3b. saved layout has a different header logo (foreign)
{
  const S = makeCms({ savedLogoChanged: true }); const r = await run(S, { raw: RAW, deploy: true });
  ok("foreign header logo: Step A aborts", /STEP A FAILED/.test(stopped(r)) && /header logo differs/.test(stopped(r)), stopped(r));
  ok("foreign header logo: nothing written", S.writes.length === 0 && S.deploy === 0);
}
// 4. unrelated style.css change during write -> revert
{
  const S = makeCms(); const before = { css: S.css, lay: S.layout }; S.hook = "css";
  const r = await run(S, { raw: RAW, deploy: true });
  ok("css tampered during write: reverts", /REVERTING/.test(r.log.join("\n")) && /style.css differs outside/.test(stopped(r)), stopped(r));
  ok("css tampered: css and layout restored", S.css === before.css && S.layout === before.lay);
  ok("css tampered: no deploy", S.deploy === 0);
}
// 5. unrelated layout change during write -> revert
{
  const S = makeCms(); const before = { css: S.css, lay: S.layout }; S.hook = "layout";
  const r = await run(S, { raw: RAW, deploy: true });
  ok("layout tampered during write: reverts", /REVERTING/.test(r.log.join("\n")) && /layout.html.j2 differs outside/.test(stopped(r)), stopped(r));
  ok("layout tampered: css and layout restored", S.css === before.css && S.layout === before.lay && S.deploy === 0);
}
// 6. builder tab
{
  const S = makeCms(); const r = await run(S, { raw: RAW, deploy: true }, "/sites/96/builder/101");
  ok("builder tab: refused, nothing written", /not a builder tab/.test(stopped(r)) && S.writes.length === 0);
}
// 7. unpinned raw
{
  const S = makeCms(); const r = await run(S, { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/only-bridges-logo/", deploy: true });
  ok("unpinned raw: refused, nothing written", /pinned commit/.test(stopped(r)) && S.writes.length === 0);
}
// ---- real published pages (443 live pages) with the CMS publish-step additions (tc-sz class on sized <img>, tc-img-auto style, __visit pixel) ----
const differ = (r) => ((r.diff && r.diff.stepA && r.diff.stepA.differing) || []).map((d) => d.slug + " [" + d.parts.join("/") + "]");
const inBody = (h, fn) => { const i = h.search(/<main\b/i), j = h.search(/<\/main>/i); if (i < 0 || j < 0) throw new Error("no main"); return h.slice(0, i) + fn(h.slice(i, j)) + h.slice(j); };
// (1) clean copy: published has tc-sz + tc-img-auto, saved does not
{
  const S = makeCms({ realPages: true }); const r = await run(S, { raw: RAW, check: true });
  const withSz = S.pages.filter((p) => /class="tc-sz"/.test(p.pub)).length, savedSz = S.pages.filter((p) => /tc-sz/.test(p.saved)).length;
  ok("(1) real pages, clean: published pages carrying tc-sz = " + withSz + ", saved previews carrying tc-sz = " + savedSz, withSz > 0 && savedSz === 0);
  ok("(1) real pages, clean: Step A passes on all " + (r.diff && r.diff.stepA ? r.diff.stepA.compared : "?") + " pages, no writes", r.done && !stopped(r) && r.diff.stepA.ok && S.writes.length === 0, stopped(r) + " " + differ(r).join(", "));
}
// (2) "bridges" -> "spans" in the saved about page body text
{
  let n = 0;
  const S = makeCms({ realPages: true, savedMutate: (slug, h) => slug !== "about" ? h : inBody(h, (b) => b.replace(/>([^<]*)</g, (m, t) => { if (n || !/\bbridges\b/.test(t)) return m; n++; return ">" + t.replace(/\bbridges\b/, "spans") + "<"; })) });
  const r = await run(S, { raw: RAW, check: true });
  ok("(2) about text bridges->spans: replaced " + n + " text node(s); Step A flags exactly [about]", n >= 1 && stopped(r).length > 0 && JSON.stringify(differ(r)) === JSON.stringify(["about [text]"]) && S.writes.length === 0, stopped(r) + " " + differ(r).join(", "));
}
// (3) a different, real class "foo" added to one element on one saved page
{
  let added = 0;
  const S = makeCms({ realPages: true, savedMutate: (slug, h) => slug !== "history" ? h : inBody(h, (b) => b.replace(/<section\b([^>]*)class="([^"]*)"/i, (m, pre, c) => { added++; return '<section' + pre + 'class="' + c + ' foo"'; })) });
  const r = await run(S, { raw: RAW, check: true });
  ok("(3) extra class foo on history: added " + added + "; Step A flags exactly [history] in classes", added === 1 && stopped(r).length > 0 && JSON.stringify(differ(r)) === JSON.stringify(["history [classes]"]) && S.writes.length === 0, stopped(r) + " " + differ(r).join(", "));
}
// (3b) extra: a class that merely starts with tc-sz ("tc-sz2") must still count
{
  let added = 0;
  const S = makeCms({ realPages: true, pubMutate: (slug, h) => slug !== "contact" ? h : inBody(h, (b) => b.replace(/<section\b([^>]*)class="([^"]*)"/i, (m, pre, c) => { added++; return '<section' + pre + 'class="' + c + ' tc-sz2"'; })) });
  const r = await run(S, { raw: RAW, check: true });
  ok("(3b) class tc-sz2 on published contact: flagged exactly [contact] in classes", added === 1 && JSON.stringify(differ(r)) === JSON.stringify(["contact [classes]"]), stopped(r) + " " + differ(r).join(", "));
}
// (4) foreign header logo in the saved preview
{
  let changed = 0;
  const S = makeCms({ realPages: true, savedMutate: (slug, h) => h.replace(/(<a\b[^>]*\bclass="[^"]*\bbrand\b[^"]*"[^>]*>\s*<img\b[^>]*\ssrc=")[^"]*(")/i, (m, a, b) => { changed++; return a + "/m/96/some-other-logo-1234-320.webp" + b; }) });
  const r = await run(S, { raw: RAW, check: true });
  ok("(4) foreign header logo: changed on " + changed + " saved pages; Step A stops (header logo differs), no writes", changed > 0 && /STEP A FAILED/.test(stopped(r)) && /header logo differs/.test(stopped(r)) && S.writes.length === 0, stopped(r));
}
const fails = results.filter((x) => !x.pass).length;
console.log("\n" + (results.length - fails) + "/" + results.length + " passed");
process.exit(fails ? 1 : 0);
