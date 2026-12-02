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
  function rname(r) { return (r[C.carries] || "Bridge") + (r[C.crosses] ? " over " + r[C.crosses] : ""); }
  function meters(m) { return m ? fmt(Math.round(m * 10) / 10) + " m (" + fmt(Math.round(m * 3.28084)) + " ft)" : ""; }
  function recUrl(st, id) { return "bridge.html?id=" + encodeURIComponent(st + "-" + id); }
  var HCOL = { 1: "#C2552B", 2: "#E07B39", 3: "#E8B04A", feat: "#D9A21B", nhl: "#7A1E0E", other: "#2E6F95" };
  function hcol(h) { return HCOL[h] || HCOL.other; }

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
    ["st", "era", "type", "hist", "q"].forEach(function (k) { if (q.get(k) && f.elements[k]) f.elements[k].value = q.get(k); });
    f.addEventListener("submit", function (e) { e.preventDefault(); });
    var t; f.addEventListener("input", function () { clearTimeout(t); t = setTimeout(opts.change, 220); });
    f.addEventListener("change", function () { clearTimeout(t); opts.change(); });
    return { form: f, get: function () { var o = {}; ["st", "era", "type", "hist", "q", "sort", "mat", "cond", "feat", "haer"].forEach(function (k) { var x = f.elements[k]; if (x) o[k] = x.type === "checkbox" ? x.checked : x.value; }); return o; } };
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
          (COND[r[C.cond]] ? "<small>Condition: " + COND[r[C.cond]] + "</small>" : "") + '<a class="ob-pop-go" href="' + recUrl(st, r[C.id]) + '">Open the record →</a></div>';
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
  function initDir(box) {
    var bar = filterBar(box, { search: true, featuredChoice: true, label: "Search the bridge directory",
      extra: '<label><span>Material</span><select name="mat"><option value="">Any material</option>' + ["Concrete", "Prestressed concrete", "Steel", "Wood", "Masonry", "Iron or aluminum", "Other"].map(function (m) { return "<option>" + m + "</option>"; }).join("") + "</select></label>" +
        '<label><span>Condition</span><select name="cond"><option value="">Any condition</option><option value="G">Good</option><option value="F">Fair</option><option value="P">Poor</option></select></label>' +
        '<label><span>Sort</span><select name="sort"><option value="name">Name</option><option value="old">Oldest first</option><option value="new">Newest first</option><option value="long">Longest first</option><option value="busy">Busiest first</option></select></label>',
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
        getJSON("nbi/featured.json").then(function (FT) {
          var list = FT.filter(function (p) { if (!featOk(p, F)) return false; if (F.mat || F.cond) return false; return true; });
          sortF(list, F.sort);
          var nbiHit = "";
          if (F.q && /\d/.test(F.q)) nbiHit = '<p class="ob-note">Looking for a structure number? Choose its state first: the directory then searches every bridge there.</p>';
          out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> featured bridges" + (F.mat || F.cond ? " (material and condition apply to a state's full list: choose a state)" : "") +
            '. Choose a state to search all of its bridges in the National Bridge Inventory.</p>' + nbiHit + pager(list.length) +
            '<div class="ob-cards">' + list.slice(page * PER, page * PER + PER).map(function (p) {
              return '<a class="ob-card" href="' + esc(p[3]) + '"><b>' + esc(p[2]) + "</b><span>" + esc([p[6] || "", p[5]].filter(Boolean).join(" · ")) + "</span>" +
                (p[4] <= 3 ? '<em class="ob-tag ob-tag-' + p[4] + '">' + esc(FEAT_HIST[p[4]]) + "</em>" : "") + "</a>"; }).join("") + "</div>" + pager(list.length);
        });
        return;
      }
      out.innerHTML = '<p class="ob-count">Loading every bridge in ' + esc(STATES[F.st]) + "…</p>";
      Promise.all([getJSON("nbi/" + F.st + ".json"), getJSON("nbi/featured.json")]).then(function (a) {
        var d = a[0], feat = {}; a[1].forEach(function (p) { if (p[7]) feat[p[7]] = p; });
        var list = d.rows.filter(function (r) { return rowOk(r, F, d.counties); });
        var key = { name: function (r) { return rname(r).toLowerCase(); } };
        if (F.sort === "old") list.sort(function (a, b) { return (a[C.year] || 9999) - (b[C.year] || 9999); });
        else if (F.sort === "new") list.sort(function (a, b) { return b[C.year] - a[C.year]; });
        else if (F.sort === "long") list.sort(function (a, b) { return b[C.len] - a[C.len]; });
        else if (F.sort === "busy") list.sort(function (a, b) { return b[C.adt] - a[C.adt]; });
        else list.sort(function (a, b) { return key.name(a) < key.name(b) ? -1 : key.name(a) > key.name(b) ? 1 : 0; });
        var rows = list.slice(page * PER, page * PER + PER).map(function (r) {
          var f = feat[F.st + "-" + r[C.id]], h = r[C.hist];
          return "<tr><th scope=\"row\"><a href=\"" + recUrl(F.st, r[C.id]) + "\">" + esc(rname(r)) + "</a>" + (f ? ' <a class="ob-star-link" href="' + esc(f[3]) + '" title="Featured: ' + esc(f[2]) + '">★ ' + esc(f[2]) + "</a>" : "") +
            "<small>" + esc(r[C.id]) + "</small></th><td>" + esc(d.counties[r[C.county]] || "") + "</td><td>" + (r[C.year] || "") + "</td><td>" + esc(tg(r[C.type])) + "</td><td>" + esc(MATG[r[C.mat]] || "") +
            "</td><td>" + (r[C.len] ? fmt(r[C.len]) + " m" : "") + "</td><td>" + (h >= 1 && h <= 3 ? '<em class="ob-tag ob-tag-' + h + '">' + ["", "Listed", "Eligible", "Possibly"][h] + "</em>" : "") +
            "</td><td>" + (COND[r[C.cond]] ? '<span class="ob-cond ob-cond-' + r[C.cond] + '">' + COND[r[C.cond]] + "</span>" : "") + "</td></tr>";
        }).join("");
        out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> of " + fmt(d.rows.length) + " bridges in " + esc(STATES[F.st]) + ".</p>" + pager(list.length) +
          (list.length ? '<div class="ob-tablewrap"><table class="ob-table"><thead><tr><th scope="col">Bridge</th><th scope="col">County</th><th scope="col">Built</th><th scope="col">Type</th><th scope="col">Material</th><th scope="col">Length</th><th scope="col">Historic</th><th scope="col">Condition</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : "<p>No bridges match. Try fewer filters.</p>") + pager(list.length);
      }).catch(function (e) { out.innerHTML = "<p>The list could not be loaded (" + esc(e.message) + ").</p>"; });
    }
    function sortF(list, s) {
      if (s === "old") list.sort(function (a, b) { return (a[6] || 9999) - (b[6] || 9999); });
      else if (s === "new") list.sort(function (a, b) { return b[6] - a[6]; });
      else list.sort(function (a, b) { return a[2] < b[2] ? -1 : 1; });
    }
    draw();
  }

  // ------------------------------------------------------------------ 3. one bridge's record (bridge.html?id=ST-structure)
  function initRecord(box) {
    var id = new URLSearchParams(location.search).get("id") || "", st = id.split("-")[0], sn = id.slice(st.length + 1);
    if (!STATES[st] || !sn) { box.innerHTML = '<p>Open a bridge from the <a href="map.html">map</a> or the <a href="directory.html">directory</a> to see its record here.</p>'; return; }
    box.innerHTML = "<p>Loading the record…</p>";
    Promise.all([getJSON("nbi/" + st + ".json"), getJSON("nbi/featured.json")]).then(function (a) {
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
        "<h2>Condition</h2>" + dl(cond) + '<p class="ob-small">Ratings run from 9 (excellent) to 0 (failed), from the state\'s latest inspection reported to the Federal Highway Administration.</p></div></div>' +
        '<h2>Nearby bridges</h2><ul class="ob-near"></ul>' +
        '<p class="ob-small">Source: <a href="https://www.fhwa.dot.gov/bridge/nbi.cfm">FHWA National Bridge Inventory</a>, 2025 submission (public domain). Names are the inventory\'s own road and feature names. <a href="sources.html">About the data</a>.</p>';
      if (r[C.lat]) {
        var near = d.rows.filter(function (x) { return x !== r && x[C.lat]; }).map(function (x) { var dy = x[C.lat] - r[C.lat], dx = (x[C.lon] - r[C.lon]) * Math.cos(r[C.lat] * Math.PI / 180); return [Math.sqrt(dx * dx + dy * dy) * 111.2, x]; })
          .sort(function (a, b) { return a[0] - b[0]; }).slice(0, 8);
        $(".ob-near", box).innerHTML = near.map(function (n) { return '<li><a href="' + recUrl(st, n[1][C.id]) + '">' + esc(rname(n[1])) + "</a> <small>" + n[0].toFixed(1) + " km · " + (n[1][C.year] || "year unknown") + " · " + esc(tg(n[1][C.type])) + "</small></li>"; }).join("");
        leaflet(function (L) {
          var mm = L.map($(".ob-minimap", box), { scrollWheelZoom: false }).setView([r[C.lat], r[C.lon]], 14);
          L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(mm);
          near.forEach(function (n) { L.circleMarker([n[1][C.lat], n[1][C.lon]], { radius: 5, color: "#fff", weight: 1, fillColor: hcol(n[1][C.hist] <= 3 ? n[1][C.hist] : 0), fillOpacity: .9 }).bindTooltip(rname(n[1])).on("click", function () { location.href = recUrl(st, n[1][C.id]); }).addTo(mm); });
          L.circleMarker([r[C.lat], r[C.lon]], { radius: 9, color: "#1F2A36", weight: 2, fillColor: "#D9A21B", fillOpacity: 1 }).bindTooltip(name, { permanent: false }).addTo(mm);
        });
      } else $(".ob-near", box).innerHTML = "<li>No coordinates in the inventory for this bridge.</li>";
    }).catch(function (e) { box.innerHTML = "<p>The record could not be loaded (" + esc(e.message) + ").</p>"; });
  }

  document.querySelectorAll(".ob-map").forEach(initMap);
  document.querySelectorAll(".ob-dir").forEach(initDir);
  document.querySelectorAll(".ob-record").forEach(initRecord);
})();

/* ===================== ONLY BRIDGES: THE WORLD (styles: the WORLD block of cms/bridges.css) =====================
     .ob-wmap     every bridge outside the U.S. on Wikidata, on a world map; filters by country, era, type and heritage
     .ob-wdir     the world directory: countries, then every bridge in one, searchable and filterable
     .ob-wrecord  one bridge's record (world-bridge.html?q=<Wikidata id>&c=<country>): facts, photo and the Wikipedia
                  summary, both fetched live with their credits, and the bridges near it
   Data: world/points.json, world/<ISO>.json, world/pages.json (tools/build_world.py). */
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
    var s = document.querySelector("script[src*='vendor/leaflet.js']");
    if (s) { s.addEventListener("load", function () { cb(window.L); }); return; }
    s = document.createElement("script"); s.src = root() + "vendor/leaflet.js"; s.onload = function () { cb(window.L); }; document.head.appendChild(s);
  }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  var TYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"];
  var HER = ["World Heritage Site", "Protected heritage", "Not listed"];
  var HCOL = ["#7A1E0E", "#C2552B", "#2E6F95"];
  var ERAS = [["a", "Before 1900"], ["b", "1900–1929"], ["c", "1930–1959"], ["d", "1960–1989"], ["e", "1990 and later"], ["u", "Year unknown"]];
  function era(y) { return !y ? "u" : y < 1900 ? "a" : y < 1930 ? "b" : y < 1960 ? "c" : y < 1990 ? "d" : "e"; }
  // row layout of world/<ISO>.json (tools/build_world.py)
  var W = { q: 0, name: 1, lat: 2, lon: 3, year: 4, type: 5, len: 6, h: 7, her: 8, crosses: 9, place: 10, img: 11, dir: 12, wiki: 13, kinds: 14, links: 15 };
  function thumb(r, w) {
    if (!r[W.img]) return "";
    var f = r[W.img].replace(/ /g, "_"), e = encodeURIComponent(f).replace(/%2F/g, "/");
    var name = /\.tiff?$/i.test(f) ? "lossy-page1-" + w + "px-" + e + ".jpg" : /\.svg$/i.test(f) ? w + "px-" + e + ".png" : w + "px-" + e;
    return "https://upload.wikimedia.org/wikipedia/commons/thumb/" + r[W.dir] + "/" + e + "/" + name;
  }
  function recUrl(c, q) { return "world-bridge.html?q=" + q + "&c=" + encodeURIComponent(c); }
  function meters(m) { return m ? fmt(Math.round(m)) + " m (" + fmt(Math.round(m * 3.28084)) + " ft)" : ""; }
  function kindWord(t) { return t === 8 ? "bridge" : TYPES[t] === "Culvert" ? "culvert" : TYPES[t].toLowerCase() + " bridge"; }

  function filterBar(host, C, opts) {
    var f = el("form", { class: "ob-filters", role: "search", "aria-label": opts.label });
    f.innerHTML = (opts.search ? '<label class="ob-q"><span>Search</span><input type="search" name="q" placeholder="Bridge, river or place" autocomplete="off"></label>' : "") +
      '<label><span>Country</span><select name="c"><option value="">' + (opts.all || "All countries") + "</option>" +
      C.slice().sort(function (a, b) { return a[1] < b[1] ? -1 : 1; }).map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[1]) + " (" + fmt(c[2]) + ")</option>"; }).join("") + "</select></label>" +
      '<label><span>Era</span><select name="era"><option value="">Any year</option>' + ERAS.map(function (e) { return '<option value="' + e[0] + '">' + e[1] + "</option>"; }).join("") + "</select></label>" +
      '<label><span>Type</span><select name="type"><option value="">Any type</option>' + TYPES.map(function (t, i) { return '<option value="' + i + '">' + (t === "Other" ? "Type not recorded" : t) + "</option>"; }).join("") + "</select></label>" +
      '<label><span>Heritage</span><select name="h"><option value="">Any</option><option value="01">Heritage-listed (any)</option><option value="0">World Heritage Sites</option><option value="1">Protected heritage</option><option value="2">Not listed</option></select></label>' +
      (opts.extra || "");
    host.appendChild(f);
    var q = new URLSearchParams(location.search);
    ["c", "era", "type", "h", "q"].forEach(function (k) { if (q.get(k) && f.elements[k]) f.elements[k].value = q.get(k); });
    f.addEventListener("submit", function (e) { e.preventDefault(); });
    var t; f.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { opts.change(); }, 220); });
    f.addEventListener("change", function () { clearTimeout(t); opts.change(true); });
    return function () { var o = {}; ["c", "era", "type", "h", "q", "pages", "sort"].forEach(function (k) { var x = f.elements[k]; if (x) o[k] = x.type === "checkbox" ? x.checked : x.value; }); return o; };
  }
  function hOk(h, want) { return !want || want.indexOf(String(h)) >= 0; }

  // ------------------------------------------------------------------ 1. the world map
  function initMap(box) {
    var status = el("p", { class: "ob-map-status", "aria-live": "polite" }, "Loading the bridges of the world…");
    box.parentNode.insertBefore(status, box.nextSibling);
    Promise.all([getJSON("world/points.json"), getJSON("world/pages.json")]).then(function (a) {
      var D = a[0], PG = a[1], C = D.countries, redraw = function () {};
      var get = filterBar(box.parentNode.insertBefore(el("div", { class: "ob-map-tools" }), box), C, { label: "Filter the world map",
        extra: '<label class="ob-check"><input type="checkbox" name="pages"> <span>Only bridges with their own page</span></label>', change: function (ch) { redraw(ch); } });
      box.parentNode.insertBefore(el("div", { class: "ob-legend" }, '<span><i style="background:' + HCOL[0] + '"></i>World Heritage Site</span><span><i style="background:' + HCOL[1] +
        '"></i>Protected heritage</span><span><i style="background:' + HCOL[2] + '"></i>Other bridges</span><span><i class="ob-star"></i>Bridge with its own page</span>'), status);
      leaflet(function (L) {
        var map = L.map(box, { preferCanvas: true, scrollWheelZoom: false, minZoom: 2, worldCopyJump: true }).setView([30, 10], 2);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Bridges: Wikidata' }).addTo(map);
        map.on("focus", function () { map.scrollWheelZoom.enable(); });
        var renderer = L.canvas({ padding: 0.3 }), layer = L.layerGroup().addTo(map), lastC = "";
        function popup(p, latlng) {
          var c = C[p[2]][0];
          getJSON("world/" + c + ".json").then(function (d) {
            var r = d.rows[p[6]], pg = PG[r[W.q]];
            L.popup({ maxWidth: 260 }).setLatLng(latlng).setContent('<div class="ob-pop">' + (r[W.img] ? '<img class="ob-pop-img" src="' + esc(thumb(r, 330)) + '" alt="" loading="lazy">' : "") +
              "<b>" + esc(r[W.name]) + "</b><small>" + esc([r[W.year] || "", TYPES[r[W.type]] === "Other" ? "" : TYPES[r[W.type]], d.country].filter(Boolean).join(" · ")) + "</small>" +
              (r[W.h] < 2 ? '<small class="ob-h">' + esc(HER[r[W.h]]) + "</small>" : "") +
              (pg ? '<a class="ob-pop-go" href="' + esc(pg) + '">Read its page →</a><br>' : "") + '<a class="ob-pop-go" href="' + recUrl(c, r[W.q]) + '">Open the record →</a></div>').openOn(map);
          });
        }
        redraw = function (changed) {
          var F = get(); layer.clearLayers();
          var ci = -1; if (F.c) C.forEach(function (c, i) { if (c[0] === F.c) ci = i; });
          var n = 0, b = [];
          D.points.forEach(function (p) { // [lat, lon, country, type, heritage, year, row, has page]
            if (ci >= 0 && p[2] !== ci) return; if (F.era && era(p[5]) !== F.era) return; if (F.type !== "" && F.type != null && String(p[3]) !== F.type) return;
            if (!hOk(p[4], F.h)) return;
            var pg = p[7];
            if (F.pages && !pg) return;
            n++; if (ci >= 0) b.push([p[0], p[1]]);
            L.circleMarker([p[0], p[1]], { renderer: renderer, radius: pg ? 4.5 : p[4] < 2 ? 3.2 : 2.4, color: "#1F2A36", weight: pg ? 1.2 : 0,
              fillColor: pg ? "#D9A21B" : HCOL[p[4]], fillOpacity: .9 }).on("click", function (e) { popup(p, e.latlng); }).addTo(layer);
          });
          if (changed && F.c !== lastC) { lastC = F.c; if (b.length) map.fitBounds(b, { maxZoom: 10, padding: [20, 20] }); else map.setView([30, 10], 2); }
          status.textContent = fmt(n) + " bridges" + (ci >= 0 ? " in " + C[ci][1] : " in " + fmt(C.length) + " countries") + ". Click a dot for its photo and record.";
        };
        redraw(true);
      });
    }).catch(function (e) { status.textContent = "The world data could not be loaded (" + e.message + ")."; });
  }

  // ------------------------------------------------------------------ 2. the world directory
  function initDir(box) {
    Promise.all([getJSON("world/points.json"), getJSON("world/pages.json")]).then(function (a) {
      var C = a[0].countries, PG = a[1], page = 0, PER = 48;
      var get = filterBar(box, C, { label: "Search the world bridge directory", search: true, all: "Choose a country",
        extra: '<label><span>Sort</span><select name="sort"><option value="fame">Best known first</option><option value="name">Name</option><option value="old">Oldest first</option><option value="long">Longest first</option></select></label>' +
          '<label class="ob-check"><input type="checkbox" name="pages"> <span>Only bridges with their own page</span></label>',
        change: function () { page = 0; draw(); } });
      var out = el("div", { class: "ob-dir-out", "aria-live": "polite" }); box.appendChild(out);
      out.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-p]"); if (b) { page = +b.getAttribute("data-p"); draw(); box.scrollIntoView({ behavior: "smooth" }); return; }
        var c = e.target.closest("button[data-c]"); if (c) { box.querySelector("select[name=c]").value = c.getAttribute("data-c"); page = 0; draw(); }
      });
      function pager(n) {
        if (n <= PER) return ""; var last = Math.ceil(n / PER) - 1;
        return '<nav class="ob-pager" aria-label="Pages"><button type="button" data-p="' + (page - 1) + '"' + (page ? "" : " disabled") + '>← Previous</button><span>Page ' + (page + 1) + " of " + fmt(last + 1) +
          '</span><button type="button" data-p="' + (page + 1) + '"' + (page < last ? "" : " disabled") + ">Next →</button></nav>";
      }
      function draw() {
        var F = get();
        if (!F.c) {
          out.innerHTML = '<p class="ob-count"><b>' + fmt(C.reduce(function (s, c) { return s + c[2]; }, 0)) + "</b> bridges in " + fmt(C.length) + " countries and territories. Choose one:</p>" +
            '<div class="ob-countries">' + C.map(function (c) { return '<button type="button" data-c="' + esc(c[0]) + '"><b>' + esc(c[1]) + "</b><span>" + fmt(c[2]) + "</span></button>"; }).join("") + "</div>";
          return;
        }
        out.innerHTML = "<p class=\"ob-count\">Loading…</p>";
        getJSON("world/" + F.c + ".json").then(function (d) {
          var words = (F.q || "").toLowerCase().split(/\s+/).filter(Boolean);
          var list = d.rows.filter(function (r) {
            if (F.era && era(r[W.year]) !== F.era) return false; if (F.type !== "" && String(r[W.type]) !== F.type) return false; if (!hOk(r[W.h], F.h)) return false;
            if (F.pages && !PG[r[W.q]]) return false;
            if (words.length) { var s = (r[W.name] + " " + r[W.crosses] + " " + r[W.place]).toLowerCase(); for (var i = 0; i < words.length; i++) if (s.indexOf(words[i]) < 0) return false; }
            return true;
          });
          if (F.sort === "name") list.sort(function (a, b) { return a[W.name].localeCompare(b[W.name]); });
          else if (F.sort === "old") list.sort(function (a, b) { return (a[W.year] || 9999) - (b[W.year] || 9999); });
          else if (F.sort === "long") list.sort(function (a, b) { return b[W.len] - a[W.len]; });
          else list.sort(function (a, b) { return b[W.links] - a[W.links] || (b[W.img] ? 1 : 0) - (a[W.img] ? 1 : 0); });
          out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> of " + fmt(d.rows.length) + " bridges in " + esc(d.country) + ".</p>" + pager(list.length) +
            '<div class="ob-wcards">' + list.slice(page * PER, page * PER + PER).map(function (r) {
              var pg = PG[r[W.q]];
              return '<a class="ob-wcard" href="' + esc(pg || recUrl(d.iso, r[W.q])) + '">' + (r[W.img] ? '<img src="' + esc(thumb(r, 330)) + '" alt="" loading="lazy">' : '<span class="ob-noimg" aria-hidden="true"></span>') +
                "<b>" + esc(r[W.name]) + "</b><span>" + esc([r[W.year] || "", TYPES[r[W.type]] === "Other" ? "" : TYPES[r[W.type]], r[W.place].split("|")[0]].filter(Boolean).join(" · ")) + "</span>" +
                (r[W.h] < 2 ? '<em class="ob-tag ob-tag-' + (r[W.h] ? 1 : 0) + '">' + esc(HER[r[W.h]]) + "</em>" : "") + (pg ? '<em class="ob-tag ob-tag-page">★ Own page</em>' : "") + "</a>";
            }).join("") + "</div>" + pager(list.length) + '<p class="ob-small">Photos from Wikimedia Commons; the credit for each is on its record. Data: Wikidata (CC0).</p>';
        }).catch(function (e) { out.innerHTML = "<p>The list could not be loaded (" + esc(e.message) + ").</p>"; });
      }
      draw();
    });
  }

  // ------------------------------------------------------------------ 3. one bridge's record
  function initRecord(box) {
    var p = new URLSearchParams(location.search), q = p.get("q") || "", c = p.get("c") || "";
    if (!/^Q\d+$/.test(q) || !/^[A-Z0-9]{2,12}$/i.test(c)) { box.innerHTML = '<p>Open a bridge from the <a href="world-map.html">world map</a> or the <a href="world-directory.html">world directory</a> to see its record here.</p>'; return; }
    box.innerHTML = "<p>Loading the record…</p>";
    Promise.all([getJSON("world/" + c + ".json"), getJSON("world/pages.json")]).then(function (a) {
      var d = a[0], PG = a[1], r = d.rows.find(function (x) { return x[0] === q; });
      if (!r) { box.innerHTML = "<p>That bridge isn't in the catalogue.</p>"; return; }
      var place = r[W.place].split("|")[0], where = (place && place !== d.country ? place + ", " : "") + d.country, kind = kindWord(r[W.type]);
      document.title = r[W.name] + ": " + (r[W.year] ? r[W.year] + " " : "") + kind + " in " + where + " | Only Bridges";
      var desc = r[W.name] + " is a" + (/^[aeiou]/.test(kind) ? "n " : " ") + kind + (r[W.year] ? " from " + r[W.year] : "") + (r[W.crosses] ? " over " + r[W.crosses].split("|").join(", ") : "") +
        " in " + where + "." + (r[W.len] ? " It is " + meters(r[W.len]) + " long." : "") + (r[W.h] === 0 ? " Part of a UNESCO World Heritage Site." : r[W.h] === 1 ? " A protected heritage structure." : "");
      var m = $('meta[name="description"]'); if (!m) { m = el("meta", { name: "description" }); document.head.appendChild(m); } m.setAttribute("content", desc);
      var facts = [["Country", d.country], ["Place", r[W.place].split("|").join(", ")], ["Opened or built", r[W.year]], ["Type", TYPES[r[W.type]] === "Other" ? "" : TYPES[r[W.type]]],
        ["Classified on Wikidata as", r[W.kinds].split("|").join(", ")], ["Crosses", r[W.crosses].split("|").join(", ")], ["Length", meters(r[W.len])],
        ["Heritage", r[W.her].split("|").join("; ")], ["Coordinates", r[W.lat].toFixed(4) + ", " + r[W.lon].toFixed(4)]];
      var pg = PG[q];
      box.innerHTML = '<p class="ob-back"><a href="world-directory.html?c=' + encodeURIComponent(c) + '">← All bridges in ' + esc(d.country) + "</a></p>" +
        '<p class="ob-kicker">' + esc(where) + "</p><h1>" + esc(r[W.name]) + '</h1><p class="ob-lead">' + esc(desc) + "</p>" +
        (pg ? '<p class="ob-featured">★ This bridge has its own page: <a href="' + esc(pg) + '">' + esc(r[W.name]) + "</a>.</p>" : "") +
        '<div class="ob-rec-grid"><div>' + (r[W.img] ? '<figure class="ob-wphoto"><img src="' + esc(thumb(r, 960)) + '" alt="' + esc(r[W.name] + ", " + where) + '"><figcaption class="ob-credit">Photo: <a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(r[W.img].replace(/ /g, "_")) + '">' + esc(r[W.img]) + "</a>, Wikimedia Commons</figcaption></figure>" : "") +
        '<div class="ob-wiki"></div><h2>Facts</h2><dl class="ob-facts">' + facts.filter(function (x) { return x[1]; }).map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl></div>" +
        '<div><div class="ob-minimap" role="region" aria-label="Map of the bridge and the bridges near it"></div><h2>Nearby bridges</h2><ul class="ob-near"></ul>' +
        '<h2>Sources</h2><ul><li><a href="https://www.wikidata.org/wiki/' + q + '">Wikidata ' + q + "</a> (CC0)</li>" +
        (r[W.wiki] ? '<li><a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(r[W.wiki].replace(/ /g, "_")) + '">Wikipedia: ' + esc(r[W.wiki]) + "</a> (CC BY-SA 4.0)</li>" : "") +
        '<li><a href="https://www.openstreetmap.org/?mlat=' + r[W.lat] + "&mlon=" + r[W.lon] + '#map=16/' + r[W.lat] + "/" + r[W.lon] + '">OpenStreetMap</a></li></ul></div></div>';
      // the photo's author and licence, from Commons
      if (r[W.img]) fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl&titles=" + encodeURIComponent("File:" + r[W.img]))
        .then(function (x) { return x.json(); }).then(function (j) {
          var pgs = j.query.pages, ii = pgs[Object.keys(pgs)[0]].imageinfo; if (!ii) return; var em = ii[0].extmetadata || {};
          var who = (em.Artist ? em.Artist.value : "").replace(/<[^>]+>/g, "").trim(), lic = em.LicenseShortName ? em.LicenseShortName.value : "";
          var cap = $(".ob-credit", box); if (cap) cap.innerHTML = 'Photo: <a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(r[W.img].replace(/ /g, "_")) + '">' + esc(r[W.img]) + "</a>" +
            (who ? " by " + esc(who) : "") + (lic ? ", " + (em.LicenseUrl ? '<a href="' + esc(em.LicenseUrl.value) + '">' + esc(lic) + "</a>" : esc(lic)) : "") + ", via Wikimedia Commons";
        }).catch(function () {});
      // the opening of the English Wikipedia article
      if (r[W.wiki]) fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(r[W.wiki].replace(/ /g, "_")))
        .then(function (x) { return x.ok ? x.json() : null; }).then(function (j) {
          if (!j || !j.extract) return;
          $(".ob-wiki", box).innerHTML = "<h2>About the bridge</h2><p>" + esc(j.extract) + '</p><p class="ob-small">From the Wikipedia article <a href="' + esc((j.content_urls && j.content_urls.desktop.page) || "") + '">' + esc(j.title) +
            '</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>';
        }).catch(function () {});
      var near = d.rows.filter(function (x) { return x !== r; }).map(function (x) { var dy = x[W.lat] - r[W.lat], dx = (x[W.lon] - r[W.lon]) * Math.cos(r[W.lat] * Math.PI / 180); return [Math.sqrt(dx * dx + dy * dy) * 111.2, x]; })
        .sort(function (a, b) { return a[0] - b[0]; }).slice(0, 8);
      $(".ob-near", box).innerHTML = near.map(function (n) { return '<li><a href="' + recUrl(c, n[1][W.q]) + '">' + esc(n[1][W.name]) + "</a> <small>" + n[0].toFixed(1) + " km" + (n[1][W.year] ? " · " + n[1][W.year] : "") + "</small></li>"; }).join("") || "<li>None in the catalogue.</li>";
      leaflet(function (L) {
        var mm = L.map($(".ob-minimap", box), { scrollWheelZoom: false }).setView([r[W.lat], r[W.lon]], 14);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(mm);
        near.forEach(function (n) { L.circleMarker([n[1][W.lat], n[1][W.lon]], { radius: 5, color: "#fff", weight: 1, fillColor: HCOL[n[1][W.h]], fillOpacity: .9 }).bindTooltip(n[1][W.name]).on("click", function () { location.href = recUrl(c, n[1][W.q]); }).addTo(mm); });
        L.circleMarker([r[W.lat], r[W.lon]], { radius: 9, color: "#1F2A36", weight: 2, fillColor: "#D9A21B", fillOpacity: 1 }).bindTooltip(r[W.name]).addTo(mm);
      });
    }).catch(function (e) { box.innerHTML = "<p>The record could not be loaded (" + esc(e.message) + ").</p>"; });
  }

  document.querySelectorAll(".ob-wmap").forEach(initMap);
  document.querySelectorAll(".ob-wdir").forEach(initDir);
  document.querySelectorAll(".ob-wrecord").forEach(initRecord);
})();

/* Header logo: the CMS emits the 320 px copy as src. Point 2x / srcset at the 1600 px file. */
(function () {
  var img = document.querySelector(".top .brand img, .tc-brand img");
  if (!img) return;
  var src = img.getAttribute("src") || "";
  var src1600 = src.replace(/-320(\.(?:webp|avif|png|jpe?g))/i, "-1600$1");
  if (src1600 === src) return;
  if (!img.getAttribute("srcset")) img.setAttribute("srcset", src + " 1x, " + src1600 + " 2x");
  if (!(img.getAttribute("alt") || "").trim()) img.setAttribute("alt", "Only Bridges");
})();
