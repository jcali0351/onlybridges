/* Only Bridges: the Google Tag Manager snippet (GTM-PJ3L7JBH) at the top of <head> on every page.
   Run in a tab signed in to the CMS:
     window.OGT = { siteId: 96, deploy: true };
     eval(await (await fetch("https://raw.githubusercontent.com/jcali0351/onlybridges/main/tools/cms-gtm.js")).text())
   It puts the snippet in the template's layout.html.j2 (once: it looks for the container id) and adds Google's tag and
   analytics hosts to the site's content security policy, so the tag can load and send. Progress: window.OGT_LOG, window.OGT_DONE. */
(async () => {
  const O = Object.assign({ siteId: 96, deploy: true, template: "only-bridges" }, window.OGT || {});
  const LOG = (window.OGT_LOG = []); window.OGT_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OGT]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: { "X-Tenshi": "1", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed");
  }
  const ID = "GTM-PJ3L7JBH";
  const NL = String.fromCharCode(10);
  // the snippet exactly as supplied by the site owner
  const SNIPPET = [
    '<script async src="https://www.googletagmanager.com/gtm.js?id=' + ID + '"></script>',
    "<script>",
    "  window.dataLayer = window.dataLayer || [];",
    "  function gtag(){dataLayer.push(arguments);}",
    "  gtag('js', new Date());",
    "</script>"].join(NL);

  const page = await (await fetch("/templates/" + O.template + "?file=layout.html.j2", { cache: "no-store" })).text();
  const ta = new DOMParser().parseFromString(page, "text/html").querySelector("textarea");
  if (!ta || !ta.value) throw new Error("could not read layout.html.j2 of template " + O.template);
  let lay = ta.value;
  if (lay.includes(ID)) say("already in the layout");
  else {
    const m = lay.match(/<head[^>]*>/i);
    if (!m) throw new Error("no <head> in layout.html.j2");
    lay = lay.replace(m[0], m[0] + NL + "  <!-- Google Tag Manager -->" + NL + SNIPPET + NL + "  <!-- End Google Tag Manager -->");
    await api("PUT", "/api/templates/" + O.template + "/file", { path: "layout.html.j2", text: lay });
    say("snippet added to the top of <head> in layout.html.j2");
  }

  const sec = await api("GET", "/api/sites/" + O.siteId + "/security"); const st = sec.settings || sec;
  const GOOGLE = ["www.googletagmanager.com", "www.google-analytics.com", "region1.google-analytics.com", "analytics.google.com", "stats.g.doubleclick.net", "www.google.com"];
  await api("PUT", "/api/sites/" + O.siteId + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(GOOGLE))], report_only: !!st.report_only });
  say("security hosts: Google Tag Manager and Analytics allowed");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + O.siteId + "/deploy", { note: "Only Bridges: Google Tag Manager " + ID }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OGT_DONE = true;
})().catch((e) => { (window.OGT_LOG = window.OGT_LOG || []).push("STOPPED: " + e.message); window.OGT_DONE = true; });
