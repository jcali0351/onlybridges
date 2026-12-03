/* Only Bridges: replace the live header logo with John's Golden Gate wordmark.
   Run in a browser tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.OBL2 = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/" };
     eval(await (await fetch(OBL2.raw + "tools/cms_logo2.js")).text());

   Publish (makes onlybridges.tenshisystems.com live):
     window.OBL2 = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
     eval(await (await fetch(OBL2.raw + "tools/cms_logo2.js")).text());

   Progress is in window.OBL2_LOG; window.OBL2_DONE turns true at the end.
   It never creates a site. Pass OBL2.siteId if the subdomain lookup fails,
   and OBL2.template if the template name can't be read from the site.
   Safe to run twice: an already-uploaded "only-bridges-logo-john" is reused
   and pointed at as the header logo (it replaces the previous logo, and does
   not add a second mark in the header). The current badge favicon is left as it is. */
(async () => {
  const O = Object.assign({ deploy: false, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/only-bridges-logo-2/" }, window.OBL2 || {});
  const LOG = (window.OBL2_LOG = []); window.OBL2_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[Only Bridges logo 2]", m); };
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
  if (!sid) throw new Error("Could not find the Only Bridges site (subdomain onlybridges). Pass OBL2.siteId.");
  window.OBL2_SITE = sid;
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
  if (!tpl) throw new Error("Could not find the Only Bridges template. Pass OBL2.template.");
  window.OBL2_TEMPLATE = tpl;
  say("template " + tpl);

  // 2. upload John's logo if it isn't already in the library (new titles, so this does not reuse the live badge lockup)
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
  const logoId = await upload("only-bridges-logo-john", "img/brand/only-bridges-logo.png", "Only Bridges", "Only Bridges logo (John's Golden Gate wordmark, for the dark header)");
  await upload("only-bridges-logo-john-400", "img/brand/only-bridges-logo-400.png", "Only Bridges", "Only Bridges logo, 400 px web size");

  // 3. point the header and the business profile at the new logo (replaces the previous logo_media; profile POST replaces the document, so read first)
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

  // 4. template: bridges.css (header #1E2430, taller wordmark), bridges.js + world.js (logo srcset → 1600). Favicon unchanged.
  const atlasCss = await (await fetch("/t/atlas/style.css")).text();
  const atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "style.css", text: atlasCss + "\n" + await (await raw("cms/bridges.css")).text() });
  await api("PUT", "/api/templates/" + tpl + "/file", { path: "site.js", text: atlasJs + "\n" + await (await raw("cms/bridges.js")).text() + "\n" + await (await raw("cms/world.js")).text() });
  say("template style and script updated (favicon left as the current badge)");

  // 5. publish only when OBL2.deploy is true
  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: John's Golden Gate wordmark on header #1E2430" });
    say("deployed: " + JSON.stringify(d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (OBL2.deploy is not true). Re-run with deploy: true to make it live.");
  }
  window.OBL2_DONE = true;
  return { site: sid, template: tpl, logo: logoId, deployed: !!O.deploy };
})().catch((e) => { (window.OBL2_LOG = window.OBL2_LOG || []).push("STOPPED: " + e.message); window.OBL2_DONE = true; console.error(e); });
