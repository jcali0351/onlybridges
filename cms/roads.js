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
    [["low-clearance", "Truck &amp; RV bridge checker"], ["life", "Bridges of your life"], ["strikes", "Bridge strikes"], ["is-it-up", "Is the drawbridge up?"], ["districts", "Your district's bridges"]].forEach(function (x) {
      if (m.querySelector('a[href="' + x[0] + '.html"]')) return;
      var a = el("a", { href: x[0] + ".html" }, x[1]);
      if (new RegExp("(^|/)" + x[0] + "\.html$").test(location.pathname)) a.setAttribute("aria-current", "page");
      m.appendChild(a);
    });
  })(0);

  // ------------------------------------------------------------------ geometry
  function geocode(q) {
    return fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "en" } })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.length) throw new Error("Couldn't find “" + q + "”. Try a town and state."); return { lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name.split(",").slice(0, 2).join(",") }; });
  }
  // road names: "I-376", "Interstate 376", "I 376" → "i376"; "Penn Lincoln Pkwy" → "penn lincoln parkway"
  var ABBR = { st: "street", ave: "avenue", av: "avenue", rd: "road", pkwy: "parkway", pky: "parkway", hwy: "highway", blvd: "boulevard", dr: "drive", ln: "lane", expy: "expressway", fwy: "freeway", tpke: "turnpike", tpk: "turnpike", n: "north", s: "south", e: "east", w: "west", mt: "mount" };
  function ids(text) {
    var t = String(text || "").toLowerCase().replace(/interstate\s*/g, "i ").replace(/u\.?s\.?\s*(highway|hwy|route|rte)?\s*/g, "us ").replace(/(state\s*(route|road|highway)|sr|hwy|route|rte)\s*(?=\d)/g, "sr ");
    // route numbers, with every state-route prefix (NJ, PA, SR, Rt, CA…) as "s": "NJ 139", "Rt 139", "Nj139Eb" → "s139"
    var refs = [], re = /(?:^|[^a-z])([a-z]{1,3})[\s-]*(\d{1,4})/g, m;
    while ((m = re.exec(t))) refs.push((m[1] === "i" || m[1] === "ih" ? "i" : m[1] === "us" ? "us" : m[1] === "cr" || m[1] === "co" ? "cr" : "s") + m[2]);
    var words = t.replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean).map(function (w) { return ABBR[w] || w; }).filter(function (w) { return !/^(over|the|of|and|ramp|ramps|to|from|at|rr|railroad|creek|river|br|bridge|nb|sb|eb|wb|northbound|southbound|eastbound|westbound)$/.test(w); });
    return { refs: refs, name: words.join(" ") };
  }
  function same(a, b) {
    if (a.refs.some(function (r) { return b.refs.indexOf(r) >= 0; })) return true;
    if (!a.name || !b.name) return false;
    var sa = a.name.replace(/\b(street|avenue|road|parkway|highway|boulevard|drive|lane|expressway|freeway|turnpike|north|south|east|west)\b/g, "").trim(), sb = b.name.replace(/\b(street|avenue|road|parkway|highway|boulevard|drive|lane|expressway|freeway|turnpike|north|south|east|west)\b/g, "").trim();
    return !!sa && !!sb && sa.length > 2 && sb.length > 2 && (sa.indexOf(sb) >= 0 || sb.indexOf(sa) >= 0);
  }
  // the route as segments, each with the road it's on (from OSRM's steps), in a grid of ~1 km cells
  function segments(rt) {
    var segs = [];
    rt.legs.forEach(function (l) { l.steps.forEach(function (st) {
      var c = st.geometry.coordinates, road = ids((st.name || "") + " " + (st.ref || ""));
      for (var i = 1; i < c.length; i++) segs.push([c[i - 1], c[i], road]);
    }); });
    var g = {};
    segs.forEach(function (sg, i) {
      var a = sg[0], b = sg[1], x0 = Math.floor(Math.min(a[0], b[0]) * 100), x1 = Math.floor(Math.max(a[0], b[0]) * 100), y0 = Math.floor(Math.min(a[1], b[1]) * 100), y1 = Math.floor(Math.max(a[1], b[1]) * 100);
      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) (g[x + "_" + y] = g[x + "_" + y] || []).push(i);
    });
    return { segs: segs, g: g };
  }
  // distance in metres from a point to the route, the nearest segment (its position along the trip) and the roads within reach
  function near(S, lat, lon, reach) {
    var k = Math.cos(lat * Math.PI / 180) * 111320, best = 1e9, bi = 0, cx = Math.floor(lon * 100), cy = Math.floor(lat * 100), seen = {}, roads = [];
    for (var dx0 = -1; dx0 <= 1; dx0++) for (var dy0 = -1; dy0 <= 1; dy0++) (S.g[(cx + dx0) + "_" + (cy + dy0)] || []).forEach(function (i) {
      if (seen[i]) return; seen[i] = 1;
      var a = S.segs[i][0], b = S.segs[i][1];
      var ax = (a[0] - lon) * k, ay = (a[1] - lat) * 110540, bx = (b[0] - lon) * k, by = (b[1] - lat) * 110540;
      var dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      var x = ax + t * dx, y = ay + t * dy, d = Math.sqrt(x * x + y * y);
      if (d < best) { best = d; bi = i; }
      if (d <= reach) roads.push(S.segs[i][2]);
    });
    return { d: best, i: bi, roads: roads };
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
  // what along a route matters for this vehicle. A bridge's clearance UNDER it counts when the route is on the road beneath
  // (its "crosses" name), its clearance ON the deck and its weight posting when the route is on the bridge (its "carries" name);
  // an OpenStreetMap height limit when the route is on that road. When the names don't settle it, it's listed as "check".
  function check(rt, rows, h, heavy) {
    var route = rt.geometry.coordinates, minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    route.forEach(function (c) { if (c[1] < minLat) minLat = c[1]; if (c[1] > maxLat) maxLat = c[1]; if (c[0] < minLon) minLon = c[0]; if (c[0] > maxLon) maxLon = c[0]; });
    var out = [], S = segments(rt);
    rows.forEach(function (r) {
      var lat = r[2], lon = r[3];
      if (lat < minLat - .01 || lat > maxLat + .01 || lon < minLon - .01 || lon > maxLon + .01) return;
      var under = r[4], over = r[5], status = r[6], osm = r[0] === "OSM";
      var lowU = under && under < h + .3, lowO = over && over < h + .3, wt = status && (status === "K" || heavy);
      if (!lowU && !lowO && !wt) return;
      var reach = osm ? 22 : 35, n = near(S, lat, lon, reach);
      if (n.d > reach) return;
      var onRoad = function (name) { var x = ids(name); return n.roads.some(function (rd) { return same(rd, x); }); };
      var carries = onRoad(r[7]), crosses = !osm && onRoad(r[8]);
      var issues = [];
      function add(kind, clr, applies, what) { issues.push({ kind: kind, clr: clr, applies: applies, what: what }); }
      if (osm) { if (lowU) { if (carries) add("height", under, true, "signed height limit"); else if (!r[7]) add("height", under, false, "signed height limit nearby"); } }
      else {
        if (lowU && !carries) add("height", under, crosses, "clearance under the bridge");
        if (lowO && !crosses) add("height", over, carries, "clearance on the bridge");
        if (wt && !crosses) add(status === "K" ? "closed" : "weight", 0, carries, STATUS[status] || "");
      }
      issues.forEach(function (x) {
        var low = x.clr && x.clr < h + .08;
        out.push({ r: r, osm: osm, at: n.i, clr: x.clr, what: x.what, applies: x.applies, kind: x.kind,
          sev: x.kind === "closed" ? (x.applies ? "bad" : "check") : x.kind === "weight" ? (x.applies ? "weight" : "check") : !x.applies ? "check" : low ? "bad" : "tight" });
      });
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
        return fetch("https://router.project-osrm.org/route/v1/driving/" + pts[0].lon + "," + pts[0].lat + ";" + pts[1].lon + "," + pts[1].lat + "?overview=full&geometries=geojson&alternatives=3&steps=true")
          .then(function (r) { return r.json(); }).then(function (j) {
            if (j.code !== "Ok" || !j.routes.length) throw new Error("No route found between those places.");
            msg.textContent = "Checking " + j.routes.length + " route" + (j.routes.length > 1 ? "s" : "") + " for low and weight-limited bridges…";
            return Promise.all(j.routes.map(function (rt) { return tilesFor(rt.geometry.coordinates); })).then(function (rows) {
              var res = j.routes.map(function (rt, i) {
                var hits = check(rt, rows[i], h, heavy);
                return { rt: rt, hits: hits, low: hits.filter(function (x) { return x.sev === "bad"; }).length, warn: hits.filter(function (x) { return x.sev !== "check"; }).length, chk: hits.filter(function (x) { return x.sev === "check"; }).length };
              });
              var best = res.slice().sort(function (a, b) { return a.low - b.low || a.warn - b.warn || a.chk - b.chk || a.rt.duration - b.rt.duration; })[0];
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
            (x.low ? "⚠ " + x.low + " too low or closed" : "✔ Nothing too low found") + (x.warn - x.low ? " · " + (x.warn - x.low) + " tight or weight-limited" : "") + (x.chk ? " · " + x.chk + " to check" : "") + "</span></button>";
        }).join("") + "</div>";
      function pick(i) {
        [].forEach.call(box.querySelectorAll(".ob-lb-choice"), function (b) { b.classList.toggle("on", +b.getAttribute("data-i") === i); });
        var x = res[i];
        var LABEL = { bad: "▲ Too low", tight: "● Tight fit", weight: "◆ Weight limit", check: "? Check" };
        var shown = x.hits.filter(function (hit) { return hit.sev !== "check"; }), maybe = x.hits.filter(function (hit) { return hit.sev === "check"; });
        function li(hit) {
          var r = hit.r, link = hit.osm ? "https://www.openstreetmap.org/" + r[1] : "bridge.html?id=" + encodeURIComponent(r[0] + "-" + r[1]);
          var head = hit.kind === "closed" ? (hit.applies ? "▲ Closed" : "? Closed bridge nearby") : LABEL[hit.sev];
          return '<li class="ob-lb-' + hit.sev + '"><b>' + head + "</b> " + (hit.clr ? ftin(hit.clr) + " (" + hit.clr.toFixed(2) + " m) " : "") + esc(hit.what) +
            '<span><a href="' + esc(link) + '"' + (hit.osm ? ' target="_blank" rel="noopener"' : "") + ">" + esc(r[7] || (hit.osm ? "Height limit" : "Bridge")) + (r[8] ? " over " + esc(r[8]) : "") + "</a> · " +
            (hit.osm ? "OpenStreetMap" : "National Bridge Inventory") + (hit.sev === "check" ? " · next to your route, but we couldn't tell whether you pass under or over it" : "") + "</span></li>";
        }
        $(".ob-lb-list", box).innerHTML = "<h3>Along route " + (i + 1) + "</h3>" +
          (shown.length ? '<ol class="ob-lb-hits">' + shown.map(li).join("") + "</ol>" : '<p class="ob-lb-ok">✔ No bridge lower than your vehicle, no weight-posted and no closed bridge found on this route in the data.</p>') +
          (maybe.length ? '<details class="ob-lb-maybe"><summary>' + maybe.length + " more beside the route to check</summary><ol class=\"ob-lb-hits\">" + maybe.map(li).join("") + "</ol></details>" : "");
        leaflet(function (LL) {
          L = LL;
          if (!map) { map = L.map($(".ob-lb-map", box), { scrollWheelZoom: false }); L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); }
          layers.forEach(function (l) { map.removeLayer(l); }); layers = [];
          res.forEach(function (y, j) { if (j !== i) layers.push(L.polyline(y.rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), { color: "#9AA5B1", weight: 4, opacity: .7 }).addTo(map)); });
          var line = L.polyline(x.rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), { color: "#2a78d6", weight: 6 }).addTo(map); layers.push(line);
          x.hits.forEach(function (hit) {
            if (hit.sev === "check") return;
            var col = hit.sev === "bad" ? "#d03b3b" : hit.sev === "tight" ? "#fab219" : "#6250d6";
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

  // ------------------------------------------------------------------ bridges of your life (life.html, .ob-life)
  // Your regular trips → OSRM routes → the inventory bridges each route goes over (its road matches the bridge's "carries"
  // name, within 30 m) → crossings per week × 52 × years. U.S. highway bridges only (the National Bridge Inventory).
  var allTiles = {};
  function bridgesOn(rt) {
    var S = segments(rt), keys = {};
    rt.geometry.coordinates.forEach(function (c) { keys[Math.floor(c[1]) + "_" + Math.floor(c[0])] = 1; });
    return getJSON("nbi/t/index.json").then(function (ix) {
      return Promise.all(Object.keys(keys).filter(function (k) { return ix[k]; }).map(function (k) {
        return allTiles[k] || (allTiles[k] = getJSON("nbi/t/" + k + ".json").then(function (t) { return t.rows; }).catch(function () { return []; }));
      }));
    }).then(function (all) {
      var rows = [].concat.apply([], all), out = [];
      rows.forEach(function (x) {
        if (x[5] === 19) return;
        var n = near(S, x[2], x[3], 30); if (n.d > 30) return;
        var mine = ids(x[8]), under = ids(x[9]);
        var onIt = n.roads.some(function (rd) { return same(rd, mine); }), beneath = n.roads.some(function (rd) { return same(rd, under); });
        if (!onIt && (beneath || n.d > 15)) return;
        out.push({ x: x, at: n.i });
      });
      out.sort(function (a, b) { return a.at - b.at; });
      return out;
    });
  }
  function initLife(box) {
    var rowHtml = function (a, b, n) { return '<div class="ob-lf-trip"><input name="a" placeholder="From (e.g. home: a street and town)" value="' + esc(a || "") + '"><input name="b" placeholder="To (work, school, family…)" value="' + esc(b || "") + '"><label><input name="n" type="number" min="1" max="40" value="' + (n || 10) + '"> trips a week</label><button type="button" class="ob-lf-del" aria-label="Remove this trip">×</button></div>'; };
    box.innerHTML = '<form class="ob-lb-form ob-lf-form"><p class="ob-small">Add the trips you make regularly, now or in the past. Count each direction: a weekday commute there and back is 10 trips a week.</p><div class="ob-lf-trips">' + rowHtml("", "", 10) + rowHtml("", "", 2) + "</div>" +
      '<p><button type="button" class="ob-lb-unit ob-lf-add">+ Add a trip</button></p><label class="ob-lf-years">For how many years? <input name="years" type="number" min="1" max="80" value="5"></label>' +
      '<div class="ob-fan-row"><button type="submit" class="ob-fan-post">Count my bridges</button><span class="ob-fan-msg" role="status"></span></div></form><div class="ob-lf-out"></div>' +
      '<p class="ob-small">U.S. highway bridges only, from the National Bridge Inventory; routes from OpenStreetMap (OSRM) are the likeliest way, not necessarily yours. Nothing you type is stored.</p>';
    var f = $("form", box), msg = $(".ob-fan-msg", box), out = $(".ob-lf-out", box);
    box.addEventListener("click", function (e) {
      if (e.target.closest(".ob-lf-add")) $(".ob-lf-trips", box).insertAdjacentHTML("beforeend", rowHtml("", "", 2));
      var d = e.target.closest(".ob-lf-del"); if (d && box.querySelectorAll(".ob-lf-trip").length > 1) d.parentNode.remove();
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var trips = [].map.call(box.querySelectorAll(".ob-lf-trip"), function (t) { return { a: $("[name=a]", t).value.trim(), b: $("[name=b]", t).value.trim(), n: +$("[name=n]", t).value || 0 }; }).filter(function (t) { return t.a && t.b && t.n > 0; });
      var years = Math.max(1, Math.min(80, +f.years.value || 1));
      if (!trips.length) { msg.textContent = "Add at least one trip."; return; }
      msg.textContent = "Mapping your trips…"; out.innerHTML = "";
      var tally = {}, perTrip = [];
      trips.reduce(function (chain, t, ti) {
        return chain.then(function () {
          return Promise.all([geocode(t.a), geocode(t.b)]).then(function (pts) {
            return fetch("https://router.project-osrm.org/route/v1/driving/" + pts[0].lon + "," + pts[0].lat + ";" + pts[1].lon + "," + pts[1].lat + "?overview=full&geometries=geojson&steps=true").then(function (r) { return r.json(); }).then(function (j) {
              if (j.code !== "Ok" || !j.routes.length) throw new Error("No route for trip " + (ti + 1) + ".");
              msg.textContent = "Finding the bridges on trip " + (ti + 1) + "…";
              return bridgesOn(j.routes[0]).then(function (bs) {
                var times = t.n * 52 * years;
                perTrip.push({ t: t, pts: pts, n: bs.length, miles: j.routes[0].distance / 1609.34 });
                bs.forEach(function (b) { var k = b.x[0] + "-" + b.x[1]; (tally[k] = tally[k] || { x: b.x, n: 0 }).n += times; });
              });
            });
          });
        });
      }, Promise.resolve()).then(function () {
        msg.textContent = "";
        var list = Object.keys(tally).map(function (k) { return tally[k]; }).sort(function (a, b) { return b.n - a.n; });
        var total = list.reduce(function (s, b) { return s + b.n; }, 0), top = list[0];
        var oldest = list.filter(function (b) { return b.x[4]; }).sort(function (a, b) { return a.x[4] - b.x[4]; })[0], poor = list.filter(function (b) { return b.x[6] === "P"; });
        var nm = function (x) { return (x[8] || "Bridge") + (x[9] ? " over " + x[9] : ""); };
        var COND = { G: "good", F: "fair", P: "poor" };
        out.innerHTML = list.length ? '<div class="ob-lf-card"><p class="ob-lf-k">Your bridges, over ' + years + " year" + (years > 1 ? "s" : "") + '</p><p class="ob-lf-big"><b>' + fmt(total) + "</b> bridge crossings</p>" +
          "<p>across <b>" + fmt(list.length) + "</b> different bridges. Your most-crossed: <b>" + esc(nm(top.x)) + "</b>, about <b>" + fmt(top.n) + " times</b>.</p>" +
          (oldest ? "<p>The oldest you cross was built in <b>" + oldest.x[4] + "</b>: " + esc(nm(oldest.x)) + ".</p>" : "") +
          (poor.length ? "<p>" + poor.length + " of them " + (poor.length === 1 ? "is rated poor: it needs major repair, though it is open and inspected more often." : "are rated poor: they need major repair, though they are open and inspected more often.") + "</p>" : "<p>None of them is rated poor.</p>") +
          '<p><button type="button" class="ob-fan-post ob-lf-share">Share my bridge count</button></p></div>' +
          "<h3>Your bridges, most crossed first</h3><ol class=\"ob-more-list ob-lf-list\">" + list.slice(0, 60).map(function (b) {
            return '<li><a href="bridge.html?id=' + encodeURIComponent(b.x[0] + "-" + b.x[1]) + '">' + esc(nm(b.x)) + "</a><small>about " + fmt(b.n) + " crossings · " + (b.x[4] ? "built " + b.x[4] + " · " : "") + (COND[b.x[6]] || "not rated") + "</small></li>";
          }).join("") + "</ol>" + (list.length > 60 ? '<p class="ob-small">And ' + fmt(list.length - 60) + " more.</p>" : "") +
          '<p class="ob-small">' + perTrip.map(function (p) { return esc(p.pts[0].name) + " → " + esc(p.pts[1].name) + ": " + p.n + " bridges, " + p.miles.toFixed(1) + " mi, " + p.t.n + " a week"; }).join("<br>") + "</p>"
          : '<p class="ob-fan-empty"><b>No U.S. highway bridges found on those trips.</b> Check the places, or add a longer trip.</p>';
        var sh = $(".ob-lf-share", out);
        if (sh) sh.addEventListener("click", function () {
          var t = "I've crossed bridges about " + fmt(total) + " times in " + years + " year" + (years > 1 ? "s" : "") + ", most often " + nm(top.x) + " (about " + fmt(top.n) + " times). Count yours:", url = location.origin + location.pathname;
          if (navigator.share) navigator.share({ text: t, url: url }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + url).then(function () { sh.textContent = "✓ Copied"; });
        });
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      }).catch(function (er) { msg.textContent = er.message || "Something went wrong. Try again."; });
    });
  }

  // ------------------------------------------------------------------ bridge strikes (strikes.html, .ob-strikes)
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  function ago(t) { var s = (Date.now() - t) / 1000; return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + " min ago" : s < 129600 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; }
  var SK = { truck: "🚚 Truck", bus: "🚌 Bus", rv: "🚐 RV or camper", boat: "🚢 Boat or barge", flood: "🌊 Flood", fire: "🔥 Fire", other: "💥 Other" };
  function initStrikes(box) {
    box.innerHTML = '<div class="ob-sk-cols"><div><div class="ob-sk-map"></div><p class="ob-small">Red: struck bridges reported by visitors. Click the map to report a strike there.</p></div>' +
      '<div><h3>Report a strike</h3><form class="ob-lb-form ob-sk-form"><p class="ob-small ob-sk-where">Click the map where it happened, or search a place:</p><div class="ob-sk-search"><input name="q" placeholder="Street and town"><button type="button" class="ob-lb-unit ob-sk-go">Find</button></div>' +
      '<label>What hit it<select name="kind">' + Object.keys(SK).map(function (k) { return '<option value="' + k + '">' + SK[k] + "</option>"; }).join("") + "</select></label>" +
      '<label>When<input name="happened" type="date"></label><label>What happened <small>(optional)</small><textarea name="note" rows="3" maxlength="400"></textarea></label><label>Your name <small>(optional)</small><input name="name" maxlength="30"></label>' +
      '<input name="hp" class="ob-sr" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="ob-fan-row"><button type="submit" class="ob-fan-post">Report it</button><span class="ob-fan-msg" role="status"></span></div>' +
      '<p class="ob-small">If anyone is hurt or the bridge looks damaged, call 911 first. Reports appear at once; moderators remove false ones.</p></form></div></div>' +
      '<h3>Most-struck bridges</h3><ol class="ob-more-list ob-sk-top"><li class="ob-small">Loading…</li></ol><h3>Latest strikes reported</h3><ol class="ob-lb-hits ob-sk-list"></ol>' +
      '<h3>In the news: crashes and collapses</h3><ol class="ob-news-list ob-sk-news"></ol><p class="ob-small"><a href="news.html?kind=collapse">More bridge news</a> · Driving something tall? <a href="low-clearance.html">Check your route for low bridges</a>.</p>';
    var f = $(".ob-sk-form", box), msg = $(".ob-fan-msg", f), map = null, L = null, pin = null, spot = null, layer = null;
    f.happened.value = new Date().toISOString().slice(0, 10);
    function setSpot(lat, lon) {
      // the nearest low bridge or height limit within 80 m names the spot
      var k = Math.floor(lat) + "_" + Math.floor(lon);
      getJSON("nbi/clr/" + k + ".json").catch(function () { return { rows: [] }; }).then(function (t) {
        var best = null, bd = 80, kx = Math.cos(lat * Math.PI / 180) * 111320;
        t.rows.forEach(function (r) { var d = Math.hypot((r[3] - lon) * kx, (r[2] - lat) * 110540); if (d < bd) { bd = d; best = r; } });
        spot = best ? { lat: best[2], lon: best[3], bridge: best[0] === "OSM" ? "osm:" + best[1] : best[0] + "-" + best[1], label: (best[7] || "Bridge") + (best[8] ? " over " + best[8] : "") + (best[4] ? " (" + ftin(best[4]) + ")" : ""),
          url: best[0] === "OSM" ? "" : "bridge.html?id=" + encodeURIComponent(best[0] + "-" + best[1]) } : { lat: lat, lon: lon, bridge: "", label: "", url: "" };
        if (pin) map.removeLayer(pin);
        pin = L.marker([spot.lat, spot.lon]).addTo(map);
        $(".ob-sk-where", f).innerHTML = spot.label ? "Reporting: <b>" + esc(spot.label) + "</b>" : "Reporting the spot you picked (no bridge found within 80 m).";
      });
    }
    function load() {
      fetch(WALL + "/strikes").then(function (r) { return r.json(); }).then(function (j) {
        $(".ob-sk-top", box).innerHTML = j.top.length ? j.top.map(function (x) { return '<li><a href="' + esc(x.url || "#") + '">' + esc(x.label || "A bridge") + "</a><small>" + x.n + " strike" + (x.n === 1 ? "" : "s") + " reported · last " + esc(x.last) + "</small></li>"; }).join("") : '<li class="ob-small">No strikes reported yet. Seen one? Report it above.</li>';
        $(".ob-sk-list", box).innerHTML = j.strikes.slice(0, 30).map(function (s) { return '<li class="ob-lb-bad"><b>' + esc(SK[s.kind] || s.kind) + "</b> " + esc(s.happened) + (s.label ? ' · <a href="' + esc(s.url || "#") + '">' + esc(s.label) + "</a>" : "") + "<span>" + esc(s.note) + (s.name ? " — " + esc(s.name) : "") + " · reported " + ago(s.t) + "</span></li>"; }).join("") || '<li class="ob-small">None yet.</li>';
        leaflet(function (LL) {
          L = LL;
          if (!map) {
            map = L.map($(".ob-sk-map", box), { scrollWheelZoom: false }).setView([39, -97], 4);
            L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
            map.on("click", function (e) { setSpot(e.latlng.lat, e.latlng.lng); });
          }
          if (layer) map.removeLayer(layer);
          layer = L.layerGroup(j.strikes.map(function (s) { return L.circleMarker([s.lat, s.lon], { radius: 7, color: "#fff", weight: 2, fillColor: "#d03b3b", fillOpacity: 1 }).bindTooltip((SK[s.kind] || "") + " · " + s.happened + (s.label ? " · " + s.label : "")); })).addTo(map);
        });
      }).catch(function () {});
      fetch(WALL + "/news?kind=collapse&limit=8").then(function (r) { return r.json(); }).then(function (j) {
        $(".ob-sk-news", box).innerHTML = j.news.map(function (n) { return '<li class="ob-news-i ob-news-collapse"><span class="ob-news-k">💥</span><div><a class="ob-news-t" href="' + esc(n.url) + '" target="_blank" rel="noopener nofollow">' + esc(n.title) + "</a><small>" + esc(n.domain) + " · " + ago(n.t) + "</small></div></li>"; }).join("") || '<li class="ob-small">No stories right now.</li>';
      }).catch(function () {});
    }
    $(".ob-sk-go", f).addEventListener("click", function () {
      if (!f.q.value.trim()) return;
      geocode(f.q.value).then(function (p) { map.setView([p.lat, p.lon], 17); setSpot(p.lat, p.lon); }).catch(function (e) { msg.textContent = e.message; });
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!spot) { msg.textContent = "Click the map where it happened first."; return; }
      fetch(WALL + "/strikes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bridge: spot.bridge, label: spot.label, url: spot.url, lat: spot.lat, lon: spot.lon, kind: f.kind.value, happened: f.happened.value, note: f.note.value, name: f.name.value, hp: f.hp.value }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok) { msg.textContent = j.error || "That didn't work."; return; }
          msg.textContent = "✓ Thanks, it's on the map."; f.note.value = ""; load();
        }).catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
    });
    load();
  }

  // ------------------------------------------------------------------ is it up? (is-it-up.html, .ob-lifts)
  // live/lifts.json (tools/build_lifts.py): each drawbridge with its Coast Guard rule and no-opening windows, nearby webcams,
  // official links, and how often boats pass (NOAA ship tracking, tools/build_ais.py). Driver reports come from the Worker.
  function localNow(tz) {
    var p = {}; new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var h = +p.hour % 24, m = +p.minute;
    return { day: p.weekday, min: h * 60 + m, hour: h };
  }
  function hm(min) { var h = Math.floor(min / 60) % 24, m = min % 60, ap = h < 12 ? "a.m." : "p.m.", hh = h % 12 || 12; return min >= 1440 ? "midnight" : min === 720 ? "noon" : hh + (m ? ":" + (m < 10 ? "0" : "") + m : "") + " " + ap; }
  function ruleNow(r) {
    if (!r.cfr) return "";
    var now = localNow(r.tz), wk = /Mon|Tue|Wed|Thu|Fri/.test(now.day), hit = null;
    (r.cfr.closures || []).forEach(function (c) {
      if ((c[0] === "wk" && !wk) || (c[0] === "we" && wk)) return;
      var a = c[1], b = c[2], inside = a < b ? now.min >= a && now.min < b : now.min >= a || now.min < b;
      if (inside && (!hit || c[2] > hit[2])) hit = c;
    });
    if (hit) return '<span class="ob-li-rule ob-li-rule-no">🕒 Openings restricted right now under the Coast Guard rule, until about ' + hm(hit[2]) + "</span>";
    if ((r.cfr.closures || []).length) return '<span class="ob-li-rule ob-li-rule-ok">✔ Outside its no-opening hours: it can open now if a boat needs it</span>';
    return '<span class="ob-li-rule">⚓ Opens for boats under the Coast Guard rule (see the rule below)</span>';
  }
  function boats(r) {
    var a = r.ais; if (!a) return "";
    var now = localNow(r.tz), share = a.hours[now.hour] || 0, peak = a.hours.indexOf(Math.max.apply(null, a.hours));
    // tour boats, ferries and small craft usually fit under a closed draw; tugs, cargo ships, tankers and sailboats (masts) usually need it opened
    var k = a.kinds || {}, big = Math.min(1, (k["Tug and tow"] || 0) + (k.Cargo || 0) + (k.Tanker || 0) + (k.Sailboat || 0)), open = a.per_day * big;
    var level = share * open >= .5 ? "busy" : share * open >= .1 ? "some" : "quiet";
    var n = function (x) { return x >= 10 ? Math.round(x) : x >= 1 ? Math.round(x * 10) / 10 : x > 0 ? "under 1" : "0"; };
    var bars = a.hours.map(function (x, i) { return '<span title="' + hm(i * 60) + ": " + Math.round(x * 100) + '% of boats" style="height:' + Math.max(4, Math.round(x / Math.max.apply(null, a.hours) * 100)) + "%" + (i === now.hour ? ";background:#E07B39" : "") + '"></span>'; }).join("");
    var ab = function (x) { return x > 0 && x < 1 ? "Fewer than <b>1</b>" : "About <b>" + n(x) + "</b>"; };
    return '<div class="ob-li-ais"><span>⛴ ' + ab(a.per_day) + " boat" + (a.per_day === 1 ? "" : "s") + " a day pass, busiest around " + hm(peak * 60) + "; " + ab(open).replace(/^F/, "f").replace(/^A/, "a") + " a day are tugs, cargo ships, tankers or sailboats that usually need it to open. " +
      "Right now is usually " + (level === "busy" ? "<b>a busy time</b>" : level === "some" ? "<b>a fairly quiet time</b>" : "<b>quiet</b>") + " for openings.</span><span class=\"ob-li-bars\" aria-hidden=\"true\">" + bars + "</span></div>";
  }
  function initLifts(box) {
    box.innerHTML = '<div class="ob-li-bar"><input class="ob-li-q" placeholder="Filter by name, city or state"><button type="button" class="ob-lb-unit ob-li-near">📍 Nearest to me</button></div><ol class="ob-li-list"><li class="ob-small">Loading…</li></ol>' +
      '<p class="ob-small">How it works: <b>driver reports</b> are live (tap <b>It\'s up</b> when a bridge is open for boats, <b>It\'s down</b> when traffic moves again; reports older than two hours drop off). ' +
      "<b>Right now</b> is our reading of the bridge's Coast Guard rule (33 CFR Part 117) at its local time; temporary changes are in the Coast Guard's notices to mariners. " +
      "<b>Boats a day</b> comes from NOAA's ship tracking on 8 sample days across the seasons; many small boats don't broadcast their position, so real openings can be more frequent. " +
      "Never use your phone while driving: let a passenger report, or report once you're stopped.</p>";
    var list = $(".ob-li-list", box), rows = [], here = null, status = {};
    function latest(r) { var s = null; r.ids.forEach(function (id) { var x = status[id]; if (x && (!s || x.t > s.t)) s = x; }); return s; }
    function paint() {
      var q = $(".ob-li-q", box).value.trim().toLowerCase();
      var show = rows.filter(function (r) { return !q || (r.name + " " + r.place).toLowerCase().indexOf(q) >= 0; });
      if (here) show.sort(function (a, b) { return Math.hypot(a.lat - here[0], a.lon - here[1]) - Math.hypot(b.lat - here[0], b.lon - here[1]); });
      list.innerHTML = show.slice(0, 60).map(function (r) {
        var s = latest(r);
        var st = !s ? '<span class="ob-li-st ob-li-unk">No reports yet: be the first to tell drivers behind you</span>' : s.up ? '<span class="ob-li-st ob-li-up">▲ UP · reported ' + ago(s.t) + "</span>" : '<span class="ob-li-st ob-li-down">✔ DOWN · traffic moving · ' + ago(s.t) + "</span>";
        var cam = r.cams && r.cams[0];
        return '<li class="ob-li"><div class="ob-li-main"><a href="' + esc(r.page) + '"><b>' + esc(r.name) + "</b></a><small>" + esc(r.place) + " · " + esc(r.kind) + (r.year ? ", " + r.year : "") + " · " + fmt(r.adt) + " vehicles a day</small>" +
          '<div class="ob-li-sts">' + st + (s && s.n > 1 ? '<small class="ob-li-n">' + s.n + " reports in the last two hours</small>" : "") + ruleNow(r) + "</div>" + boats(r) +
          (cam ? '<a class="ob-li-cam" href="' + esc(cam[2] || cam[1]) + '" target="_blank" rel="noopener"><img src="' + esc(cam[1]) + '" alt="' + esc(cam[0]) + '" loading="lazy"><span>📷 Live camera ' + (cam[3] ? cam[3] + " m away" : "") + ": " + esc(cam[0]) + "</span></a>" : "") +
          (r.cfr ? '<details class="ob-li-cfr"><summary>Coast Guard rule: § ' + esc(r.cfr.sec) + " " + esc(r.cfr.water) + (r.cfr.named ? "" : " (the waterway's general rule)") + "</summary><p>" + esc(r.cfr.text) + (r.cfr.text.length >= 1600 ? "…" : "") +
            '</p><p><a href="' + esc(r.cfr.url) + '" target="_blank" rel="noopener">Read the full rule at eCFR</a>' + r.links.map(function (l) { return ' · <a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + "</a>"; }).join("") + "</p></details>"
            : '<p class="ob-small">' + r.links.map(function (l) { return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + "</a>"; }).join(" · ") + "</p>") +
          '</div><div class="ob-li-btns"><button type="button" class="ob-li-b ob-li-bu" data-id="' + esc(r.ids[0]) + '" data-up="1">It\'s up</button><button type="button" class="ob-li-b ob-li-bd" data-id="' + esc(r.ids[0]) + '" data-up="0">It\'s down</button></div></li>';
      }).join("") || '<li class="ob-small">No drawbridge matches.</li>';
    }
    function refresh() {
      var all = [].concat.apply([], rows.map(function (r) { return r.ids; }));
      return fetch(WALL + "/lifts?b=" + encodeURIComponent(all.join(","))).then(function (r) { return r.json(); }).then(function (j) { status = j.lifts || {}; paint(); }).catch(function () { paint(); });
    }
    getJSON("live/lifts.json").then(function (r) { rows = r; paint(); refresh(); setInterval(function () { if (!document.hidden) refresh(); }, 60000); });
    $(".ob-li-q", box).addEventListener("input", paint);
    $(".ob-li-near", box).addEventListener("click", function (e) {
      navigator.geolocation && navigator.geolocation.getCurrentPosition(function (p) { here = [p.coords.latitude, p.coords.longitude]; paint(); }, function () { e.target.textContent = "Location not available"; });
    });
    list.addEventListener("click", function (e) {
      var b = e.target.closest(".ob-li-b"); if (!b) return;
      b.disabled = true;
      fetch(WALL + "/lifts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bridge: b.getAttribute("data-id"), up: b.getAttribute("data-up") === "1" }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) alert(j.error); return refresh(); }).catch(function () {});
    });
  }

  document.querySelectorAll(".ob-lowbridge").forEach(initLow);
  document.querySelectorAll(".ob-strikes").forEach(initStrikes);
  document.querySelectorAll(".ob-lifts").forEach(initLifts);
  document.querySelectorAll(".ob-life").forEach(initLife);
})();
