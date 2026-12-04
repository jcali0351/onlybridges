/* Only Bridges: share links with link previews (X, Facebook, Discord, WhatsApp, iMessage…). Their crawlers don't run the
   site's JavaScript, so a bridge record or a game result shared straight from the site would show a generic preview.
   These pages carry the right title, description and picture for the crawlers, and send people straight on to the site.

   GET /s/b/<ST-structure>        a U.S. bridge record (bridge.html?id=…): name, place, year, condition, a satellite picture
   GET /s/o/<CC>/<osm id>         an OpenStreetMap bridge record (osm-bridge.html?id=…&c=…)
   GET /s/bridgle?n=<day>&g=<1-6|X>   a Bridgle score (never gives away the bridge)
   GET /s/madness?b=<pick>&o=<other>  a Bridge Madness pick (indexes into fun/bracket.json)
   GET /shell                     the live bridge.html, for the page builder (tools/cms-seo.js)
   GET /card/<name>.jpg           the branded cards (data/site/cards, drawn by tools/build_cards.py)
   GET /card/sat.jpg?lat=&lon=&m= a 1200 x 630 satellite picture around a point (Esri World Imagery), m = metres across */

const SITE = "https://onlybridges.tenshisystems.com/";
const RAW = "https://raw.githubusercontent.com/jcali0351/onlybridges/main/";
const STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  PR: "Puerto Rico", VI: "U.S. Virgin Islands" };
const COND = { G: "good", F: "fair", P: "poor" };
const KIND = (t) => t === 9 || t === 10 ? "truss" : t === 11 || t === 12 ? "arch" : t === 13 ? "suspension" : t === 14 ? "cable-stayed" : t >= 15 && t <= 17 ? "movable" : t === 19 ? "culvert" : "";
const OSMT = ["beam", "truss", "arch", "suspension", "cable-stayed", "movable", "covered", "culvert", ""];
const CARDS = new Set(["site", "bridgle", "bridge-madness", "truss-builder", "repair-bill", "bridges-in-film", "downloads", "extras", "forum", "passport", "near", "alerts"]);
const H = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString("en-US");

async function siteJSON(path) {
  const r = await fetch(SITE + path, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) throw new Error("site " + r.status);
  return r.json();
}
function page(origin, self, target, t, d, img, alt) {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + H(t) + "</title>" +
    '<meta name="description" content="' + H(d) + '"><link rel="canonical" href="' + H(target) + '"><meta name="robots" content="noindex">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="Only Bridges"><meta property="og:title" content="' + H(t) + '">' +
    '<meta property="og:description" content="' + H(d) + '"><meta property="og:url" content="' + H(self) + '"><meta property="og:image" content="' + H(img) + '">' +
    '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="' + H(alt || t) + '">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + H(t) + '"><meta name="twitter:description" content="' + H(d) + '"><meta name="twitter:image" content="' + H(img) + '">' +
    '<meta http-equiv="refresh" content="0;url=' + H(target) + '"></head><body style="font-family:system-ui,sans-serif;background:#000;color:#fff;display:grid;place-items:center;min-height:90vh">' +
    '<p><a style="color:#E8B04A" href="' + H(target) + '">Continue to Only Bridges →</a></p><script>location.replace(' + JSON.stringify(target).replace(/</g, "\\u003c") + ")</script></body></html>";
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
function sat(origin, lat, lon, m) { return origin + "/card/sat.jpg?lat=" + lat.toFixed(5) + "&lon=" + lon.toFixed(5) + "&m=" + Math.round(m); }
async function commons(file, width) {
  const name = String(file).replace(/ /g, "_");
  const md5 = [...new Uint8Array(await crypto.subtle.digest("MD5", new TextEncoder().encode(name)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return "https://upload.wikimedia.org/wikipedia/commons/thumb/" + md5[0] + "/" + md5.slice(0, 2) + "/" + encodeURIComponent(name) + "/" + width + "px-" + encodeURIComponent(name) + (/\.(tiff?|svg)$/i.test(name) ? ".jpg" : "");
}

export async function share(req, env, url, path) {
  if (req.method !== "GET") return null;
  const origin = url.origin, self = url.href;
  try {
    // the site's page around a record (header, footer, scripts), for tools/cms-seo.js running in the CMS: the site sends no CORS header
    if (path === "/shell") {
      const r = await fetch(SITE + "bridge.html", { cf: { cacheTtl: 0 } });
      return new Response(await r.text(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "https://cms.tenshisystems.com" } });
    }
    // ---- pictures
    const cm = path.match(/^\/card\/([a-z-]+)\.jpg$/);
    if (cm && cm[1] !== "sat" && cm[1] !== "w") {
      if (!CARDS.has(cm[1])) return new Response("Not found", { status: 404 });
      const r = await fetch(RAW + "data/site/cards/" + cm[1] + ".jpg", { cf: { cacheTtl: 86400, cacheEverything: true } });
      if (!r.ok) return new Response("Not found", { status: 404 });
      return new Response(r.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*" } });
    }
    if (path === "/card/sat.jpg") {
      const lat = +url.searchParams.get("lat"), lon = +url.searchParams.get("lon"), m = Math.min(6000, Math.max(250, +url.searchParams.get("m") || 600));
      // posters ask for other sizes: w and h up to 2000 px (the default is the 1200 x 630 link preview)
      const W = Math.min(2000, Math.max(200, parseInt(url.searchParams.get("w"), 10) || 1200)), Hh = Math.min(2000, Math.max(200, parseInt(url.searchParams.get("h"), 10) || 630));
      if (!(Math.abs(lat) <= 85 && Math.abs(lon) <= 180)) return new Response("Bad point", { status: 400 });
      const dlon = m / 2 / (111320 * Math.max(.05, Math.cos(lat * Math.PI / 180))), dlat = (m / 2) * (Hh / W) / 110540;
      const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=" + [lon - dlon, lat - dlat, lon + dlon, lat + dlat].map((v) => v.toFixed(6)).join(",") +
        "&bboxSR=4326&imageSR=3857&size=" + W + "," + Hh + "&format=jpg&f=image";
      const r = await fetch(esri, { cf: { cacheTtl: 604800, cacheEverything: true } });
      if (!r.ok || !/image/.test(r.headers.get("Content-Type") || "")) return Response.redirect(origin + "/card/site.jpg", 302);
      return new Response(r.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800", "Access-Control-Allow-Origin": "*" } });
    }
    // a bracket bridge's Wikimedia Commons photo (Commons refuses some crawlers, so it comes through here); bracket bridges only
    if (path === "/card/w.jpg") {
      const pool = await siteJSON("fun/bracket.json"), b = pool[parseInt(url.searchParams.get("b"), 10)];
      if (!b || !b[2]) return Response.redirect(origin + "/card/bridge-madness.jpg", 302);
      const r = await fetch(await commons(b[2], 1280), { headers: { "User-Agent": "OnlyBridgesPreview/1.0 (+https://onlybridges.tenshisystems.com/)" }, cf: { cacheTtl: 604800, cacheEverything: true } });
      if (!r.ok || !/image/.test(r.headers.get("Content-Type") || "")) return Response.redirect(origin + "/card/bridge-madness.jpg", 302);
      return new Response(r.body, { headers: { "Content-Type": r.headers.get("Content-Type"), "Cache-Control": "public, max-age=604800", "Access-Control-Allow-Origin": "*" } });
    }
    // ---- a U.S. bridge record
    const bm = path.match(/^\/s\/b\/([A-Z]{2})-([A-Za-z0-9 ._\-]{1,24})$/) || decodeURIComponent(path).match(/^\/s\/b\/([A-Z]{2})-([A-Za-z0-9 ._\-]{1,24})$/);
    if (bm) {
      const st = bm[1], sn = bm[2], target = SITE + "bridge.html?id=" + encodeURIComponent(st + "-" + sn);
      if (!STATES[st]) return Response.redirect(SITE + "map.html", 302);
      let h = 0; for (let i = 0; i < sn.length; i++) h = (h * 31 + sn.charCodeAt(i)) % 8;
      const d = await siteJSON("nbi/s/" + st + "/" + h + ".json"), r = d.rows.find((x) => x[0] === sn);
      if (!r) return Response.redirect(target, 302);
      let low = -1; for (let i = 21; i <= 24; i++) if (/^\d$/.test(r[i])) low = low < 0 ? +r[i] : Math.min(low, +r[i]);
      const name = (r[13] || "Bridge") + (r[14] ? " over " + r[14] : ""), county = d.counties[r[12]] || "", place = (county ? county + ", " : "") + STATES[st];
      const kind = KIND(r[6]), bits = [];
      bits.push((r[3] ? "A " + r[3] + " " : "A ") + (kind ? kind + " " : "") + "bridge in " + place + ".");
      if (COND[r[11]]) bits.push("Rated " + COND[r[11]] + (low >= 0 ? " (lowest rating " + low + " of 9)" : "") + " at its " + (r[19] ? r[19] + " " : "") + "inspection.");
      if (r[16]) bits.push(fmt(r[16]) + " vehicles a day.");
      bits.push("See its record, photos and 30-year condition chart on Only Bridges.");
      return page(origin, self, target, name + " · " + place, bits.join(" "), r[1] ? sat(origin, r[1], r[2], (r[7] || 200) * 1.6) : origin + "/card/site.jpg", "Satellite view of " + name);
    }
    // ---- an OpenStreetMap bridge record
    const om = path.match(/^\/s\/o\/([A-Z]{2})\/([wrn]\d{1,12})$/);
    if (om) {
      const target = SITE + "osm-bridge.html?id=" + om[2] + "&c=" + om[1];
      const d = await siteJSON("osm/" + om[1] + ".json"), r = d.rows.find((x) => x[0] === om[2]);
      if (!r) return Response.redirect(target, 302);
      const kind = OSMT[r[5]] || "", desc = (r[4] ? "Built in " + r[4] + ". " : "") + "A " + (kind ? kind + " " : "") + "bridge in " + d.country + (r[6] ? ", about " + fmt(Math.round(r[6])) + " m long" : "") +
        ". See it on the map with the bridges around it on Only Bridges.";
      return page(origin, self, target, r[1] + " · " + d.country, desc, sat(origin, r[2], r[3], (r[6] || 200) * 1.6), "Satellite view of " + r[1]);
    }
    // ---- a Bridgle score
    if (path === "/s/bridgle") {
      const n = Math.max(1, Math.min(99999, parseInt(url.searchParams.get("n"), 10) || 1)), g = url.searchParams.get("g") === "X" ? "X" : Math.max(1, Math.min(6, parseInt(url.searchParams.get("g"), 10) || 6));
      const grid = g === "X" ? "🟥🟥🟥🟥🟥🟥" : "🟥".repeat(g - 1) + "🟩";
      return page(origin, self, SITE + "bridgle.html", "Bridgle #" + n + ": " + g + "/6 " + grid, g === "X" ? "Today's bridge won. Can you name it from a zoomed-in photo in six tries?" : "Solved in " + g + " of 6. Can you name today's famous bridge from a zoomed-in photo?",
        origin + "/card/bridgle.jpg", "Bridgle, the daily guess-the-bridge game");
    }
    // ---- a Bridge Madness pick
    if (path === "/s/madness") {
      const pool = await siteJSON("fun/bracket.json"), b = parseInt(url.searchParams.get("b"), 10), o = parseInt(url.searchParams.get("o"), 10);
      const B = pool[b], O = pool[o];
      if (!B) return Response.redirect(SITE + "bridge-madness.html", 302);
      return page(origin, self, SITE + "bridge-madness.html", "I'm backing " + B[0] + (O ? " over " + O[0] : "") + " in Bridge Madness",
        "64 of the world's best-known bridges, one champion. " + B[0] + " (" + B[3] + (B[4] ? ", " + (B[4] < 0 ? -B[4] + " BC" : B[4]) : "") + ") needs your vote.",
        B[2] ? origin + "/card/w.jpg?b=" + b : origin + "/card/bridge-madness.jpg", B[0]);
    }
  } catch (e) {
    return Response.redirect(SITE, 302);
  }
  return null;
}
