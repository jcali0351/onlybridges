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
  var X = window.OBX || { grade: function () { return ""; }, links: function () { return Promise.resolve({ wd: {}, bp: {}, ni: {} }); }, media: function () {} };
  // condition: U.S. bridges matched to the National Bridge Inventory carry its rating; elsewhere there is no public rating on file
  // a bridge as a card: the photo with its condition, heritage and year on it, then the name, what it is, its numbers and its pages
  var TYPE_ICON = { "Beam or girder": "▭", Truss: "⟁", Arch: "⌒", Suspension: "🌉", "Cable-stayed": "⟋", Movable: "⇅", Covered: "⌂", Culvert: "◠", Other: "🌉" };
  function wcard(r, href, grade, pg, bp) {
    var type = TYPES[r[W.type]], crosses = String(r[W.crosses] || "").split("|")[0], place = String(r[W.place] || "").split("|")[0], len = +r[W.len] || 0;
    var her = r[W.h] === 0 ? '<span class="ob-wc-her unesco">UNESCO</span>' : r[W.h] === 1 ? '<span class="ob-wc-her">🏛 Heritage</span>' : "";
    return '<a class="ob-wc" href="' + esc(href) + '"><span class="ob-wc-pic">' + (r[W.img] ? '<img src="' + esc(thumb(r, 480)) + '" alt="" loading="lazy">' : '<span class="ob-wc-noimg" aria-hidden="true">' + (TYPE_ICON[type] || "🌉") + "</span>") +
      '<span class="ob-wc-top">' + (/ob-grade-x/.test(grade) ? "" : grade) + her + "</span>" + (r[W.year] ? '<span class="ob-wc-year">' + r[W.year] + "</span>" : "") + "</span>" +
      '<span class="ob-wc-body"><b class="ob-wc-name">' + esc(r[W.name]) + '</b><span class="ob-wc-meta">' + esc([type === "Other" ? "Bridge" : type, place].filter(Boolean).join(" · ")) + "</span>" +
      '<span class="ob-wc-stats">' + (len ? "<span><i aria-hidden=\"true\">📏</i>" + fmt(Math.round(len)) + " m</span>" : "") + (crosses ? "<span><i aria-hidden=\"true\">〰</i>" + esc(crosses) + "</span>" : "") + "</span>" +
      '<span class="ob-wc-foot">' + (pg ? '<em class="ob-wc-chip gold">★ Full story</em>' : "") + (bp ? '<em class="ob-wc-chip">📐 Blueprints</em>' : "") + '<span class="ob-wc-go" aria-hidden="true">→</span></span></span></a>';
  }
  function gradeOf(LK, q, big) { var w = LK.wd[q]; return X.grade(w ? w[1] : "", w ? w[2] : -1, big); }
  // thumbnails for a page of search results, from Wikidata's picture of each bridge (one request for the page)
  function fillThumbs(host) {
    var imgs = [].slice.call(host.querySelectorAll("img.ob-sr-pic[data-q]")); if (!imgs.length) return;
    fetch("https://www.wikidata.org/w/api.php?action=query&format=json&origin=*&prop=pageimages&piprop=thumbnail&pithumbsize=160&titles=" + imgs.map(function (i) { return i.getAttribute("data-q"); }).join("|"))
      .then(function (r) { return r.json(); }).then(function (j) {
        var by = {}, pg = (j.query && j.query.pages) || {}; Object.keys(pg).forEach(function (k) { if (pg[k].thumbnail) by[pg[k].title] = pg[k].thumbnail.source; });
        imgs.forEach(function (i) { var u = by[i.getAttribute("data-q")]; if (u) { i.src = u; i.classList.add("ob-has"); } else i.parentNode.classList.add("ob-sr-nopic"); });
      }).catch(function () {});
  }
  // ------------------------------------------------------------------ OpenStreetMap bridges (tools/osm_bridges.py: osm/index.json, osm/<ISO>.json, osm/search.json)
  // row: [id ("w123"/"r45"/"n67"), name, lat, lon, year, type, length m, carries, material, Wikidata id, heritage]
  var OS = { id: 0, name: 1, lat: 2, lon: 3, year: 4, type: 5, len: 6, carries: 7, mat: 8, wd: 9, her: 10 };
  var CARRY = { road: "Road", rail: "Railway", foot: "Foot and cycle path", water: "Water (aqueduct)" };
  var OSMCOL = "#2A9D8F";
  var OSMCREDIT = 'Bridge data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the ODbL';
  function osmUrl(c, id) { return "osm-bridge.html?id=" + encodeURIComponent(id) + "&c=" + encodeURIComponent(c); }
  function osmLink(id) { return "https://www.openstreetmap.org/" + ({ w: "way", r: "relation", n: "node" }[id[0]] || "way") + "/" + id.slice(1); }
  function osmIndex() { return getJSON("osm/index.json").catch(function () { return []; }); }
  function osmLine(r, country) { return [r[OS.year] || "", TYPES[r[OS.type]] === "Other" ? "" : TYPES[r[OS.type]], CARRY[r[OS.carries]] ? CARRY[r[OS.carries]].split(" ")[0].toLowerCase() + " bridge" : "", country].filter(Boolean).join(" · "); }
  window.OBOSM = { OS: OS, url: osmUrl, link: osmLink, index: osmIndex };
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
    Promise.all([getJSON("world/points.json"), getJSON("world/pages.json"), osmIndex()]).then(function (a) {
      var D = a[0], PG = a[1], C = D.countries, OI = a[2], redraw = function () {};
      var get = filterBar(box.parentNode.insertBefore(el("div", { class: "ob-map-tools" }), box), C, { label: "Filter the world map",
        extra: '<label class="ob-check"><input type="checkbox" name="pages"> <span>Only bridges with their own page</span></label>', change: function (ch) { redraw(ch); } });
      box.parentNode.insertBefore(el("div", { class: "ob-legend" }, '<span><i style="background:' + HCOL[0] + '"></i>World Heritage Site</span><span><i style="background:' + HCOL[1] +
        '"></i>Protected heritage</span><span><i style="background:' + HCOL[2] + '"></i>Other bridges</span><span><i class="ob-star"></i>Bridge with its own page</span>' +
        '<span><i style="background:' + OSMCOL + '"></i>From OpenStreetMap (zoom in)</span>'), status);
      leaflet(function (L) {
        var map = L.map(box, { preferCanvas: true, scrollWheelZoom: false, minZoom: 2, worldCopyJump: true }).setView([30, 10], 2);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Bridges: Wikidata and OpenStreetMap' }).addTo(map);
        map.on("focus", function () { map.scrollWheelZoom.enable(); });
        var renderer = L.canvas({ padding: 0.3 }), layer = L.layerGroup().addTo(map), lastC = "", osmLayer = L.layerGroup().addTo(map), baseText = "";
        // OpenStreetMap's bridges, country by country, once the map is zoomed in far enough to read them
        function osmDraw() {
          osmLayer.clearLayers();
          var F = get(), z = map.getZoom(), total = OI.reduce(function (s, c) { return s + c[2]; }, 0);
          if (!OI.length) return;
          if (z < 7 || F.h || F.pages) { status.textContent = baseText + (F.h || F.pages ? "" : " Zoom in to see " + fmt(total) + " more bridges from OpenStreetMap."); return; }
          var bb = map.getBounds().pad(0.1), s = bb.getSouth(), w = bb.getWest(), n = bb.getNorth(), e = bb.getEast();
          var cs = OI.filter(function (c) { return !(c[3] > n || c[5] < s || c[4] > e || c[6] < w) && (!F.c || c[0] === F.c); });
          Promise.all(cs.map(function (c) { return getJSON("osm/" + c[0] + ".json").catch(function () { return null; }); })).then(function (ds) {
            osmLayer.clearLayers(); var shown = 0;
            ds.forEach(function (d) {
              if (!d) return;
              d.rows.forEach(function (r) {
                if (r[OS.lat] < s || r[OS.lat] > n || r[OS.lon] < w || r[OS.lon] > e) return;
                if (F.era && era(r[OS.year]) !== F.era) return; if (F.type !== "" && F.type != null && String(r[OS.type]) !== F.type) return;
                shown++;
                L.circleMarker([r[OS.lat], r[OS.lon]], { renderer: renderer, radius: 2.6, weight: 0, fillColor: OSMCOL, fillOpacity: .85 }).on("click", function (ev) {
                  L.popup({ maxWidth: 260 }).setLatLng(ev.latlng).setContent('<div class="ob-pop"><b>' + esc(r[OS.name]) + "</b><small>" + esc(osmLine(r, d.country)) + "</small><small>From OpenStreetMap</small>" +
                    '<a class="ob-pop-go" href="' + osmUrl(d.iso, r[OS.id]) + '">Open the record →</a></div>').openOn(map);
                }).addTo(osmLayer);
              });
            });
            status.textContent = baseText + " Plus " + fmt(shown) + " bridges from OpenStreetMap in view.";
          });
        }
        map.on("moveend", osmDraw);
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
          baseText = fmt(n) + " bridges" + (ci >= 0 ? " in " + C[ci][1] : " in " + fmt(C.length) + " countries") + ". Click a dot for its photo and record.";
          status.textContent = baseText; osmDraw();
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
        extra: '<label><span>Sort</span><select name="sort"><option value="fame">Best known first</option><option value="name">Name</option><option value="old">Oldest first</option><option value="long">Longest first</option><option value="worst">Worst condition first</option></select></label>' +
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
        if (!F.c && (F.q || "").trim().length >= 2) { search(F); return; }
        if (!F.c) {
          out.innerHTML = '<p class="ob-count"><b>' + fmt(C.reduce(function (s, c) { return s + c[2]; }, 0)) + "</b> bridges in " + fmt(C.length) + " countries and territories. Type in the search box to search all of them, or choose a country:</p>" +
            '<div class="ob-countries">' + C.map(function (c) { return '<button type="button" data-c="' + esc(c[0]) + '"><b>' + esc(c[1]) + "</b><span>" + fmt(c[2]) + "</span></button>"; }).join("") + "</div>";
          return;
        }
        out.innerHTML = "<p class=\"ob-count\">Loading…</p>";
        Promise.all([getJSON("world/" + F.c + ".json"), X.links()]).then(function (A) {
          var d = A[0], LK = A[1];
          var words = fold(F.q).split(/\s+/).filter(Boolean);
          var list = d.rows.filter(function (r) {
            if (F.era && era(r[W.year]) !== F.era) return false; if (F.type !== "" && String(r[W.type]) !== F.type) return false; if (!hOk(r[W.h], F.h)) return false;
            if (F.pages && !PG[r[W.q]]) return false;
            if (words.length) { var s = fold(r[W.name] + " " + r[W.crosses] + " " + r[W.place]); for (var i = 0; i < words.length; i++) if (s.indexOf(words[i]) < 0) return false; }
            return true;
          });
          if (F.sort === "name") list.sort(function (a, b) { return a[W.name].localeCompare(b[W.name]); });
          else if (F.sort === "old") list.sort(function (a, b) { return (a[W.year] || 9999) - (b[W.year] || 9999); });
          else if (F.sort === "long") list.sort(function (a, b) { return b[W.len] - a[W.len]; });
          else if (F.sort === "worst") list.sort(function (a, b) { return cond(LK, a[W.q]) - cond(LK, b[W.q]); });
          else list.sort(function (a, b) { return b[W.links] - a[W.links] || (b[W.img] ? 1 : 0) - (a[W.img] ? 1 : 0); });
          out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> of " + fmt(d.rows.length) + " bridges in " + esc(d.country) + ".</p>" + pager(list.length) +
            '<div class="ob-wcards ob-wc-grid">' + list.slice(page * PER, page * PER + PER).map(function (r) {
              var pg = PG[r[W.q]];
              return wcard(r, pg || recUrl(d.iso, r[W.q]), gradeOf(LK, r[W.q]), pg, LK.bp[r[W.q]]);
            }).join("") + "</div>" + pager(list.length) + '<p class="ob-small">Condition ratings come from the U.S. National Bridge Inventory; other countries\' bridges have no public rating on file here. Photos from Wikimedia Commons; the credit for each is on its record. Data: Wikidata (CC0).</p><div class="ob-osm-list"></div>';
          if (!F.pages && !F.h) osmList($(".ob-osm-list", out), d.iso, d.country, F, words);
        }).catch(function (e) { out.innerHTML = "<p>The list could not be loaded (" + esc(e.message) + ").</p>"; });
      }
      // every bridge at once: world/search.json, [q, name, place, crosses, country, year, type, heritage, sitelinks, page]
      function cond(LK, q) { var w = LK.wd[q]; if (!w) return 1e3; return ({ P: 0, F: 1, G: 2 }[w[1]] || 0) * 10 + (w[2] < 0 ? 5 : w[2]); }
      function search(F) {
        out.innerHTML = '<p class="ob-count">Searching every bridge…</p>';
        var withOsm = !F.pages && !F.h && !F.era && F.type === "";
        Promise.all([getJSON("world/search.json"), X.links(), withOsm ? getJSON("osm/search.json").catch(function () { return null; }) : null]).then(function (A) {
          var S = A[0], LK = A[1], OSR = A[2];
          var words = fold(F.q).split(/\s+/).filter(Boolean);
          if (!S._t) S._t = S.rows.map(function (r) { return fold(r[1] + " " + r[2] + " " + r[3] + " " + S.countries[r[4]][1]); });
          var list = [];
          for (var i = 0; i < S.rows.length; i++) {
            var r = S.rows[i], t = S._t[i], ok = true;
            for (var k = 0; k < words.length && ok; k++) if (t.indexOf(words[k]) < 0) ok = false;
            if (!ok) continue;
            if (F.era && era(r[5]) !== F.era) continue; if (F.type !== "" && String(r[6]) !== F.type) continue; if (!hOk(r[7], F.h)) continue;
            if (F.pages && !r[9]) continue;
            list.push(r);
          }
          var name = fold(F.q).trim(), nCat = list.length;
          // OpenStreetMap's bridges by name (their search rows: [name, country, id]); they follow the catalogue's
          var olist = [];
          if (OSR) {
            if (!OSR._t) OSR._t = OSR.rows.map(function (r) { return fold(r[0] + " " + OSR.countries[r[1]][1]); });
            for (var oi = 0; oi < OSR.rows.length; oi++) {
              var ot = OSR._t[oi], ook = true;
              for (var ok2 = 0; ok2 < words.length && ook; ok2++) if (ot.indexOf(words[ok2]) < 0) ook = false;
              if (ook) olist.push({ osm: true, r: OSR.rows[oi], c: OSR.countries[OSR.rows[oi][1]] });
            }
            olist.sort(function (a, b) { return (fold(b.r[0]).indexOf(name) === 0) - (fold(a.r[0]).indexOf(name) === 0) || a.r[0].localeCompare(b.r[0]); });
          }
          if (F.sort === "name") list.sort(function (a, b) { return a[1].localeCompare(b[1]); });
          else if (F.sort === "old") list.sort(function (a, b) { return (a[5] || 9999) - (b[5] || 9999); });
          else if (F.sort === "worst") list.sort(function (a, b) { return cond(LK, a[0]) - cond(LK, b[0]); });
          else list.sort(function (a, b) { return (fold(b[1]).indexOf(name) === 0) - (fold(a[1]).indexOf(name) === 0) || b[8] - a[8]; });   // names that start with the words first, then best known
          list = list.concat(olist);
          var tot = S.rows.length + (OSR ? OSR.rows.length : 0);
          out.innerHTML = '<p class="ob-count"><b>' + fmt(list.length) + "</b> of " + fmt(tot) + ' bridges match “' + esc(F.q.trim()) + '”, in every country' + (olist.length ? " (" + fmt(nCat) + " in the catalogue, " + fmt(olist.length) + " from OpenStreetMap)" : "") + '. Choose a country to narrow it down.</p>' + pager(list.length) +
            (list.length ? '<ol class="ob-results" start="' + (page * PER + 1) + '">' + list.slice(page * PER, page * PER + PER).map(function (r) {
              if (r.osm) return '<li>' + X.grade("", -1) + '<span class="ob-sr-thumb ob-sr-osm" aria-hidden="true"></span><div class="ob-sr-body"><a href="' + esc(osmUrl(r.c[0], r.r[2])) + '"><b>' + esc(r.r[0]) + "</b></a><span>" + esc(r.c[1]) + '</span><em class="ob-tag ob-tag-osm">OpenStreetMap</em></div></li>';
              var c = S.countries[r[4]], href = r[9] || recUrl(c[0], r[0]);
              return '<li>' + gradeOf(LK, r[0]) + '<a class="ob-sr-thumb" href="' + esc(href) + '" tabindex="-1" aria-hidden="true"><img class="ob-sr-pic" data-q="' + r[0] + '" alt=""></a><div class="ob-sr-body"><a href="' + esc(href) + '"><b>' + esc(r[1]) + "</b></a><span>" + esc([r[2] && r[2] !== c[1] ? r[2] : "", c[1]].filter(Boolean).join(", ")) +
                (r[3] ? " · over " + esc(r[3]) : "") + (r[5] ? " · " + r[5] : "") + (TYPES[r[6]] !== "Other" ? " · " + esc(TYPES[r[6]]) : "") + "</span>" +
                (r[7] < 2 ? '<em class="ob-tag ob-tag-' + (r[7] ? 1 : 0) + '">' + esc(HER[r[7]]) + "</em>" : "") + (r[9] ? '<em class="ob-tag ob-tag-page">★ Own page</em>' : "") + (LK.bp[r[0]] ? '<em class="ob-tag ob-tag-bp">📐 Blueprints</em>' : "") + "</div></li>";
            }).join("") + "</ol>" : "<p>No bridge matches. Try fewer words, or another spelling.</p>") + pager(list.length) +
            '<p class="ob-small">Condition: U.S. National Bridge Inventory 2025, for the U.S. bridges matched to it; no public rating is on file for the others. Names, places and rivers from Wikidata (CC0)' + (olist.length ? "; " + OSMCREDIT : "") + '. For every highway bridge in the United States by road, river or structure number, use the <a href="directory.html">U.S. directory</a>.</p>';
          fillThumbs(out);
        }).catch(function (e) { out.innerHTML = "<p>The search could not be loaded (" + esc(e.message) + ").</p>"; });
      }
      draw();
    });
  }
  // a country's bridges from OpenStreetMap, 50 at a time, filtered like the cards above
  function osmList(host, iso, country, F, words) {
    if (!host) return;
    getJSON("osm/" + iso + ".json").then(function (d) {
      var list = d.rows.filter(function (r) {
        if (F.era && era(r[OS.year]) !== F.era) return false; if (F.type !== "" && F.type != null && String(r[OS.type]) !== F.type) return false;
        if (words.length) { var t = fold(r[OS.name]); for (var i = 0; i < words.length; i++) if (t.indexOf(words[i]) < 0) return false; }
        return true;
      });
      if (!list.length) { host.innerHTML = ""; return; }
      var shown = 0;
      host.innerHTML = '<h2>More bridges in ' + esc(country) + ' from OpenStreetMap</h2><p class="ob-small">' + fmt(list.length) + " named bridges mapped by OpenStreetMap's volunteers that the catalogue above doesn't have yet. " + OSMCREDIT + '.</p><ol class="ob-results ob-osm-results"></ol><button type="button" class="ob-more">Show more</button>';
      var ol = $("ol", host), bt = $("button", host);
      function more() {
        ol.insertAdjacentHTML("beforeend", list.slice(shown, shown + 50).map(function (r) {
          return '<li><div class="ob-sr-body"><a href="' + esc(osmUrl(iso, r[OS.id])) + '"><b>' + esc(r[OS.name]) + "</b></a><span>" + esc(osmLine(r, "")) + (r[OS.len] ? " · " + fmt(r[OS.len]) + " m" : "") + "</span>" +
            (r[OS.her] ? '<em class="ob-tag ob-tag-1">Heritage</em>' : "") + "</div></li>";
        }).join(""));
        shown += 50; if (shown >= list.length) bt.remove(); else bt.textContent = "Show more (" + fmt(list.length - shown) + " left)";
      }
      bt.addEventListener("click", more); more();
    }).catch(function () { host.innerHTML = ""; });
  }

  // ------------------------------------------------------------------ 5. one OpenStreetMap bridge's record (osm-bridge.html?id=w123&c=FR)
  function initOsmRecord(box) {
    var p = new URLSearchParams(location.search), id = p.get("id") || "", c = p.get("c") || "";
    if (!/^[wrn]\d+$/.test(id) || !/^[A-Z]{2}$/i.test(c)) { box.innerHTML = '<p>Open a bridge from the <a href="world-map.html">world map</a> or the <a href="world-directory.html">search</a> to see its record here.</p>'; return; }
    box.innerHTML = "<p>Loading the record…</p>";
    Promise.all([getJSON("osm/" + c + ".json"), X.links()]).then(function (a) {
      var d = a[0], r = d.rows.find(function (x) { return x[OS.id] === id; });
      if (!r) { box.innerHTML = "<p>That bridge isn't in the catalogue.</p>"; return; }
      var kind = TYPES[r[OS.type]] === "Other" ? "bridge" : kindWord(r[OS.type]);
      document.title = r[OS.name] + ": " + (r[OS.year] ? r[OS.year] + " " : "") + kind + " in " + d.country + " | Only Bridges";
      var carry = { road: "a road", rail: "a railway", foot: "a footpath", water: "water" }[r[OS.carries]];
      var desc = r[OS.name] + " is a" + (/^[aeiou]/.test(kind) ? "n " : " ") + kind + (carry ? " carrying " + carry : "") + " in " + d.country +
        (r[OS.year] ? ", built in " + r[OS.year] : "") + "." + (r[OS.len] ? " It is about " + meters(r[OS.len]) + " long." : "");
      var m = $('meta[name="description"]'); if (!m) { m = el("meta", { name: "description" }); document.head.appendChild(m); } m.setAttribute("content", desc);
      var facts = [["Country", d.country], ["Carries", CARRY[r[OS.carries]]], ["Type", TYPES[r[OS.type]] === "Other" ? "" : TYPES[r[OS.type]]], ["Built", r[OS.year]],
        ["Material", r[OS.mat] ? r[OS.mat].charAt(0).toUpperCase() + r[OS.mat].slice(1) : ""], ["Length", r[OS.len] ? "About " + meters(r[OS.len]) : ""], ["Heritage", r[OS.her] ? "Heritage-listed" : ""],
        ["Coordinates", r[OS.lat].toFixed(5) + ", " + r[OS.lon].toFixed(5)]];
      box.innerHTML = '<p class="ob-back"><a href="world-directory.html?c=' + encodeURIComponent(c) + '">← All bridges in ' + esc(d.country) + "</a></p>" +
        '<p class="ob-kicker">' + esc(d.country) + "</p><h1>" + esc(r[OS.name]) + '</h1><p class="ob-lead">' + esc(desc) + "</p>" +
        '<div class="ob-rec-grid"><div><h2>Facts</h2><dl class="ob-facts">' + facts.filter(function (x) { return x[1]; }).map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>" +
        '<h2>Sources</h2><ul><li><a href="' + osmLink(id) + '">This bridge on OpenStreetMap</a> (' + OSMCREDIT + ")</li>" + (r[OS.wd] ? '<li><a href="https://www.wikidata.org/wiki/' + esc(r[OS.wd]) + '">Wikidata ' + esc(r[OS.wd]) + "</a> (CC0)</li>" : "") +
        '<li><a href="https://www.openstreetmap.org/edit?' + ({ w: "way", r: "relation", n: "node" }[id[0]]) + "=" + id.slice(1) + '">Improve this bridge on OpenStreetMap</a>: add its date, structure or material and it will appear here.</li></ul></div>' +
        '<div><div class="ob-minimap" role="region" aria-label="Map of the bridge"></div></div></div>';
      var lbox = el("div", { class: "ob-live" }); box.appendChild(lbox);
      if (X.live) X.live(lbox, { lat: r[OS.lat], lon: r[OS.lon], us: c === "US", keys: ["osm:" + id, r[OS.wd]] });
      var wbox = el("div", { class: "ob-wall" }); box.appendChild(wbox);
      if (X.wall) X.wall(wbox, { key: r[OS.wd] || "osm:" + id, label: r[OS.name], url: osmUrl(c, id), lat: r[OS.lat], lon: r[OS.lon], kind: TYPES[r[OS.type]], year: r[OS.year], place: c === "US" ? "" : "@" + c });
      var abox = el("div", { class: "ob-around" }); box.appendChild(abox);
      if (X.around) X.around(abox, { lat: r[OS.lat], lon: r[OS.lon], type: TYPES[r[OS.type]], st: "", iso: c, osm: id, q: r[OS.wd], name: r[OS.name] });
      var mbox = el("div", { class: "ob-media" }); box.appendChild(mbox);
      X.media(mbox, { q: r[OS.wd], lat: r[OS.lat], lon: r[OS.lon], radius: 200, words: r[OS.name].split(/\s+/) });
      leaflet(function (L) {
        var mm = L.map($(".ob-minimap", box), { scrollWheelZoom: false }).setView([r[OS.lat], r[OS.lon]], 15);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(mm);
        L.circleMarker([r[OS.lat], r[OS.lon]], { radius: 9, color: "#1F2A36", weight: 2, fillColor: "#D9A21B", fillOpacity: 1 }).bindTooltip(r[OS.name]).addTo(mm);
      });
    }).catch(function (e) { box.innerHTML = "<p>The record could not be loaded (" + esc(e.message) + ").</p>"; });
  }

  // lower case without accents, so "pont saint benezet" finds "Pont Saint-Bénézet"
  function fold(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[-‐–—'’.,()]/g, " "); }

  // ------------------------------------------------------------------ 4. the search box (.ob-search): goes to the world directory's search
  function initSearch(box) {
    var f = el("form", { class: "ob-searchbar", role: "search", "aria-label": "Search every bridge" });
    f.innerHTML = '<label for="ob-sq" class="ob-sr">Search every bridge in the world</label><input id="ob-sq" type="search" name="q" placeholder="Search 71,000 bridges: name, river, city or country" autocomplete="off" required>' +
      '<button type="submit">Search</button>';
    box.appendChild(f);
    f.addEventListener("submit", function (e) { e.preventDefault(); var q = f.elements.q.value.trim(); if (q) location.href = "world-directory.html?q=" + encodeURIComponent(q); });
  }

  // ------------------------------------------------------------------ 3. one bridge's record
  function initRecord(box) {
    var p = new URLSearchParams(location.search), q = p.get("q") || "", c = p.get("c") || "";
    if (!/^Q\d+$/.test(q) || !/^[A-Z0-9]{2,12}$/i.test(c)) { box.innerHTML = '<p>Open a bridge from the <a href="world-map.html">world map</a> or the <a href="world-directory.html">world directory</a> to see its record here.</p>'; return; }
    box.innerHTML = "<p>Loading the record…</p>";
    Promise.all([getJSON("world/" + c + ".json"), getJSON("world/pages.json"), X.links()]).then(function (a) {
      var d = a[0], PG = a[1], LK = a[2], r = d.rows.find(function (x) { return x[0] === q; });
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
        '<div><div class="ob-minimap" role="region" aria-label="Map of the bridge and the bridges near it"></div>' +
        '<h2>Sources</h2><ul><li><a href="https://www.wikidata.org/wiki/' + q + '">Wikidata ' + q + "</a> (CC0)</li>" +
        (r[W.wiki] ? '<li><a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(r[W.wiki].replace(/ /g, "_")) + '">Wikipedia: ' + esc(r[W.wiki]) + "</a> (CC BY-SA 4.0)</li>" : "") +
        '<li><a href="https://www.openstreetmap.org/?mlat=' + r[W.lat] + "&mlon=" + r[W.lon] + '#map=16/' + r[W.lat] + "/" + r[W.lon] + '">OpenStreetMap</a></li></ul></div></div>';
      // blueprints and drawings, right under the photo
      // condition review (none published outside the U.S.), then blueprints and drawings, right under the photo
      var top = $(".ob-wphoto", box) || $(".ob-featured", box) || $(".ob-lead", box);
      var cd = window.OBCondition ? window.OBCondition(top, null, { world: true }) : null;
      if (window.OBDrawings) window.OBDrawings(cd || top, { q: q, name: r[W.name] });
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
      var lbox = el("div", { class: "ob-live" }); box.appendChild(lbox);
      if (X.live) X.live(lbox, { lat: r[W.lat], lon: r[W.lon], us: c === "US", keys: [q, LK.wd[q] && LK.wd[q][0]] });
      var wbox = el("div", { class: "ob-wall" }); box.appendChild(wbox);
      if (X.wall) X.wall(wbox, { key: q, label: r[W.name], url: PG[q] || recUrl(c, q), lat: r[W.lat], lon: r[W.lon], kind: TYPES[r[W.type]], year: r[W.year], place: c === "US" ? (LK.wd[q] ? LK.wd[q][0].split("-")[0] : "") : "@" + c });
      var abox = el("div", { class: "ob-around" }); box.appendChild(abox);
      if (X.around) X.around(abox, { lat: r[W.lat], lon: r[W.lon], type: TYPES[r[W.type]], st: c === "US" && LK.wd[q] ? LK.wd[q][0].split("-")[0] : "", iso: c, q: q, nbi: LK.wd[q] && LK.wd[q][0], name: r[W.name] });
      var mbox = el("div", { class: "ob-media" }); box.appendChild(mbox);
      X.media(mbox, { q: q, nbi: LK.wd[q] && LK.wd[q][0], file: r[W.img], lat: r[W.lat], lon: r[W.lon], radius: 200, words: r[W.name].split(/\s+/) });
      var near = d.rows.filter(function (x) { return x !== r; }).map(function (x) { var dy = x[W.lat] - r[W.lat], dx = (x[W.lon] - r[W.lon]) * Math.cos(r[W.lat] * Math.PI / 180); return [Math.sqrt(dx * dx + dy * dy) * 111.2, x]; })
        .sort(function (a, b) { return a[0] - b[0]; }).slice(0, 8);
      if ($(".ob-near", box)) $(".ob-near", box).innerHTML = near.map(function (n) { return '<li><a href="' + recUrl(c, n[1][W.q]) + '">' + esc(n[1][W.name]) + "</a> <small>" + n[0].toFixed(1) + " km" + (n[1][W.year] ? " · " + n[1][W.year] : "") + "</small></li>"; }).join("") || "<li>None in the catalogue.</li>";
      leaflet(function (L) {
        var mm = L.map($(".ob-minimap", box), { scrollWheelZoom: false }).setView([r[W.lat], r[W.lon]], 14);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(mm);
        near.forEach(function (n) { L.circleMarker([n[1][W.lat], n[1][W.lon]], { radius: 5, color: "#fff", weight: 1, fillColor: HCOL[n[1][W.h]], fillOpacity: .9 }).bindTooltip(n[1][W.name]).on("click", function () { location.href = recUrl(c, n[1][W.q]); }).addTo(mm); });
        L.circleMarker([r[W.lat], r[W.lon]], { radius: 9, color: "#1F2A36", weight: 2, fillColor: "#D9A21B", fillOpacity: 1 }).bindTooltip(r[W.name]).addTo(mm);
      });
    }).catch(function (e) { box.innerHTML = "<p>The record could not be loaded (" + esc(e.message) + ").</p>"; });
  }

  // the World bridges' own pages (world-bridges-*.html): the photo gallery at the end
  function initEntry(art) {
    if (!/^world-bridges-.+\.html$/.test(location.pathname.split("/").pop())) return;
    var a = $('a[href*="wikidata.org/wiki/Q"]', art), q = a ? (a.getAttribute("href").match(/Q\d+/) || [""])[0] : ""; if (!q) return;
    X.links().then(function (LK) {
      var box = el("section", { class: "wrap ob-media ob-entry-media" }); art.appendChild(box);
      X.media(box, { q: q, nbi: LK.wd[q] && LK.wd[q][0] });
    });
  }
  document.querySelectorAll(".tw-entry").forEach(initEntry);
  document.querySelectorAll(".ob-wmap").forEach(initMap);
  document.querySelectorAll(".ob-wdir").forEach(initDir);
  document.querySelectorAll(".ob-wrecord").forEach(initRecord);
  document.querySelectorAll(".ob-orecord").forEach(initOsmRecord);
  document.querySelectorAll(".ob-search").forEach(initSearch);
})();
