/* ===================== ONLY BRIDGES (styles: cms/bridges.css at the end of style.css) =====================
   Three blocks, found by class (the CMS strips data- attributes from custom HTML):
     .ob-map     the map of every bridge in the National Bridge Inventory: state bubbles from far away, every bridge
                 once you zoom in, historic bridges highlighted; filters by state, era, type and historic status
     .ob-dir     the directory: the featured bridges, or every bridge in a state, searchable and filterable
     .ob-record  one NBI bridge's record page (bridge.html?id=<ST>-<structure number>)
   Data (template files, rebuilt by tools/nbi.py and tools/build_records.py): nbi/summary.json, nbi/hist.json,
   nbi/featured.json, nbi/haer.json, nbi/<ST>.json. Leaflet is vendored in vendor/. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function root() { var sj = [].filter.call(document.scripts, function (s) { return /site\.js(\?|$)/.test(s.src); })[0]; return sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  var cache = {};
  function getJSON(p) { return cache[p] || (cache[p] = fetch(root() + p).then(function (r) { if (!r.ok) throw new Error(p + " " + r.status); return r.json(); })); }
  function leaflet(cb) {
    if (window.L && window.L.map) return cb(window.L);
    if (!$("link[href*='vendor/leaflet.css']")) { var c = document.createElement("link"); c.rel = "stylesheet"; c.href = root() + "vendor/leaflet.css"; document.head.appendChild(c); }
    var s = document.createElement("script"); s.src = root() + "vendor/leaflet.js"; s.onload = function () { cb(window.L); }; document.head.appendChild(s);
  }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }

  // ------------------------------------------------------------------ the NBI's codes
  var STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
    DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas",
    KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
    MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
    NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
    SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
    WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico", VI: "U.S. Virgin Islands" };
  var BYNAME = {}; Object.keys(STATES).forEach(function (k) { BYNAME[STATES[k]] = k; });
  var MAT = { 1: "Concrete", 2: "Concrete (continuous)", 3: "Steel", 4: "Steel (continuous)", 5: "Prestressed concrete", 6: "Prestressed concrete (continuous)",
    7: "Wood or timber", 8: "Masonry", 9: "Aluminum, wrought iron or cast iron", 0: "Other" };
  var MATG = { 1: "Concrete", 2: "Concrete", 3: "Steel", 4: "Steel", 5: "Prestressed concrete", 6: "Prestressed concrete", 7: "Wood", 8: "Masonry", 9: "Iron or aluminum", 0: "Other" };
  var TYPE = { 1: "Slab", 2: "Stringer or multi-beam / girder", 3: "Girder and floorbeam system", 4: "Tee beam", 5: "Box beam or girders (multiple)",
    6: "Box beam or girders (single or spread)", 7: "Frame", 8: "Orthotropic", 9: "Deck truss", 10: "Through truss", 11: "Deck arch", 12: "Through arch",
    13: "Suspension", 14: "Stayed girder (cable-stayed)", 15: "Movable: vertical lift", 16: "Movable: bascule", 17: "Movable: swing", 18: "Tunnel",
    19: "Culvert", 20: "Mixed types", 21: "Segmental box girder", 22: "Channel beam", 0: "Other" };
  function tg(t) { return t === 9 || t === 10 ? "Truss" : t === 11 || t === 12 ? "Arch" : t === 13 ? "Suspension" : t === 14 ? "Cable-stayed" :
    t >= 15 && t <= 17 ? "Movable" : t === 19 ? "Culvert" : (t === 0 || t === 18 || t === 20) ? "Other" : "Beam or girder"; }
  var TGKEY = { truss: "Truss", arch: "Arch", suspension: "Suspension", stayed: "Cable-stayed", movable: "Movable", culvert: "Culvert", beam: "Beam or girder", other: "Other" };
  var TYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"];
  var ERAS = [["a", "Before 1900"], ["b", "1900–1929"], ["c", "1930–1959"], ["d", "1960–1989"], ["e", "1990 and later"], ["u", "Year unknown"]];
  function era(y) { return !y ? "u" : y < 1900 ? "a" : y < 1930 ? "b" : y < 1960 ? "c" : y < 1990 ? "d" : "e"; }
  var HIST = { 1: "Listed on the National Register", 2: "Eligible for the National Register", 3: "Possibly eligible for the National Register",
    4: "Historic significance not yet determined", 5: "Not eligible for the National Register", 0: "Not recorded" };
  var FEAT_HIST = ["National Historic Landmark", "Listed on the National Register", "Eligible for the National Register", "Possibly eligible", "Not listed"];
  var COND = { G: "Good", F: "Fair", P: "Poor" };
  var RATING = { 9: "Excellent", 8: "Very good", 7: "Good", 6: "Satisfactory", 5: "Fair", 4: "Poor", 3: "Serious", 2: "Critical", 1: "Imminent failure", 0: "Failed", N: "Not applicable" };
  var OWNER = { "01": "State highway agency", "02": "County highway agency", "03": "Town or township highway agency", "04": "City or municipal highway agency",
    "11": "State park, forest or reservation agency", "12": "Local park, forest or reservation agency", "21": "Other state agency", "25": "Other local agency",
    "26": "Private (other than railroad)", "27": "Railroad", "31": "State toll authority", "32": "Local toll authority", "60": "Other federal agency",
    "61": "Indian tribal government", "62": "Bureau of Indian Affairs", "63": "Bureau of Fish and Wildlife", "64": "U.S. Forest Service", "66": "National Park Service",
    "67": "Tennessee Valley Authority", "68": "Bureau of Land Management", "69": "Bureau of Reclamation", "70": "Corps of Engineers (civil)",
    "71": "Corps of Engineers (military)", "72": "Air Force", "73": "Navy or Marines", "74": "Army", "75": "NASA", "76": "Metropolitan Washington Airports Service", "80": "Unknown" };
  // the row layout of nbi/<ST>.json (tools/nbi.py COLS)
  var C = { id: 0, lat: 1, lon: 2, year: 3, rebuilt: 4, mat: 5, type: 6, len: 7, span: 8, spans: 9, hist: 10, cond: 11, county: 12, carries: 13, crosses: 14,
    loc: 15, adt: 16, owner: 17, lanes: 18, insp: 19, toll: 20, deck: 21, sup: 22, sub: 23, culv: 24 };
  function low(r) { var m = -1; for (var i = C.deck; i <= C.culv; i++) if (/^\d$/.test(r[i])) m = m < 0 ? +r[i] : Math.min(m, +r[i]); return m; }
  function rname(r) { return (r[C.carries] || "Bridge") + (r[C.crosses] ? " over " + r[C.crosses] : ""); }
  function meters(m) { return m ? fmt(Math.round(m * 10) / 10) + " m (" + fmt(Math.round(m * 3.28084)) + " ft)" : ""; }
  function recUrl(st, id) { return "bridge.html?id=" + encodeURIComponent(st + "-" + id); }
  var HCOL = { 1: "#C2552B", 2: "#E07B39", 3: "#E8B04A", feat: "#D9A21B", nhl: "#7A1E0E", other: "#2E6F95" };
  function hcol(h) { return HCOL[h] || HCOL.other; }

  // ------------------------------------------------------------------ shared with world.js (window.OBX): condition, photos, blueprints
  // the condition badge every result leads with: NBI overall condition (good / fair / poor) and the lowest component rating
  function gradeHtml(c, low, big) {
    low = low == null ? -1 : +low;
    if (!COND[c] && low < 0) return '<span class="ob-grade ob-grade-x' + (big ? " ob-grade-big" : "") + '" title="No public inspection rating on file"><b>Not rated</b><small>' + (big ? "No public inspection rating on file" : "No rating on file") + "</small></span>";
    var cc = COND[c] ? c : low >= 7 ? "G" : low >= 5 ? "F" : "P";
    return '<span class="ob-grade ob-grade-' + cc + (big ? " ob-grade-big" : "") + '" title="Overall condition: ' + COND[cc] + (low >= 0 ? ". Lowest component rating " + low + " of 9 (" + RATING[low] + ")" : "") + '"><b>' + COND[cc] + "</b>" +
      (low >= 0 ? "<small>" + low + "/9 · " + esc(RATING[low]) + "</small>" : "<small>NBI condition</small>") + "</span>";
  }
  function fileThumb(f, w) { return "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(String(f).replace(/ /g, "_")) + "?width=" + (w || 320); }
  var links = function () { return getJSON("nbi/links.json"); };
  var blueprints = function () { return getJSON("nbi/blueprints.json"); };

  // the viewer: one picture at a time, arrows and Esc, with its credit
  var LB;
  function lightbox(items, i) {
    if (!LB) {
      LB = el("div", { class: "ob-lb", role: "dialog", "aria-modal": "true", "aria-label": "Picture viewer", hidden: "" },
        '<button type="button" class="ob-lb-x" aria-label="Close">×</button><button type="button" class="ob-lb-p" aria-label="Previous picture">‹</button>' +
        '<figure><img alt=""><figcaption></figcaption></figure><button type="button" class="ob-lb-n" aria-label="Next picture">›</button>');
      document.body.appendChild(LB);
      LB.addEventListener("click", function (e) {
        if (e.target === LB || e.target.closest(".ob-lb-x")) close();
        else if (e.target.closest(".ob-lb-p")) show(LB._i - 1); else if (e.target.closest(".ob-lb-n")) show(LB._i + 1);
      });
      document.addEventListener("keydown", function (e) { if (LB.hidden) return; if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") show(LB._i - 1); else if (e.key === "ArrowRight") show(LB._i + 1); });
    }
    function close() { LB.hidden = true; document.body.style.overflow = ""; if (LB._from) LB._from.focus(); }
    function show(k) {
      var n = LB._items.length; LB._i = (k + n) % n; var it = LB._items[LB._i];
      var img = $("img", LB); img.src = it.big; img.alt = it.alt || "";
      $("figcaption", LB).innerHTML = (it.cap || "") + ' <span class="ob-lb-k">' + (LB._i + 1) + " / " + n + "</span>";
      $(".ob-lb-p", LB).hidden = $(".ob-lb-n", LB).hidden = n < 2;
    }
    LB._items = items; LB._from = document.activeElement; LB.hidden = false; document.body.style.overflow = "hidden"; show(i); $(".ob-lb-x", LB).focus();
  }
  function strip(host, items) {
    host.innerHTML = items.map(function (it, i) { return '<button type="button" class="ob-gal-i" data-i="' + i + '" aria-label="' + esc(it.alt || "Open picture " + (i + 1)) + '"><img src="' + esc(it.thumb) + '" alt="" loading="lazy"></button>'; }).join("");
    host.addEventListener("click", function (e) { var b = e.target.closest(".ob-gal-i"); if (b) lightbox(items, +b.getAttribute("data-i")); });
  }

  // photos from Wikimedia Commons: pictures that depict the bridge (Wikidata id), then pictures taken within a few hundred metres of it
  function commonsPhotos(o) {
    var api = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=480&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&";
    var asks = [];
    if (o.q) asks.push(fetch(api + "generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=" + encodeURIComponent("haswbstatement:P180=" + o.q)).then(function (r) { return r.json(); }));
    if (o.file) asks.push(fetch(api + "titles=" + encodeURIComponent("File:" + o.file)).then(function (r) { return r.json(); }));
    if (o.lat) asks.push(fetch(api + "generator=geosearch&ggsnamespace=6&ggslimit=50&ggsradius=" + (o.radius || 250) + "&ggscoord=" + o.lat + "|" + o.lon).then(function (r) { return r.json(); }));
    var near = new RegExp("bridge|brücke|pont|puente|ponte|brug|most|viaduct|viaduc|trestle|span|truss|arch|river|creek|" + (o.words || []).map(function (w) { return w.replace(/[^\w]/g, ""); }).filter(function (w) { return w.length > 3; }).join("|"), "i");
    return Promise.all(asks.map(function (p) { return p.catch(function () { return {}; }); })).then(function (res) {
      var seen = {}, out = [];
      res.forEach(function (j, k) {
        var geo = o.lat && k === res.length - 1, pages = (j.query && j.query.pages) || {};
        Object.keys(pages).map(function (id) { return pages[id]; }).sort(function (a, b) { return (a.index || 0) - (b.index || 0); }).forEach(function (p) {
          var ii = (p.imageinfo || [])[0]; if (!ii || !ii.thumburl || seen[p.title] || !/^image\/(jpeg|png|webp|gif|tiff)/.test(ii.mime)) return;
          if (geo && !near.test(p.title)) return;   // nearby pictures only if they look like the bridge
          seen[p.title] = 1;
          var em = ii.extmetadata || {}, who = (em.Artist ? em.Artist.value : "").replace(/<[^>]+>/g, "").trim(), lic = em.LicenseShortName ? em.LicenseShortName.value : "";
          var name = p.title.replace(/^File:/, "");
          var main = o.file && name.replace(/_/g, " ") === String(o.file).replace(/_/g, " ");
          out.push({ rank: main ? 0 : near.test(name) ? 1 : 2, thumb: ii.thumburl, big: fileThumb(name, 1600), alt: name.replace(/\.[a-z]+$/i, "").replace(/_/g, " "),
            cap: '<a href="' + esc(ii.descriptionurl) + '">' + esc(name) + "</a>" + (who ? " · " + esc(who.slice(0, 120)) : "") + (lic ? " · " + esc(lic) : "") + " · Wikimedia Commons" });
        });
      });
      // the bridge's own photo first, then pictures named for a bridge or this one, then the rest (order kept within each)
      return out.map(function (x, i) { x.i = i; return x; }).sort(function (a, b) { return a.rank - b.rank || a.i - b.i; });
    });
  }

  // the HABS/HAER survey sheets (measured drawings, "the blueprints") and photographs at the Library of Congress
  function sheetItems(b) {
    var out = [];
    for (var k = 1; k <= Math.min(b[3], 120); k++) {
      var n = ("0000" + k).slice(-5);
      out.push({ thumb: b[4] + n + "_150px.jpg", big: b[4] + n + "v.jpg", alt: "Sheet " + k + " of " + b[3] + ", " + b[2],
        cap: '<a href="https://www.loc.gov/resource/hhh.' + esc(b[0]) + '.sheet/?sp=' + k + '">Sheet ' + k + " of " + b[3] + "</a> · " + esc(b[2]) + " · Historic American Engineering Record, Library of Congress (public domain)" });
    }
    return out;
  }
  // fill a box with a bridge's photo gallery. o: {nbi: "ST-id", q: "Q…", lat, lon, file, words}
  function media(host, o) {
    host.innerHTML = '<h2 id="photos">Photo gallery</h2><div class="ob-gal ob-gal-ph"><p class="ob-small">Gathering photographs…</p></div>';
    commonsPhotos(o).then(function (items) {
      var g = $(".ob-gal-ph", host);
      if (!items.length) { g.outerHTML = '<p class="ob-small">No free photographs of this bridge are on Wikimedia Commons yet. <a href="https://commons.wikimedia.org/wiki/Special:UploadWizard">Add yours</a>.</p>'; return; }
      strip(g, items.slice(0, 60));
      g.insertAdjacentHTML("afterend", '<p class="ob-small">' + Math.min(items.length, 60) + " photograph" + (items.length > 1 ? "s" : "") + " from Wikimedia Commons; the author and licence are under each one.</p>");
    });
  }
  // ------------------------------------------------------------------ around a bridge: the nearest bridges and the ones like it
  // o: { lat, lon, type: "Truss"…, st: "PA" (the NBI state file) or "", iso: "FR" (the world country file) or "", nbi: "ST-id", q: "Q…", name }
  // U.S. bridges come from both the NBI (every highway bridge) and Wikidata (railway, foot and famous ones); a Wikidata bridge
  // within 80 m of an NBI one stands in for it, since it has the better name and its own page.
  var WR = { q: 0, name: 1, lat: 2, lon: 3, year: 4, type: 5, h: 7, crosses: 9, place: 10, img: 11 };
  function kindOf(s) { s = String(s || "").replace(/\s+bridge$/i, "").trim(); return TYPES.indexOf(s) >= 0 ? s : /girder|beam|slab|stringer|tee|box/i.test(s) ? "Beam or girder" : /cable/i.test(s) ? "Cable-stayed" : /bascule|lift|swing|movable/i.test(s) ? "Movable" : TYPES.filter(function (t) { return s.toLowerCase().indexOf(t.toLowerCase()) >= 0; })[0] || "Other"; }
  function compass(lat1, lon1, lat2, lon2) {
    var y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180), x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) - Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
    return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) / 45) % 8];
  }
  function km(lat1, lon1, lat2, lon2) { var dy = lat2 - lat1, dx = (lon2 - lon1) * Math.cos(lat1 * Math.PI / 180); return Math.sqrt(dx * dx + dy * dy) * 111.2; }
  // the inventory in small pieces (tools/cms-split.js): eight shards per state for one record, one-degree tiles for "near"
  function shard(sn) { var h = 0; for (var i = 0; i < sn.length; i++) h = (h * 31 + sn.charCodeAt(i)) % 8; return h; }
  function nbiRecord(st, sn) {
    return getJSON("nbi/s/" + st + "/" + shard(sn) + ".json").catch(function () { return getJSON("nbi/" + st + ".json"); });
  }
  // every inventory bridge within about r km of a point: [{st, id, lat, lon, year, type, cond, low, name, county}]
  function nbiNear(lat, lon, r) {
    r = r || 40;
    var dl = r / 111.2, dn = r / (111.2 * Math.max(.2, Math.cos(lat * Math.PI / 180))), keys = [];
    for (var a = Math.floor(lat - dl); a <= Math.floor(lat + dl); a++) for (var b = Math.floor(lon - dn); b <= Math.floor(lon + dn); b++) keys.push(a + "_" + b);
    return getJSON("nbi/t/index.json").then(function (ix) {
      return Promise.all(keys.filter(function (k) { return ix[k]; }).map(function (k) { return getJSON("nbi/t/" + k + ".json").catch(function () { return { rows: [] }; }); }));
    }).then(function (ts) {
      var out = [];
      ts.forEach(function (t) { t.rows.forEach(function (x) {
        out.push({ st: x[0], id: x[1], lat: x[2], lon: x[3], year: x[4], type: x[5], cond: x[6], low: x[7], name: (x[8] || "Bridge") + (x[9] ? " over " + x[9] : ""), county: x[10] });
      }); });
      return out;
    });
  }
  function around(host, o) {
    if (!host || o.lat == null || o.lon == null) return;
    host.innerHTML = '<h2 id="nearest">Nearest bridges</h2><p class="ob-small">Finding the bridges around it…</p>';
    var asks = [o.st ? nbiNear(o.lat, o.lon, o.r || 40) : Promise.resolve(null), o.iso ? getJSON("world/" + o.iso + ".json").catch(function () { return null; }) : Promise.resolve(null),
      o.iso ? getJSON("world/pages.json").catch(function () { return {}; }) : Promise.resolve({}),
      o.iso ? getJSON("osm/" + o.iso + ".json").catch(function () { return null; }) : Promise.resolve(null)];
    Promise.all(asks).then(function (a) {
      var N = a[0], Wd = a[1], PG = a[2] || {}, OSM = a[3], all = [], wd = [];
      if (Wd) Wd.rows.forEach(function (r) {
        if (r[WR.q] === o.q || r[WR.lat] == null) return;
        wd.push({ name: r[WR.name], lat: r[WR.lat], lon: r[WR.lon], year: r[WR.year], type: TYPES[r[WR.type]] || "Other", href: PG[r[WR.q]] || "world-bridge.html?q=" + r[WR.q] + "&c=" + encodeURIComponent(Wd.iso),
          sub: (r[WR.crosses] ? "over " + String(r[WR.crosses]).split("|")[0] : String(r[WR.place] || "").split("|")[0]), page: !!PG[r[WR.q]], img: !!r[WR.img], h: r[WR.h] });
      });
      // OpenStreetMap's named bridges (tools/osm_bridges.py), [id, name, lat, lon, year, type, length, carries, …]; the catalogue already left out the ones it has
      var osm = [];
      if (OSM) OSM.rows.forEach(function (r) {
        if (r[0] === o.osm) return;
        osm.push({ name: r[1], lat: r[2], lon: r[3], year: r[4], type: TYPES[r[5]] || "Other", href: "osm-bridge.html?id=" + r[0] + "&c=" + encodeURIComponent(OSM.iso),
          sub: { road: "road bridge", rail: "railway bridge", foot: "footbridge", water: "aqueduct" }[r[7]] || "", osm: true });
      });
      all = all.concat(wd);
      if (N) {
        // a grid of the Wikidata bridges, to drop the NBI records they stand in for
        var cell = {}; wd.forEach(function (b) { var k = Math.round(b.lat * 100) + ":" + Math.round(b.lon * 100); (cell[k] = cell[k] || []).push(b); });
        N.forEach(function (r) {
          if (r.st + "-" + r.id === o.nbi) return;
          var ci = Math.round(r.lat * 100), cj = Math.round(r.lon * 100), dup = false;
          for (var i = -1; i <= 1 && !dup; i++) for (var j = -1; j <= 1 && !dup; j++) (cell[(ci + i) + ":" + (cj + j)] || []).forEach(function (b) { if (km(b.lat, b.lon, r.lat, r.lon) < 0.08) dup = true; });
          if (dup) return;
          all.push({ name: r.name, lat: r.lat, lon: r.lon, year: r.year, type: tg(r.type), href: recUrl(r.st, r.id), sub: (r.county || "") + (r.st !== o.st && STATES[r.st] ? ", " + STATES[r.st] : ""), cond: r.cond, low: r.low, nbi: true });
        });
      }
      // an OpenStreetMap bridge steps aside for a catalogue or inventory bridge within 80 m (that one has the record and the rating)
      if (osm.length) {
        var g2 = {}; all.forEach(function (b) { var k = Math.round(b.lat * 100) + ":" + Math.round(b.lon * 100); (g2[k] = g2[k] || []).push(b); });
        osm.forEach(function (b) {
          var ci = Math.round(b.lat * 100), cj = Math.round(b.lon * 100);
          for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if ((g2[(ci + i) + ":" + (cj + j)] || []).some(function (x) { return km(x.lat, x.lon, b.lat, b.lon) < 0.08; })) return;
          all.push(b);
        });
      }
      all.forEach(function (b) { b.d = km(o.lat, o.lon, b.lat, b.lon); });
      all = all.filter(function (b) { return b.d > 0.01 || b.name !== o.name; }).sort(function (x, y) { return x.d - y.d; });
      var kind = kindOf(o.type), like = all.filter(function (b) { return b.type === kind; });
      var where = o.where || (o.st && STATES[o.st] ? "the area" : (Wd && Wd.country) || "the area");
      function li(b) {
        // within 50 m it is the same crossing (often this bridge's own Wikidata page, or its twin span)
        return '<li><span class="ob-ar-d">' + (b.d < 0.05 ? "<b>Same spot</b>" : "<b>" + (b.d < 1 ? Math.round(b.d * 1000) + " m" : b.d.toFixed(b.d < 10 ? 1 : 0) + " km") + "</b> " + compass(o.lat, o.lon, b.lat, b.lon)) + "</span>" +
          (b.nbi ? gradeHtml(b.cond, b.low) : "") + '<span class="ob-ar-t"><a href="' + esc(b.href) + '">' + esc(b.name) + "</a>" + (b.page ? ' <em class="ob-tag ob-tag-page">★ Own page</em>' : "") + (b.osm ? ' <em class="ob-tag ob-tag-osm">OSM</em>' : "") +
          "<small>" + esc([b.year || "", b.type === "Other" ? "" : b.type, b.sub].filter(Boolean).join(" · ")) + "</small></span></li>";
      }
      function list(cls, items, empty) {
        if (!items.length) return '<p class="ob-small">' + empty + "</p>";
        return '<ol class="ob-around-list ' + cls + '">' + items.slice(0, 12).map(li).join("") + "</ol>" +
          (items.length > 12 ? '<button type="button" class="ob-more" data-list="' + cls + '">Show more (' + fmt(Math.min(items.length, 60) - 12) + ")</button>" : "");
      }
      var osmNote = OSM ? '<p class="ob-small">Bridges marked OSM: data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL.</p>' : "";
      host.innerHTML = '<div class="ob-around-cols"><div><h2 id="nearest">' + esc(o.title || "Nearest bridges") + '</h2><p class="ob-small">The closest of ' + fmt(all.length) + " bridges in " + esc(where) + ", with the distance and direction from " + esc(o.from || "this one") + ".</p>" +
        list("ob-ar-near", all, "No other bridges with a location in " + esc(where) + ".") + "</div>" +
        (o.noLike ? "" : '<div><h2 id="like">' + (kind === "Other" ? "Bridges like this one" : "More " + esc(kind.toLowerCase()) + (kind === "Culvert" ? "s" : " bridges")) + "</h2>" +
        '<p class="ob-small">The nearest ' + fmt(like.length) + " " + (kind === "Other" ? "bridges of the same kind" : esc(kind.toLowerCase()) + (kind === "Culvert" ? "s" : " bridges")) + " in " + esc(where) + ".</p>" +
        list("ob-ar-like", like, "No other bridges of this type in " + esc(where) + ".") + "</div>") + "</div>" + osmNote;
      if (o.done) o.done(all);
      host.addEventListener("click", function (e) {
        var bt = e.target.closest(".ob-more"); if (!bt) return;
        var items = bt.getAttribute("data-list") === "ob-ar-near" ? all : like, ol = bt.previousElementSibling, n = ol.children.length;
        ol.insertAdjacentHTML("beforeend", items.slice(n, Math.min(n + 12, 60)).map(li).join(""));
        var left = Math.min(items.length, 60) - ol.children.length; if (left > 0) bt.textContent = "Show more (" + left + ")"; else bt.remove();
      });
    }).catch(function () { host.innerHTML = '<p class="ob-small">The bridges around it could not be loaded.</p>'; });
  }
  // ------------------------------------------------------------------ live at the bridge: weather and wind, the river, webcams
  // Read by the visitor's browser from free, keyless services: Open-Meteo (weather; river flow modelled by GloFAS),
  // USGS Water Services (U.S. river gauges) and the cameras' own servers (live/webcams.json, tools/webcams.py).
  // o: { lat, lon, us: true for U.S. bridges, keys: ["ST-id", "Q…", "osm:w123"] }
  var WX = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow",
    75: "Heavy snow", 77: "Snow grains", 80: "Rain showers", 81: "Rain showers", 82: "Violent rain showers", 85: "Snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail" };
  // the webcam list, refreshed every week by .github/workflows/webcams.yml: GitHub's copy first, the site's own copy if that fails
  var camsP = null;
  function webcams() {
    return camsP || (camsP = fetch("https://raw.githubusercontent.com/jcali0351/onlybridges/main/data/site/live/webcams.json").then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return getJSON("live/webcams.json"); }));
  }
  function live(host, o) {
    if (!host || o.lat == null) return;
    host.innerHTML = '<h2 id="live">Live at the bridge</h2><div class="ob-live-row"><div class="ob-live-card ob-live-wx"><p class="ob-small">Checking the weather…</p></div>' +
      '<div class="ob-live-card ob-live-river"><p class="ob-small">Looking for the river…</p></div></div><div class="ob-cams"></div>';
    var wx = $(".ob-live-wx", host), rv = $(".ob-live-river", host);
    fetch("https://api.open-meteo.com/v1/forecast?latitude=" + o.lat + "&longitude=" + o.lon + "&current=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code,is_day&wind_speed_unit=kmh&timezone=auto")
      .then(function (r) { return r.json(); }).then(function (j) {
        var c = j.current, f = function (t) { return Math.round(t * 9 / 5 + 32); }, mph = function (k) { return Math.round(k * 0.621371); };
        var dir = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((c.wind_direction_10m % 360) / 45)) % 8], gust = c.wind_gusts_10m;
        wx.innerHTML = '<span class="ob-live-k">Weather now</span><b class="ob-live-big">' + Math.round(c.temperature_2m) + " °C <small>" + f(c.temperature_2m) + " °F</small></b>" +
          "<span>" + esc(WX[c.weather_code] || "") + (c.is_day ? "" : " · night") + "</span>" +
          '<span class="ob-live-wind' + (gust >= 75 ? " ob-live-warn" : "") + '"><b>Wind</b> ' + Math.round(c.wind_speed_10m) + " km/h (" + mph(c.wind_speed_10m) + " mph) from the " + dir +
          ", gusts " + Math.round(gust) + " km/h (" + mph(gust) + " mph)" + (gust >= 75 ? ". Strong enough that some bridges close to high-sided vehicles." : "") + "</span>" +
          '<small class="ob-live-src">Open-Meteo, ' + esc((c.time || "").replace("T", " ")) + " local time</small>";
      }).catch(function () { wx.innerHTML = '<p class="ob-small">The weather could not be loaded.</p>'; });
    function modelled() {
      return fetch("https://flood-api.open-meteo.com/v1/flood?latitude=" + o.lat + "&longitude=" + o.lon + "&daily=river_discharge&past_days=7&forecast_days=1").then(function (r) { return r.json(); }).then(function (j) {
        var v = (j.daily && j.daily.river_discharge || []).filter(function (x) { return x != null; });
        if (!v.length || v[v.length - 1] < 1) { rv.innerHTML = '<span class="ob-live-k">River</span><p class="ob-small">No river large enough to model runs under this spot.</p>'; return; }
        var now = v[v.length - 1], avg = v.slice(0, -1).reduce(function (s, x) { return s + x; }, 0) / Math.max(1, v.length - 1), ratio = avg ? now / avg : 1;
        rv.innerHTML = '<span class="ob-live-k">River flow (modelled)</span><b class="ob-live-big">' + fmt(Math.round(now)) + " m³/s</b><span>" +
          (ratio > 1.5 ? "Running high: " + Math.round(ratio * 100) + "% of the past week's average" : ratio < 0.67 ? "Running low: " + Math.round(ratio * 100) + "% of the past week's average" : "Close to the past week's average (" + fmt(Math.round(avg)) + " m³/s)") +
          '</span><small class="ob-live-src">Open-Meteo flood model (GloFAS), daily, for the river nearest this point</small>';
      });
    }
    if (o.us) {
      var d = 0.08, bb = [(o.lon - d).toFixed(4), (o.lat - d).toFixed(4), (o.lon + d).toFixed(4), (o.lat + d).toFixed(4)].join(",");
      fetch("https://waterservices.usgs.gov/nwis/iv/?format=json&siteStatus=active&parameterCd=00060,00065&bBox=" + bb).then(function (r) { return r.json(); }).then(function (j) {
        var sites = {};
        (j.value && j.value.timeSeries || []).forEach(function (t) {
          var s = t.sourceInfo, id = s.siteCode[0].value, gl = s.geoLocation.geogLocation, v = (t.values[0].value || []).slice(-1)[0];
          if (!v || +v.value < -9000) return;
          var x = sites[id] = sites[id] || { name: s.siteName, lat: gl.latitude, lon: gl.longitude, id: id };
          if (t.variable.variableCode[0].value === "00060") x.q = +v.value; else x.h = +v.value;
          x.t = v.dateTime;
        });
        var best = Object.keys(sites).map(function (k) { var s = sites[k]; s.d = km(o.lat, o.lon, s.lat, s.lon); return s; }).sort(function (a, b) { return a.d - b.d; })[0];
        if (!best) return modelled();
        rv.innerHTML = '<span class="ob-live-k">River gauge</span><b class="ob-live-big">' + (best.h != null ? best.h.toFixed(2) + " ft" : fmt(Math.round(best.q)) + " ft³/s") + "</b>" +
          "<span>" + (best.h != null && best.q != null ? "Flow " + fmt(Math.round(best.q)) + " ft³/s (" + fmt(Math.round(best.q * 0.0283168)) + " m³/s) · " : "") +
          '<a href="https://waterdata.usgs.gov/monitoring-location/' + esc(best.id) + '/">' + esc(best.name.toLowerCase().replace(/\b\w/g, function (m) { return m.toUpperCase(); })) + "</a>, " + (best.d < 1 ? Math.round(best.d * 1000) + " m" : best.d.toFixed(1) + " km") + " away</span>" +
          '<small class="ob-live-src">USGS, ' + esc((best.t || "").replace("T", " ").slice(0, 16)) + "</small>";
      }).catch(modelled);
    } else modelled().catch(function () { rv.innerHTML = '<p class="ob-small">The river could not be loaded.</p>'; });
    // webcams
    webcams().then(function (WC) {
      var idx = [];
      (o.keys || []).forEach(function (k) { (k && WC.by[k] || []).forEach(function (i) { if (idx.indexOf(i) < 0) idx.push(i); }); });
      var box = $(".ob-cams", host);
      if (!idx.length) { box.innerHTML = '<p class="ob-small">No public webcam watches this bridge. <a href="webcams.html">See the bridges that have one</a>.</p>'; return; }
      box.innerHTML = '<h3>Webcams</h3><div class="ob-cam-grid">' + idx.slice(0, 12).map(camHtml).join("") + "</div>" +
        '<p class="ob-small">Live pictures from the cameras\' own servers, refreshed every minute. ' + (idx.length > 12 ? fmt(idx.length) + " cameras in all; the first 12 are shown. " : "") + '<a href="webcams.html">All bridge webcams</a>.</p>';
      tick(box);
      function camHtml(i) { return cam(WC.cams[i]); }
    }).catch(function () { $(".ob-cams", host).innerHTML = ""; });
  }
  // one camera: a refreshing picture, or a link for webcams that live on their own pages
  function cam(c) {
    if (c[5]) return '<figure class="ob-cam"><a href="' + esc(c[5]) + '"><img data-src="' + esc(c[5]) + '" src="' + esc(c[5]) + '" alt="' + esc(c[2] || "Webcam") + '" loading="lazy"></a><figcaption>' + esc(c[2]) + " <span>" + esc(c[1]) + "</span></figcaption></figure>";
    return '<a class="ob-cam ob-cam-link" href="' + esc(c[6]) + '"><b>Watch the webcam →</b><span>' + esc(c[1] === "Wikidata" ? "The bridge's own webcam page" : "Webcam listed on OpenStreetMap") + "</span></a>";
  }
  function tick(box) {
    setInterval(function () {
      if (document.hidden) return;
      [].forEach.call(box.querySelectorAll("img[data-src]"), function (im) { var u = im.getAttribute("data-src"); im.src = u + (u.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now(); });
    }, 60000);
  }
  // the Webcams page (.ob-camdir): every camera tied to a bridge, 24 at a time
  function initCamDir(box) {
    box.innerHTML = '<p class="ob-small">Loading the webcams…</p>';
    webcams().then(function (WC) {
      var all = WC.cams.map(function (c, i) { return { c: c, i: i, b: WC.bridges[i] || ["", ""] }; }).filter(function (x) { return x.c[5] || x.c[6]; });
      var f = el("form", { class: "ob-filters", role: "search" }, '<label class="ob-q"><span>Search</span><input type="search" name="q" placeholder="Bridge, road or place"></label>' +
        '<label><span>Source</span><select name="s"><option value="">All cameras</option>' + ["Caltrans", "NYC DOT", "Wikidata", "OpenStreetMap"].map(function (s) { return "<option>" + s + "</option>"; }).join("") + "</select></label>");
      box.innerHTML = ""; box.appendChild(f);
      var out = el("div", {}); box.appendChild(out);
      var page = 0, PER = 24;
      function draw() {
        var q = f.elements.q.value.toLowerCase().trim(), s = f.elements.s.value;
        var list = all.filter(function (x) { return (!s || x.c[1] === s) && (!q || (x.c[2] + " " + x.b[0]).toLowerCase().indexOf(q) >= 0); });
        var last = Math.max(0, Math.ceil(list.length / PER) - 1); page = Math.min(page, last);
        out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> webcams on bridges" + (s ? " from " + esc(s) : "") + ".</p>" +
          '<div class="ob-cam-grid">' + list.slice(page * PER, page * PER + PER).map(function (x) {
            return '<div class="ob-cam-item">' + cam(x.c) + (x.b[0] ? '<a class="ob-cam-bridge" href="' + esc(x.b[1]) + '">' + esc(x.b[0]) + " →</a>" : "") + "</div>";
          }).join("") + "</div>" +
          (last ? '<nav class="ob-pager"><button type="button" data-p="' + (page - 1) + '"' + (page ? "" : " disabled") + '>← Previous</button><span>Page ' + (page + 1) + " of " + (last + 1) + '</span><button type="button" data-p="' + (page + 1) + '"' + (page < last ? "" : " disabled") + ">Next →</button></nav>" : "") +
          '<p class="ob-small">Pictures straight from Caltrans and New York City DOT traffic cameras, refreshed every minute; other bridges link to their own webcam pages (from Wikidata and OpenStreetMap).</p>';
      }
      var t; f.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { page = 0; draw(); }, 200); });
      f.addEventListener("submit", function (e) { e.preventDefault(); });
      out.addEventListener("click", function (e) { var b = e.target.closest("button[data-p]"); if (b) { page = +b.getAttribute("data-p"); draw(); box.scrollIntoView({ behavior: "smooth" }); } });
      draw(); tick(out);
    }).catch(function () { box.innerHTML = "<p>The webcams could not be loaded.</p>"; });
  }

  // ------------------------------------------------------------------ the homepage cards: a random bridge photo on top of each (home/photos.json, tools/home_photos.py)
  // "Around the world" gets world bridges, "The United States…" American ones; a new pick on every visit, each credited and linked to its page.
  function initHomePics() {
    var secs = [].slice.call(document.querySelectorAll("main section.tw-columns")).map(function (s) {
      var h = s.querySelector("h2"), t = h ? h.textContent : "";
      return /around the world/i.test(t) ? [s, "world"] : /united states/i.test(t) ? [s, "us"] : null;
    }).filter(Boolean);
    if (!secs.length) return;
    getJSON("home/photos.json").then(function (P) {
      secs.forEach(function (x) {
        var pool = (P[x[1]] || []).slice();
        [].forEach.call(x[0].querySelectorAll(".tw-col"), function (col) {
          if (!pool.length || col.querySelector(".ob-home-pic")) return;
          var b = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
          var fig = el("figure", { class: "ob-home-pic" }, '<a href="' + esc(b[1]) + '"><img src="' + esc(fileThumb(b[2], 640)) + '" alt="' + esc(b[0]) + '" loading="lazy"></a>' +
            '<figcaption><a href="' + esc(b[1]) + '">' + esc(b[0]) + '</a><span>Photo: ' + esc(b[3]) + ', <a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(b[2].replace(/ /g, "_")) + '">Wikimedia Commons</a></span></figcaption>');
          col.insertBefore(fig, col.firstChild);
        });
      });
    }).catch(function () {});
  }
  // ------------------------------------------------------------------ leave your mark: graffiti and star ratings (tools/wall-worker)
  // o: { key: "Q…" | "nbi:ST-id" | "osm:w123", label, url }. Graffiti is public at once and may say anything; no links; a tag
  // reported by three visitors is hidden. One rating per visitor per bridge; rating again replaces it.
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var SPRAY = ["red", "blue", "yellow", "green", "pink", "white", "orange", "purple"];
  function ago(t) { var s = (Date.now() - t) / 1000; return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + " min ago" : s < 129600 ? Math.round(s / 3600) + " h ago" : s < 5184000 ? Math.round(s / 86400) + " days ago" : new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" }); }
  function tagHtml(g, fresh) {
    var tilt = ((g.id * 37) % 11) - 5;   // the same slant for the same tag every time
    return '<li class="ob-tag-spray ob-spray-' + esc(g.color) + (fresh ? " ob-spray-new" : "") + '" style="--tilt:' + tilt + 'deg" data-id="' + g.id + '"><p>' + esc(g.msg) + "</p>" +
      '<span class="ob-spray-by">' + (g.name ? "— " + esc(g.name) + " · " : "") + esc(ago(g.t)) + (g.label ? ' · <a href="' + esc(g.url || "#") + '">' + esc(g.label) + "</a>" : "") + "</span>" +
      (g.id && !g.label ? '<button type="button" class="ob-spray-report" data-report="' + g.id + '" title="Report this tag" aria-label="Report this tag">⚑</button>' : "") + "</li>";
  }
  function starsHtml(avg) { var s = ""; for (var i = 1; i <= 5; i++) s += '<i class="' + (avg >= i - 0.25 ? "on" : avg >= i - 0.75 ? "half" : "") + '">★</i>'; return s; }
  // ------------------------------------------------------------------ visitor photos: a social gallery on every bridge page
  // Anyone can add photos (resized in their browser to 1600 px, with a 480 px thumbnail) with their name and a caption;
  // others like them and comment. Stored by the wall Worker (tools/wall-worker, /photo, /photos, /like, /comment, /flag);
  // three reports hide a photo or comment, and officers moderate on mod.html.
  function resizeJpeg(file, max, q) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
        var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url); ok({ data: c.toDataURL("image/jpeg", q), w: w, h: h });
      };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error("That file isn't a picture this browser can open.")); };
      im.src = url;
    });
  }
  function avatar(name) {
    var n = String(name || "Visitor").trim() || "Visitor", hue = 0; for (var i = 0; i < n.length; i++) hue = (hue * 31 + n.charCodeAt(i)) % 360;
    return '<span class="ob-fan-av" style="background:hsl(' + hue + ',55%,42%)" aria-hidden="true">' + esc(n.charAt(0).toUpperCase()) + "</span>";
  }
  function gallery(host, o) {
    if (!host || !o.key) return;
    var P = [], myName = ""; try { myName = localStorage.getItem("ob-fan-name") || ""; } catch (e) {}
    host.innerHTML = '<div class="ob-fan-head"><h2 id="photos">Visitor photos</h2><span class="ob-fan-count"></span>' +
      '<label class="ob-fan-add">📷 Add photos<input type="file" accept="image/*" multiple class="ob-sr"></label></div>' +
      '<form class="ob-fan-new" hidden autocomplete="off"><div class="ob-fan-prev"></div><div class="ob-fan-row">' + avatar(myName) +
      '<input name="name" maxlength="30" placeholder="Your name" aria-label="Your name" value="' + esc(myName) + '"></div>' +
      '<textarea name="caption" maxlength="300" rows="2" placeholder="Say something about this photo… (optional)" aria-label="Caption"></textarea>' +
      '<input class="ob-hp" name="hp" tabindex="-1" aria-hidden="true"><div class="ob-fan-row"><button type="submit" class="ob-fan-post">Post</button><button type="button" class="ob-fan-cancel">Cancel</button>' +
      '<span class="ob-fan-msg" role="status"></span></div><p class="ob-small">Photos appear at once for everyone. Share only pictures you took. Three reports hide a photo.</p></form>' +
      '<div class="ob-fan-grid"><p class="ob-small">Loading photos…</p></div>';
    var grid = $(".ob-fan-grid", host), form = $(".ob-fan-new", host), input = $(".ob-fan-add input", host), files = [];
    var social = $(".ob-fan-head", host);
    setTimeout(function () {
      if (!window.OBS) return;
      var bar = el("div", { "class": "ob-fan-social" }); social.parentNode.insertBefore(bar, social.nextSibling);
      window.OBS.crossButton(bar, o);
      if (window.OBS.followButton) window.OBS.followButton(bar, o);
      if (window.OBA) window.OBA.panel(host, o);
      bar.insertAdjacentHTML("beforeend", '<a class="ob-fan-talk" href="forum.html?new=1&amp;cat=spotting&amp;bridge=' + encodeURIComponent(o.key) + "&amp;label=" + encodeURIComponent(o.label || "") + "&amp;url=" + encodeURIComponent(o.url || "") + '">💬 Talk about it on the forum</a>');
      var me = window.OBS.me(); if (me && !form.name.value) form.name.value = me.name;
    }, 0);
    function tile(p, i) {
      return '<button type="button" class="ob-fan-tile" data-i="' + i + '"><img src="' + WALL + "/p/" + p.id + '/t.jpg" alt="' + esc(p.caption || "Photo by " + (p.name || "a visitor")) + '" loading="lazy">' +
        '<span class="ob-fan-meta">' + (p.likes ? "👍 " + p.likes : "") + (p.comments ? " 💬 " + p.comments : "") + "</span></button>";
    }
    function draw() {
      $(".ob-fan-count", host).textContent = P.length ? fmt(P.length) + " photo" + (P.length > 1 ? "s" : "") : "";
      grid.className = "ob-fan-grid ob-fan-n" + Math.min(P.length, 5);
      grid.innerHTML = P.length ? P.slice(0, grid.getAttribute("data-all") ? 200 : 9).map(tile).join("") + (P.length > 9 && !grid.getAttribute("data-all") ? '<button type="button" class="ob-fan-more">See all ' + fmt(P.length) + " photos</button>" : "")
        : '<div class="ob-fan-empty"><b>No photos yet.</b> Been to ' + esc(o.label || "this bridge") + "? Be the first to share a picture.</div>";
    }
    function load() { fetch(WALL + "/photos?b=" + encodeURIComponent(o.key)).then(function (r) { return r.json(); }).then(function (j) { P = j.photos || []; draw(); if (window.OBS) window.OBS.thenNow(host.querySelector(".ob-fan-grid"), o, P); }).catch(function () { grid.innerHTML = '<p class="ob-small">Photos could not be loaded right now.</p>'; }); }
    load();
    grid.addEventListener("click", function (e) {
      if (e.target.closest(".ob-fan-more")) { grid.setAttribute("data-all", "1"); draw(); return; }
      var t = e.target.closest(".ob-fan-tile"); if (t) viewer(P, +t.getAttribute("data-i"), o, draw);
    });
    input.addEventListener("change", function () {
      files = [].slice.call(input.files || [], 0, 10); if (!files.length) return;
      form.hidden = false;
      $(".ob-fan-prev", form).innerHTML = files.map(function (f) { return '<img alt="" src="' + URL.createObjectURL(f) + '">'; }).join("");
      $("textarea", form).focus();
    });
    $(".ob-fan-cancel", form).addEventListener("click", function () { form.hidden = true; files = []; input.value = ""; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $(".ob-fan-msg", form), btn = $(".ob-fan-post", form), name = form.name.value.trim(), cap = form.caption.value.trim(), done = 0;
      if (!files.length) return;
      try { localStorage.setItem("ob-fan-name", name); } catch (x) {}
      btn.disabled = true;
      (function next(i) {
        if (i >= files.length) { btn.disabled = false; form.hidden = true; files = []; input.value = ""; form.caption.value = ""; msg.textContent = ""; draw(); return; }
        msg.textContent = "Posting " + (i + 1) + " of " + files.length + "…";
        Promise.all([resizeJpeg(files[i], 1600, .84), resizeJpeg(files[i], 480, .78)]).then(function (r) {
          var hd = { "Content-Type": "application/json" }, me = window.OBS && window.OBS.me(); if (me) hd["X-User-Key"] = me.key;
          return fetch(WALL + "/photo", { method: "POST", headers: hd, body: JSON.stringify({ b: o.key, label: o.label || "", url: o.url || "", name: name, caption: cap, img: r[0].data, thumb: r[1].data, w: r[0].w, h: r[0].h, hp: form.hp.value }) });
        }).then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok) throw new Error(j.error || "Couldn't post that photo.");
          if (j.photo) P.unshift(j.photo); done++; next(i + 1);
        }).catch(function (x) { btn.disabled = false; msg.textContent = x.message; draw(); });
      })(0);
    });
  }
  // the photo viewer: picture on the left, the poster, caption, likes and comments on the right (below on phones)
  function viewer(P, i, o, redraw) {
    var ov = el("div", { "class": "ob-fan-view", role: "dialog", "aria-modal": "true", "aria-label": "Photo" }), last = document.activeElement;
    document.body.appendChild(ov); document.documentElement.classList.add("ob-noscroll");
    function close() { ov.remove(); document.documentElement.classList.remove("ob-noscroll"); document.removeEventListener("keydown", key); redraw(); if (last) last.focus(); }
    function key(e) { if (e.key === "Escape") close(); else if (e.key === "ArrowRight" && !/textarea|input/i.test(e.target.tagName)) show(i + 1); else if (e.key === "ArrowLeft" && !/textarea|input/i.test(e.target.tagName)) show(i - 1); }
    document.addEventListener("keydown", key);
    function cHtml(c) { return '<li>' + avatar(c.name) + '<div><p><b>' + esc(c.name || "Visitor") + "</b> " + esc(c.msg) + '</p><small>' + ago(c.t) + ' · <button type="button" class="ob-fan-flag" data-c="' + c.id + '">Report</button></small></div></li>'; }
    function show(n) {
      i = (n + P.length) % P.length; var p = P[i], myName = ""; try { myName = localStorage.getItem("ob-fan-name") || ""; } catch (e) {}
      ov.innerHTML = '<div class="ob-fan-stage"><img src="' + WALL + "/p/" + p.id + '.jpg" alt="' + esc(p.caption || "Photo by " + (p.name || "a visitor")) + '">' +
        (P.length > 1 ? '<button type="button" class="ob-fan-prevb" aria-label="Previous photo">‹</button><button type="button" class="ob-fan-nextb" aria-label="Next photo">›</button>' : "") + "</div>" +
        '<aside class="ob-fan-side"><button type="button" class="ob-fan-x" aria-label="Close">×</button><div class="ob-fan-who">' + avatar(p.name) + "<div>" + (p.uid ? '<a class="ob-who" href="profile.html?u=' + p.uid + '">' + esc(p.name || "Traveller") + "</a>" : "<b>" + esc(p.name || "Visitor") + "</b>") + "<small>" + ago(p.t) + " · " + esc(o.label || "") + "</small></div></div>" +
        (p.caption ? '<p class="ob-fan-cap">' + esc(p.caption) + "</p>" : "") +
        '<div class="ob-fan-stats"><span class="ob-fan-likes">' + (p.likes ? "👍 " + fmt(p.likes) : "") + '</span><span class="ob-fan-ccount">' + (p.comments ? fmt(p.comments) + " comment" + (p.comments > 1 ? "s" : "") : "") + "</span></div>" +
        '<div class="ob-fan-acts"><button type="button" class="ob-fan-like' + (p.liked ? " on" : "") + '" aria-pressed="' + !!p.liked + '">👍 Like</button><button type="button" class="ob-fan-cbtn">💬 Comment</button><button type="button" class="ob-fan-share">↗ Share</button></div>' +
        '<ul class="ob-fan-comments"><li class="ob-small">Loading comments…</li></ul>' +
        '<form class="ob-fan-cform" autocomplete="off">' + avatar(myName) + '<div><input name="name" maxlength="30" placeholder="Your name" aria-label="Your name" value="' + esc(myName) + '">' +
        '<textarea name="msg" maxlength="500" rows="2" placeholder="Write a comment…" aria-label="Write a comment" required></textarea><input class="ob-hp" name="hp" tabindex="-1" aria-hidden="true">' +
        '<button type="submit">Comment</button><span class="ob-fan-cmsg" role="status"></span></div></form>' +
        '<p class="ob-fan-foot">' + (i + 1) + " of " + P.length + ' · <button type="button" class="ob-fan-flag" data-p="' + p.id + '">Report photo</button></p></aside>';
      $(".ob-fan-x", ov).focus();
      fetch(WALL + "/comments?p=" + p.id).then(function (r) { return r.json(); }).then(function (j) {
        var cs = j.comments || []; $(".ob-fan-comments", ov).innerHTML = cs.length ? cs.map(cHtml).join("") : '<li class="ob-small">No comments yet.</li>';
      }).catch(function () { $(".ob-fan-comments", ov).innerHTML = ""; });
      $(".ob-fan-cform", ov).addEventListener("submit", function (e) {
        e.preventDefault(); var f = e.target, m = $(".ob-fan-cmsg", f);
        try { localStorage.setItem("ob-fan-name", f.name.value.trim()); } catch (x) {}
        fetch(WALL + "/comment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, name: f.name.value.trim(), msg: f.msg.value, hp: f.hp.value }) })
          .then(function (r) { return r.json(); }).then(function (j) {
            if (!j.ok) { m.textContent = j.error || "Couldn't post that."; return; }
            var ul = $(".ob-fan-comments", ov); if (!ul.querySelector("li:not(.ob-small)")) ul.innerHTML = "";
            ul.insertAdjacentHTML("beforeend", cHtml(j.comment)); f.msg.value = ""; m.textContent = "";
            p.comments = (p.comments || 0) + 1; $(".ob-fan-ccount", ov).textContent = fmt(p.comments) + " comment" + (p.comments > 1 ? "s" : "");
          }).catch(function () { m.textContent = "Couldn't post that. Try again."; });
      });
    }
    ov.addEventListener("click", function (e) {
      var t = e.target;
      if (t === ov || t.closest(".ob-fan-x")) return close();
      if (t.closest(".ob-fan-prevb")) return show(i - 1);
      if (t.closest(".ob-fan-nextb")) return show(i + 1);
      if (t.closest(".ob-fan-cbtn")) return $(".ob-fan-cform textarea", ov).focus();
      if (t.closest(".ob-fan-share")) {
        var link = location.href.split("#")[0] + "#photos";
        if (navigator.share) navigator.share({ title: o.label || "Only Bridges", url: link }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { t.textContent = "✓ Link copied"; });
        return;
      }
      var lb = t.closest(".ob-fan-like");
      if (lb) {
        var p = P[i];
        fetch(WALL + "/like", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) }).then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok) return; p.liked = j.liked ? 1 : null; p.likes = j.likes;
          lb.classList.toggle("on", !!j.liked); lb.setAttribute("aria-pressed", !!j.liked); $(".ob-fan-likes", ov).textContent = p.likes ? "👍 " + fmt(p.likes) : "";
        });
        return;
      }
      var fl = t.closest(".ob-fan-flag");
      if (fl && confirm("Report this " + (fl.getAttribute("data-c") ? "comment" : "photo") + " to the moderators?")) {
        fetch(WALL + "/flag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: fl.getAttribute("data-c") ? "comment" : "photo", id: +(fl.getAttribute("data-c") || fl.getAttribute("data-p")) }) })
          .then(function () { fl.textContent = "Reported"; fl.disabled = true; });
      }
    });
    show(i);
  }
  function wall(host, o) {
    if (!host || !o.key) return;
    if (!host.previousElementSibling || !host.previousElementSibling.classList.contains("ob-fan")) {
      var fan = el("section", { "class": "ob-fan", "aria-labelledby": "photos" }); host.parentNode.insertBefore(fan, host); gallery(fan, o);
    }
    host.innerHTML = '<h2 id="graffiti">Leave your mark</h2><div class="ob-wall-cols"><div class="ob-rate"><p class="ob-small">Loading…</p></div>' +
      '<form class="ob-spray-form" autocomplete="off"><label class="ob-sr" for="ob-spray-msg">Your message</label>' +
      '<textarea id="ob-spray-msg" name="msg" maxlength="140" rows="3" placeholder="Write on the bridge… (140 characters)" required></textarea>' +
      '<div class="ob-spray-row"><input name="name" maxlength="24" placeholder="Your name or tag (optional)" aria-label="Your name or tag, optional">' +
      '<span class="ob-spray-left" aria-live="polite">140</span></div><div class="ob-spray-row"><span class="ob-spray-colors" role="radiogroup" aria-label="Paint color">' +
      SPRAY.map(function (c, i) { return '<label class="ob-swatch ob-spray-' + c + '"><input type="radio" name="color" value="' + c + '"' + (i ? "" : " checked") + '><span class="ob-sr">' + c + "</span></label>"; }).join("") +
      '</span><input class="ob-hp" name="hp" tabindex="-1" aria-hidden="true"><button type="submit">Spray it</button></div><p class="ob-spray-msg" role="status"></p></form></div>' +
      '<ul class="ob-spray-wall" aria-label="Graffiti on this bridge"></ul>' +
      '<p class="ob-small ob-wall-note">Graffiti goes up for everyone straight away and can say anything; links are not allowed. Tags that three visitors report are taken down. <a href="graffiti.html">The latest graffiti on every bridge</a>.</p>';
    var rate = $(".ob-rate", host), form = $(".ob-spray-form", host), list = $(".ob-spray-wall", host), say = $(".ob-spray-msg", host);
    function drawRating(R) {
      var max = Math.max.apply(null, R.dist.concat([1]));
      rate.innerHTML = '<span class="ob-live-k">Visitors\' rating</span><div class="ob-rate-big"><b>' + (R.count ? R.avg.toFixed(1) : "–") + '</b><span class="ob-stars" aria-hidden="true">' + starsHtml(R.avg) + "</span></div>" +
        '<p class="ob-small">' + (R.count ? fmt(R.count) + " rating" + (R.count > 1 ? "s" : "") : "No ratings yet: be the first.") + "</p>" +
        (R.count ? '<ol class="ob-rate-dist" reversed>' + [5, 4, 3, 2, 1].map(function (s) { return "<li><span>" + s + '★</span><i style="width:' + Math.round(R.dist[s - 1] / max * 100) + '%"></i><em>' + R.dist[s - 1] + "</em></li>"; }).join("") + "</ol>" : "") +
        '<div class="ob-rate-mine"><span>' + (R.mine ? "Your rating" : "Rate this bridge") + '</span><span class="ob-rate-pick" role="radiogroup" aria-label="Your rating">' +
        [1, 2, 3, 4, 5].map(function (s) { return '<button type="button" role="radio" aria-checked="' + (R.mine === s) + '" data-stars="' + s + '" class="' + (R.mine >= s ? "on" : "") + '" aria-label="' + s + ' star' + (s > 1 ? "s" : "") + '">★</button>'; }).join("") + "</span></div>";
    }
    function post(path, body) { return fetch(WALL + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
    fetch(WALL + "/wall?b=" + encodeURIComponent(o.key)).then(function (r) { return r.json(); }).then(function (W) {
      if (W.error) throw new Error(W.error);
      drawRating(W.rating);
      list.innerHTML = W.graffiti.length ? W.graffiti.map(function (g) { return tagHtml(g); }).join("") : '<li class="ob-spray-empty">No graffiti yet. The wall is all yours.</li>';
    }).catch(function () { rate.innerHTML = '<p class="ob-small">The wall could not be loaded right now.</p>'; });
    rate.addEventListener("click", function (e) {
      var b = e.target.closest("[data-stars]"); if (!b) return;
      post("/rate", { b: o.key, label: o.label, url: o.url, stars: +b.getAttribute("data-stars") }).then(function (r) { if (r.rating) drawRating(r.rating); });
    });
    form.addEventListener("input", function () { $(".ob-spray-left", host).textContent = 140 - form.elements.msg.value.length; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bt = $("button[type=submit]", form); bt.disabled = true; say.textContent = "";
      post("/graffiti", { b: o.key, label: o.label, url: o.url, msg: form.elements.msg.value, name: form.elements.name.value, color: (form.querySelector("input[name=color]:checked") || {}).value, hp: form.elements.hp.value })
        .then(function (r) {
          bt.disabled = false;
          if (!r.ok) { say.textContent = r.error || "That didn't work."; return; }
          var empty = $(".ob-spray-empty", list); if (empty) empty.remove();
          if (r.tag) list.insertAdjacentHTML("afterbegin", tagHtml(r.tag, true));
          form.elements.msg.value = ""; $(".ob-spray-left", host).textContent = 140; say.textContent = "Sprayed. Your tag is on the bridge.";
        }).catch(function () { bt.disabled = false; say.textContent = "That didn't work. Try again."; });
    });
    list.addEventListener("click", function (e) {
      var b = e.target.closest("[data-report]"); if (!b) return;
      post("/report", { id: +b.getAttribute("data-report") }).then(function () { b.closest("li").classList.add("ob-spray-reported"); b.remove(); });
    });
  }
  // the graffiti page (.ob-wallfeed): the newest tags everywhere, the best-rated and the most-tagged bridges
  function initWallFeed(box) {
    box.innerHTML = '<p class="ob-small">Loading the wall…</p>';
    Promise.all([fetch(WALL + "/recent").then(function (r) { return r.json(); }), fetch(WALL + "/top").then(function (r) { return r.json(); })]).then(function (a) {
      var G = a[0].graffiti || [], T = a[1];
      var top = function (rows, f) { return rows.length ? '<ol class="ob-wall-top">' + rows.map(function (r) { return '<li><a href="' + esc(r.url || "#") + '">' + esc(r.label || r.bridge) + "</a><span>" + f(r) + "</span></li>"; }).join("") + "</ol>" : '<p class="ob-small">Nothing yet.</p>'; };
      box.innerHTML = '<div class="ob-fan-feed"></div><ul class="ob-spray-wall ob-spray-feed">' + (G.length ? G.map(function (g) { return tagHtml(g); }).join("") : '<li class="ob-spray-empty">No graffiti yet. Open any bridge and leave the first mark.</li>') + "</ul>" +
        '<div class="ob-wall-cols"><div><h2>Best-rated bridges</h2>' + top(T.best || [], function (r) { return '<b class="ob-stars-inline">' + r.avg.toFixed(1) + " ★</b> " + r.n + " ratings"; }) + "</div>" +
        "<div><h2>Most-tagged bridges</h2>" + top(T.tagged || [], function (r) { return r.n + " tag" + (r.n > 1 ? "s" : ""); }) + "</div></div>";
      fetch(WALL + "/photos/recent").then(function (r) { return r.json(); }).then(function (j) {
        var ph = (j.photos || []).slice(0, 12); if (!ph.length) return;
        $(".ob-fan-feed", box).innerHTML = "<h2>Newest visitor photos</h2>" + '<div class="ob-fan-grid ob-fan-n5">' + ph.map(function (p) {
          return '<a class="ob-fan-tile" href="' + esc((p.url || "#") + "#photos") + '"><img src="' + WALL + "/p/" + p.id + '/t.jpg" alt="' + esc(p.caption || p.label || "Visitor photo") + '" loading="lazy"><span class="ob-fan-meta">' + esc(p.label || "") + "</span></a>";
        }).join("") + "</div>";
      }).catch(function () {});
    }).catch(function () { box.innerHTML = "<p>The wall could not be loaded right now.</p>"; });
  }
  window.OBSTATES = STATES;
  window.OBX = { gallery: gallery, nbiNear: nbiNear, km: km, wall: wall, live: live, around: around, kindOf: kindOf, grade: gradeHtml, fileThumb: fileThumb, links: links, blueprints: blueprints, media: media, strip: strip, sheetItems: sheetItems, lightbox: lightbox, getJSON: getJSON };

  // ------------------------------------------------------------------ the filter bar (shared by the map and the directory)
  function filterBar(host, opts) {
    var f = el("form", { class: "ob-filters", role: "search", "aria-label": opts.label || "Filter bridges" });
    var stOpts = (opts.featuredChoice ? '<option value="">Featured bridges (all states)</option>' : '<option value="">All states</option>') +
      Object.keys(STATES).sort(function (a, b) { return STATES[a] < STATES[b] ? -1 : 1; }).map(function (k) { return '<option value="' + k + '">' + STATES[k] + "</option>"; }).join("");
    f.innerHTML = (opts.search ? '<label class="ob-q"><span>Search</span><input type="search" name="q" placeholder="Name, road, river, county or structure number" autocomplete="off"></label>' : "") +
      '<label><span>State</span><select name="st">' + stOpts + "</select></label>" +
      '<label><span>Era</span><select name="era"><option value="">Any year</option>' + ERAS.map(function (e) { return '<option value="' + e[0] + '">' + e[1] + "</option>"; }).join("") + "</select></label>" +
      '<label><span>Type</span><select name="type"><option value="">Any type</option>' + TYPES.map(function (t) { return "<option>" + t + "</option>"; }).join("") + "</select></label>" +
      '<label><span>Historic status</span><select name="hist"><option value="">Any</option><option value="any">Historic (listed, eligible or possibly)</option>' +
      '<option value="1">Listed on the National Register</option><option value="2">Eligible for the National Register</option><option value="3">Possibly eligible</option>' +
      '<option value="nhl">National Historic Landmarks</option><option value="none">Not historic</option></select></label>' +
      (opts.extra || "");
    host.appendChild(f);
    var q = new URLSearchParams(location.search);
    ["st", "era", "type", "hist", "q", "cond", "sort", "mat"].forEach(function (k) { if (q.get(k) && f.elements[k]) f.elements[k].value = q.get(k); });
    f.addEventListener("submit", function (e) { e.preventDefault(); });
    var t; f.addEventListener("input", function () { clearTimeout(t); t = setTimeout(opts.change, 220); });
    f.addEventListener("change", function () { clearTimeout(t); opts.change(); });
    return { form: f, get: function () { var o = {}; ["st", "era", "type", "hist", "q", "sort", "mat", "cond", "feat", "haer", "bp"].forEach(function (k) { var x = f.elements[k]; if (x) o[k] = x.type === "checkbox" ? x.checked : x.value; }); return o; } };
  }
  function histOk(h, want) {           // h: NBI item 37 code
    if (!want) return true;
    if (want === "any") return h >= 1 && h <= 3;
    if (want === "none") return !(h >= 1 && h <= 3);
    if (want === "nhl") return false;
    return String(h) === want;
  }
  function featHistOk(i, want) {       // i: index in FEAT_HIST
    if (!want) return true;
    if (want === "any") return i <= 3;
    if (want === "none") return i === 4;
    if (want === "nhl") return i === 0;
    if (want === "1") return i <= 1;
    return String(i) === want;
  }
  function rowOk(r, F, counties) {
    if (F.era && era(r[C.year]) !== F.era) return false;
    if (F.type && tg(r[C.type]) !== F.type) return false;
    if (!histOk(r[C.hist], F.hist)) return false;
    if (F.mat && MATG[r[C.mat]] !== F.mat) return false;
    if (F.cond && r[C.cond] !== F.cond) return false;
    if (F.q) {
      var s = (r[C.carries] + " " + r[C.crosses] + " " + r[C.loc] + " " + r[C.id] + " " + ((counties || {})[r[C.county]] || "")).toLowerCase();
      var words = F.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (s.indexOf(words[i]) < 0) return false;
    }
    return true;
  }
  function featOk(p, F) {              // p: [lat, lon, title, url, histIndex, type, year, nbiId, state]
    if (F.st && p[8] !== F.st) return false;
    if (F.era && era(p[6]) !== F.era) return false;
    if (F.type && p[5] !== F.type) return false;
    if (!featHistOk(p[4], F.hist)) return false;
    if (F.q && p[2].toLowerCase().indexOf(F.q.toLowerCase()) < 0) return false;
    return true;
  }

  // ------------------------------------------------------------------ 1. the map
  function initMap(box) {
    var redraw = function () {};      // set once Leaflet and the data are in
    var status = el("p", { class: "ob-map-status", "aria-live": "polite" });
    var bar = filterBar(box.parentNode.insertBefore(el("div", { class: "ob-map-tools" }), box), {
      label: "Filter the map",
      extra: '<label class="ob-check"><input type="checkbox" name="feat" checked> <span>Featured bridges</span></label>' +
        '<label class="ob-check"><input type="checkbox" name="haer"> <span>HAER surveys</span></label>',
      change: function () { redraw(true); } });
    box.parentNode.insertBefore(status, box.nextSibling);
    var legend = el("div", { class: "ob-legend" }, '<span><i style="background:' + HCOL[1] + '"></i>Listed on the National Register</span><span><i style="background:' + HCOL[2] +
      '"></i>Eligible</span><span><i style="background:' + HCOL[3] + '"></i>Possibly eligible</span><span><i style="background:' + HCOL.other +
      '"></i>Other bridges</span><span><i class="ob-star"></i>Featured bridge (own page)</span><span><i style="background:#5B3A8C"></i>HAER survey</span>');
    box.parentNode.insertBefore(legend, status);
    leaflet(function (L) {
      var map = L.map(box, { preferCanvas: true, scrollWheelZoom: false, minZoom: 3, worldCopyJump: false }).setView([39, -96], 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Bridges: FHWA National Bridge Inventory' }).addTo(map);
      map.on("focus", function () { map.scrollWheelZoom.enable(); });
      var renderer = L.canvas({ padding: 0.3 });
      var bubbles = L.layerGroup().addTo(map), hist = L.layerGroup().addTo(map), detail = L.layerGroup().addTo(map), feat = L.layerGroup().addTo(map), haer = L.layerGroup().addTo(map);
      var S, H, FT, HA;
      Promise.all([getJSON("nbi/summary.json"), getJSON("nbi/hist.json"), getJSON("nbi/featured.json")]).then(function (a) {
        S = a[0]; H = a[1]; FT = a[2];
        var F0 = bar.get(); if (F0.st && S.geo[F0.st]) fit(F0.st); else refresh();
      }).catch(function (e) { status.textContent = "The bridge data could not be loaded (" + e.message + ")."; });
      function fit(st) { var g = S.geo[st]; map.fitBounds([[g[2], g[3]], [g[4], g[5]]]); }
      var lastSt = "";
      map.on("moveend", function () { refresh(); });
      redraw = function (changed) { refresh(changed); };
      function popup(st, r) {
        return '<div class="ob-pop"><b><a href="' + recUrl(st, r[C.id]) + '">' + esc(rname(r)) + "</a></b><small>" +
          esc([r[C.year] || "", tg(r[C.type]), MATG[r[C.mat]], meters(r[C.len])].filter(Boolean).join(" · ")) + "</small>" +
          (r[C.hist] >= 1 && r[C.hist] <= 3 ? '<small class="ob-h">' + esc(HIST[r[C.hist]]) + "</small>" : "") +
          gradeHtml(r[C.cond], low(r)) + '<a class="ob-pop-go" href="' + recUrl(st, r[C.id]) + '">Open the record →</a></div>';
      }
      function refresh(filtersChanged) {
        if (!S) return;
        var F = bar.get(); F._stName = STATES[F.st];
        if (filtersChanged && F.st && F.st !== lastSt) { lastSt = F.st; fit(F.st); return; }
        if (filtersChanged && !F.st && lastSt) { lastSt = ""; map.setView([39, -96], 4); return; }
        lastSt = F.st;
        var z = map.getZoom(), b = map.getBounds().pad(0.15);
        bubbles.clearLayers(); hist.clearLayers(); feat.clearLayers(); haer.clearLayers();
        // featured bridges: always (unless switched off)
        var nf = 0;
        if (F.feat) FT.forEach(function (p) {
          if (!featOk(p, F) || !p[0]) return; nf++;
          L.circleMarker([p[0], p[1]], { renderer: renderer, radius: z < 7 ? 4.5 : 7, color: "#1F2A36", weight: 1.5, fillColor: p[4] === 0 ? HCOL.nhl : HCOL.feat, fillOpacity: 1 })
            .bindPopup('<div class="ob-pop"><b><a href="' + esc(p[3]) + '">' + esc(p[2]) + "</a></b><small>" + esc([p[6] || "", p[5], FEAT_HIST[p[4]]].filter(Boolean).join(" · ")) +
              '</small><a class="ob-pop-go" href="' + esc(p[3]) + '">Open the bridge page →</a></div>').addTo(feat);
        });
        if (F.haer) {
          var go = function () { HA.forEach(function (p) { if (!b.contains([p[0], p[1]]) && z >= 7) return;
            L.circleMarker([p[0], p[1]], { renderer: renderer, radius: z < 7 ? 3.5 : 6, color: "#fff", weight: 1, fillColor: "#5B3A8C", fillOpacity: .95 })
              .bindPopup('<div class="ob-pop"><b>' + esc(p[2]) + "</b><small>" + esc(p[4]) + ' · Historic American Engineering Record</small><a class="ob-pop-go" href="https://www.loc.gov/item/' + esc(p[3]) + '/">Drawings and photographs at the Library of Congress →</a></div>').addTo(haer); }); };
          if (HA) go(); else getJSON("nbi/haer.json").then(function (d) { HA = d; go(); });
        }
        if (z < 7) {
          detail.clearLayers();
          // far away: one bubble per state, sized by the bridges that match the filters, and the historic bridges as dots
          var total = 0;
          Object.keys(S.states).forEach(function (st) {
            if (F.st && st !== F.st) return;
            var n = 0, c = S.states[st];
            for (var k in c) { var p = k.split("|"), h = +p[2];
              if (F.era && p[0] !== F.era) continue; if (F.type && TGKEY[p[1]] !== F.type) continue; if (!histOk(h, F.hist)) continue; n += c[k]; }
            total += n; var g = S.geo[st]; if (!n || !g) return;
            L.circleMarker([g[0], g[1]], { renderer: renderer, radius: 6 + Math.sqrt(n) / 6, color: "#1F2A36", weight: 1, fillColor: "#2E6F95", fillOpacity: .28 })
              .bindTooltip(STATES[st] + ": " + fmt(n) + " bridges", { direction: "top" }).on("click", function () { fit(st); }).addTo(bubbles);
          });
          var showH = F.hist !== "none" && F.hist !== "nhl", nh = 0;
          if (showH) H.forEach(function (r) { // [st, id, lat, lon, year, tgroup, hist, name?]
            if (F.st && r[0] !== F.st) return; if (F.era && era(r[4]) !== F.era) return; if (F.type && TGKEY[r[5]] !== F.type) return;
            if (!histOk(r[6], F.hist)) return; if (!F.hist && r[6] === 3) return;     // national view: listed and eligible only, unless asked
            nh++;
            L.circleMarker([r[2], r[3]], { renderer: renderer, radius: r[6] === 1 ? 3 : 2.4, stroke: false, fillColor: hcol(r[6]), fillOpacity: .9 })
              .on("click", function (e) { getJSON("nbi/" + r[0] + ".json").then(function (d) { var row = d.rows.find(function (x) { return x[0] === r[1]; });
                if (row) L.popup().setLatLng(e.latlng).setContent(popup(r[0], row)).openOn(map); }); }).addTo(hist);
          });
          status.innerHTML = fmt(total) + " bridges match" + (F.st ? " in " + esc(STATES[F.st]) : " across the country") + ". Showing " + fmt(nh) + " historic bridges" +
            (F.hist ? "" : " (listed or eligible)") + (F.feat ? " and " + fmt(nf) + " featured bridges" : "") + ". Zoom in, or click a state, to see every bridge.";
          return;
        }
        // close up: every bridge in the states on screen
        var want = Object.keys(S.geo).filter(function (st) { var g = S.geo[st]; return (!F.st || st === F.st) && b.intersects([[g[2] - 1, g[3] - 1], [g[4] + 1, g[5] + 1]]); });
        status.textContent = "Loading " + want.map(function (s) { return STATES[s]; }).join(", ") + "…";
        Promise.all(want.map(function (st) { return getJSON("nbi/" + st + ".json"); })).then(function (ds) {
          detail.clearLayers();
          var shown = 0, match = 0, pts = [];
          ds.forEach(function (d) { d.rows.forEach(function (r) {
            if (!r[C.lat] || !b.contains([r[C.lat], r[C.lon]])) return; if (!rowOk(r, F)) return; match++; pts.push([d.state, r]); }); });
          var cap = 18000, step = pts.length > cap ? pts.length / cap : 1;
          // historic bridges are drawn last, on top
          pts.sort(function (a, b) { var ha = a[1][C.hist] >= 1 && a[1][C.hist] <= 3 ? 1 : 0, hb = b[1][C.hist] >= 1 && b[1][C.hist] <= 3 ? 1 : 0; return ha - hb; });
          for (var i = 0; i < pts.length; i += step) {
            var p = pts[Math.floor(i)], r = p[1], h = r[C.hist] >= 1 && r[C.hist] <= 3 ? r[C.hist] : 0; shown++;
            (function (st, r) {
              L.circleMarker([r[C.lat], r[C.lon]], { renderer: renderer, radius: (z >= 11 ? 5 : z >= 9 ? 3.6 : 2.6) + (h ? 1 : 0), color: "#fff", weight: z >= 10 ? 1 : 0,
                fillColor: hcol(h), fillOpacity: .92 }).on("click", function (e) { L.popup().setLatLng(e.latlng).setContent(popup(st, r)).openOn(map); }).addTo(detail);
            })(p[0], r);
          }
          status.textContent = fmt(match) + " bridges in view" + (shown < match ? " (showing " + fmt(shown) + ": zoom in to see them all)" : "") + ". Click a dot for its record.";
        }).catch(function (e) { status.textContent = "Could not load the bridges here (" + e.message + ")."; });
      }
    });
  }

  // ------------------------------------------------------------------ 2. the directory
  // sort key for condition: unrated bridges always last
  function condKey(c, lo, s) { lo = lo == null ? -1 : +lo; var g = { P: 0, F: 1, G: 2 }[c]; if (g == null && lo < 0) return 1e3; var k = (g == null ? (lo >= 7 ? 2 : lo >= 5 ? 1 : 0) : g) * 10 + (lo < 0 ? 5 : lo); return s === "best" ? 100 - k : k; }
  function initDir(box) {
    var bar = filterBar(box, { search: true, featuredChoice: true, label: "Search the bridge directory",
      extra: '<label><span>Material</span><select name="mat"><option value="">Any material</option>' + ["Concrete", "Prestressed concrete", "Steel", "Wood", "Masonry", "Iron or aluminum", "Other"].map(function (m) { return "<option>" + m + "</option>"; }).join("") + "</select></label>" +
        '<label><span>Condition</span><select name="cond"><option value="">Any condition</option><option value="G">Good</option><option value="F">Fair</option><option value="P">Poor</option></select></label>' +
        '<label><span>Sort</span><select name="sort"><option value="name">Name</option><option value="old">Oldest first</option><option value="new">Newest first</option><option value="long">Longest first</option><option value="busy">Busiest first</option><option value="worst">Worst condition first</option><option value="best">Best condition first</option></select></label>' +
        '<label class="ob-check"><input type="checkbox" name="bp"> <span>Only bridges with blueprints</span></label>',
      change: function () { page = 0; draw(); } });
    var out = el("div", { class: "ob-dir-out", "aria-live": "polite" }); box.appendChild(out);
    var page = 0, PER = 50;
    function pager(n) {
      if (n <= PER) return "";
      var last = Math.ceil(n / PER) - 1;
      return '<nav class="ob-pager" aria-label="Pages"><button type="button" data-p="' + (page - 1) + '"' + (page ? "" : " disabled") + '>← Previous</button><span>Page ' + (page + 1) + " of " + fmt(last + 1) +
        '</span><button type="button" data-p="' + (page + 1) + '"' + (page < last ? "" : " disabled") + ">Next →</button></nav>";
    }
    out.addEventListener("click", function (e) { var b = e.target.closest("button[data-p]"); if (!b) return; page = +b.getAttribute("data-p"); draw(); box.scrollIntoView({ behavior: "smooth", block: "start" }); });
    function draw() {
      var F = bar.get();
      if (!F.st) {
        // no state chosen: the featured bridges, each with its own page
        if (F.bp) { bpList(out, F, page, PER, pager); return; }
        Promise.all([getJSON("nbi/featured.json"), links()]).then(function (A) {
          var FT = A[0], LK = A[1];
          var list = FT.filter(function (p) { if (!featOk(p, F)) return false; if (F.mat) return false; if (F.cond && p[9] !== F.cond) return false; return true; });
          sortF(list, F.sort);
          var nbiHit = "";
          if (F.q && /\d/.test(F.q)) nbiHit = '<p class="ob-note">Looking for a structure number? Choose its state first: the directory then searches every bridge there.</p>';
          out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> featured bridges" + (F.mat ? " (material applies to a state's full list: choose a state)" : "") +
            '. Choose a state to search all of its bridges in the National Bridge Inventory.</p>' + nbiHit + pager(list.length) +
            '<div class="ob-cards">' + list.slice(page * PER, page * PER + PER).map(function (p) {
              var bp = p[7] && LK.bp[p[7]];
              return '<a class="ob-card ob-card-pic" href="' + esc(p[3]) + '">' + (p[11] ? '<img src="' + esc(fileThumb(p[11], 330)) + '" alt="" loading="lazy">' : '<span class="ob-noimg" aria-hidden="true"></span>') +
                gradeHtml(p[9], p[10]) + "<b>" + esc(p[2]) + "</b><span>" + esc([p[6] || "", p[5], STATES[p[8]] || ""].filter(Boolean).join(" · ")) + "</span>" +
                (p[4] <= 3 ? '<em class="ob-tag ob-tag-' + p[4] + '">' + esc(FEAT_HIST[p[4]]) + "</em>" : "") + (bp ? '<em class="ob-tag ob-tag-bp">📐 Blueprints</em>' : "") + "</a>"; }).join("") + "</div>" + pager(list.length);
        });
        return;
      }
      out.innerHTML = '<p class="ob-count">Loading every bridge in ' + esc(STATES[F.st]) + "…</p>";
      Promise.all([getJSON("nbi/" + F.st + ".json"), getJSON("nbi/featured.json"), links()]).then(function (a) {
        var d = a[0], feat = {}, LK = a[2]; a[1].forEach(function (p) { if (p[7]) feat[p[7]] = p; });
        var list = d.rows.filter(function (r) { return rowOk(r, F, d.counties) && (!F.bp || LK.bp[F.st + "-" + r[C.id]]); });
        var key = { name: function (r) { return rname(r).toLowerCase(); } };
        if (F.sort === "old") list.sort(function (a, b) { return (a[C.year] || 9999) - (b[C.year] || 9999); });
        else if (F.sort === "new") list.sort(function (a, b) { return b[C.year] - a[C.year]; });
        else if (F.sort === "long") list.sort(function (a, b) { return b[C.len] - a[C.len]; });
        else if (F.sort === "busy") list.sort(function (a, b) { return b[C.adt] - a[C.adt]; });
        else if (F.sort === "worst" || F.sort === "best") list.sort(function (a, b) { return condKey(a[C.cond], low(a), F.sort) - condKey(b[C.cond], low(b), F.sort); });
        else list.sort(function (a, b) { return key.name(a) < key.name(b) ? -1 : key.name(a) > key.name(b) ? 1 : 0; });
        var rows = list.slice(page * PER, page * PER + PER).map(function (r) {
          var key = F.st + "-" + r[C.id], f = feat[key], h = r[C.hist], pic = (LK.ni[key] || [])[1] || (f && f[11]), bp = LK.bp[key];
          return "<tr><td class=\"ob-td-grade\">" + gradeHtml(r[C.cond], low(r)) + "</td><th scope=\"row\">" + (pic ? '<img class="ob-row-pic" src="' + esc(fileThumb(pic, 120)) + '" alt="" loading="lazy">' : "") + "<a href=\"" + recUrl(F.st, r[C.id]) + "\">" + esc(rname(r)) + "</a>" + (bp ? ' <a class="ob-bp-link" href="' + recUrl(F.st, r[C.id]) + '#blueprints" title="Measured drawings on file">📐 Blueprints</a>' : "") + (f ? ' <a class="ob-star-link" href="' + esc(f[3]) + '" title="Featured: ' + esc(f[2]) + '">★ ' + esc(f[2]) + "</a>" : "") +
            "<small>" + esc(r[C.id]) + "</small></th><td>" + esc(d.counties[r[C.county]] || "") + "</td><td>" + (r[C.year] || "") + "</td><td>" + esc(tg(r[C.type])) + "</td><td>" + esc(MATG[r[C.mat]] || "") +
            "</td><td>" + (r[C.len] ? fmt(r[C.len]) + " m" : "") + "</td><td>" + (h >= 1 && h <= 3 ? '<em class="ob-tag ob-tag-' + h + '">' + ["", "Listed", "Eligible", "Possibly"][h] + "</em>" : "") +
            "</td></tr>";
        }).join("");
        out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> of " + fmt(d.rows.length) + " bridges in " + esc(STATES[F.st]) + ".</p>" + pager(list.length) +
          (list.length ? '<div class="ob-tablewrap"><table class="ob-table"><thead><tr><th scope="col">Condition</th><th scope="col">Bridge</th><th scope="col">County</th><th scope="col">Built</th><th scope="col">Type</th><th scope="col">Material</th><th scope="col">Length</th><th scope="col">Historic</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : "<p>No bridges match. Try fewer filters.</p>") + pager(list.length);
      }).catch(function (e) { out.innerHTML = "<p>The list could not be loaded (" + esc(e.message) + ").</p>"; });
    }
    function sortF(list, s) {
      if (s === "old") list.sort(function (a, b) { return (a[6] || 9999) - (b[6] || 9999); });
      else if (s === "new") list.sort(function (a, b) { return b[6] - a[6]; });
      else if (s === "worst" || s === "best") list.sort(function (a, b) { return condKey(a[9], a[10], s) - condKey(b[9], b[10], s); });
      else list.sort(function (a, b) { return a[2] < b[2] ? -1 : 1; });
    }
    draw();
  }

  // thirty years of inspections (tools/nbi_history.py): one character per year, the lowest of the deck, superstructure,
  // substructure and culvert ratings, "." for a year with no rating; the years are 1996, 1998 ... 2024 and 2025
  var HYEARS = []; for (var hy = 1996; hy <= 2024; hy += 2) HYEARS.push(hy); HYEARS.push(2025);
  function histChart(h, built) {
    if (!h || h.replace(/\./g, "").length < 2) return "";
    var pts = [], W = 640, H = 220, L0 = 34, R0 = 12, T0 = 14, B0 = 30;
    for (var i = 0; i < h.length && i < HYEARS.length; i++) if (/\d/.test(h[i])) pts.push([HYEARS[i], +h[i]]);
    if (pts.length < 2) return "";
    var x = function (y) { return L0 + (y - 1996) / (2025 - 1996) * (W - L0 - R0); }, y = function (v) { return T0 + (9 - v) / 9 * (H - T0 - B0); };
    var band = function (a, b, c) { return '<rect x="' + L0 + '" y="' + y(b) + '" width="' + (W - L0 - R0) + '" height="' + (y(a) - y(b)) + '" fill="' + c + '"/>'; };
    var grid = "", lbl = "";
    for (var v = 0; v <= 9; v += 3) grid += '<line x1="' + L0 + '" x2="' + (W - R0) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#C9D3DD" stroke-width="1"/><text x="' + (L0 - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + "</text>";
    [1996, 2000, 2005, 2010, 2015, 2020, 2025].forEach(function (yr) { lbl += '<text x="' + x(yr) + '" y="' + (H - 9) + '" text-anchor="middle">' + yr + "</text>"; });
    var path = pts.map(function (p, i) { return (i ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1); }).join(" ");
    var dots = pts.map(function (p) { var c = p[1] >= 7 ? "#2F7D4F" : p[1] >= 5 ? "#D9A21B" : "#B3261E"; return '<circle cx="' + x(p[0]).toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="4.5" fill="' + c + '" stroke="#fff" stroke-width="1.5"><title>' + p[0] + ": " + p[1] + " · " + (RATING[p[1]] || "") + "</title></circle>"; }).join("");
    var first = pts[0], last = pts[pts.length - 1], diff = last[1] - first[1];
    var said = diff < 0 ? "Its lowest rating fell from " + first[1] + " in " + first[0] + " to " + last[1] + " in " + last[0] + "." : diff > 0 ? "Its lowest rating rose from " + first[1] + " in " + first[0] + " to " + last[1] + " in " + last[0] + ": repairs or a rebuild." : "Its lowest rating has held at " + last[1] + " since " + first[0] + ".";
    return '<section class="ob-hist" aria-labelledby="history"><h2 id="history">Condition over thirty years</h2><p class="ob-small">' + esc(said) +
      " Every other year's inspection from 1996, plus 2025: the lowest of the deck, superstructure, substructure and culvert ratings (7–9 good, 5–6 fair, 4 or less poor).</p>" +
      '<svg class="ob-hist-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(said) + '">' + band(7, 9, "rgba(47,125,79,.08)") + band(5, 7, "rgba(217,162,27,.08)") + band(0, 5, "rgba(179,38,30,.07)") +
      grid + lbl + '<path d="' + path + '" fill="none" stroke="#1F2A36" stroke-width="2.5" stroke-linejoin="round"/>' + dots + "</svg></section>";
  }
  // ------------------------------------------------------------------ 3. one bridge's record (bridge.html?id=ST-structure)
  function initRecord(box) {
    // a bridge's own page (bridge-<st>-<name>.html, tools/build_bridge_pages.py) names it in data-id and already holds its facts as
    // text: keep that text on screen until the record is ready, and keep its "Is it safe?" answer and county links
    var id = box.getAttribute("data-id") || new URLSearchParams(location.search).get("id") || "", st = id.split("-")[0], sn = id.slice(st.length + 1);
    if (!STATES[st] || !sn) { box.innerHTML = '<p>Open a bridge from the <a href="map.html">map</a> or the <a href="directory.html">directory</a> to see its record here.</p>'; return; }
    var keepSafe = box.querySelector(".ob-safe"), keepMore = box.querySelector(".ob-more");
    if (!box.hasAttribute("data-static")) box.innerHTML = "<p>Loading the record…</p>";
    Promise.all([nbiRecord(st, sn), getJSON("nbi/featured.json")]).then(function (a) {
      var d = a[0], r = d.rows.find(function (x) { return x[0] === sn; });
      if (!r) { box.innerHTML = "<p>There is no bridge " + esc(sn) + " in " + esc(STATES[st]) + " in the 2025 National Bridge Inventory.</p>"; return; }
      var f = a[1].find(function (p) { return p[7] === id; });
      var county = d.counties[r[C.county]] || "", where = (county ? county + ", " : "") + STATES[st], name = rname(r);
      var kind = TYPE[r[C.type]] || "Bridge", h = r[C.hist];
      document.title = name + ": " + (r[C.year] ? r[C.year] + " " : "") + tg(r[C.type]).toLowerCase() + " bridge in " + where + " | Only Bridges";
      var desc = name + " is a " + (MATG[r[C.mat]] || "").toLowerCase() + " " + kind.toLowerCase() + " bridge" + (r[C.year] ? " built in " + r[C.year] : "") + " in " + where +
        (r[C.len] ? ", " + meters(r[C.len]) + " long" : "") + ". " + (COND[r[C.cond]] ? "Condition: " + COND[r[C.cond]] + ". " : "") + (h >= 1 && h <= 3 ? HIST[h] + "." : "");
      var m = $('meta[name="description"]'); if (!m) { m = el("meta", { name: "description" }); document.head.appendChild(m); } m.setAttribute("content", desc.slice(0, 300));
      var facts = [["Structure number", r[C.id]], ["State", STATES[st]], ["County", county], ["Location", r[C.loc]], ["Carries", r[C.carries]], ["Crosses", r[C.crosses]],
        ["Year built", r[C.year]], ["Reconstructed", r[C.rebuilt]], ["Design", kind], ["Material", MAT[r[C.mat]]], ["Spans", r[C.spans]],
        ["Length", meters(r[C.len])], ["Longest span", meters(r[C.span])], ["Lanes on the bridge", r[C.lanes]],
        ["Average daily traffic", r[C.adt] ? fmt(r[C.adt]) + " vehicles" : ""], ["Owner", OWNER[r[C.owner]]], ["Toll", r[C.toll] === "1" ? "Toll bridge" : ""],
        ["Historic significance", HIST[h] || ""], ["Coordinates", r[C.lat] ? r[C.lat].toFixed(4) + ", " + r[C.lon].toFixed(4) : ""]];
      var cond = [["Overall condition", COND[r[C.cond]]], ["Deck", RATING[r[C.deck]] && r[C.deck] + " · " + RATING[r[C.deck]]], ["Superstructure", RATING[r[C.sup]] && r[C.sup] + " · " + RATING[r[C.sup]]],
        ["Substructure", RATING[r[C.sub]] && r[C.sub] + " · " + RATING[r[C.sub]]], ["Culvert", RATING[r[C.culv]] && r[C.culv] !== "N" ? r[C.culv] + " · " + RATING[r[C.culv]] : ""],
        ["Last inspection", r[C.insp]]];
      var dl = function (rows) { return '<dl class="ob-facts">' + rows.filter(function (x) { return x[1]; }).map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>"; };
      box.innerHTML = '<p class="ob-back"><a href="directory.html?st=' + st + '">← All bridges in ' + esc(STATES[st]) + "</a></p>" +
        '<p class="ob-kicker">' + esc(where) + "</p><h1>" + esc(name) + "</h1>" +
        '<p class="ob-lead">' + esc(desc) + "</p>" +
        (f ? '<p class="ob-featured">★ This is <a href="' + esc(f[3]) + '">' + esc(f[2]) + "</a>: read its story, photographs and sources on its own page.</p>" : "") +
        (h >= 1 && h <= 3 ? '<p class="ob-histnote ob-tag-' + h + '">' + esc(HIST[h]) + ' (NBI item 37). <a href="https://www.loc.gov/collections/historic-american-buildings-landscapes-and-engineering-records/?q=' + encodeURIComponent((r[C.crosses] || r[C.carries]) + " bridge " + STATES[st]) + '">Search HAER surveys at the Library of Congress</a>.</p>' : "") +
        '<div class="ob-rec-grid"><div><h2>The structure</h2>' + dl(facts) + "</div><div>" + (r[C.lat] ? '<div class="ob-minimap" role="region" aria-label="Map of the bridge and the bridges near it"></div>' : "") +
        "<h2 id=\"condition\">Condition</h2>" + dl(cond) + '<p class="ob-small">Ratings run from 9 (excellent) to 0 (failed), from the state\'s latest inspection reported to the Federal Highway Administration.</p></div></div>' +
        histChart(r[25], r[C.year]) +
        '<div class="ob-live"></div><div class="ob-wall"></div><div class="ob-around"></div><div class="ob-media"></div>' +
        '<p class="ob-small">Source: <a href="https://www.fhwa.dot.gov/bridge/nbi.cfm">FHWA National Bridge Inventory</a>, 2025 submission (public domain). Names are the inventory\'s own road and feature names. <a href="sources.html">About the data</a>.</p>';
      if (keepSafe) { var lde = $(".ob-lead", box); lde.parentNode.insertBefore(keepSafe, lde.nextSibling); }
      if (keepMore) { var mde = $(".ob-media", box); mde.parentNode.insertBefore(keepMore, mde.nextSibling); }
      // blueprints and drawings, under the bridge's introduction (an NBI record has no photo)
      // the condition review, prominently under the introduction, then blueprints and drawings
      var cc = { cond: r[C.cond], deck: r[C.deck], sup: r[C.sup], sub: r[C.sub], culv: r[C.culv], insp: r[C.insp], year: r[C.year], rebuilt: r[C.rebuilt], adt: r[C.adt] };
      (window.OBConditionAsOf ? window.OBConditionAsOf() : Promise.resolve("")).then(function (asof) {
        if (window.OBCondition) window.OBCondition($(".ob-lead", box), cc, { asof: asof, nbi: true });
        if (window.OBDrawings) window.OBDrawings($(".ob-histnote", box) || $(".ob-featured", box) || $(".ob-cr", box) || $(".ob-lead", box), { nbi: id, name: name, owner: OWNER[r[C.owner]] || "" });
      });
      if (r[C.lat]) links().then(function (LK) { var ni = LK.ni[id]; live($(".ob-live", box), { lat: r[C.lat], lon: r[C.lon], us: true, keys: [id, ni && ni[0]] }); });
      links().then(function (LK) { var q = Object.keys(LK.wd).filter(function (k) { return LK.wd[k][0] === id; })[0];
        wall($(".ob-wall", box), { key: q || "nbi:" + id, label: f ? f[2] : name, url: f ? f[3] : "bridge.html?id=" + encodeURIComponent(id), lat: r[C.lat], lon: r[C.lon], kind: tg(r[C.type]), year: r[C.year], cond: r[C.cond], place: st, county: /^\d{3}$/.test(r[C.county]) ? st + "-" + r[C.county] : "", countyName: county }); });
      if (r[C.lat]) around($(".ob-around", box), { lat: r[C.lat], lon: r[C.lon], type: tg(r[C.type]), st: st, iso: "US", nbi: id, name: name });
      links().then(function (LK) { var ni = LK.ni[id]; media($(".ob-media", box), { nbi: id, q: ni && ni[0], file: (ni && ni[1]) || (f && f[11]), lat: r[C.lat], lon: r[C.lon], radius: 150, words: (r[C.carries] + " " + r[C.crosses]).split(/\s+/) }); if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView(); }, 300); } });
      if (r[C.lat]) {
        leaflet(function (L) {
          var mm = L.map($(".ob-minimap", box), { scrollWheelZoom: false }).setView([r[C.lat], r[C.lon]], 14);
          L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(mm);
          nbiNear(r[C.lat], r[C.lon], 5).then(function (ns) {
            ns.filter(function (x) { return x.id !== sn; }).map(function (x) { return [km(r[C.lat], r[C.lon], x.lat, x.lon), x]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 8).forEach(function (n) {
              L.circleMarker([n[1].lat, n[1].lon], { radius: 5, color: "#fff", weight: 1, fillColor: HCOL.other, fillOpacity: .9 }).bindTooltip(n[1].name).on("click", function () { location.href = recUrl(n[1].st, n[1].id); }).addTo(mm); });
          });
          L.circleMarker([r[C.lat], r[C.lon]], { radius: 9, color: "#1F2A36", weight: 2, fillColor: "#D9A21B", fillOpacity: 1 }).bindTooltip(name, { permanent: false }).addTo(mm);
        });
      } else $(".ob-around", box).innerHTML = '<p class="ob-small">No coordinates in the inventory for this bridge, so its neighbours can\'t be found.</p>';
    }).catch(function (e) { box.innerHTML = "<p>The record could not be loaded (" + esc(e.message) + ").</p>"; });
  }


  // ------------------------------------------------------------------ 4. the blueprints: every HABS/HAER bridge survey with drawings or photographs
  // used by the directory ("Only bridges with blueprints" with no state) and the .ob-bpdir block (blueprints.html)
  function bpList(out, F, page, PER, pager) {
    out.innerHTML = '<p class="ob-count">Loading the surveys…</p>';
    blueprints().then(function (D) {
      var words = (F.q || "").toLowerCase().split(/\s+/).filter(Boolean);
      var list = D.rows.map(function (b, i) { return [b, i]; }).filter(function (x) {
        var b = x[0]; if (F.st && b[9] !== F.st) return false; if (F.drawings !== false && !F.photosToo && !b[3]) return false;
        if (words.length) { var t = (b[1] + " " + b[2] + " " + b[12]).toLowerCase(); for (var k = 0; k < words.length; k++) if (t.indexOf(words[k]) < 0) return false; }
        return true;
      });
      out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> bridge surveys with measured drawings" + (F.st ? " in " + esc(STATES[F.st]) : "") + ", " + fmt(list.reduce(function (s, x) { return s + x[0][3]; }, 0)) +
        ' sheets in all. Many of these bridges have since been replaced: the drawings are their record.</p>' + pager(list.length) +
        '<div class="ob-wcards ob-bpcards">' + list.slice(page * PER, page * PER + PER).map(function (x) {
          var b = x[0], st = b[10] ? b[10].split("-")[0] : "";
          return '<div class="ob-wcard ob-bpcard"><button type="button" class="ob-bp-open" data-bp="' + x[1] + '" aria-label="Open the drawings of ' + esc(b[1].split(",")[0]) + '">' +
            (b[3] ? '<img src="' + esc(b[4] + "00001_150px.jpg") + '" alt="" loading="lazy">' : b[6] ? '<img src="' + esc(b[6]) + '" alt="" loading="lazy">' : '<span class="ob-noimg"></span>') + "</button>" +
            "<b>" + esc(b[1].split(",")[0]) + "</b><span>" + esc([b[12] ? b[12] + " County" : "", STATES[b[9]] || ""].filter(Boolean).join(", ")) + " · " + esc(b[2]) + "</span>" +
            '<em class="ob-tag ob-tag-bp">📐 ' + b[3] + " sheet" + (b[3] === 1 ? "" : "s") + (b[5] ? " · " + b[5] + " photos" : "") + "</em>" +
            "<span>" + (b[10] ? '<a href="' + recUrl(st, b[10].slice(st.length + 1)) + '#blueprints">Bridge record and condition</a> · ' : "") + '<a href="https://www.loc.gov/item/' + esc(b[0]) + '/">Library of Congress</a></span></div>';
        }).join("") + "</div>" + pager(list.length) +
        '<p class="ob-small">Drawings and photographs: Historic American Buildings Survey / Historic American Engineering Record, Library of Congress Prints and Photographs Division (public domain).</p>';
      if (!out._bp) { out._bp = 1; out.addEventListener("click", function (e) { var b = e.target.closest(".ob-bp-open"); if (!b) return; var row = D.rows[+b.getAttribute("data-bp")]; if (row[3]) lightbox(sheetItems(row), 0); else location.href = "https://www.loc.gov/item/" + row[0] + "/"; }); }
    }).catch(function (e) { out.innerHTML = "<p>The surveys could not be loaded (" + esc(e.message) + ").</p>"; });
  }
  function initBpDir(box) {
    var f = el("form", { class: "ob-filters", role: "search", "aria-label": "Search the blueprints" });
    f.innerHTML = '<label class="ob-q"><span>Search</span><input type="search" name="q" placeholder="Bridge, river, county or survey number" autocomplete="off"></label>' +
      '<label><span>State</span><select name="st"><option value="">All states</option>' + Object.keys(STATES).sort(function (a, b) { return STATES[a] < STATES[b] ? -1 : 1; }).map(function (k) { return '<option value="' + k + '">' + STATES[k] + "</option>"; }).join("") + "</select></label>";
    box.appendChild(f);
    var out = el("div", { class: "ob-dir-out", "aria-live": "polite" }); box.appendChild(out);
    var page = 0, PER = 48, t;
    function pager(n) {
      if (n <= PER) return ""; var last = Math.ceil(n / PER) - 1;
      return '<nav class="ob-pager" aria-label="Pages"><button type="button" data-p="' + (page - 1) + '"' + (page ? "" : " disabled") + '>← Previous</button><span>Page ' + (page + 1) + " of " + fmt(last + 1) + '</span><button type="button" data-p="' + (page + 1) + '"' + (page < last ? "" : " disabled") + ">Next →</button></nav>";
    }
    function draw() { bpList(out, { q: f.elements.q.value, st: f.elements.st.value }, page, PER, pager); }
    f.addEventListener("submit", function (e) { e.preventDefault(); });
    f.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { page = 0; draw(); }, 200); });
    out.addEventListener("click", function (e) { var b = e.target.closest("button[data-p]"); if (!b) return; page = +b.getAttribute("data-p"); draw(); box.scrollIntoView({ behavior: "smooth" }); });
    var q = new URLSearchParams(location.search); if (q.get("st")) f.elements.st.value = q.get("st"); if (q.get("q")) f.elements.q.value = q.get("q");
    draw();
  }

  // ------------------------------------------------------------------ 5. the featured bridges' own pages (bridges-*.html): the photo gallery at the end
  function initEntry(art) {
    var file = location.pathname.split("/").pop();
    if (!/^bridges-.+\.html$/.test(file)) return;
    var wq = $('a[href*="wikidata.org/wiki/Q"]', art), q = wq ? (wq.getAttribute("href").match(/Q\d+/) || [""])[0] : "";
    Promise.all([getJSON("nbi/featured.json"), links()]).then(function (a) {
      var p = a[0].find(function (x) { return x[3] === file; }); if (!p) return;
      var nbiRow = p[7];
      var box = el("section", { class: "wrap ob-media ob-entry-media" }); art.appendChild(box);
      media(box, { nbi: nbiRow, q: q, file: p[11], lat: p[0], lon: p[1], radius: 200, words: p[2].split(/\s+/) });
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ Bridges near me (near.html, .ob-nearme)
  // The visitor's location (asked by the browser, never sent anywhere but used on the page) or a place they type
  // (looked up with OpenStreetMap's Nominatim), then the nearest bridges from the inventory tiles, Wikidata and
  // OpenStreetMap, on a map and in a list.
  function initNearMe(box) {
    box.innerHTML = '<form class="ob-nm-form"><button type="button" class="ob-nm-gps">📍 Use my location</button><span class="ob-nm-or">or</span>' +
      '<label class="ob-sr" for="ob-nm-q">A town, address or landmark</label><input id="ob-nm-q" type="search" placeholder="Type a town, address or landmark" autocomplete="off">' +
      '<button type="submit">Find bridges</button></form><p class="ob-nm-msg ob-small" role="status">Your location stays in your browser: it is only used to sort the bridges.</p>' +
      '<div class="ob-nm-map" hidden></div><div class="ob-around ob-nm-list"></div>';
    var msg = $(".ob-nm-msg", box), mapEl = $(".ob-nm-map", box), list = $(".ob-nm-list", box), map = null, layer = null;
    function go(lat, lon, label) {
      msg.textContent = "Finding the bridges near " + label + "…";
      Promise.all([getJSON("nbi/summary.json"), getJSON("osm/index.json").catch(function () { return []; })]).then(function (a) {
        var geo = a[0].geo || {}, st = "", iso = "", best = 1e9;
        Object.keys(geo).forEach(function (k) { var g = geo[k]; if (lat >= g[2] && lat <= g[4] && lon >= g[3] && lon <= g[5]) { var ar = (g[4] - g[2]) * (g[5] - g[3]); if (ar < best) { best = ar; st = k; } } });
        if (st) iso = "US";
        else { best = 1e9; a[1].forEach(function (c) { if (lat >= c[3] && lat <= c[5] && lon >= c[4] && lon <= c[6]) { var ar = (c[5] - c[3]) * (c[6] - c[4]); if (ar < best) { best = ar; iso = c[0]; } } }); }
        if (!iso) { msg.textContent = "No bridges in our catalogues near " + label + " yet."; return; }
        mapEl.hidden = false;
        leaflet(function (L) {
          if (!map) { map = L.map(mapEl, { scrollWheelZoom: false }); L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); }
          map.setView([lat, lon], 12);
          if (layer) layer.remove(); layer = L.layerGroup().addTo(map);
          L.circleMarker([lat, lon], { radius: 10, color: "#fff", weight: 3, fillColor: "#2E6F95", fillOpacity: 1 }).bindTooltip("You are here").addTo(layer);
          around(list, { lat: lat, lon: lon, st: st, iso: iso, r: 30, title: "Bridges near " + label, from: label === "you" ? "you" : label, where: "the area", noLike: true, done: function (all) {
            msg.textContent = all.length ? "The nearest " + fmt(Math.min(all.length, 60)) + " of " + fmt(all.length) + " bridges around " + label + "." : "No bridges found within about 30 km of " + label + ".";
            var pts = [[lat, lon]];
            all.slice(0, 60).forEach(function (b) {
              pts.push([b.lat, b.lon]);
              L.circleMarker([b.lat, b.lon], { radius: 6, color: "#fff", weight: 1.5, fillColor: b.cond === "P" ? "#B3261E" : b.cond === "F" ? "#D9A21B" : b.cond === "G" ? "#2F7D4F" : "#E07B39", fillOpacity: .95 })
                .bindTooltip(b.name + (b.year ? " (" + b.year + ")" : "")).on("click", function () { location.href = b.href; }).addTo(layer);
            });
            if (pts.length > 1) map.fitBounds(pts.slice(0, 26), { padding: [30, 30], maxZoom: 15 });
          } });
        });
      }).catch(function (e) { msg.textContent = "The bridges could not be loaded (" + e.message + ")."; });
    }
    $(".ob-nm-gps", box).addEventListener("click", function () {
      if (!navigator.geolocation) { msg.textContent = "This browser can't share its location: type a place instead."; return; }
      msg.textContent = "Asking your browser where you are…";
      navigator.geolocation.getCurrentPosition(function (p) { go(p.coords.latitude, p.coords.longitude, "you"); },
        function () { msg.textContent = "The location wasn't shared. Type a town or address instead."; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
    });
    $(".ob-nm-form", box).addEventListener("submit", function (e) {
      e.preventDefault();
      var q = $("#ob-nm-q", box).value.trim(); if (!q) return;
      msg.textContent = "Looking up " + q + "…";
      fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "en" } }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j.length) { msg.textContent = "Couldn't find " + q + ". Try a town and country."; return; }
        var nm = String(j[0].display_name || q).split(",").slice(0, 2).join(",");
        history.replaceState(null, "", "?q=" + encodeURIComponent(q));
        go(+j[0].lat, +j[0].lon, nm);
      }).catch(function () { msg.textContent = "The place search isn't answering. Try again, or use your location."; });
    });
    var q0 = new URLSearchParams(location.search).get("q");
    if (q0) { $("#ob-nm-q", box).value = q0; $(".ob-nm-form", box).dispatchEvent(new Event("submit", { cancelable: true })); }
  }

  // ------------------------------------------------------------------ moderation (mod.html, .ob-mod): photos, comments, graffiti and the forum
  // The moderator key (secret MODKEY of the wall Worker) is typed here and kept in this browser tab only (sessionStorage).
  function initMod(box) {
    var key = ""; try { key = sessionStorage.getItem("ob-mod-key") || ""; } catch (e) {}
    box.innerHTML = '<form class="ob-mod-bar"><label class="ob-sr" for="ob-mod-k">Moderator key</label><input id="ob-mod-k" type="password" placeholder="Moderator key" autocomplete="off" value="' + esc(key) + '">' +
      '<select name="kind" aria-label="What to moderate"><option value="photo">Photos</option><option value="comment">Photo comments</option><option value="tag">Graffiti</option><option value="thread">Forum threads</option><option value="post">Forum replies</option><option value="fpic">Forum pictures</option><option value="user">Profiles</option></select>' +
      '<select name="only" aria-label="Which ones"><option value="all">Newest</option><option value="reported">Reported</option><option value="hidden">Hidden</option></select><button type="submit">Show</button></form>' +
      '<p class="ob-small ob-mod-msg" role="status"></p><div class="ob-mod-list"></div>';
    var f = $(".ob-mod-bar", box), list = $(".ob-mod-list", box), msg = $(".ob-mod-msg", box), urls = [];
    function H() { return { "X-Mod-Key": key, "Content-Type": "application/json" }; }
    function load() {
      key = $("#ob-mod-k", box).value.trim(); try { sessionStorage.setItem("ob-mod-key", key); } catch (e) {}
      var kind = f.kind.value; msg.textContent = "Loading…";
      fetch(WALL + "/mod/list?kind=" + kind + "&only=" + f.only.value, { headers: H() }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.error) { msg.textContent = j.error; list.innerHTML = ""; return; }
        urls.forEach(URL.revokeObjectURL); urls = [];
        msg.textContent = j.items.length + " shown, newest first.";
        list.innerHTML = j.items.map(function (x) {
          return '<div class="ob-mod-item' + (x.hidden ? " hidden" : "") + '" id="m' + x.id + '">' + (kind === "photo" || kind === "fpic" ? '<img alt="" data-id="' + x.id + '">' : "") +
            "<p><b>" + esc(x.name || "Visitor") + "</b> " + esc(x.title ? x.title + ": " : "") + esc(x.msg || x.caption || "") + "</p><p class=\"ob-small\">" + ago(x.t) + " · " + (x.url ? '<a href="' + esc(x.url) + '">' + esc(x.label || x.bridge) + "</a>" :
              kind === "thread" ? '<a href="forum.html?t=' + x.id + '">thread</a>' : kind === "post" ? '<a href="forum.html?t=' + x.thread + "#p" + x.id + '">in thread ' + x.thread + "</a>" : kind === "user" || kind === "fpic" ? '<a href="profile.html?u=' + (x.uid || x.id) + '">profile</a>' : esc(x.label || x.bridge || "photo " + x.photo)) +
            " · " + x.reports + " report" + (x.reports === 1 ? "" : "s") + (x.hidden ? " · <b>hidden</b>" : "") + '</p><div class="ob-fan-row">' +
            '<button type="button" data-a="' + (x.hidden ? "show" : "hide") + '" data-id="' + x.id + '">' + (x.hidden ? "Show" : "Hide") + '</button><button type="button" class="ob-mod-del" data-a="delete" data-id="' + x.id + '">Delete</button></div></div>';
        }).join("");
        if (kind === "photo" || kind === "fpic") [].forEach.call(list.querySelectorAll("img[data-id]"), function (im) {
          fetch(WALL + (kind === "fpic" ? "/fp/" : "/p/") + im.getAttribute("data-id") + "/t.jpg", { headers: { "X-Mod-Key": key } }).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) { var u = URL.createObjectURL(b); urls.push(u); im.src = u; } });
        });
      }).catch(function () { msg.textContent = "The moderation service isn't answering."; });
    }
    f.addEventListener("submit", function (e) { e.preventDefault(); load(); });
    list.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-a]"); if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "delete" && !confirm("Delete this for good? It can't be undone.")) return;
      fetch(WALL + "/mod", { method: "POST", headers: H(), body: JSON.stringify({ kind: f.kind.value, id: +b.getAttribute("data-id"), action: a }) }).then(function (r) { return r.json(); })
        .then(function (j) { if (j.error) msg.textContent = j.error; else load(); });
    });
    if (key) load();
  }
  document.querySelectorAll(".ob-map").forEach(initMap);
  document.querySelectorAll(".ob-mod").forEach(initMod);
  document.querySelectorAll(".ob-bpdir").forEach(initBpDir);
  document.querySelectorAll(".ob-camdir").forEach(initCamDir);
  document.querySelectorAll(".ob-wallfeed").forEach(initWallFeed);
  if (/(^|\/)(index\.html)?$/.test(location.pathname)) initHomePics();
  document.querySelectorAll(".tw-entry").forEach(initEntry);
  document.querySelectorAll(".ob-dir").forEach(initDir);
  document.querySelectorAll(".ob-record").forEach(initRecord);
  document.querySelectorAll(".ob-nearme").forEach(initNearMe);
})();

/* Header logo: the CMS emits the 320 px copy as src. On 2x screens (phones) use the 1600 px file only once it has
   actually loaded: the published site doesn't always carry the 1600 px copy, and a 404 in srcset leaves a broken image.
   If a srcset (ours or the CMS's) ever fails, drop it and fall back to the 320 px src. */
(function () {
  var img = document.querySelector(".top .brand img, .tc-brand img");
  if (!img) return;
  if (!(img.getAttribute("alt") || "").trim()) img.setAttribute("alt", "Only Bridges");
  var src = img.getAttribute("src") || "";
  function fallback() {
    if (!img.getAttribute("srcset")) return;
    img.removeAttribute("srcset");
    img.src = src;
  }
  img.addEventListener("error", fallback);
  if (img.complete && img.getAttribute("srcset") && !img.naturalWidth) fallback();
  if (img.getAttribute("srcset") || (window.devicePixelRatio || 1) < 1.5) return;
  var src1600 = src.replace(/-320(\.(?:webp|avif|png|jpe?g))/i, "-1600$1");
  if (src1600 === src) return;
  var probe = new Image();
  probe.onload = function () { if (probe.naturalWidth) img.setAttribute("srcset", src + " 1x, " + src1600 + " 2x"); };
  probe.src = src1600;
})();

/* ===================== BLUEPRINTS AND DRAWINGS (data: nbi/drawings.json, tools/drawings.py) =====================
   window.OBDrawings(after, keys) puts a "Blueprints and drawings" panel right after the element `after` (the bridge's photo,
   or the heading on a record without one). keys: { nbi: "ST-structure", q: "Q…", name, owner }.
   HAER measured drawings (Library of Congress, public domain) show as sheet thumbnails linking to the full-size sheets;
   Wikidata plan/section/schematic files come from Wikimedia Commons. With nothing on file the panel says so and links the
   searches, and who holds the construction plans. Featured pages (bridges-*.html, world-bridges-*.html) get it by themselves. */
(function () {
  "use strict";
  function root() { var sj = [].filter.call(document.scripts, function (s) { return /site\.js(\?|$)/.test(s.src); })[0]; return sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var data = null;
  // without nbi/drawings.json (tools/drawings.py), the HAER sheets come from nbi/blueprints.json + nbi/links.json (tools/link_nbi.py)
  function fromBlueprints() {
    var get = function (p) { return fetch(root() + p).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); }); };
    return Promise.all([get("nbi/blueprints.json"), get("nbi/links.json")]).then(function (a) {
      var B = a[0].rows, L = a[1], D = { items: {}, nbi: {}, wd: {} };
      B.forEach(function (b) { D.items[b[0]] = [b[2], b[1], b[3], b[4] ? b[4].replace(TILE, "").replace(/\/sheet\/$/, "") : "", b[5], "", 0]; });
      Object.keys(L.bp).forEach(function (k) { var ids = L.bp[k].map(function (i) { return B[i][0]; }); if (/^Q\d+$/.test(k)) D.wd[k] = { haer: ids, files: [] }; else D.nbi[k] = ids; });
      return D;
    }).catch(function () { return { items: {}, nbi: {}, wd: {} }; });
  }
  function load() { return data || (data = fetch(root() + "nbi/drawings.json").then(function (r) { return r.ok ? r.json() : fromBlueprints(); }).catch(fromBlueprints)); }
  var TILE = "https://tile.loc.gov/storage-services/service/pnp/habshaer/";
  var KIND = { plan: "Plan view", section: "Sectional view", schematic: "Schematic drawing" };
  function survey(id, it, site) {
    // it = [shelf, title, sheets, sheet_dir, photos, data_pdf, stems]
    var n = it[2], name = (it[1] || "").split(",")[0], shelf = it[0] || id.toUpperCase(), html = "";
    if (n && it[3]) {
      var stems = it[6] || [], show = Math.min(n, 8), cells = "";
      for (var i = 0; i < show; i++) {
        var stem = stems[i] || ("0000" + (i + 1)).slice(-5);
        cells += '<a class="ob-sheet" href="https://www.loc.gov/resource/hhh.' + esc(id) + '.sheet/?sp=' + (i + 1) + '" title="Sheet ' + (i + 1) + " of " + n + '">' +
          '<img src="' + TILE + esc(it[3]) + "/sheet/" + esc(stem) + 'r.jpg" alt="' + esc(name) + ", drawing sheet " + (i + 1) + " of " + n + '" loading="lazy"><span>Sheet ' + (i + 1) + "</span></a>";
      }
      html += '<div class="ob-sheets">' + cells + "</div>";
    }
    html += '<p class="ob-small">' + (site ? "<b>Drawn for the bridge at this site</b> under another name; the present bridge may be a later replacement. " : "") +
      (n ? "<b>" + n + " measured drawing sheet" + (n > 1 ? "s" : "") + "</b>" : "No drawing sheets") + (it[4] ? ", " + it[4] + " photograph" + (it[4] > 1 ? "s" : "") : "") +
      (it[5] ? ' and a <a href="' + esc(it[5]) + '">written history (PDF)</a>' : "") + " from " + esc(shelf) + ", " + esc(name) +
      ': <a href="https://www.loc.gov/item/' + esc(id) + '/">the full survey at the Library of Congress</a>' + (n > 8 ? " (all " + n + " sheets, full size and as TIFF)" : "") + ". Public domain.</p>";
    return html;
  }
  // ---------- the condition review: a card at the top of every bridge page ----------
  // c = { cond: "G"|"F"|"P", deck, sup, sub, culv (NBI 0-9 or "N"), insp: "YYYY-MM", year, rebuilt, adt } or null (no NBI record)
  var RWORD = { 9: "excellent", 8: "very good", 7: "good", 6: "satisfactory", 5: "fair", 4: "poor", 3: "serious", 2: "critical", 1: "imminent failure", 0: "failed" };
  var cond = null;
  function loadCond() { return cond || (cond = fetch(root() + "nbi/condition.json").then(function (r) { return r.ok ? r.json() : { c: {} }; }).catch(function () { return { c: {} }; })); }
  function months(a, b) { if (!a || !b) return 0; var x = a.split("-"), y = b.split("-"); return (+y[0] - +x[0]) * 12 + (+y[1] - +x[1]); }
  window.OBCondition = function (after, c, opt) {
    opt = opt || {};
    if (!after || !after.parentNode) return null;
    var box = document.createElement("section"), html;
    box.setAttribute("aria-label", "Condition review");
    if (!c || !c.cond) {
      box.className = "ob-cr ob-cr-N";
      html = '<div class="ob-cond-badge"><span class="ob-cond-word">Not rated</span></div><div class="ob-cond-body"><h2>Condition review</h2><p class="ob-cond-sum">' +
        esc(opt.world ? "No public inspection record. Condition ratings are published for U.S. highway bridges only (the FHWA National Bridge Inventory); most other countries keep their inspections private." :
          opt.nbi ? "This bridge's record carries no condition rating." :
          "No public inspection record. This bridge is not in the National Bridge Inventory (it is not a public highway bridge, or it was not matched to one), so no condition ratings are published for it.") + "</p></div>";
      box.innerHTML = html; after.parentNode.insertBefore(box, after.nextSibling); return box;
    }
    var parts = [["Deck", c.deck], ["Superstructure", c.sup], ["Substructure", c.sub], ["Culvert", c.culv]].filter(function (p) { return p[1] !== "N" && p[1] !== "" && p[1] != null && RWORD[p[1]]; });
    var low = parts.reduce(function (m, p) { return !m || +p[1] < +m[1] ? p : m; }, null);
    var word = { G: "Good", F: "Fair", P: "Poor" }[c.cond] || "Not rated";
    var sum = c.cond === "G" ? "In good condition: every main part of the structure rates 7 (good) or better." :
      c.cond === "F" ? "Fair: structurally sound, with some wear. The weakest part, the " + low[0].toLowerCase() + ", rates " + low[1] + " (" + RWORD[low[1]] + ")." :
      c.cond === "P" ? "Poor: the " + (low ? low[0].toLowerCase() + " rates " + low[1] + " (" + RWORD[low[1]] + ")" : "structure shows advanced deterioration") +
        ". A poor rating does not mean the bridge is unsafe (unsafe bridges are closed or weight-posted), but it needs major repair or replacement." : "";
    if (low && +low[1] <= 2) sum += " A rating this low is critical: the bridge may be closed or under close watch.";
    var age = c.year ? (2025 - c.year) : 0, notes = [];
    if (c.year) notes.push("Built " + c.year + (age > 0 ? " (" + age + " years old)" : "") + (c.rebuilt ? ", reconstructed " + c.rebuilt : ""));
    if (c.adt) notes.push(Number(c.adt).toLocaleString("en-US") + " vehicles a day");
    var gap = months(c.insp, opt.asof);
    var bars = parts.map(function (p) { var v = +p[1], k = v >= 7 ? "G" : v >= 5 ? "F" : "P";
      return '<li><span class="ob-cb-l">' + esc(p[0]) + '</span><span class="ob-cb-t"><i class="ob-cb-' + k + '" style="width:' + Math.round(v / 9 * 100) + '%"></i></span><span class="ob-cb-v">' + v + "/9 · " + esc(RWORD[v]) + "</span></li>"; }).join("");
    box.className = "ob-cr ob-cr-" + c.cond;
    box.innerHTML = '<div class="ob-cond-badge"><span class="ob-cond-word">' + word + "</span>" + (low ? '<span class="ob-cond-score">' + low[1] + "/9</span>" : "") + '<span class="ob-cond-lab">overall condition</span></div>' +
      '<div class="ob-cond-body"><h2>Condition review</h2><p class="ob-cond-sum">' + esc(sum) + "</p>" + (bars ? '<ul class="ob-cond-bars">' + bars + "</ul>" : "") +
      (notes.length ? '<p class="ob-cond-notes">' + esc(notes.join(" · ")) + "</p>" : "") +
      '<p class="ob-small">From the state\'s latest inspection on file' + (c.insp ? " (" + esc(c.insp) + ")" : "") + ", reported to the Federal Highway Administration (National Bridge Inventory, 2025). Ratings run from 9 (excellent) to 0 (failed); the overall rating is the lowest of the main parts." +
      (gap > 24 ? " This inspection is " + gap + " months older than the newest in the inventory: the bridge may be on a longer inspection cycle, or a newer report is not yet published." : "") +
      " A summary of public inspection data, not an engineering assessment.</p></div>";
    after.parentNode.insertBefore(box, after.nextSibling);
    return box;
  };
  window.OBConditionAsOf = function () { return loadCond().then(function (d) { return d.asof || ""; }); };
  window.OBDrawings = function (after, k) {
    if (!after || !after.parentNode) return;
    var box = document.createElement("section"); box.className = "ob-drawings"; box.id = "blueprints"; box.setAttribute("aria-label", "Blueprints and drawings");
    box.innerHTML = "<h2>Blueprints and drawings</h2><p class=\"ob-small\">Looking for drawings…</p>";
    after.parentNode.insertBefore(box, after.nextSibling);
    load().then(function (D) {
      var ids = [], seen = {};
      (D.nbi[k.nbi] || []).concat(((D.wd[k.q] || {}).haer) || []).forEach(function (x) { var id = x.replace(/^~/, ""); if (seen[id] !== undefined) { if (x[0] !== "~") seen[id] = false; return; } seen[id] = x[0] === "~"; ids.push(id); });
      var files = ((D.wd[k.q] || {}).files) || [], html = "";
      ids.forEach(function (id) { if (D.items[id]) html += survey(id, D.items[id], seen[id]); });
      if (files.length) {
        html += '<div class="ob-sheets">' + files.slice(0, 8).map(function (f) {
          var page = "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(f[0].replace(/ /g, "_"));
          return '<a class="ob-sheet" href="' + page + '"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f[0].replace(/ /g, "_")) + '?width=330" alt="' +
            esc((k.name || "Bridge") + ", " + (KIND[f[1]] || "drawing").toLowerCase()) + '" loading="lazy"><span>' + esc(KIND[f[1]] || "Drawing") + "</span></a>";
        }).join("") + '</div><p class="ob-small">From Wikimedia Commons, linked from <a href="https://www.wikidata.org/wiki/' + esc(k.q) + '">Wikidata ' + esc(k.q) + "</a>; follow a drawing for its author and licence.</p>";
      }
      var name = k.name || "", qs = encodeURIComponent(name);
      if (!html) html = "<p>No published blueprints or measured drawings are on file for this bridge." +
        (k.owner ? " Its construction plans are held by its owner (" + esc(k.owner) + "), which may share them on request; many state transportation departments keep plan archives." :
          " Construction plans are usually held by the bridge's owner or builder.") + "</p>";
      html += '<p class="ob-small ob-dsearch">Search for more: <a href="https://www.loc.gov/collections/historic-american-buildings-landscapes-and-engineering-records/?q=' + qs + '&fa=online-format:image">HAER and HABS drawings</a> · ' +
        '<a href="https://commons.wikimedia.org/w/index.php?ns6=1&search=' + encodeURIComponent(name + " drawing OR plan OR elevation") + '">drawings on Wikimedia Commons</a></p>';
      box.innerHTML = "<h2>Blueprints and drawings</h2>" + html;
    });
  };
  // featured pages: the CMS renders the photo; the panel goes right under it
  var path = location.pathname.split("/").pop() || "";
  if (/^(world-)?bridges-.+\.html$/.test(path)) {
    var main = document.querySelector("main") || document.body;
    var wd = main.querySelector('a[href*="wikidata.org/wiki/Q"]'), q = wd ? (wd.getAttribute("href").match(/Q\d+/) || [""])[0] : "";
    var rec = main.querySelector('a[href*="bridge.html?id="]'), nbi = rec ? decodeURIComponent((rec.getAttribute("href").match(/id=([^&#]+)/) || ["", ""])[1]) : "";
    var img = main.querySelector('img[src*="/media/bridge-"], img[src*="/media/world-"]') || main.querySelector("article img, .entry img");
    var h1 = main.querySelector("h1");
    var at = img ? (img.closest("figure") || img.closest("picture") || img) : h1;
    var nm = h1 ? h1.textContent.trim() : document.title.split("|")[0].trim();
    if (at) loadCond().then(function (d) {
      var x = nbi && d.c[nbi], c = x ? { cond: x[0], deck: x[1], sup: x[2], sub: x[3], culv: x[4], insp: x[5], year: x[6], rebuilt: x[7], adt: x[8] } : null;
      var card = window.OBCondition(at, c, { asof: d.asof, world: /^world-/.test(path), nbi: !!nbi }) || at;
      if (q || nbi) window.OBDrawings(card, { q: q, nbi: nbi, name: nm });
    });
  }
})();

/* Featured pages (bridges-*.html, world-bridges-*.html): the CMS lays out the photo and the facts as a two-column grid.
   The condition card and the drawings panel land in that grid as cells of their own, so each row grew to the tallest cell
   and left holes. Group them into two columns instead: the photo and the condition card lead them, the facts and the drawings
   go to whichever column is shorter.
   On one-column screens the groups dissolve (display: contents) and CSS orders photo, card, facts, drawings. */
(function () {
  "use strict";
  document.querySelectorAll(".tw-entry-grid").forEach(function (g) {
    var L = document.createElement("div"), R = document.createElement("div");
    L.className = "ob-col ob-col-l"; R.className = "ob-col ob-col-r";
    var ITEMS = ".tw-entry-pic, .ob-cr, .ob-emap, .tw-entry-facts, .ob-drawings";
    var map = entryMap(g);
    entryAround(g);
    // the photo leads the left column and the condition card the right; the facts and the drawings each go to the shorter side
    function tidy() {
      var all = [].slice.call(g.querySelectorAll(ITEMS)).filter(function (el) { return el.parentNode === g || el.parentNode === L || el.parentNode === R; });
      var pick = function (sel) { return all.filter(function (el) { return el.matches(sel); })[0]; };
      var pic = pick(".tw-entry-pic"), card = pick(".ob-cr"), facts = pick(".tw-entry-facts"), draw = pick(".ob-drawings"), emap = map && pick(".ob-emap");
      if (L.parentNode !== g) g.insertBefore(L, g.firstChild);
      if (R.parentNode !== g) g.insertBefore(R, L.nextSibling);
      var h = function (el) { return el ? el.getBoundingClientRect().height : 0; };
      var hl = h(pic), hr = h(card) + h(emap), want = { l: [pic], r: [card, emap] };   // the map always sits in the right column
      [facts, draw].filter(Boolean).sort(function (a, b) { return h(b) - h(a); }).forEach(function (el) {
        if (hl <= hr) { want.l.push(el); hl += h(el); } else { want.r.push(el); hr += h(el); }
      });
      // keep the page order inside each column: photo/card, the map, then facts, then drawings
      var rank = function (el) { return el === pic || el === card ? 0 : el === emap ? 0.5 : el === facts ? 1 : 2; };
      [[L, want.l], [R, want.r]].forEach(function (c) {
        c[1].filter(Boolean).sort(function (a, b) { return rank(a) - rank(b); }).forEach(function (el, k) {
          if (c[0].children[k] !== el) c[0].insertBefore(el, c[0].children[k] || null);
        });
      });
    }
    tidy();
    // the card and the panel arrive later (after their data loads): regroup whenever the grid changes
    var mo = new MutationObserver(function () { mo.disconnect(); tidy(); mo.observe(g, { childList: true, subtree: true }); });
    mo.observe(g, { childList: true, subtree: true });
    // and again once the photo has its height, and when the window changes size
    [].forEach.call(g.querySelectorAll("img"), function (im) { if (!im.complete) im.addEventListener("load", tidy); });
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(tidy, 200); });
  });

  // a small map of the bridge for the right column, from the Latitude and Longitude in the page's facts
  // the nearest bridges and the ones like it, after the grid (needs the shared module in the first part of this file)
  function entryAround(g) {
    var f = {};
    [].forEach.call(g.querySelectorAll(".tw-entry-facts dt"), function (dt) { f[dt.textContent.trim().toLowerCase()] = ((dt.nextElementSibling || {}).textContent || "").trim(); });
    var lat = parseFloat(f.latitude), lon = parseFloat(f.longitude);
    if (isNaN(lat) || isNaN(lon) || !window.OBX) return;
    var wq = document.querySelector('main a[href*="wikidata.org/wiki/Q"]'), q = wq ? (wq.getAttribute("href").match(/Q\d+/) || [""])[0] : "";
    var nbi = (f["nbi structure"] || "").replace(/\s+/g, ""), box = document.createElement("div"); box.className = "ob-around ob-entry-around";
    g.parentNode.insertBefore(box, g.nextSibling);
    var lv = document.createElement("div"); lv.className = "ob-live ob-entry-live"; g.parentNode.insertBefore(lv, box);
    window.OBX.live(lv, { lat: lat, lon: lon, us: !!f.state, keys: [nbi, q] });
    var wl = document.createElement("div"); wl.className = "ob-wall ob-entry-wall"; g.parentNode.insertBefore(wl, box);
    var ttl = document.querySelector("main h1");   // the page's own title: "name" is only set further down
    var stC = Object.keys(OBSTATES).filter(function (k) { return OBSTATES[k] === f.state; })[0] || "";
    window.OBX.wall(wl, { key: q || (nbi ? "nbi:" + nbi : ""), label: ttl ? ttl.textContent.trim() : "", url: location.pathname.split("/").pop(), lat: lat, lon: lon, kind: f.type || "", year: parseInt(f["year built"] || f.opened || f.built || "", 10) || 0, place: stC });
    var h1 = document.querySelector("main h1"), name = h1 ? h1.textContent.trim() : "";
    var stCode = Object.keys(OBSTATES).filter(function (k) { return OBSTATES[k] === f.state; })[0] || "";
    if (stCode) return window.OBX.around(box, { lat: lat, lon: lon, type: f.type, st: stCode, iso: "US", nbi: nbi, q: q, name: name });
    window.OBX.getJSON("world/countries.json").then(function (cs) {
      var c = cs.filter(function (x) { return x[1] === f.country; })[0];
      window.OBX.around(box, { lat: lat, lon: lon, type: f.type, st: "", iso: c ? c[0] : "", q: q, name: name });
    }).catch(function () { box.remove(); });
  }
  function entryMap(g) {
    var ll = {};
    [].forEach.call(g.querySelectorAll(".tw-entry-facts dt"), function (dt) { var k = dt.textContent.trim().toLowerCase(), v = parseFloat((dt.nextElementSibling || {}).textContent); if (!isNaN(v)) ll[k] = v; });
    var lat = ll.latitude, lon = ll.longitude;
    if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    var box = document.createElement("section"); box.className = "ob-emap"; box.setAttribute("aria-label", "Map of the bridge");
    box.innerHTML = '<div class="ob-emap-map"></div><p class="ob-small">' + lat.toFixed(4) + ", " + lon.toFixed(4) + ' · <a href="https://www.openstreetmap.org/?mlat=' + lat + "&mlon=" + lon + "#map=16/" + lat + "/" + lon + '">Open in OpenStreetMap</a></p>';
    g.appendChild(box);
    var root = (function () { var sj = [].filter.call(document.scripts, function (s) { return /site\.js(\?|$)/.test(s.src); })[0]; return sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : ""; })();
    function draw(L) {
      var m = L.map(box.querySelector(".ob-emap-map"), { scrollWheelZoom: false, attributionControl: true }).setView([lat, lon], 14);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      L.circleMarker([lat, lon], { radius: 9, color: "#1F2A36", weight: 2, fillColor: "#D9A21B", fillOpacity: 1 }).addTo(m);
      // the column may move the map after it is drawn: keep the tiles filling the box
      if (window.ResizeObserver) new ResizeObserver(function () { m.invalidateSize(); }).observe(box);
    }
    if (window.L && window.L.map) draw(window.L);
    else {
      if (!document.querySelector("link[href*='vendor/leaflet.css']")) { var c = document.createElement("link"); c.rel = "stylesheet"; c.href = root + "vendor/leaflet.css"; document.head.appendChild(c); }
      var sc = document.createElement("script"); sc.src = root + "vendor/leaflet.js"; sc.onload = function () { draw(window.L); }; document.head.appendChild(sc);
    }
    return box;
  }
})();

/* ===================== A HISTORY OF BRIDGES (.ob-hist on history.html; markup: tools/build_history.py) =====================
   Things rise into view as they scroll in, the timeline's spine fills as you read, the span records grow and count up.
   Without JavaScript, or for people who ask for less motion, everything is simply there. */
(function () {
  "use strict";
  var box = document.querySelector(".ob-hist");
  if (!box) return;
  // the drawings (the CMS strips <svg> from page HTML, so they live here; same as SVG/HERO_SVG in tools/build_history.py)
  var ART = {"beam": "<svg viewBox=\"0 0 220 110\" aria-hidden=\"true\"><path class=\"g\" d=\"M10 92h200\"/><rect class=\"p\" x=\"30\" y=\"58\" width=\"12\" height=\"34\"/><rect class=\"p\" x=\"178\" y=\"58\" width=\"12\" height=\"34\"/><rect class=\"d\" x=\"20\" y=\"46\" width=\"180\" height=\"12\"/><path class=\"c\" d=\"M40 42h140\"/><path class=\"t\" d=\"M40 62h140\"/><path class=\"l\" d=\"M110 6v32\"/><path class=\"lh\" d=\"M104 30l6 8 6-8\"/></svg>", "arch": "<svg viewBox=\"0 0 220 110\" aria-hidden=\"true\"><path class=\"g\" d=\"M10 92h200\"/><path class=\"d\" d=\"M20 40h180\" stroke-width=\"8\"/><path class=\"s\" d=\"M30 92 Q110 -4 190 92\"/><path class=\"c\" d=\"M30 92 Q110 0 190 92\"/><path class=\"l\" d=\"M110 4v26\"/><path class=\"lh\" d=\"M104 22l6 8 6-8\"/><path class=\"f\" d=\"M30 92l-16 6M190 92l16 6\"/></svg>", "truss": "<svg viewBox=\"0 0 220 110\" aria-hidden=\"true\"><path class=\"g\" d=\"M10 92h200\"/><path class=\"d\" d=\"M20 70h180\" stroke-width=\"6\"/><path class=\"s\" d=\"M20 70L50 30L80 70L110 30L140 70L170 30L200 70M50 30h120\"/><path class=\"c\" d=\"M50 30h120\"/><path class=\"t\" d=\"M20 70h180\"/><path class=\"l\" d=\"M110 2v22\"/><path class=\"lh\" d=\"M104 16l6 8 6-8\"/></svg>", "cantilever": "<svg viewBox=\"0 0 220 110\" aria-hidden=\"true\"><path class=\"g\" d=\"M10 92h200\"/><path class=\"s\" d=\"M60 92V30M160 92V30M20 60L60 30L100 60M120 60L160 30L200 60M20 60h80M120 60h80M100 60h20\"/><path class=\"t\" d=\"M20 60L60 30L100 60M120 60L160 30L200 60\"/><path class=\"d\" d=\"M10 62h200\" stroke-width=\"5\"/><path class=\"l\" d=\"M110 18v30\"/><path class=\"lh\" d=\"M104 40l6 8 6-8\"/></svg>", "suspension": "<svg viewBox=\"0 0 220 110\" aria-hidden=\"true\"><path class=\"g\" d=\"M10 92h200\"/><path class=\"s\" d=\"M55 92V14M165 92V14\"/><path class=\"t\" d=\"M8 70 Q30 60 55 14 Q110 82 165 14 Q190 60 212 70\"/><path class=\"h\" d=\"M75 38v30M95 52v16M110 56v12M125 52v16M145 38v30\"/><path class=\"d\" d=\"M8 70h204\" stroke-width=\"5\"/><path class=\"l\" d=\"M110 80v-0\"/></svg>", "stayed": "<svg viewBox=\"0 0 220 110\" aria-hidden=\"true\"><path class=\"g\" d=\"M10 92h200\"/><path class=\"s\" d=\"M110 92V8\"/><path class=\"t\" d=\"M110 12L20 68M110 20L45 68M110 28L70 68M110 12L200 68M110 20L175 68M110 28L150 68\"/><path class=\"d\" d=\"M10 70h200\" stroke-width=\"5\"/></svg>", "hero": "<svg class=\"obh-hero-art\" viewBox=\"0 0 800 220\" aria-hidden=\"true\"><path class=\"obh-w\" d=\"M0 196 Q100 186 200 196 T400 196 T600 196 T800 196\"/><path class=\"obh-line a1\" d=\"M20 170 Q90 90 160 170\"/><path class=\"obh-line a1\" d=\"M160 170 Q230 90 300 170\"/><path class=\"obh-line a2\" d=\"M300 168V40M520 168V40\"/><path class=\"obh-line a3\" d=\"M300 46 Q410 160 520 46\"/><path class=\"obh-line a3\" d=\"M240 120 Q270 90 300 46M520 46 Q560 90 600 120\"/><path class=\"obh-line a4\" d=\"M330 70v52M360 92v30M390 108v14M430 108v14M460 92v30M490 70v52\"/><path class=\"obh-line a5\" d=\"M20 170h260M240 122h360\"/><path class=\"obh-line a6\" d=\"M680 168V58M680 64L610 122M680 76L635 122M680 64L760 122M680 76L725 122M600 122h180\"/></svg>"};
  [].forEach.call(box.querySelectorAll(".obh-art"), function (el) { var k = (el.className.match(/obh-art-(\w+)/) || [])[1]; if (ART[k]) el.outerHTML = ART[k]; });
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("IntersectionObserver" in window)) return;
  box.classList.add("obh-js");
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in"); io.unobserve(e.target);
      var m = e.target.querySelector(".obh-bar-m");
      if (m) count(m);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
  [].forEach.call(box.querySelectorAll(".obh-era-head, .obh-ev, .obh-type, .obh-bars li, .obh-end"), function (el) { io.observe(el); });
  function count(m) {
    var to = parseInt(m.textContent.replace(/\D/g, ""), 10), t0 = null;
    function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1400), v = Math.round(to * (1 - Math.pow(1 - k, 3))); m.textContent = v.toLocaleString("en-US") + " m"; if (k < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  // each era's spine fills as you scroll through it
  var tls = [].slice.call(box.querySelectorAll(".obh-tl")), ticking = false;
  function fill() {
    ticking = false;
    var vh = window.innerHeight * 0.6;
    tls.forEach(function (tl) { var r = tl.getBoundingClientRect(); tl.style.setProperty("--p", Math.max(0, Math.min(1, (vh - r.top) / r.height)).toFixed(3)); });
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(fill); } }, { passive: true });
  fill();
})();

/* The homepage feature (.ob-essay, tools/build_essay.py): photographs, quotes and numbers rise in as they scroll into view. */
(function () {
  "use strict";
  var boxes = document.querySelectorAll(".ob-essay");   // the homepage feature and the page features (tools/build_page_essays.py)
  if (!boxes.length || !("IntersectionObserver" in window) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -10% 0px", threshold: 0.1 });
  [].forEach.call(boxes, function (box) {
    box.classList.add("obe-js");
    [].forEach.call(box.querySelectorAll(".obe-fig, .obe-quote, .obe-stats > div, h3, .obe-hero"), function (el) { io.observe(el); });
  });
})();
