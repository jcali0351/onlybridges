/* Only Bridges: set the white wordmark logo and the cable-stayed badge favicon in the Tenshi CMS.
   Run in a browser tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.OBL = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(OBL.raw + "tools/cms_logo.js")).text());

   Publish (makes onlybridges.tenshisystems.com live):
     window.OBL = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OBL.raw + "tools/cms_logo.js")).text());

   Progress is in window.OBL_LOG; window.OBL_DONE turns true at the end.
   It never creates a site. Pass OBL.siteId if the subdomain lookup fails,
   and OBL.template if the template name can't be read from the site.
   Safe to run twice: an already-uploaded "only-bridges-logo" is reused. */
(async () => {
  const O = Object.assign({ deploy: false, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/main/" }, window.OBL || {});
  const LOG = (window.OBL_LOG = []); window.OBL_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[Only Bridges logo]", m); };
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined), credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 2000 * (i + 1))); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const raw = (p) => fetch(O.raw + p).then((r) => { if (!r.ok) throw new Error(p + " " + r.status); return r; });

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
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass OBL.siteId.");
  window.OBL_SITE = sid;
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass OBL.template.");
  window.OBL_TEMPLATE = tpl;
  say("template " + tpl);

  // 2. upload the logo and icon if they aren't already in the library
  const media = {};
  for (const item of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (item.title) media[item.title] = item.id;
  async function upload(title, path, alt, caption) {
    if (media[title]) { say("already in library: " + title + " (" + media[title] + ")"); return media[title]; }
    const blob = await (await raw(path)).blob();
    const name = path.split("/").pop();
    const fd = new FormData();
    fd.append("files", new File([blob], name, { type: name.endsWith(".svg") ? "image/svg+xml" : "image/png" }));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) throw new Error("upload refused " + title + ": " + (res.errors || []).join("; "));
    media[title] = res.items[0].id;
    await api("PATCH", "/api/media/" + media[title], { title, alt: alt.slice(0, 480), caption: caption.slice(0, 480), category: "Brand", tags: "logo" });
    say("uploaded " + title + " (" + media[title] + ")");
    return media[title];
  }
  const logoId = await upload("only-bridges-logo-v2", "img/brand/only-bridges-logo.png", "Only Bridges", "Only Bridges logo (white wordmark, for the dark header)");
  await upload("only-bridges-logo-400-v2", "img/brand/only-bridges-logo-400.png", "Only Bridges", "Only Bridges logo, 400 px web size");
  await upload("only-bridges-icon-512", "img/brand/icon-512.png", "Only Bridges", "Only Bridges tab icon: cable-stayed bridge badge");

  // 3. point the header and the business profile at the new logo (profile POST replaces the document, so read first)
  const bizPage = await (await fetch("/sites/" + sid + "/business")).text();
  const biz = bizPage.match(/<script id="biz-data" type="application\/json">([\s\S]*?)<\/script>/);
  if (!biz) throw new Error("Could not read the business profile from /sites/" + sid + "/business");
  const profile = JSON.parse(biz[1]).profile || {};
  profile.company = Object.assign({}, profile.company || {}, { logo_media: logoId });
  await api("POST", "/api/sites/" + sid + "/profile", profile);
  say("profile logo_media = " + logoId);

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.header = Object.assign(ch.header || {}, { logo_media: logoId, show_name: false, enabled: true });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header logo_media = " + logoId);

  // 4. template: bridges.css (header #1E2430), bridges.js (logo srcset → 1600), favicon.svg (icon-512)
  const atlasCss = await (await fetch("/t/atlas/style.css")).text();
  const atlasJs = await (await fetch("/t/atlas/site.js")).text();
  // Other sessions keep features in the template as labelled blocks (/* NAME-START */ ... /* NAME-END */) after our code:
  // the How To guides, the dropdown menu. Carry them over untouched, then put our own header block (OBHDR, from
  // cms/header.css and cms/header.js) last, so a rebuild never wipes anyone's work.
  const withBlocks = async (tplName, path, base) => {
    const live = await (await fetch("/t/" + tplName + "/" + path, { cache: "no-store" })).text();
    const blocks = [...live.matchAll(/\/\* ([A-Z]{2,8})-START \*\/[\s\S]*?\/\* \1-END \*\//g)].filter((m) => m[1] !== "OBHDR").map((m) => m[0]);
    let own = "";
    try { const r = await fetch(O.raw + "cms/header." + (path === "style.css" ? "css" : "js"), { cache: "no-store" }); if (r.ok) own = "/* OBHDR-START */\n" + (await r.text()) + "\n/* OBHDR-END */"; } catch (e) {}
    return [base].concat(blocks, own ? [own] : []).join("\n") + "\n";
  };
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: await withBlocks(tpl, "style.css", atlasCss + "\n" + await (await raw("cms/bridges.css")).text()) });
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: await withBlocks(tpl, "site.js", atlasJs + "\n" + await (await raw("cms/bridges.js")).text() + "\n" + await (await raw("cms/world.js")).text()) });
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "favicon.svg", text: await (await raw("img/brand/favicon.svg")).text() });
  const lh = new DOMParser().parseFromString(await (await fetch("/templates/" + tpl + "?file=layout.html.j2")).text(), "text/html").querySelector("textarea");
  if (lh && lh.value) {
    const ICON = '  <link rel="icon" href="{{ asset(' + "'favicon.svg'" + ') }}" type="image/svg+xml">\n  <link rel="apple-touch-icon" href="{{ asset(' + "'favicon.svg'" + ') }}">';
    let lay = lh.value.split(String.fromCharCode(10)).filter((l) => !/rel=["']icon["']|apple-touch-icon/.test(l)).join(String.fromCharCode(10));
    if (lay.includes("</head>")) lay = lay.replace("</head>", ICON + "\n</head>");
    else lay = ICON + "\n" + lay;
    if (lay !== lh.value) await api("PUT", "/api/templates/" + tpl + "/file", { path: "layout.html.j2", text: lay });
  }
  say("template style, script and favicon updated");

  // 5. publish only when OBL.deploy is true
  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: white wordmark logo and badge favicon, dark header #1E2430" });
    say("deployed: " + JSON.stringify(d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (OBL.deploy is not true). Re-run with deploy: true to make it live.");
  }
  window.OBL_DONE = true;
  return { site: sid, template: tpl, logo: logoId, deployed: !!O.deploy };
})().catch((e) => { (window.OBL_LOG = window.OBL_LOG || []).push("STOPPED: " + e.message); window.OBL_DONE = true; console.error(e); });
