/* ===================== ONLY BRIDGES · on the road (between the OBRD markers in site.js) =====================
   .ob-lowbridge   low-clearance.html: the truck and RV bridge checker. Enter a trip and your vehicle's height; the route comes
                   from OSRM (OpenStreetMap's open router, up to three alternatives) and every low bridge, weight-posted or closed
                   bridge along each route is flagged, from nbi/clr (tools/build_clearance.py: the National Bridge Inventory's
                   clearances and postings, plus OpenStreetMap's signed height limits, which cover railroad bridges).
   Also adds "Truck & RV bridge checker" to the Bridges menu. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function getJSON(p) { return window.OBX ? window.OBX.getJSON(p) : fetch(p).then(function (r) { return r.json(); }); }
  var ROOT = (function () { var s = [].filter.call(document.scripts, function (x) { return /site\.js(\?|$)/.test(x.src); })[0]; return s ? s.src.replace(/site\.js(\?.*)?$/, "") : ""; })();
  function leaflet(cb) {
    if (window.L && window.L.map) return cb(window.L);
    document.head.appendChild(el("link", { rel: "stylesheet", href: ROOT + "vendor/leaflet.css" }));
    var s = el("script", { src: ROOT + "vendor/leaflet.js" }); s.onload = function () { cb(window.L); }; document.head.appendChild(s);
  }
  function ftin(m) { var inch = Math.round(m / .0254), f = Math.floor(inch / 12), i = inch % 12; return f + "′" + (i ? " " + i + "″" : ""); }
  var STATUS = { B: "weight posting recommended", D: "open on temporary shoring", E: "temporary structure", K: "closed", P: "posted for weight", R: "posted for other load limits" };

  // the menu: Bridges → Truck & RV bridge checker
  (function menu(tries) {
    var m = document.querySelector(".obnb-dd[data-obnb='Bridges'] .obnb-menu");
    if (!m) { if (tries < 20) setTimeout(function () { menu(tries + 1); }, 150); return; }
    if (m.querySelector('a[href="low-clearance.html"]')) return;
    var a = el("a", { href: "low-clearance.html" }, "Truck &amp; RV bridge checker");
    if (/low-clearance\.html$/.test(location.pathname)) a.setAttribute("aria-current", "page");
    m.appendChild(a);
  })(0);

  // ------------------------------------------------------------------ geometry
  function geocode(q) {
    return fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "en" } })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.length) throw new Error("Couldn't find “" + q + "”. Try a town and state."); return { lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name.split(",").slice(0, 2).join(",") }; });
  }
  // the route's segments in a grid of ~1 km cells, so each bridge is only measured against the segments near it
  function grid(route) {
    var g = {};
    for (var i = 1; i < route.length; i++) {
      var a = route[i - 1], b = route[i], x0 = Math.floor(Math.min(a[0], b[0]) * 100), x1 = Math.floor(Math.max(a[0], b[0]) * 100), y0 = Math.floor(Math.min(a[1], b[1]) * 100), y1 = Math.floor(Math.max(a[1], b[1]) * 100);
      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) (g[x + "_" + y] = g[x + "_" + y] || []).push(i);
    }
    return g;
  }
  // distance in metres from a point to the route, and the index of the nearest segment (for ordering along the trip)
  function near(route, g, lat, lon) {
    var k = Math.cos(lat * Math.PI / 180) * 111320, best = 1e9, bi = 0, cx = Math.floor(lon * 100), cy = Math.floor(lat * 100), seen = {};
    for (var dx0 = -1; dx0 <= 1; dx0++) for (var dy0 = -1; dy0 <= 1; dy0++) (g[(cx + dx0) + "_" + (cy + dy0)] || []).forEach(function (i) {
      if (seen[i]) return; seen[i] = 1;
      var a = route[i - 1], b = route[i];
      var ax = (a[0] - lon) * k, ay = (a[1] - lat) * 110540, bx = (b[0] - lon) * k, by = (b[1] - lat) * 110540;
      var dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      var x = ax + t * dx, y = ay + t * dy, d = Math.sqrt(x * x + y * y);
      if (d < best) { best = d; bi = i; }
    });
    return { d: best, i: bi };
  }
  var tileCache = {};
  function tilesFor(route) {
    var keys = {};
    route.forEach(function (c) { keys[Math.floor(c[1]) + "_" + Math.floor(c[0])] = 1; });
    return getJSON("nbi/clr/index.json").then(function (ix) {
      return Promise.all(Object.keys(keys).filter(function (k) { return ix[k]; }).map(function (k) {
        return tileCache[k] || (tileCache[k] = getJSON("nbi/clr/" + k + ".json").then(function (t) { return t.rows; }).catch(function () { return []; }));
      }));
    }).then(function (all) { return [].concat.apply([], all); });
  }
  // what along a route matters for this vehicle
  function check(route, rows, h, heavy) {
    var minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    route.forEach(function (c) { if (c[1] < minLat) minLat = c[1]; if (c[1] > maxLat) maxLat = c[1]; if (c[0] < minLon) minLon = c[0]; if (c[0] > maxLon) maxLon = c[0]; });
    var out = [], g = grid(route);
    rows.forEach(function (r) {
      var lat = r[2], lon = r[3];
      if (lat < minLat - .01 || lat > maxLat + .01 || lon < minLon - .01 || lon > maxLon + .01) return;
      var under = r[4], over = r[5], status = r[6], osm = r[0] === "OSM";
      var clr = [under, over].filter(function (x) { return x > 0; }).sort()[0] || 0;
      var low = clr && clr < h + .08, tight = clr && !low && clr < h + .3;
      var weight = status && status !== "K" && heavy, closed = status === "K";
      if (!low && !tight && !weight && !closed) return;
      var n = near(route, g, lat, lon);
      if (n.d > (osm ? 22 : 35)) return;
      out.push({ r: r, clr: clr, low: low, tight: tight, weight: weight, closed: closed, osm: osm, at: n.i, over: over > 0 && over === clr });
    });
    out.sort(function (a, b) { return a.at - b.at; });
    return out;
  }

  // ------------------------------------------------------------------ the checker
  function initLow(box) {
    var unit = "ft";
    box.innerHTML = '<form class="ob-lb-form"><div class="ob-lb-row"><label>From<input name="a" required placeholder="Town, address or place"></label><label>To<input name="b" required placeholder="Town, address or place"></label></div>' +
      '<div class="ob-lb-row"><fieldset class="ob-lb-h"><legend>Vehicle height</legend><span class="ob-lb-ft"><input name="hf" type="number" min="5" max="17" value="13" aria-label="Feet"> ft <input name="hi" type="number" min="0" max="11" value="6" aria-label="Inches"> in</span>' +
      '<span class="ob-lb-m" hidden><input name="hm" type="number" min="1.5" max="5.5" step="0.01" value="4.11" aria-label="Metres"> m</span> <button type="button" class="ob-lb-unit">Use metres</button></fieldset>' +
      '<label class="ob-lb-heavy"><input type="checkbox" name="heavy" checked> Warn about weight-posted bridges (trucks, buses, big RVs)</label></div>' +
      '<p class="ob-lb-presets">Typical heights: <button type="button" data-h="13.5">Semi-truck 13′6″</button><button type="button" data-h="12.5">Box truck 12′6″</button><button type="button" data-h="12">Class A RV 12′</button><button type="button" data-h="10.5">Class C RV 10′6″</button><button type="button" data-h="9.5">Van with roof rack 9′6″</button></p>' +
      '<div class="ob-fan-row"><button type="submit" class="ob-fan-post">Check my route</button><span class="ob-fan-msg" role="status"></span></div></form>' +
      '<div class="ob-lb-out" hidden><div class="ob-lb-routes"></div><div class="ob-lb-map"></div><div class="ob-lb-list"></div></div>' +
      '<p class="ob-lb-warn"><b>Always obey the posted signs.</b> This is a planning aid built from public data (the Federal Highway Administration\'s National Bridge Inventory, 2024, and OpenStreetMap\'s height limits). It can be out of date or incomplete, and it is no substitute for a commercial truck GPS, your permits or the signs on the road. Clearances can drop after repaving or in snow.</p>';
    var f = $("form", box), msg = $(".ob-fan-msg", box), out = $(".ob-lb-out", box), map = null, L = null, layers = [];
    $(".ob-lb-unit", box).addEventListener("click", function (e) {
      unit = unit === "ft" ? "m" : "ft"; $(".ob-lb-ft", box).hidden = unit !== "ft"; $(".ob-lb-m", box).hidden = unit !== "m"; e.target.textContent = unit === "ft" ? "Use metres" : "Use feet";
    });
    $(".ob-lb-presets", box).addEventListener("click", function (e) {
      var b = e.target.closest("[data-h]"); if (!b) return; var ft = +b.getAttribute("data-h");
      f.hf.value = Math.floor(ft); f.hi.value = Math.round((ft % 1) * 12); f.hm.value = (ft * .3048).toFixed(2);
    });
    function height() { return unit === "m" ? +f.hm.value : (+f.hf.value * 12 + +f.hi.value) * .0254; }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var h = height(), heavy = f.heavy.checked;
      if (!(h > 1.5 && h < 5.6)) { msg.textContent = "Enter a height between 5 and 18 feet."; return; }
      msg.textContent = "Finding the places…";
      Promise.all([geocode(f.a.value), geocode(f.b.value)]).then(function (pts) {
        msg.textContent = "Finding routes…";
        return fetch("https://router.project-osrm.org/route/v1/driving/" + pts[0].lon + "," + pts[0].lat + ";" + pts[1].lon + "," + pts[1].lat + "?overview=full&geometries=geojson&alternatives=3")
          .then(function (r) { return r.json(); }).then(function (j) {
            if (j.code !== "Ok" || !j.routes.length) throw new Error("No route found between those places.");
            msg.textContent = "Checking " + j.routes.length + " route" + (j.routes.length > 1 ? "s" : "") + " for low and weight-limited bridges…";
            return Promise.all(j.routes.map(function (rt) { return tilesFor(rt.geometry.coordinates); })).then(function (rows) {
              var res = j.routes.map(function (rt, i) {
                var hits = check(rt.geometry.coordinates, rows[i], h, heavy);
                return { rt: rt, hits: hits, low: hits.filter(function (x) { return x.low || x.closed; }).length, warn: hits.length };
              });
              var best = res.slice().sort(function (a, b) { return a.low - b.low || a.warn - b.warn || a.rt.duration - b.rt.duration; })[0];
              msg.textContent = "";
              show(res, best, pts, h);
            });
          });
      }).catch(function (er) { msg.textContent = er.message || "Something went wrong. Try again."; });
    });
    function show(res, best, pts, h) {
      out.hidden = false;
      $(".ob-lb-routes", box).innerHTML = '<p class="ob-lb-sum">For a vehicle <b>' + ftin(h) + " (" + h.toFixed(2) + " m)</b> tall from <b>" + esc(pts[0].name) + "</b> to <b>" + esc(pts[1].name) + "</b>:</p>" +
        '<div class="ob-lb-choices">' + res.map(function (x, i) {
          return '<button type="button" class="ob-lb-choice' + (x === best ? " on" : "") + '" data-i="' + i + '"><b>Route ' + (i + 1) + (x === best ? " · recommended" : "") + "</b><span>" + fmt(Math.round(x.rt.distance / 1609.34)) + " mi · " +
            Math.floor(x.rt.duration / 3600) + " h " + Math.round(x.rt.duration % 3600 / 60) + " min</span><span class=\"" + (x.low ? "ob-lb-bad" : "ob-lb-ok") + '">' +
            (x.low ? "⚠ " + x.low + " too low or closed" : "✔ No low bridges found") + (x.warn - x.low ? " · " + (x.warn - x.low) + " to check" : "") + "</span></button>";
        }).join("") + "</div>";
      function pick(i) {
        [].forEach.call(box.querySelectorAll(".ob-lb-choice"), function (b) { b.classList.toggle("on", +b.getAttribute("data-i") === i); });
        var x = res[i];
        $(".ob-lb-list", box).innerHTML = x.hits.length ? "<h3>Along route " + (i + 1) + "</h3><ol class=\"ob-lb-hits\">" + x.hits.map(function (hit) {
          var r = hit.r, id = r[0] + "-" + r[1], link = hit.osm ? "https://www.openstreetmap.org/" + r[1] : "bridge.html?id=" + encodeURIComponent(id);
          var what = hit.closed ? "Closed" : hit.low ? "Too low" : hit.tight ? "Tight fit" : "Weight limit";
          var cls = hit.closed || hit.low ? "bad" : hit.tight ? "tight" : "weight";
          return '<li class="ob-lb-' + cls + '"><b>' + (cls === "bad" ? "▲ " : cls === "tight" ? "● " : "◆ ") + what + "</b> " +
            (hit.clr ? ftin(hit.clr) + " (" + hit.clr.toFixed(2) + " m) " + (hit.osm ? "signed height limit" : hit.over ? "clearance on the bridge" : "clearance under the bridge") : "") +
            (r[6] ? (hit.clr ? " · " : "") + esc(STATUS[r[6]] || "") : "") + '<span><a href="' + esc(link) + '"' + (hit.osm ? ' target="_blank" rel="noopener"' : "") + ">" + esc(r[7] || (hit.osm ? "Height limit" : "Bridge")) + (r[8] ? " over " + esc(r[8]) : "") + "</a>" +
            " · " + (hit.osm ? "OpenStreetMap" : "National Bridge Inventory") + (hit.osm || hit.over ? "" : " · applies if the route passes under it") + "</span></li>";
        }).join("") + "</ol>" : "<h3>Along route " + (i + 1) + '</h3><p class="ob-lb-ok">✔ No bridges lower than your vehicle, no weight-posted and no closed bridges found on this route in the data.</p>';
        leaflet(function (LL) {
          L = LL;
          if (!map) { map = L.map($(".ob-lb-map", box), { scrollWheelZoom: false }); L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); }
          layers.forEach(function (l) { map.removeLayer(l); }); layers = [];
          res.forEach(function (y, j) { if (j !== i) layers.push(L.polyline(y.rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), { color: "#9AA5B1", weight: 4, opacity: .7 }).addTo(map)); });
          var line = L.polyline(x.rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), { color: "#2a78d6", weight: 6 }).addTo(map); layers.push(line);
          x.hits.forEach(function (hit) {
            var col = hit.closed || hit.low ? "#d03b3b" : hit.tight ? "#fab219" : "#6250d6";
            layers.push(L.circleMarker([hit.r[2], hit.r[3]], { radius: 8, color: "#fff", weight: 2, fillColor: col, fillOpacity: 1 }).bindTooltip((hit.r[7] || "Bridge") + (hit.clr ? ": " + ftin(hit.clr) : "")).addTo(map));
          });
          map.fitBounds(line.getBounds(), { padding: [20, 20] });
        });
      }
      $(".ob-lb-routes", box).onclick = function (e) { var b = e.target.closest(".ob-lb-choice"); if (b) pick(+b.getAttribute("data-i")); };
      pick(res.indexOf(best));
      out.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  document.querySelectorAll(".ob-lowbridge").forEach(initLow);
})();
