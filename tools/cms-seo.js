/* Only Bridges: uploads the bridges' and counties' own pages (tools/build_bridge_pages.py → data/cms/seo/*.json) to the
   CMS template as plain HTML files, each wrapped in the live site's own header, footer, styles and scripts.

   Run in a signed-in cms.tenshisystems.com tab (as tools/cms-fan.js is):
     window.OSEO = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true, from: 0, to: 999, conc: 8 };
     eval(await (await fetch(OSEO.raw + "tools/cms-seo.js")).text())
   Progress: window.OSEO_LOG, window.OSEO_DONE. Re-run after the header or footer changes, so every page has the new one. */
(async function () {
  const O = window.OSEO || {}, LOG = (window.OSEO_LOG = []), say = (m) => { LOG.push(new Date().toISOString().slice(11, 19) + " " + m); console.log("[seo]", m); };
  window.OSEO_DONE = false;
  const TPL = "only-bridges", WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  const api = async (method, path, body) => {
    for (let t = 0; t < 4; t++) {
      const r = await fetch(path, { method, headers: { "Content-Type": "application/json", "X-Tenshi": "1" }, body: body ? JSON.stringify(body) : undefined });
      if (r.ok) return r.json().catch(() => ({}));
      if (r.status < 500 && r.status !== 429) throw new Error(method + " " + path + " " + r.status + " " + (await r.text()).slice(0, 200));
      await new Promise((ok) => setTimeout(ok, 1500 * (t + 1)));
    }
    throw new Error(method + " " + path + " kept failing");
  };
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });
  try {
    // the shell: the live record page, with its own page-specific tags taken out and unversioned style.css / site.js
    // (versioned files are cached for a year; these pages aren't rebuilt on every deploy)
    let shell = await (await fetch(WALL + "/shell")).text();
    shell = shell.replace(/<title>[\s\S]*?<\/title>/i, "")
      .replace(/<meta\s+(name="description"|property="og:(title|description|url|image|image:alt|image:width|image:height|type)"|name="twitter:[a-z]+")[^>]*>\s*/gi, "")
      .replace(/<link rel="canonical"[^>]*>\s*/gi, "")
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, "")
      .replace(/(href|src)="(style\.css|site\.js)\?v=[^"]*"/g, '$1="$2"');
    const mainRe = /(<main id="main">)[\s\S]*?(<\/main>)/;
    if (!mainRe.test(shell) || !/<\/head>/.test(shell)) throw new Error("The shell doesn't look like a site page.");
    const H = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const BASE = "https://onlybridges.tenshisystems.com/";
    const build = (p) => {
      const head = "<title>" + H(p.t) + '</title>\n<meta name="description" content="' + H(p.d) + '">\n<link rel="canonical" href="' + BASE + p.f + '">\n' +
        '<meta property="og:type" content="website">\n<meta property="og:title" content="' + H(p.t.replace(/ \| Only Bridges$/, "")) + '">\n<meta property="og:description" content="' + H(p.d) + '">\n' +
        '<meta property="og:url" content="' + BASE + p.f + '">\n<meta property="og:image" content="' + H(p.i) + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' +
        '<meta property="og:image:alt" content="' + H(p.a) + '">\n<meta name="twitter:card" content="summary_large_image">\n' +
        (p.ld || []).map((x) => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, "\\u003c") + "</script>").join("\n") + "\n";
      return shell.replace("</head>", head + "</head>").replace(mainRe, (m, a, b) => a + '<section class="band html-block"><div class="wrap">' + p.h + "</div></section>" + b);
    };
    const ix = await (await fetch(O.raw + "data/cms/seo/index.json")).json();
    const from = O.from || 0, to = Math.min(ix.chunks - 1, O.to == null ? 999 : O.to), conc = O.conc || 8;
    let done = 0, failed = [];
    for (let c = from; c <= to; c++) {
      const pages = await (await fetch(O.raw + "data/cms/seo/p" + String(c).padStart(3, "0") + ".json")).json();
      const list = O.only ? pages.filter((p) => O.only.includes(p.f)) : pages;
      let i = 0;
      await Promise.all(Array.from({ length: conc }, async () => {
        while (i < list.length) {
          const p = list[i++];
          try { await put(p.f, build(p)); done++; } catch (e) { failed.push(p.f + ": " + e.message); }
        }
      }));
      say("chunk " + c + " / " + to + ": " + done + " pages" + (failed.length ? ", " + failed.length + " failed" : ""));
      if (O.only && done >= O.only.length) break;
    }
    if (!O.only) {
      for (const f of ["sitemap-bridges.txt", "sitemap-counties.txt", "robots.txt"]) await put(f, await (await fetch(O.raw + "data/cms/seo/" + f)).text());
      say("sitemaps and robots.txt");
    }
    window.OSEO_FAILED = failed;
    if (O.deploy) { const d = await api("POST", "/api/sites/96/deploy", { note: "Only Bridges: the bridges' and counties' own pages" }); say("deployed: " + (d.build && d.build.status)); }
    say("done: " + done + " pages, " + failed.length + " failed");
  } catch (e) { say("ERR " + e.message); }
  window.OSEO_DONE = true;
})();
