/* ===================== ONLY BRIDGES · explore (between the OBEXP markers in site.js) =====================
   .ob-timeline    timeline.html: the U.S. bridge network being built, decade by decade (live/timeline.json, tools/build_timeline.py)
   .ob-forces      how-bridges-work.html and engineering.html: animated diagrams of how each bridge type carries its load
                   (squeezed parts blue, stretched parts red, the load path flowing to the ground); records show their own type
   3D              "View in 3D" on every bridge page with coordinates: satellite imagery over real terrain (MapLibre GL,
                   vendor/maplibre-gl-csp*.js; Esri World Imagery; AWS terrain tiles), and bridges-in-3d.html, a flying tour
   .ob-guide       guide.html: the AI bridge guide (Worker /guide, guide.js) */
(function () {
  "use strict";
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function getJSON(p) { return window.OBX ? window.OBX.getJSON(p) : fetch(p).then(function (r) { return r.json(); }); }
  var ROOT = (function () { var s = [].filter.call(document.scripts, function (x) { return /site\.js(\?|$)/.test(x.src); })[0]; return s ? s.src.replace(/site\.js(\?.*)?$/, "") : ""; })();
  function load(src, css) {
    return new Promise(function (ok, no) {
      if (css) { var l = el("link", { rel: "stylesheet", href: ROOT + css }); document.head.appendChild(l); }
      var s = el("script", { src: ROOT + src }); s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
  }
  function leaflet(cb) { if (window.L && window.L.map) return cb(window.L); load("vendor/leaflet.js", "vendor/leaflet.css").then(function () { cb(window.L); }); }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------------ the timeline
  function initTimeline(box) {
    box.innerHTML = '<div class="ob-tl-bar"><button type="button" class="ob-fan-post ob-tl-play">▶ Play</button><input type="range" min="0" value="0" aria-label="Decade"><b class="ob-tl-dec"></b></div>' +
      '<div class="ob-tl-map"></div><div class="ob-tl-facts"><p class="ob-tl-tot"></p><p class="ob-tl-first"></p></div><p class="ob-small">Every U.S. highway bridge standing in 2025 with a year built (National Bridge Inventory), counted in 10 km squares. ' +
      "Bridges that were built and later replaced aren't in the inventory, so the early decades show the survivors, not everything that stood then. Orange: built in the decade shown.</p>";
    var range = $("input", box), play = $(".ob-tl-play", box);
    getJSON("live/timeline.json").then(function (T) {
      range.max = T.nd - 1;
      var cum = T.totals.reduce(function (a, v, i) { a.push((a[i - 1] || 0) + v); return a; }, []);
      leaflet(function (L) {
        var map = L.map($(".ob-tl-map", box), { scrollWheelZoom: false, preferCanvas: true }).setView([39, -97], 4);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 12, opacity: .45, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        var Layer = L.Layer.extend({
          onAdd: function (m) { this._c = L.DomUtil.create("canvas", "ob-tl-canvas"); m.getPanes().overlayPane.appendChild(this._c); m.on("moveend zoomend resize", this.draw, this); this.draw(); },
          onRemove: function (m) { L.DomUtil.remove(this._c); m.off("moveend zoomend resize", this.draw, this); },
          draw: function () {
            var m = this._map, size = m.getSize(), c = this._c, dpr = window.devicePixelRatio || 1, tl = m.containerPointToLayerPoint([0, 0]);
            L.DomUtil.setPosition(c, tl); c.width = size.x * dpr; c.height = size.y * dpr; c.style.width = size.x + "px"; c.style.height = size.y + "px";
            var x = c.getContext("2d"); x.scale(dpr, dpr);
            var d = +range.value, z = m.getZoom(), k = Math.pow(2, z - 4) * .55, b = m.getBounds().pad(.05);
            for (var i = 0; i < T.cells.length; i++) {
              var cell = T.cells[i], first = cell[2]; if (first > d) break;
              if (!b.contains([cell[0], cell[1]])) continue;
              var n = 0, now = 0;
              for (var j = 3; j < cell.length && first + j - 3 <= d; j++) { n += cell[j]; if (first + j - 3 === d) now = cell[j]; }
              if (!n) continue;
              var p = m.latLngToContainerPoint([cell[0], cell[1]]), r = Math.max(.8, Math.sqrt(n) * k);
              x.beginPath(); x.arc(p.x, p.y, r, 0, 6.283); x.fillStyle = now ? "rgba(224,123,57,.85)" : "rgba(31,42,54,.55)"; x.fill();
            }
          }
        });
        var layer = new Layer().addTo(map);
        function show() {
          var d = +range.value, dec = T.d0 + d * 10, f = T.firsts[d];
          $(".ob-tl-dec", box).textContent = (d === 0 ? "Before 1810" : dec + "s");
          $(".ob-tl-tot", box).innerHTML = "<b>" + fmt(cum[d]) + "</b> of today's bridges were standing by " + (dec + 9 > 2025 ? 2025 : dec + 9) + ". <b>" + fmt(T.totals[d]) + "</b> of them were built in " + (d === 0 ? "or before the 1800s" : "the " + dec + "s") + ".";
          $(".ob-tl-first", box).innerHTML = f ? "The oldest from that decade still standing: <a href=\"" + esc(f[3]) + "\">" + esc(f[1]) + "</a> (" + esc(f[2]) + ", " + f[0] + ")." : "";
          layer.draw();
        }
        var timer = null;
        function stop() { clearInterval(timer); timer = null; play.textContent = "▶ Play"; }
        play.addEventListener("click", function () {
          if (timer) return stop();
          if (+range.value >= T.nd - 1) range.value = 0;
          play.textContent = "❚❚ Pause"; show();
          timer = setInterval(function () { if (+range.value >= T.nd - 1) return stop(); range.value = +range.value + 1; show(); }, reduce ? 1200 : 650);
        });
        range.addEventListener("input", function () { stop(); show(); });
        range.value = T.nd - 1; show();
      });
    }).catch(function () { box.innerHTML = "<p>The timeline couldn't be loaded.</p>"; });
  }

  // ------------------------------------------------------------------ how each type carries its load
  // members: [x1, y1, x2, y2, "c" (squeezed) | "t" (stretched) | "d" (deck)]; the deck runs y = 150 from x 60 to 540
  var TYPES = {
    beam: { name: "Beam", span: "up to about 80 m (steel girders to 300 m)", ex: [["How to build a bridge", "how-to-build-a-bridge.html"]],
      text: "The simplest bridge: a stiff beam resting on supports. The load bends it: the top of the beam is squeezed and the bottom is stretched, so beams are deep, and steel girders are I-shaped to put material where those forces are biggest.",
      m: [[60, 140, 540, 140, "c"], [60, 168, 540, 168, "t"], [60, 140, 60, 210, "c"], [540, 140, 540, 210, "c"]] },
    truss: { name: "Truss", span: "about 40 to 550 m", ex: [["Truss builder game", "truss-builder.html"]],
      text: "A beam made of triangles. A triangle can't change shape without a member getting longer or shorter, so every part is either squeezed or stretched, never bent. That lets light steel or timber span a long way: the top chord is squeezed, the bottom chord stretched, and the diagonals alternate.",
      m: [[60, 150, 540, 150, "t"], [120, 90, 480, 90, "c"], [60, 150, 120, 90, "c"], [480, 90, 540, 150, "c"], [120, 90, 180, 150, "t"], [180, 150, 240, 90, "c"], [240, 90, 300, 150, "t"], [300, 150, 360, 90, "t"], [360, 90, 420, 150, "c"], [420, 150, 480, 90, "t"],
        [180, 90, 180, 150, "t"], [240, 90, 240, 150, "t"], [300, 90, 300, 150, "t"], [360, 90, 360, 150, "t"], [420, 90, 420, 150, "t"]] },
    arch: { name: "Arch", span: "up to about 550 m", ex: [["Bridge disasters", "bridge-disasters.html"]],
      text: "The arch turns the load into squeeze. Weight on the deck pushes down the curve and out into the ground at each end, so the abutments must resist a big sideways push. Stone can't stretch at all, which is why every old stone bridge is an arch.",
      m: [[60, 150, 540, 150, "d"], [60, 220, 130, 160, "c"], [130, 160, 210, 120, "c"], [210, 120, 300, 108, "c"], [300, 108, 390, 120, "c"], [390, 120, 470, 160, "c"], [470, 160, 540, 220, "c"]], arch: true },
    suspension: { name: "Suspension", span: "about 300 to 2,000 m: the longest bridges", ex: [["Golden Gate Bridge", "bridges-golden-gate-bridge.html"]],
      text: "The deck hangs from vertical hangers on two main cables draped over tall towers. The cables are stretched and carry the load to anchorages in the ground at each end; the towers are squeezed. Steel wire is enormously strong in tension, so no other type spans as far.",
      m: [[60, 150, 540, 150, "d"], [150, 40, 150, 220, "c"], [450, 40, 450, 220, "c"], [20, 150, 150, 40, "t"], [450, 40, 580, 150, "t"], [150, 40, 225, 105, "t"], [225, 105, 300, 128, "t"], [300, 128, 375, 105, "t"], [375, 105, 450, 40, "t"],
        [190, 74, 190, 150, "t"], [225, 105, 225, 150, "t"], [262, 120, 262, 150, "t"], [300, 128, 300, 150, "t"], [338, 120, 338, 150, "t"], [375, 105, 375, 150, "t"], [410, 74, 410, 150, "t"]] },
    stayed: { name: "Cable-stayed", span: "about 100 to 1,100 m", ex: [["Inspection changes", "inspection-changes.html"]],
      text: "Straight cables run from tall towers straight to the deck. The cables are stretched, the towers squeezed, and the deck itself is squeezed too as the cables pull it toward the towers. No anchorages needed, so it suits mid-length spans and soft ground.",
      m: [[60, 150, 540, 150, "c"], [200, 30, 200, 220, "c"], [400, 30, 400, 220, "c"], [200, 40, 90, 150, "t"], [200, 55, 130, 150, "t"], [200, 70, 165, 150, "t"], [200, 40, 300, 150, "t"], [200, 55, 265, 150, "t"], [200, 70, 235, 150, "t"],
        [400, 40, 300, 150, "t"], [400, 55, 335, 150, "t"], [400, 70, 365, 150, "t"], [400, 40, 510, 150, "t"], [400, 55, 470, 150, "t"], [400, 70, 435, 150, "t"]] },
    movable: { name: "Movable", span: "usually under 100 m per moving span", ex: [["Spotter challenge", "challenge.html"]],
      text: "A bascule, swing or lift span that gets out of the way of ships. When closed it works like a beam or truss; when it opens, the counterweight (bascule) or the pivot pier (swing) carries the moving part, balanced so small motors can move huge weights.",
      m: [[60, 150, 290, 150, "c"], [310, 150, 540, 150, "c"], [60, 170, 290, 170, "t"], [310, 170, 540, 170, "t"], [60, 150, 60, 220, "c"], [290, 150, 290, 220, "c"], [310, 150, 310, 220, "c"], [540, 150, 540, 220, "c"]] }
  };
  function typeKey(s) { s = String(s || "").toLowerCase(); return /truss/.test(s) ? "truss" : /arch/.test(s) ? "arch" : /suspension/.test(s) ? "suspension" : /stay|cable/.test(s) ? "stayed" : /movable|bascule|swing|lift/.test(s) ? "movable" : /beam|girder|slab|frame|box|tee|stringer/.test(s) ? "beam" : ""; }
  function diagram(key) {
    var t = TYPES[key];
    var lines = t.m.map(function (m, i) {
      var cls = m[4] === "c" ? "ob-fz-c" : m[4] === "t" ? "ob-fz-t" : "ob-fz-d";
      return '<line class="' + cls + '" x1="' + m[0] + '" y1="' + m[1] + '" x2="' + m[2] + '" y2="' + m[3] + '" data-i="' + i + '"/>' +
        (m[4] === "d" ? "" : '<line class="ob-fz-flow ' + cls + '" x1="' + m[0] + '" y1="' + m[1] + '" x2="' + m[2] + '" y2="' + m[3] + '"/>');
    }).join("");
    return '<svg viewBox="0 0 600 240" role="img" aria-label="How a ' + t.name.toLowerCase() + ' bridge carries its load"><rect x="0" y="220" width="600" height="20" class="ob-fz-ground"/>' + lines +
      '<g class="ob-fz-truck"><rect x="-22" y="-20" width="44" height="18" rx="3"/><circle cx="-12" cy="0" r="5"/><circle cx="12" cy="0" r="5"/></g></svg>';
  }
  function animate(svg, key) {
    var t = TYPES[key], truck = svg.querySelector(".ob-fz-truck"), lines = svg.querySelectorAll("line[data-i]"), x = 60, dir = 1;
    function frame() {
      if (!document.body.contains(svg)) return;
      x += dir * 1.4; if (x > 540) dir = -1; if (x < 60) dir = 1;
      var deckY = t.arch ? 150 : 150;
      truck.setAttribute("transform", "translate(" + x + "," + (deckY - 3) + ")");
      [].forEach.call(lines, function (ln) {
        var m = t.m[+ln.getAttribute("data-i")]; if (m[4] === "d") return;
        var mid = (m[0] + m[2]) / 2, near = Math.max(0, 1 - Math.abs(mid - x) / 260);
        ln.style.strokeWidth = (3 + near * 5).toFixed(1);
      });
      requestAnimationFrame(frame);
    }
    if (reduce) truck.setAttribute("transform", "translate(300,147)"); else requestAnimationFrame(frame);
  }
  function forces(box, only) {
    var keys = only ? [only] : Object.keys(TYPES), cur = keys[0];
    box.innerHTML = (only ? "" : '<div class="ob-tabs" role="tablist">' + keys.map(function (k) { return '<button role="tab" data-k="' + k + '">' + TYPES[k].name + "</button>"; }).join("") + "</div>") +
      '<div class="ob-fz-body"></div>';
    function show(k) {
      cur = k; var t = TYPES[k];
      [].forEach.call(box.querySelectorAll("[data-k]"), function (b) { b.setAttribute("aria-selected", b.getAttribute("data-k") === k); });
      $(".ob-fz-body", box).innerHTML = '<div class="ob-fz-pic">' + diagram(k) + '</div><div class="ob-fz-txt">' + (only ? "<h3>How " + (/^[aeiou]/i.test(t.name) ? "an " : "a ") + t.name.toLowerCase() + " bridge carries its load</h3>" : "<h3>" + t.name + "</h3>") +
        "<p>" + t.text + '</p><p class="ob-small"><b>Typical spans:</b> ' + t.span + '</p><p class="ob-fz-key"><span class="ob-fz-kc">squeezed (compression)</span><span class="ob-fz-kt">stretched (tension)</span></p>' +
        (only ? '<p><a href="engineering.html#' + k + '">Compare every bridge type →</a></p>' : "") + "</div>";
      animate($(".ob-fz-body svg", box), k);
    }
    box.addEventListener("click", function (e) { var b = e.target.closest("[data-k]"); if (b) show(b.getAttribute("data-k")); });
    var h = location.hash.slice(1); show(!only && TYPES[h] ? h : cur);
  }
  // on a bridge's page: its own type's diagram, after the facts
  function recordForces() {
    var file = location.pathname.split("/").pop() || "";
    function tryIt() {
      if ($(".ob-forces-rec")) return true;
      var dts = document.querySelectorAll(".ob-facts dt, .tw-entry-facts dt"), kind = "";
      [].forEach.call(dts, function (dt) { if (/^(design|type)$/i.test(dt.textContent.trim())) kind = (dt.nextElementSibling || {}).textContent || ""; });
      if (!kind) return false;
      var k = typeKey(kind); if (!k) return true;
      var anchor = $(".ob-hist") || $(".ob-rec-grid") || $(".tw-entry-grid"); if (!anchor) return false;
      var sec = el("section", { "class": "ob-forces ob-forces-rec" }); anchor.parentNode.insertBefore(sec, anchor.nextSibling); forces(sec, k);
      return true;
    }
    if (!/^(bridge|osm-bridge)\.html$|^bridge-|^(world-)?bridges-/.test(file) || /^bridges-in-/.test(file)) return;
    if (tryIt()) return;
    var mo = new MutationObserver(function () { if (tryIt()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(function () { mo.disconnect(); }, 20000);
  }

  // ------------------------------------------------------------------ 3D
  var mlReady = null;
  function maplibre() {
    if (!mlReady) mlReady = load("vendor/maplibre-gl-csp.js", "vendor/maplibre-gl.css").then(function () { window.maplibregl.setWorkerUrl(ROOT + "vendor/maplibre-gl-csp-worker.js"); return window.maplibregl; });
    return mlReady;
  }
  var STYLE = { version: 8, sources: {
      sat: { type: "raster", tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
      dem: { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, encoding: "terrarium", maxzoom: 15, attribution: "Terrain: Mapzen, AWS Open Data" } },
    layers: [{ id: "sat", type: "raster", source: "sat" }], terrain: { source: "dem", exaggeration: 1.4 }, sky: {} };
  function view3d(host, lat, lon, name, opts) {
    opts = opts || {};
    return maplibre().then(function (ml) {
      var map = new ml.Map({ container: host, style: STYLE, center: [lon, lat], zoom: opts.zoom || 15.6, pitch: 68, bearing: opts.bearing || -20, maxPitch: 85, attributionControl: { compact: true } });
      map.addControl(new ml.NavigationControl({ visualizePitch: true }));
      new ml.Marker({ color: "#E07B39" }).setLngLat([lon, lat]).addTo(map);
      if (!reduce && !opts.still) {
        var spin = true; map.on("mousedown", function () { spin = false; }); map.on("touchstart", function () { spin = false; });
        map.on("load", function () { (function turn() { if (!spin || !host.isConnected) return; map.easeTo({ bearing: map.getBearing() + 12, duration: 3000, easing: function (t) { return t; } }); map.once("moveend", turn); })(); });
      }
      return map;
    });
  }
  function modal3d(lat, lon, name) {
    var ov = el("div", { "class": "ob-3d-back", role: "dialog", "aria-modal": "true", "aria-label": name + " in 3D" },
      '<div class="ob-3d-box"><div class="ob-3d-head"><b>' + esc(name) + ' in 3D</b><span class="ob-small">Drag to turn, right-drag or two fingers to tilt, scroll to zoom</span><button type="button" class="ob-3d-x" aria-label="Close">×</button></div><div class="ob-3d-map"></div></div>');
    document.body.appendChild(ov);
    var mapP = view3d($(".ob-3d-map", ov), lat, lon, name);
    function close() { mapP.then(function (m) { m.remove(); }); ov.remove(); document.removeEventListener("keydown", key); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    ov.addEventListener("click", function (e) { if (e.target === ov || e.target.closest(".ob-3d-x")) close(); });
    mapP.catch(function () { $(".ob-3d-map", ov).innerHTML = "<p style=\"padding:20px\">3D needs WebGL, which this browser doesn't offer.</p>"; });
  }
  function button3d() {
    function coords() {
      var lat = null, lon = null;
      [].forEach.call(document.querySelectorAll(".ob-facts dt, .tw-entry-facts dt"), function (dt) {
        var t = dt.textContent.trim().toLowerCase(), v = ((dt.nextElementSibling || {}).textContent || "").trim();
        if (t === "coordinates") { var p = v.split(",").map(parseFloat); lat = p[0]; lon = p[1]; }
        if (t === "latitude") lat = parseFloat(v); if (t === "longitude") lon = parseFloat(v);
      });
      return isFinite(lat) && isFinite(lon) && lat !== null ? [lat, lon] : null;
    }
    // the button lives in the Share row; records redraw themselves after loading, so keep it there for a while
    var btn = null;
    function tryIt() {
      var share = $(".ob-share-bridge");
      if (btn && btn.isConnected && (!share || share.contains(btn))) return;
      var ll = coords(); if (!ll) return;
      if (!btn) {
        btn = el("button", { type: "button", "class": "ob-3d-btn" }, "🧭 View in 3D");
        btn.addEventListener("click", function () { var h1 = document.querySelector("main h1"); modal3d(ll[0], ll[1], h1 ? h1.textContent.trim() : "This bridge"); });
      }
      if (share) share.insertBefore(btn, share.firstChild);
      else { var h1 = document.querySelector("main h1"); if (h1) { var p = el("p", { "class": "ob-3d-p" }); h1.parentNode.insertBefore(p, h1.nextSibling); p.appendChild(btn); } }
      var old = document.querySelectorAll(".ob-3d-p"); [].forEach.call(old, function (x) { if (!x.contains(btn)) x.remove(); });
    }
    var file = location.pathname.split("/").pop() || "";
    if (!/^(bridge|osm-bridge)\.html$|^bridge-|^(world-)?bridges-/.test(file) || /^bridges-in-/.test(file)) return;
    tryIt();
    var mo = new MutationObserver(tryIt); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(function () { mo.disconnect(); }, 20000);
  }
  // bridges-in-3d.html: a flying tour of famous bridges
  var TOUR = [["Golden Gate Bridge", 37.8199, -122.4783, "bridges-golden-gate-bridge.html", 14.8], ["Tower Bridge", 51.5055, -0.0754, "world-bridges-tower-bridge.html", 16.2], ["Millau Viaduct", 44.0794, 3.0222, "", 14.2],
    ["Akashi Kaikyō Bridge", 34.6167, 135.0214, "", 13.6], ["Sydney Harbour Bridge", -33.8523, 151.2108, "", 15.6], ["Brooklyn Bridge", 40.7061, -73.9969, "bridges-brooklyn-bridge.html", 15.6],
    ["Royal Gorge Bridge", 38.4614, -105.3253, "", 15], ["New River Gorge Bridge", 38.0688, -81.0827, "", 15], ["Rialto Bridge", 45.438, 12.336, "", 17], ["Charles Bridge", 50.0865, 14.4114, "", 16.6],
    ["Duge Bridge", 26.3842, 104.6964, "", 14], ["Øresund Bridge", 55.5755, 12.8331, "", 13.4], ["Ponte Vecchio", 43.768, 11.2531, "", 17.2], ["Mackinac Bridge", 45.8174, -84.7278, "", 13.4]];
  function initTour(box) {
    box.innerHTML = '<div class="ob-tour"><div class="ob-tour-map"></div><ol class="ob-tour-list">' + TOUR.map(function (t, i) { return '<li><button type="button" data-i="' + i + '">' + esc(t[0]) + "</button></li>"; }).join("") + '</ol></div><p class="ob-small ob-tour-link"></p>';
    getJSON("fun/bridgle.json").then(function (d) {
      var by = {}; d.pool.forEach(function (p) { by[p[0].toLowerCase()] = p[1]; });
      TOUR.forEach(function (t) { if (!t[3]) t[3] = by[t[0].toLowerCase()] || ""; });
    }).catch(function () {});
    view3d($(".ob-tour-map", box), TOUR[0][1], TOUR[0][2], TOUR[0][0], { still: true, zoom: TOUR[0][4] }).then(function (map) {
      function go(i) {
        var t = TOUR[i];
        [].forEach.call(box.querySelectorAll(".ob-tour-list button"), function (b) { b.classList.toggle("on", +b.getAttribute("data-i") === i); });
        map.flyTo({ center: [t[2], t[1]], zoom: t[4], pitch: 68, bearing: (i * 47) % 360 - 180, duration: reduce ? 0 : 6000, essential: true });
        $(".ob-tour-link", box).innerHTML = "<b>" + esc(t[0]) + "</b>" + (t[3] ? ' · <a href="' + esc(t[3]) + '">Read about it</a>' : "");
      }
      box.addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (b) go(+b.getAttribute("data-i")); });
      go(0);
    }).catch(function () { $(".ob-tour-map", box).innerHTML = "<p>3D needs WebGL, which this browser doesn't offer.</p>"; });
  }

  // ------------------------------------------------------------------ the AI guide
  function md(t) {
    var h = esc(t).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, url) {
      var ok = /^https?:\/\//.test(url) ? /^https:\/\/onlybridges\.tenshisystems\.com\//.test(url) : /^[a-z0-9-]+\.html(\?[^"<>]*)?(#[\w-]*)?$/i.test(url.replace(/&amp;/g, "&"));
      return ok ? '<a href="' + url + '">' + label + "</a>" : label;
    }).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    var out = [], list = null;
    h.split("\n").forEach(function (ln) {
      var m = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(ln);
      if (m) { if (!list) { list = []; } list.push("<li>" + m[1] + "</li>"); return; }
      if (list) { out.push("<ul>" + list.join("") + "</ul>"); list = null; }
      if (ln.trim()) out.push("<p>" + ln + "</p>");
    });
    if (list) out.push("<ul>" + list.join("") + "</ul>");
    return out.join("");
  }
  var IDEAS = ["What's the oldest bridge still standing in Pennsylvania?", "Are there truss bridges near Pittsburgh in poor condition?", "Which is longer, the Golden Gate or the Akashi Kaikyō Bridge?", "Historic truss bridges near Burlington, Vermont?", "How does a cable-stayed bridge work?"];
  function initGuide(box) {
    var hist = []; try { hist = JSON.parse(sessionStorage.getItem("ob-guide") || "[]"); } catch (e) {}
    box.innerHTML = '<div class="ob-gd-log" aria-live="polite"></div><form class="ob-gd-form"><label class="ob-sr" for="ob-gd-q">Ask about bridges</label><textarea id="ob-gd-q" rows="2" maxlength="500" placeholder="Ask anything about bridges…" required></textarea><button type="submit" class="ob-fan-post">Ask</button></form>' +
      '<p class="ob-gd-ideas">' + IDEAS.map(function (q) { return '<button type="button">' + esc(q) + "</button>"; }).join("") + '</p><p class="ob-small">The guide is an AI (Claude, by Anthropic). It looks things up in Only Bridges\' own data, but it can make mistakes: check the bridge\'s page. Questions are sent to Anthropic to be answered and aren\'t stored by Only Bridges. <button type="button" class="ob-gd-clear">Start over</button></p>';
    var log = $(".ob-gd-log", box), f = $("form", box), ta = $("textarea", box);
    function paint() { log.innerHTML = hist.map(function (m) { return '<div class="ob-gd-m ob-gd-' + m.role + '">' + (m.role === "user" ? "<p>" + esc(m.text) + "</p>" : md(m.text)) + "</div>"; }).join(""); log.scrollTop = log.scrollHeight; }
    function ask(q) {
      hist.push({ role: "user", text: q }); paint();
      log.insertAdjacentHTML("beforeend", '<div class="ob-gd-m ob-gd-assistant ob-gd-wait"><p>Looking it up…</p></div>'); log.scrollTop = log.scrollHeight;
      f.querySelector("button").disabled = true;
      fetch(WALL + "/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: q, history: hist.slice(0, -1).slice(-6) }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          hist.push({ role: "assistant", text: j.answer || j.error || "Sorry, something went wrong." });
        }).catch(function () { hist.push({ role: "assistant", text: "The guide isn't answering right now. Try again in a minute." }); })
        .then(function () { f.querySelector("button").disabled = false; try { sessionStorage.setItem("ob-guide", JSON.stringify(hist.slice(-20))); } catch (e) {} paint(); });
    }
    f.addEventListener("submit", function (e) { e.preventDefault(); var q = ta.value.trim(); if (q) { ta.value = ""; ask(q); } });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".ob-gd-ideas button"); if (b) ask(b.textContent);
      if (e.target.closest(".ob-gd-clear")) { hist = []; try { sessionStorage.removeItem("ob-guide"); } catch (er) {} paint(); }
    });
    paint();
  }

  document.querySelectorAll(".ob-timeline").forEach(initTimeline);
  document.querySelectorAll(".ob-forces:not(.ob-forces-rec)").forEach(function (b) { forces(b); });
  document.querySelectorAll(".ob-tour3d").forEach(initTour);
  document.querySelectorAll(".ob-guide").forEach(initGuide);
  recordForces();
  button3d();
})();
