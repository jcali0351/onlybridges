/* The shop's photo line art → the live CMS site: replaces only the shop's own code block in site.js and style.css, the
   artwork module, the catalogue and the products, lets the pages read the traces from GitHub, and deploys. The same file
   is in open-hangar, onlyfarms, onlytrains and onlybridges. Run in a browser tab signed in to cms.tenshisystems.com:
     window.SHOPUP = { raw: "https://raw.githubusercontent.com/jcali0351/<repo>/<commit>/", site: 60, tpl: "open-hangar",
                       tag: "OH-SHOP", js: "cms/shop.js", css: "cms/shop.css", art: "cms/shop-art.js", dir: "shop" };
     eval(await (await fetch(SHOPUP.raw + "tools/cms_shop_update.js")).text())
   tag is the block's marker: "XX-SHOP" for the XX-SHOP START / END comments, or "OBSTO" for OBSTO-START / OBSTO-END.
   Progress: window.SHOPUP_LOG; window.SHOPUP_DONE turns true at the end. */
(async () => {
  const O = Object.assign({ deploy: true }, window.SHOPUP || {});
  const LOG = (window.SHOPUP_LOG = []); window.SHOPUP_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[shop update]", m); };
  const H = { "X-Tenshi": "1", "Content-Type": "application/json" };
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 2000 * (i + 1))); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r.text(); };
  const tplFile = async (f) => { const d = new DOMParser().parseFromString(await (await fetch("/templates/" + O.tpl + "?file=" + f, { cache: "no-store" })).text(), "text/html"); const ta = d.querySelector("textarea"); if (!ta) throw new Error("couldn't read " + f); return ta.value; };
  const put = (path, text) => api("PUT", "/api/templates/" + O.tpl + "/file", { path, text });
  const ob = /-SHOP$/.test(O.tag), open = ob ? "/* " + O.tag + " START */" : "/* " + O.tag + "-START */", close = ob ? "/* " + O.tag + " END */" : "/* " + O.tag + "-END */";
  for (const [file, src] of [["site.js", O.js], ["style.css", O.css]]) {
    const text = await tplFile(file), a = text.indexOf(open), b = text.indexOf(close);
    if (a < 0 || b < a) throw new Error("no " + O.tag + " block in " + file);
    await put(file, text.slice(0, a) + open + "\n" + (await raw(src)).trim() + "\n" + text.slice(b));
  }
  say("shop block replaced in site.js and style.css");
  await put(O.dir + "/art.js", await raw(O.art));
  for (const f of ["catalog", "products"]) await put(O.dir + "/" + f + ".json", await raw("data/site/store/" + f + ".json"));
  say("artwork module, catalogue and products");
  const sec = await api("GET", "/api/sites/" + O.site + "/security"), st = sec.settings || sec;
  await api("PUT", "/api/sites/" + O.site + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["raw.githubusercontent.com"]))], report_only: !!st.report_only });
  say("security: raw.githubusercontent.com allowed");
  if (O.deploy) { const d = await api("POST", "/api/sites/" + O.site + "/deploy", { note: "Shop: artwork traced from real photographs" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "")); }
  window.SHOPUP_DONE = true;
})().catch((e) => { (window.SHOPUP_LOG = window.SHOPUP_LOG || []).push("STOPPED: " + e.message); window.SHOPUP_DONE = true; });
