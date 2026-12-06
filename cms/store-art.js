/* Only Bridges shop artwork, built by tools/build_store.py from tools/store/art.src.js: edit that file, not this one. */
(function () {
/* The bridge shop's artwork: every design is drawn here from a bridge's data (its form, name, place, year, length,
   coordinates), as plain SVG lines in the Hershey stroke font, so the same code makes the previews in the browser
   (cms/store-art.js) and the print files Printful prints (tools/wall-worker/store-art.js). Built by tools/build_store.py.

   ART.design({ b: { key, name, place, country, year, form, len, lat, lon, spans },
                kind: "shirt" | "mug" | "magnet" | "poster", style: "blueprint" | "line" | "badge", bg: "#hex" (shirt colour), dark })
     -> { svg, w, h }   (print size: shirt 12×16 in, mug wrap 9×3.5 in, magnet 6×6 in, poster 24×32 in)
   ART.FORMS: the bridge forms; ART.STYLES; ART.label(form) */
function makeArt(FONT) {
  var CAP = 662, PI = Math.PI;
  var SIZE = { shirt: [1800, 2400, "12in", "16in"], mug: [2700, 1050, "9in", "3.5in"], magnet: [1800, 1800, "6in", "6in"], poster: [3600, 4800, "24in", "32in"], wide: [3240, 2520, "10.8in", "8.4in"], cover: [3240, 2520, "10.8in", "8.4in"] };
  var LABEL = { suspension: "Suspension bridge", stayed: "Cable-stayed bridge", "deck-arch": "Arch bridge", "through-arch": "Through arch bridge", "stone-arch": "Stone arch bridge",
    truss: "Truss bridge", cantilever: "Cantilever bridge", covered: "Covered bridge", girder: "Girder bridge", viaduct: "Viaduct", bascule: "Bascule bridge", lift: "Lift bridge", swing: "Swing bridge" };
  var C = { ink: "#14202C", cream: "#F4EFE6", amber: "#E8B04A", rust: "#C2552B", navy: "#0E3A6E", navyGrid: "#24548A", paleBlue: "#DCEBFA", green: "#1E3B30" };

  function r1(v) { return Math.round(v * 10) / 10; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
  function clean(s, n) { return String(s == null ? "" : s).replace(/[^\x20-\x7e°]/g, "").replace(/\s+/g, " ").trim().slice(0, n || 80); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function lum(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return 1; var v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; }

  // ------------------------------------------------------------------ the pen: strokes grouped by width, colour and fill
  function Pen() { this.els = []; }
  Pen.prototype.path = function (d, w, c, fill, evenodd) { if (d) this.els.push([d, r1(w), c || "none", fill || "none", !!evenodd]); return this; };
  Pen.prototype.line = function (x1, y1, x2, y2, w, c) { return this.path("M" + r1(x1) + " " + r1(y1) + "L" + r1(x2) + " " + r1(y2), w, c); };
  Pen.prototype.poly = function (pts, w, c, close, fill) {
    if (pts.length < 2) return this;
    var d = "M" + pts.map(function (p) { return r1(p[0]) + " " + r1(p[1]); }).join("L") + (close ? "Z" : "");
    return this.path(d, w, c, fill);
  };
  function circ(cx, cy, r) { return "M" + r1(cx - r) + " " + r1(cy) + "a" + r1(r) + " " + r1(r) + " 0 1 0 " + r1(2 * r) + " 0a" + r1(r) + " " + r1(r) + " 0 1 0 " + r1(-2 * r) + " 0Z"; }
  Pen.prototype.circle = function (cx, cy, r, w, c, fill) { return this.path(circ(cx, cy, r), w, c, fill); };
  Pen.prototype.ring = function (cx, cy, r1_, r2, fill) { return this.path(circ(cx, cy, r1_) + circ(cx, cy, r2), 0, "none", fill, true); };
  Pen.prototype.rect = function (x, y, w, h, sw, c, fill, rx) {
    if (!rx) return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], sw, c, true, fill);
    var d = "M" + r1(x + rx) + " " + r1(y) + "H" + r1(x + w - rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x + w) + " " + r1(y + rx) + "V" + r1(y + h - rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x + w - rx) + " " + r1(y + h) +
      "H" + r1(x + rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x) + " " + r1(y + h - rx) + "V" + r1(y + rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x + rx) + " " + r1(y) + "Z";
    return this.path(d, sw, c, fill);
  };
  Pen.prototype.star = function (cx, cy, r, fill) {
    var p = []; for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.42 : r; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return this.poly(p, 0, "none", true, fill);
  };
  Pen.prototype.svg = function (W, H, wIn, hIn, bg) {
    var groups = [], last = null;
    this.els.forEach(function (e) {
      var k = e[1] + "|" + e[2] + "|" + e[3] + "|" + e[4];
      if (last && last.k === k) last.d += e[0]; else { last = { k: k, d: e[0], e: e }; groups.push(last); }
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + wIn + '" height="' + hIn + '" viewBox="0 0 ' + W + " " + H + '">' + (bg ? '<rect width="' + W + '" height="' + H + '" fill="' + bg + '"/>' : "") +
      '<g stroke-linecap="round" stroke-linejoin="round">' + groups.map(function (g) {
        var e = g.e; return '<path d="' + g.d + '" fill="' + e[3] + '"' + (e[4] ? ' fill-rule="evenodd"' : "") + (e[2] !== "none" && e[1] > 0 ? ' stroke="' + e[2] + '" stroke-width="' + e[1] + '"' : ' stroke="none"') + "/>";
      }).join("") + "</g></svg>";
  };

  // ------------------------------------------------------------------ lettering (Hershey stroke font, cap height = size)
  var GL = {};
  Object.keys(FONT).forEach(function (f) {
    GL[f] = {};
    Object.keys(FONT[f]).forEach(function (ch) {
      var g = FONT[f][ch], xs = [];
      var strokes = g[1] ? g[1].split(";").map(function (s) { var n = s.split(" ").map(Number), p = []; for (var i = 0; i + 1 < n.length; i += 2) { p.push([n[i], n[i + 1]]); xs.push(n[i]); } return p; }) : [];
      GL[f][ch] = { adv: g[0], strokes: strokes };
    });
  });
  function glyph(font, ch) { return GL[font][ch] || GL[font]["?"] || { adv: 400, strokes: [] }; }
  function deg(font) { return { adv: 330, strokes: [], deg: true }; }
  function measure(str, size, o) {
    var s = size / CAP, font = o.font || "sans", t = (o.track || 0) * size, w = 0;
    for (var i = 0; i < str.length; i++) w += (str[i] === "°" ? 330 : glyph(font, str[i]).adv) * s + (i ? t : 0);
    return w;
  }
  // draws str with its baseline at y; anchor start|middle|end; o.max shrinks it to fit; returns the width used
  Pen.prototype.text = function (str, x, y, size, o) {
    o = o || {}; str = clean(str, 120); if (!str) return 0;
    var font = o.font || "sans", w = measure(str, size, o);
    if (o.max && w > o.max) { size *= o.max / w; w = o.max; }
    var s = size / CAP, t = (o.track || 0) * size, cx = o.anchor === "middle" ? x - w / 2 : o.anchor === "end" ? x - w : x, d = "", sw = o.w || Math.max(1, size * 0.085);
    for (var i = 0; i < str.length; i++) {
      if (str[i] === "°") { d += circ(cx + 120 * s, y - 600 * s, 70 * s); cx += 330 * s + t; continue; }
      var g = glyph(font, str[i]);
      g.strokes.forEach(function (p) { d += "M" + p.map(function (q) { return r1(cx + q[0] * s) + " " + r1(y - q[1] * s); }).join("L"); });
      cx += g.adv * s + t;
    }
    this.path(d, sw, o.c || C.ink);
    return w;
  };
  // text around a circle: on top reading clockwise, or (bottom) along the bottom with the letters upright
  Pen.prototype.arcText = function (str, cx, cy, r, size, o) {
    o = o || {}; str = clean(str, 80); if (!str) return;
    var font = o.font || "sans", s = size / CAP, t = (o.track || 0) * size, w = measure(str, size, o), maxA = o.maxAngle || PI * 0.9;
    if (w / r > maxA) { var k = maxA * r / w; size *= k; s = size / CAP; t *= k; w *= k; }
    var bottom = !!o.bottom, rb = bottom ? r + size : r, span = w / rb, a0 = bottom ? PI / 2 + span / 2 : -PI / 2 - span / 2, cur = 0, d = "", sw = o.w || Math.max(1, size * 0.085);
    for (var i = 0; i < str.length; i++) {
      var g = str[i] === "°" ? { adv: 330, strokes: [] } : glyph(font, str[i]), adv = g.adv * s, ac = bottom ? a0 - (cur + adv / 2) / rb : a0 + (cur + adv / 2) / rb;
      var th = bottom ? ac - PI / 2 : ac + PI / 2, ct = Math.cos(th), st = Math.sin(th), gx = cx + rb * Math.cos(ac), gy = cy + rb * Math.sin(ac);
      g.strokes.forEach(function (p) { d += "M" + p.map(function (q) { var lx = q[0] * s - adv / 2, ly = -q[1] * s; return r1(gx + lx * ct - ly * st) + " " + r1(gy + lx * st + ly * ct); }).join("L"); });
      cur += adv + t;
    }
    this.path(d, sw, o.c || C.ink);
  };

  // ------------------------------------------------------------------ the bridges, in elevation (side view)
  // box {x, y, w, h}; o {c ink, w stroke, spans, detail 1-3, water (bool)}
  function clampSpans(n, lo, hi, def) { n = parseInt(n, 10); return n >= lo ? Math.min(hi, n) : def; }
  function waves(pen, x0, x1, y, h, c, w, seed) {
    var n = Math.max(4, Math.round((x1 - x0) / (h * 1.2))), rnd = seed || 7;
    for (var i = 0; i < n; i++) {
      rnd = (rnd * 9301 + 49297) % 233280;
      var cx = x0 + (i + 0.5) * (x1 - x0) / n + (rnd / 233280 - 0.5) * (x1 - x0) / n * 0.6, row = i % 3, yy = y + row * h * 0.45, ww = h * (0.9 - row * 0.15);
      pen.path("M" + r1(cx - ww) + " " + r1(yy) + "q" + r1(ww / 2) + " " + r1(-h * 0.22) + " " + r1(ww) + " 0t" + r1(ww) + " 0", w * 0.7, c);
    }
  }
  function banks(pen, b, yd, yw, c, w) {
    var x0 = b.x, x1 = b.x + b.w, e = b.w * 0.07;
    pen.poly([[x0, yd + b.h * 0.012], [x0 + e * 0.55, yd + b.h * 0.012], [x0 + e, yw]], w, c);
    pen.poly([[x1, yd + b.h * 0.012], [x1 - e * 0.55, yd + b.h * 0.012], [x1 - e, yw]], w, c);
    for (var i = 1; i <= 3; i++) { pen.line(x0 + e * 0.12 * i, yd + b.h * (0.03 + i * 0.03), x0 + e * (0.25 + 0.17 * i), yd + b.h * (0.03 + i * 0.03), w * 0.5, c); pen.line(x1 - e * 0.12 * i, yd + b.h * (0.03 + i * 0.03), x1 - e * (0.25 + 0.17 * i), yd + b.h * (0.03 + i * 0.03), w * 0.5, c); }
  }
  function deck(pen, xa, xb, yd, t, c, w, truss) {
    pen.line(xa, yd, xb, yd, w * 1.4, c); pen.line(xa, yd + t, xb, yd + t, w, c);
    if (truss) { var n = Math.max(6, Math.round((xb - xa) / (t * 1.6))), dx = (xb - xa) / n, d = ""; for (var i = 0; i < n; i++) d += "M" + r1(xa + i * dx) + " " + r1(yd + t) + "L" + r1(xa + (i + 0.5) * dx) + " " + r1(yd) + "L" + r1(xa + (i + 1) * dx) + " " + r1(yd + t); pen.path(d, w * 0.5, c); }
  }
  function pier(pen, x, top, bottom, wd, c, w) { pen.poly([[x - wd / 2, top], [x - wd * 0.62, bottom], [x + wd * 0.62, bottom], [x + wd / 2, top]], w, c); }
  function truss(pen, xa, xb, yb, ht, c, w, camel, web) {
    // a through truss between xa and xb: bottom chord at yb, top chord ht above (camelback rises in the middle)
    var n = Math.max(4, Math.round((xb - xa) / (ht * 0.85))); if (n % 2) n++;
    var dx = (xb - xa) / n, top = [], i;
    for (i = 0; i <= n; i++) { var u = Math.abs(i - n / 2) / (n / 2), h = camel ? ht * (1 - 0.32 * u * u) : ht; top.push([xa + i * dx, yb - (i === 0 || i === n ? 0 : h)]); }
    pen.poly([[xa, yb], [xb, yb]], w * 1.3, c);
    pen.poly(top.slice(1, -1), w * 1.3, c);
    pen.line(xa, yb, top[1][0], top[1][1], w * 1.3, c); pen.line(xb, yb, top[n - 1][0], top[n - 1][1], w * 1.3, c);
    var d = "";
    for (i = 1; i < n; i++) {
      var x = xa + i * dx;
      d += "M" + r1(x) + " " + r1(yb) + "L" + r1(x) + " " + r1(top[i][1]);
      if (web !== "warren") { if (i < n / 2) d += "M" + r1(x) + " " + r1(top[i][1]) + "L" + r1(x + dx) + " " + r1(yb); else if (i > n / 2) d += "M" + r1(x) + " " + r1(top[i][1]) + "L" + r1(x - dx) + " " + r1(yb); }
      else if (i % 2) d += "M" + r1(x - dx) + " " + r1(yb) + "L" + r1(x) + " " + r1(top[i][1]) + "L" + r1(x + dx) + " " + r1(yb);
    }
    pen.path(d, w * 0.7, c);
  }

  var DRAW = {
    suspension: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.66, yw = b.y + b.h * 0.86, yt = b.y + b.h * 0.02, c = o.c, w = o.w;
      var xa = x0 + b.w * 0.22, xb = x1 - b.w * 0.22, tw = b.w * 0.018, xm = (xa + xb) / 2, half = (xb - xa) / 2, ys = yd - b.h * 0.05, yc = yt + b.h * 0.035;
      [xa, xb].forEach(function (x) {
        pen.poly([[x - tw * 0.4, yt], [x - tw * 0.55, yw]], w * 1.2, c); pen.poly([[x + tw * 0.4, yt], [x + tw * 0.55, yw]], w * 1.2, c);
        [0, 0.28, 0.52, 0.8].forEach(function (f) { var y = yt + (yw - yt) * f, k = 0.4 + 0.15 * f; pen.line(x - tw * k, y, x + tw * k, y, w, c); });
        if (o.detail > 1) pen.line(x - tw * 0.4, yt + (yw - yt) * 0.28, x + tw * 0.48, yt + (yw - yt) * 0.52, w * 0.5, c), pen.line(x + tw * 0.4, yt + (yw - yt) * 0.28, x - tw * 0.48, yt + (yw - yt) * 0.52, w * 0.5, c);
        pen.rect(x - tw * 0.9, yw - b.h * 0.015, tw * 1.8, b.h * 0.05, w, c);
      });
      var cy = function (x) { var u = (x - xm) / half; return yc + (ys - yc) * (1 - u * u); }, pts = [], i, n = 60;
      for (i = 0; i <= n; i++) { var x = xa + (xb - xa) * i / n; pts.push([x, cy(x)]); }
      pen.poly(pts, w * 1.2, c);
      var ax0 = x0 + b.w * 0.045, ax1 = x1 - b.w * 0.045;
      var side = function (xs, xe) { var p = []; for (var j = 0; j <= 20; j++) { var f = j / 20, x = xs + (xe - xs) * f, y = yc + (yd - yc) * f - Math.sin(f * PI) * b.h * 0.035; p.push([x, y]); } return p; };
      var sl = side(xa, ax0), sr = side(xb, ax1); pen.poly(sl, w * 1.2, c); pen.poly(sr, w * 1.2, c);
      var hd = "", nh = o.detail > 1 ? 30 : 18;
      for (i = 1; i < nh; i++) { var hx = xa + (xb - xa) * i / nh; hd += "M" + r1(hx) + " " + r1(cy(hx)) + "L" + r1(hx) + " " + r1(yd); }
      [sl, sr].forEach(function (p) { for (var j = 3; j < 18; j += 3) hd += "M" + r1(p[j][0]) + " " + r1(p[j][1]) + "L" + r1(p[j][0]) + " " + r1(yd); });
      pen.path(hd, w * 0.45, c);
      deck(pen, x0 + b.w * 0.03, x1 - b.w * 0.03, yd, b.h * 0.025, c, w, o.detail > 1);
      pen.rect(ax0 - b.w * 0.02, yd - b.h * 0.01, b.w * 0.04, b.h * 0.06, w, c); pen.rect(ax1 - b.w * 0.02, yd - b.h * 0.01, b.w * 0.04, b.h * 0.06, w, c);
      banks(pen, b, yd + b.h * 0.025, yw, c, w);
      return { from: ax0, to: ax1, deck: yd, water: yw, main: [xa, xb] };
    },
    stayed: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.66, yw = b.y + b.h * 0.86, yt = b.y + b.h * 0.01, c = o.c, w = o.w;
      var two = o.spans !== 1 && !(o.len && o.len < 500), xs = two ? [x0 + b.w * 0.31, x1 - b.w * 0.31] : [x0 + b.w * 0.5], pw = b.w * 0.016, d = "";
      xs.forEach(function (x, k) {
        pen.poly([[x - pw * 0.35, yt], [x - pw, yw]], w * 1.2, c); pen.poly([[x + pw * 0.35, yt], [x + pw, yw]], w * 1.2, c); pen.line(x - pw * 0.35, yt, x + pw * 0.35, yt, w * 1.2, c);
        pen.line(x - pw * 0.75, yd + b.h * 0.03, x + pw * 0.75, yd + b.h * 0.03, w, c);
        var reachL = two ? (k === 0 ? x - x0 - b.w * 0.05 : (xs[1] - xs[0]) / 2 - b.w * 0.01) : x - x0 - b.w * 0.05;
        var reachR = two ? (k === 1 ? x1 - x - b.w * 0.05 : (xs[1] - xs[0]) / 2 - b.w * 0.01) : x1 - x - b.w * 0.05;
        var n = o.detail > 1 ? 13 : 9;
        for (var i = 1; i <= n; i++) {
          var ay = yt + b.h * 0.03 + (yd - yt) * 0.32 * (i - 1) / (n - 1);
          d += "M" + r1(x) + " " + r1(ay) + "L" + r1(x - reachL * (n + 1 - i) / n) + " " + r1(yd);
          d += "M" + r1(x) + " " + r1(ay) + "L" + r1(x + reachR * (n + 1 - i) / n) + " " + r1(yd);
        }
      });
      pen.path(d, w * 0.5, c);
      deck(pen, x0 + b.w * 0.03, x1 - b.w * 0.03, yd, b.h * 0.022, c, w, false);
      [0.08, 0.16, 0.84, 0.92].forEach(function (f) { pier(pen, x0 + b.w * f, yd + b.h * 0.022, yw, b.w * 0.012, c, w); });
      banks(pen, b, yd + b.h * 0.022, yw, c, w);
      return { from: x0 + b.w * 0.03, to: x1 - b.w * 0.03, deck: yd, water: yw, main: two ? xs : [x0 + b.w * 0.08, x1 - b.w * 0.08] };
    },
    "deck-arch": function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.42, yw = b.y + b.h * 0.9, c = o.c, w = o.w;
      var xa = x0 + b.w * 0.17, xb = x1 - b.w * 0.17, xm = (xa + xb) / 2, half = (xb - xa) / 2, ys = yw - b.h * 0.04, yc = yd + b.h * 0.05, th = b.h * 0.05;
      var arch = function (off) { var p = []; for (var i = 0; i <= 48; i++) { var x = xa + (xb - xa) * i / 48, u = (x - xm) / half; p.push([x, ys - (ys - yc - off) * (1 - u * u) + Math.abs(u) * off * 0.2]); } return p; };
      var a1 = arch(0), a2 = arch(-th);
      pen.poly(a1, w * 1.3, c); pen.poly(a2, w * 1.3, c);
      var d = "", n = o.detail > 1 ? 16 : 10;
      for (var i = 1; i < n; i++) { var k = Math.round(48 * i / n), p = a1[k]; if (p[1] - yd > b.h * 0.03) d += "M" + r1(p[0]) + " " + r1(p[1]) + "L" + r1(p[0]) + " " + r1(yd + b.h * 0.02); }
      pen.path(d, w * 0.8, c);
      deck(pen, x0 + b.w * 0.02, x1 - b.w * 0.02, yd, b.h * 0.02, c, w, false);
      [0.06, 0.11, 0.89, 0.94].forEach(function (f) { pier(pen, x0 + b.w * f, yd + b.h * 0.02, yw - b.h * 0.08, b.w * 0.012, c, w); });
      // the gorge
      pen.poly([[x0, yd + b.h * 0.04], [x0 + b.w * 0.12, yd + b.h * 0.1], [xa, ys], [xa + b.w * 0.04, yw]], w, c);
      pen.poly([[x1, yd + b.h * 0.04], [x1 - b.w * 0.12, yd + b.h * 0.1], [xb, ys], [xb - b.w * 0.04, yw]], w, c);
      return { from: x0 + b.w * 0.02, to: x1 - b.w * 0.02, deck: yd, water: yw, main: [xa, xb] };
    },
    "through-arch": function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.66, yw = b.y + b.h * 0.86, c = o.c, w = o.w;
      var xa = x0 + b.w * 0.2, xb = x1 - b.w * 0.2, xm = (xa + xb) / 2, half = (xb - xa) / 2, ys = yd + b.h * 0.08, yc = b.y + b.h * 0.08, th = b.h * 0.08;
      var top = [], bot = [], i;
      for (i = 0; i <= 40; i++) { var x = xa + (xb - xa) * i / 40, u = (x - xm) / half; top.push([x, ys - (ys - yc) * (1 - u * u)]); bot.push([x, ys - (ys - yc - th) * (1 - u * u)]); }
      pen.poly(top, w * 1.3, c); pen.poly(bot, w * 1.3, c);
      var d = "";
      for (i = 2; i < 40; i += 2) d += "M" + r1(top[i][0]) + " " + r1(top[i][1]) + "L" + r1(bot[i + 1][0]) + " " + r1(bot[i + 1][1]) + "M" + r1(top[i][0]) + " " + r1(top[i][1]) + "L" + r1(bot[i - 1][0]) + " " + r1(bot[i - 1][1]);
      pen.path(d, w * 0.5, c);
      var hd = ""; for (i = 4; i <= 36; i += 2) if (bot[i][1] < yd - b.h * 0.02) hd += "M" + r1(bot[i][0]) + " " + r1(bot[i][1]) + "L" + r1(bot[i][0]) + " " + r1(yd);
      pen.path(hd, w * 0.45, c);
      deck(pen, x0 + b.w * 0.03, x1 - b.w * 0.03, yd, b.h * 0.025, c, w, o.detail > 1);
      pen.rect(xa - b.w * 0.03, yd + b.h * 0.025, b.w * 0.06, yw - yd, w, c); pen.rect(xb - b.w * 0.03, yd + b.h * 0.025, b.w * 0.06, yw - yd, w, c);
      [0.1, 0.9].forEach(function (f) { pier(pen, x0 + b.w * f, yd + b.h * 0.025, yw, b.w * 0.012, c, w); });
      banks(pen, b, yd + b.h * 0.025, yw, c, w);
      return { from: x0 + b.w * 0.03, to: x1 - b.w * 0.03, deck: yd, water: yw, main: [xa, xb] };
    },
    "stone-arch": function (pen, b, o) {
      var x0 = b.x + b.w * 0.04, x1 = b.x + b.w * 0.96, yd = b.y + b.h * 0.5, yw = b.y + b.h * 0.86, c = o.c, w = o.w, n = clampSpans(o.spans, 1, 9, 5);
      var pw = (x1 - x0) * 0.05, sw = ((x1 - x0) - pw * (n - 1)) / n, spring = yd + (yw - yd) * 0.45, d = "", i;
      pen.line(x0, yd - b.h * 0.05, x1, yd - b.h * 0.05, w, c); pen.line(x0, yd, x1, yd, w * 1.3, c);
      for (i = 0; i <= 40; i++) d += "M" + r1(x0 + (x1 - x0) * i / 40) + " " + r1(yd - b.h * 0.05) + "L" + r1(x0 + (x1 - x0) * i / 40) + " " + r1(yd - b.h * 0.035);
      pen.path(d, w * 0.4, c); d = "";
      pen.line(x0, yd - b.h * 0.05, x0, yw, w, c); pen.line(x1, yd - b.h * 0.05, x1, yw, w, c);
      for (i = 0; i < n; i++) {
        var xa = x0 + i * (sw + pw), xb = xa + sw, r = sw / 2, cx = xa + r, rise = Math.min(r, (spring - yd) * 0.9);
        var p = []; for (var k = 0; k <= 24; k++) { var a = PI + PI * k / 24; p.push([cx + r * Math.cos(a), spring + rise * Math.sin(a)]); }
        pen.poly([[xa, yw]].concat(p, [[xb, yw]]), w * 1.2, c);
        for (k = 2; k < 24; k += 2) { var a2 = PI + PI * k / 24, rr = 1 + 0.16 * Math.min(1, b.h / b.w * 3); d += "M" + r1(cx + r * Math.cos(a2)) + " " + r1(spring + rise * Math.sin(a2)) + "L" + r1(cx + r * rr * Math.cos(a2)) + " " + r1(spring + rise * rr * Math.sin(a2)); }
        if (i < n - 1) { var px = xb + pw / 2; pen.poly([[xb, yw - b.h * 0.02], [px, yw - b.h * 0.08], [xb + pw, yw - b.h * 0.02]], w * 0.8, c); }
      }
      pen.path(d, w * 0.55, c);
      if (o.detail > 1) { var cd = ""; for (i = 0; i < 6; i++) { var yy = yd + (spring - yd) * 0.15 * (i + 1); cd += "M" + r1(x0 + b.w * 0.005) + " " + r1(yy) + "L" + r1(x0 + b.w * 0.02) + " " + r1(yy) + "M" + r1(x1 - b.w * 0.005) + " " + r1(yy) + "L" + r1(x1 - b.w * 0.02) + " " + r1(yy); } pen.path(cd, w * 0.4, c); }
      return { from: x0, to: x1, deck: yd, water: yw, main: [x0, x1] };
    },
    truss: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.6, yw = b.y + b.h * 0.86, c = o.c, w = o.w, n = clampSpans(o.spans, 1, 5, 3);
      var xa = x0 + b.w * 0.06, xb = x1 - b.w * 0.06, sp = (xb - xa) / n, ht = Math.min(b.h * 0.32, sp * 0.42);
      for (var i = 0; i < n; i++) truss(pen, xa + i * sp + b.w * 0.004, xa + (i + 1) * sp - b.w * 0.004, yd, ht, c, w, sp > ht * 3.2, o.detail > 1 && i % 2 ? "warren" : "pratt");
      for (i = 1; i < n; i++) pier(pen, xa + i * sp, yd + b.h * 0.015, yw, b.w * 0.022, c, w);
      pen.line(x0, yd + b.h * 0.015, x1, yd + b.h * 0.015, w, c);
      banks(pen, b, yd + b.h * 0.015, yw, c, w);
      return { from: xa, to: xb, deck: yd, water: yw, main: [xa, xb] };
    },
    cantilever: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.62, yw = b.y + b.h * 0.86, yt = b.y + b.h * 0.08, c = o.c, w = o.w;
      var ps = [x0 + b.w * 0.3, x1 - b.w * 0.3], arm = b.w * 0.17, d = "";
      ps.forEach(function (x) {
        var top = [[x - arm, yd - b.h * 0.06], [x, yt], [x + arm, yd - b.h * 0.06]], bot = [[x - arm, yd], [x, yd + b.h * 0.1], [x + arm, yd]];
        pen.poly(top, w * 1.3, c); pen.poly(bot, w * 1.3, c);
        pen.line(x - arm, yd - b.h * 0.06, x - arm, yd, w * 1.2, c); pen.line(x + arm, yd - b.h * 0.06, x + arm, yd, w * 1.2, c);
        for (var i = 1; i < 8; i++) {
          [-1, 1].forEach(function (sgn) {
            var f = i / 8, xx = x + sgn * arm * f, yt2 = yt + (yd - b.h * 0.06 - yt) * f, yb2 = yd + b.h * 0.1 * (1 - f);
            d += "M" + r1(xx) + " " + r1(yt2) + "L" + r1(xx) + " " + r1(yb2);
            var f2 = (i + 1) / 8, xx2 = x + sgn * arm * f2, yb3 = yd + b.h * 0.1 * (1 - f2);
            d += "M" + r1(xx) + " " + r1(yt2) + "L" + r1(xx2) + " " + r1(yb3);
          });
        }
        pier(pen, x, yd + b.h * 0.1, yw, b.w * 0.05, c, w);
      });
      pen.path(d, w * 0.55, c);
      truss(pen, ps[0] + arm, ps[1] - arm, yd, b.h * 0.06, c, w * 0.8, false, "warren");
      deck(pen, x0 + b.w * 0.03, x1 - b.w * 0.03, yd, b.h * 0.012, c, w * 0.8, false);
      pier(pen, x0 + b.w * 0.08, yd + b.h * 0.012, yw, b.w * 0.012, c, w);
      pier(pen, x1 - b.w * 0.08, yd + b.h * 0.012, yw, b.w * 0.012, c, w);
      banks(pen, b, yd + b.h * 0.012, yw, c, w);
      return { from: x0 + b.w * 0.03, to: x1 - b.w * 0.03, deck: yd, water: yw, main: ps };
    },
    covered: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.64, yw = b.y + b.h * 0.86, c = o.c, w = o.w;
      var xa = x0 + b.w * 0.12, xb = x1 - b.w * 0.12, yr = yd - b.h * 0.3, yp = yr - b.h * 0.17, eave = b.w * 0.025;
      pen.rect(xa, yr, xb - xa, yd - yr, w * 1.3, c);
      pen.poly([[xa - eave, yr + b.h * 0.02], [xa + b.w * 0.04, yp], [xb - b.w * 0.04, yp], [xb + eave, yr + b.h * 0.02]], w * 1.3, c);
      var d = "", n = Math.round((xb - xa) / (b.w * 0.022)), i;
      for (i = 1; i < n; i++) d += "M" + r1(xa + (xb - xa) * i / n) + " " + r1(yr + b.h * 0.012) + "L" + r1(xa + (xb - xa) * i / n) + " " + r1(yd);
      for (i = 1; i < 9; i++) { var rx = xa + b.w * 0.04 + (xb - xa - b.w * 0.08) * i / 9; d += "M" + r1(rx - b.w * 0.012) + " " + r1(yp + (yr - yp) * 0.25) + "L" + r1(rx + b.w * 0.012) + " " + r1(yp + (yr - yp) * 0.25); }
      pen.path(d, w * 0.4, c);
      var win = Math.max(2, Math.round((xb - xa) / (b.w * 0.16)));
      for (i = 0; i < win; i++) { var wx = xa + (xb - xa) * (i + 0.5) / win; pen.rect(wx - b.w * 0.025, yr + (yd - yr) * 0.28, b.w * 0.05, (yd - yr) * 0.24, w, c); }
      pen.poly([[xa - b.w * 0.015, yd - b.h * 0.12], [xa - b.w * 0.015, yd], [xa + b.w * 0.02, yd]], w * 0.8, c);
      pen.line(xa, yd, xb, yd, w * 1.5, c);
      [[xa - b.w * 0.07, xa + b.w * 0.02], [xb - b.w * 0.02, xb + b.w * 0.07]].forEach(function (p) {
        pen.rect(p[0], yd, p[1] - p[0], yw - yd, w, c);
        var sd = ""; for (var r = 1; r < 5; r++) { var yy = yd + (yw - yd) * r / 5; sd += "M" + r1(p[0]) + " " + r1(yy) + "L" + r1(p[1]) + " " + r1(yy); for (var k = 0; k < 3; k++) { var xx = p[0] + (p[1] - p[0]) * (k + (r % 2 ? 0.5 : 0.2)) / 3; sd += "M" + r1(xx) + " " + r1(yy - (yw - yd) / 5) + "L" + r1(xx) + " " + r1(yy); } }
        pen.path(sd, w * 0.4, c);
      });
      banks(pen, b, yd, yw, c, w);
      return { from: xa, to: xb, deck: yd, water: yw, main: [xa, xb] };
    },
    girder: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.55, yw = b.y + b.h * 0.86, c = o.c, w = o.w, n = clampSpans(o.spans, 2, 12, 6);
      var xa = x0 + b.w * 0.05, xb = x1 - b.w * 0.05, sp = (xb - xa) / n, t = b.h * 0.045;
      pen.line(xa - b.w * 0.03, yd, xb + b.w * 0.03, yd, w * 1.4, c); pen.line(xa - b.w * 0.03, yd + t, xb + b.w * 0.03, yd + t, w * 1.2, c);
      pen.line(xa - b.w * 0.03, yd - b.h * 0.025, xb + b.w * 0.03, yd - b.h * 0.025, w * 0.7, c);
      var d = ""; for (var i = 0; i <= n * 6; i++) { var x = xa - b.w * 0.03 + (xb - xa + b.w * 0.06) * i / (n * 6); d += "M" + r1(x) + " " + r1(yd - b.h * 0.025) + "L" + r1(x) + " " + r1(yd); }
      pen.path(d, w * 0.35, c);
      for (i = 1; i < n; i++) {
        var px = xa + i * sp; pier(pen, px, yd + t, yw, b.w * 0.018, c, w);
        pen.line(px - b.w * 0.016, yd + t, px + b.w * 0.016, yd + t, w * 1.3, c);
      }
      banks(pen, b, yd + t, yw, c, w);
      return { from: xa - b.w * 0.03, to: xb + b.w * 0.03, deck: yd, water: yw, main: [xa, xb] };
    },
    viaduct: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.18, yg = b.y + b.h * 0.95, c = o.c, w = o.w, n = clampSpans(o.spans, 4, 16, 9);
      var sp = b.w / n, ground = function (x) { var u = (x - x0) / b.w; return yd + b.h * 0.08 + (yg - yd - b.h * 0.08) * Math.sin(u * PI) * 0.95; };
      pen.line(x0, yd, x1, yd, w * 1.4, c); pen.line(x0, yd + b.h * 0.035, x1, yd + b.h * 0.035, w * 1.2, c);
      var gp = []; for (var i = 0; i <= 40; i++) gp.push([x0 + b.w * i / 40, ground(x0 + b.w * i / 40)]);
      pen.poly(gp, w, c);
      for (i = 1; i < n; i++) {
        var x = x0 + i * sp, gb = ground(x), hw = b.w * 0.008 + (gb - yd) * 0.03;
        pen.poly([[x - b.w * 0.008, yd + b.h * 0.035], [x - hw, gb], [x + hw, gb], [x + b.w * 0.008, yd + b.h * 0.035]], w, c);
      }
      if (o.detail > 1) { var d = ""; for (i = 0; i < 18; i++) { var xx = x0 + b.w * (0.1 + 0.8 * i / 18), yy = ground(xx); d += "M" + r1(xx) + " " + r1(yy + b.h * 0.015) + "L" + r1(xx + b.w * 0.02) + " " + r1(yy + b.h * 0.015); } pen.path(d, w * 0.4, c); }
      return { from: x0, to: x1, deck: yd, water: yg, main: [x0, x1], dry: true };
    },
    bascule: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.66, yw = b.y + b.h * 0.86, c = o.c, w = o.w;
      var pa = x0 + b.w * 0.38, pb = x1 - b.w * 0.38, leaf = (pb - pa) / 2 * 1.05, ang = 0.95;
      [[pa, 1], [pb, -1]].forEach(function (p) {
        var x = p[0], s = p[1], ex = x + s * leaf * Math.cos(ang), ey = yd - leaf * Math.sin(ang);
        pen.poly([[x, yd], [ex, ey]], w * 1.4, c);
        var t = b.h * 0.03, nx = Math.sin(ang) * t, ny = Math.cos(ang) * t;
        pen.poly([[x + s * nx, yd + ny], [ex + s * nx, ey + ny]], w, c);
        var d = ""; for (var i = 1; i < 10; i++) { var f = i / 10, ax = x + s * leaf * Math.cos(ang) * f, ay = yd - leaf * Math.sin(ang) * f; d += "M" + r1(ax) + " " + r1(ay) + "L" + r1(ax + s * nx) + " " + r1(ay + ny); }
        pen.path(d, w * 0.5, c);
        pen.rect(x - s * b.w * 0.05 - b.w * 0.05, yd - b.h * 0.2, b.w * 0.1, b.h * 0.2, w, c);
        pen.poly([[x - s * b.w * 0.05 - b.w * 0.06, yd - b.h * 0.2], [x - s * b.w * 0.05, yd - b.h * 0.3], [x - s * b.w * 0.05 + b.w * 0.06, yd - b.h * 0.2]], w, c);
        pen.rect(x - s * b.w * 0.05 - b.w * 0.015, yd - b.h * 0.14, b.w * 0.03, b.h * 0.05, w * 0.6, c);
        pen.rect(x - s * b.w * 0.05 - b.w * 0.07, yd, b.w * 0.14, yw - yd, w, c);
      });
      pen.line(x0 + b.w * 0.03, yd, pa - b.w * 0.12, yd, w * 1.4, c); pen.line(pb + b.w * 0.12, yd, x1 - b.w * 0.03, yd, w * 1.4, c);
      pen.line(x0 + b.w * 0.03, yd + b.h * 0.025, pa - b.w * 0.12, yd + b.h * 0.025, w, c); pen.line(pb + b.w * 0.12, yd + b.h * 0.025, x1 - b.w * 0.03, yd + b.h * 0.025, w, c);
      // a boat passing under
      var bx = (pa + pb) / 2, by = yw - b.h * 0.005;
      pen.poly([[bx - b.w * 0.05, by - b.h * 0.03], [bx + b.w * 0.05, by - b.h * 0.03], [bx + b.w * 0.035, by], [bx - b.w * 0.04, by]], w, c, true);
      pen.line(bx, by - b.h * 0.03, bx, by - b.h * 0.28, w * 0.8, c); pen.poly([[bx, by - b.h * 0.27], [bx + b.w * 0.04, by - b.h * 0.06], [bx, by - b.h * 0.06]], w * 0.8, c, true);
      banks(pen, b, yd + b.h * 0.025, yw, c, w);
      return { from: x0 + b.w * 0.03, to: x1 - b.w * 0.03, deck: yd, water: yw, main: [pa, pb] };
    },
    lift: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.68, yw = b.y + b.h * 0.86, yt = b.y + b.h * 0.02, c = o.c, w = o.w;
      var pa = x0 + b.w * 0.33, pb = x1 - b.w * 0.33, tw = b.w * 0.05, yl = b.y + b.h * 0.26;
      [pa, pb].forEach(function (x) {
        pen.rect(x - tw / 2, yt, tw, yd - yt, w * 1.2, c);
        var d = ""; for (var i = 0; i < 8; i++) { var y1 = yt + (yd - yt) * i / 8, y2 = yt + (yd - yt) * (i + 1) / 8; d += "M" + r1(x - tw / 2) + " " + r1(y1) + "L" + r1(x + tw / 2) + " " + r1(y2) + "M" + r1(x + tw / 2) + " " + r1(y1) + "L" + r1(x - tw / 2) + " " + r1(y2); }
        pen.path(d, w * 0.45, c);
        pen.circle(x, yt + b.h * 0.035, b.w * 0.012, w * 0.8, c);
        pen.rect(x - tw * 0.8, yd, tw * 1.6, yw - yd, w, c);
      });
      truss(pen, pa + tw / 2, pb - tw / 2, yl, b.h * 0.1, c, w, false, "warren");
      truss(pen, x0 + b.w * 0.05, pa - tw / 2, yd, b.h * 0.08, c, w * 0.9, false, "pratt");
      truss(pen, pb + tw / 2, x1 - b.w * 0.05, yd, b.h * 0.08, c, w * 0.9, false, "pratt");
      var bx = (pa + pb) / 2, by = yw - b.h * 0.005;
      pen.poly([[bx - b.w * 0.07, by - b.h * 0.05], [bx + b.w * 0.08, by - b.h * 0.05], [bx + b.w * 0.06, by], [bx - b.w * 0.06, by]], w, c, true);
      pen.rect(bx - b.w * 0.03, by - b.h * 0.13, b.w * 0.05, b.h * 0.08, w * 0.8, c);
      pen.line(bx - b.w * 0.015, by - b.h * 0.13, bx - b.w * 0.015, by - b.h * 0.18, w * 0.8, c);
      banks(pen, b, yd, yw, c, w);
      return { from: x0 + b.w * 0.05, to: x1 - b.w * 0.05, deck: yd, water: yw, main: [pa, pb] };
    },
    swing: function (pen, b, o) {
      var x0 = b.x, x1 = b.x + b.w, yd = b.y + b.h * 0.62, yw = b.y + b.h * 0.86, c = o.c, w = o.w, xm = x0 + b.w / 2;
      truss(pen, xm - b.w * 0.3, xm + b.w * 0.3, yd, b.h * 0.24, c, w, true, "pratt");
      pen.rect(xm - b.w * 0.05, yd + b.h * 0.015, b.w * 0.1, yw - yd, w, c);
      pen.path("M" + r1(xm - b.w * 0.09) + " " + r1(yw + b.h * 0.03) + "a" + r1(b.w * 0.09) + " " + r1(b.h * 0.03) + " 0 1 0 " + r1(b.w * 0.18) + " 0", w * 0.6, c);
      pen.poly([[xm + b.w * 0.09, yw + b.h * 0.03], [xm + b.w * 0.075, yw + b.h * 0.01], [xm + b.w * 0.1, yw + b.h * 0.012]], w * 0.6, c);
      truss(pen, x0 + b.w * 0.05, xm - b.w * 0.32, yd, b.h * 0.12, c, w * 0.9, false, "warren");
      truss(pen, xm + b.w * 0.32, x1 - b.w * 0.05, yd, b.h * 0.12, c, w * 0.9, false, "warren");
      banks(pen, b, yd + b.h * 0.015, yw, c, w);
      return { from: x0 + b.w * 0.05, to: x1 - b.w * 0.05, deck: yd, water: yw, main: [xm - b.w * 0.3, xm + b.w * 0.3] };
    }
  };
  function drawBridge(pen, form, box, o) {
    if (CUR) return drawTrace(pen, CUR, box, o);
    var f = DRAW[form] || DRAW.girder, g = f(pen, box, o);
    if (o.water !== false && !g.dry) waves(pen, box.x + box.w * 0.08, box.x + box.w * 0.92, g.water + box.h * 0.035, box.h * 0.04, o.c, o.w, o.seed);
    return g;
  }

  // ------------------------------------------------------------------ words about the bridge
  function coords(b) {
    if (!isFinite(+b.lat) || !isFinite(+b.lon) || (b.lat === null)) return "";
    return Math.abs(b.lat).toFixed(4) + "° " + (b.lat >= 0 ? "N" : "S") + "   " + Math.abs(b.lon).toFixed(4) + "° " + (b.lon >= 0 ? "E" : "W");
  }
  function lengthText(b) { return b.len > 0 ? ft(b.len) : ""; }
  function ft(m) { return fmt(Math.round(m * 3.28084)) + " FT"; }   // US units: lengths in feet
  function placeText(b) { return [b.place.replace(/\s*\|\s*/g, " / "), b.country].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ").toUpperCase(); }
  function drawingNo(b) { return "OB-" + (hash(b.key || b.name) % 1679616).toString(36).toUpperCase().padStart(4, "0"); }
  function wrap(str, max) {
    var words = String(str).split(" "), lines = [""];
    words.forEach(function (wd) { var l = lines[lines.length - 1]; if (l && (l + " " + wd).length > max) lines.push(wd); else lines[lines.length - 1] = l ? l + " " + wd : wd; });
    return lines.slice(0, 3);
  }
  // a dimension line under the drawing: ticks, arrows and the length
  function dimension(pen, x0, x1, y, size, c, w, label) {
    if (CUR) return;
    pen.line(x0, y, x1, y, w * 0.6, c);
    pen.line(x0, y - size * 0.6, x0, y + size * 0.6, w * 0.6, c); pen.line(x1, y - size * 0.6, x1, y + size * 0.6, w * 0.6, c);
    pen.line(x0 - size * 0.3, y + size * 0.3, x0 + size * 0.3, y - size * 0.3, w * 0.8, c); pen.line(x1 - size * 0.3, y + size * 0.3, x1 + size * 0.3, y - size * 0.3, w * 0.8, c);
    if (label) pen.text(label, (x0 + x1) / 2, y - size * 0.55, size, { anchor: "middle", track: 0.15, c: c, max: (x1 - x0) * 0.8 });
  }
  function corners(pen, x, y, w, h, k, c, sw) {
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(function (q) { pen.poly([[q[0] + q[2] * k, q[1]], [q[0], q[1]], [q[0], q[1] + q[3] * k]], sw, c); });
  }

  // ------------------------------------------------------------------ the badge (an emblem used by the badge style)
  function badge(pen, cx, cy, R, b, o) {
    var ink = o.ink, knock = o.knock, accent = o.accent, inner = R * 0.78;
    if (o.disc) pen.circle(cx, cy, R, 0, "none", o.disc);
    pen.ring(cx, cy, R, inner, ink);
    pen.circle(cx, cy, R * 0.955, R * 0.008, knock); pen.circle(cx, cy, inner * 1.035, R * 0.006, knock);
    pen.arcText(clean(b.name).toUpperCase(), cx, cy, R * 0.835, R * 0.092, { track: 0.12, c: knock, maxAngle: PI * 0.8, w: R * 0.0095 });
    pen.arcText(b.year ? "EST. " + b.year : "ONLY BRIDGES", cx, cy, R * 0.846, R * 0.075, { bottom: true, track: 0.25, c: knock, maxAngle: PI * 0.5, w: R * 0.01 });
    pen.star(cx - R * 0.89, cy + R * 0.01, R * 0.05, knock); pen.star(cx + R * 0.89, cy + R * 0.01, R * 0.05, knock);
    if (o.sun) pen.circle(cx + inner * 0.42, cy - inner * 0.42, inner * 0.13, R * 0.01, accent, o.sunFill || "none");
    var box = { x: cx - inner * 0.82, y: cy - inner * 0.55, w: inner * 1.64, h: inner * 0.95 };
    drawBridge(pen, b.form, box, { c: ink, w: R * 0.009, spans: b.spans, len: b.len, detail: 1, seed: hash(b.name) % 9973 });
    var pt = placeText(b);
    if (pt) pen.text(pt, cx, cy + inner * 0.62, R * 0.055, { anchor: "middle", track: 0.18, c: ink, max: inner * 1.15, w: R * 0.0045 });
    pen.line(cx - inner * 0.35, cy + inner * 0.72, cx + inner * 0.35, cy + inner * 0.72, R * 0.006, accent);
  }


  // ------------------------------------------------------------------ photo line art (tools/store/photo_trace.py)
  // Each design is traced from a real photograph of the very thing it shows. TRACES[key] = { w, h, sil, ink, by, lic }:
  // SVG paths in a w x h box; sil is filled with the paper colour, ink with the ink colour. CUR is the trace of the
  // design being drawn (set by design()); while it is set every drawing of the subject is the traced photo.
  var TRACES = {}, CUR = null;
  function drawTrace(pen, tr, box, o) {
    var s = Math.min(box.w / tr.w, box.h / tr.h), w = tr.w * s, h = tr.h * s, ox = box.x + (box.w - w) / 2, oy = box.y + (box.h - h) / 2;
    var tf = function (d) { return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, function (m, a, c) { return r1(ox + a * s) + " " + r1(oy + c * s); }); };
    pen.path(tf(tr.sil), 0, "none", o.fill || "none", true);
    pen.path(tf(tr.ink), 0, "none", o.c, true);
    return { from: ox, to: ox + w, top: oy, bottom: oy + h, rail: oy + h, ground: oy + h, water: oy + h, s: s };
  }
  // the photo's credit, printed small along the bottom of every design drawn from it
  function credit(pen, kind_, W, H, darkBg) {
    if (!CUR) return;
    var t = CUR.kind === "model" ? "DRAWN FROM A 3D MODEL  /  ONLY BRIDGES" : "LINE ART FROM A PHOTO BY " + clean(CUR.by, 60).toUpperCase() + "  /  " + clean(CUR.lic, 30).toUpperCase() + "  /  WIKIMEDIA COMMONS";
    var y = { poster: H - 135, shirt: H - 30, mug: H - 22, magnet: H - 28, wide: H - 40, cover: H - 40 }[kind_] || H - 30, size = { poster: 34, shirt: 22, mug: 18, magnet: 20 }[kind_] || 26;
    pen.text(t, kind_ === "mug" ? W * 0.78 : W / 2, y, size, { anchor: "middle", track: 0.12, c: darkBg ? "#D8D2C4" : "#5E574C", max: kind_ === "mug" ? W * 0.4 : W * 0.86 });
  }
  // a round stamp in place of a view the photo can't give (the blueprint's front or end view)
  function photoStamp(pen, top, box, c, w) {
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2, R = Math.min(box.w, box.h) * 0.44;
    pen.circle(cx, cy, R, w * 1.2, c); pen.circle(cx, cy, R * 0.8, w * 0.6, c);
    pen.arcText(String(top).toUpperCase(), cx, cy, R * 0.86, R * 0.11, { track: 0.15, c: c, maxAngle: PI * 0.75, w: w * 0.9 });
    pen.arcText(CUR && CUR.kind === "model" ? "DRAWN FROM A 3D MODEL" : "DRAWN FROM A PHOTO", cx, cy, R * 0.84, R * 0.09, { bottom: true, track: 0.2, c: c, maxAngle: PI * 0.6, w: w * 0.9 });
    pen.text("ONLY BRIDGES", cx, cy + R * 0.1, R * 0.26, { anchor: "middle", track: 0.1, c: c, max: R * 1.4, w: w * 1.4 });
  }

  // ------------------------------------------------------------------ the designs
  function design(spec) {
    CUR = TRACES[(spec.b || {}).key] || null;
    var b = spec.b || {}, kind = SIZE[spec.kind] ? spec.kind : "shirt", style = spec.style === "line" || spec.style === "badge" ? spec.style : "blueprint";
    b = { key: b.key || "", name: clean(b.name, 60) || "A bridge", place: clean(b.place, 40), country: clean(b.country, 40), year: (b.year | 0) > 0 && (b.year | 0) < 2100 ? b.year | 0 : 0,
      form: DRAW[b.form] ? b.form : "girder", len: +b.len > 0 ? Math.round(+b.len) : 0, lat: b.lat == null || b.lat === "" ? null : +b.lat, lon: b.lon == null || b.lon === "" ? null : +b.lon, spans: b.spans };
    var S = SIZE[kind], W = S[0], H = S[1], pen = new Pen(), bg = null;
    var dark = kind === "shirt" ? lum(spec.bg) < 0.5 : !!spec.dark;
    var ink = dark ? C.cream : C.ink, accent = dark ? C.amber : C.rust, seed = hash(b.name) % 9973, name = b.name.toUpperCase(), label = (LABEL[b.form] || "Bridge").toUpperCase();
    var specs = [b.year ? "BUILT " + b.year : "", label, b.len ? ft(b.len) : ""].filter(Boolean).join("  /  ");

    // landscape (puzzles, calendar months) and the calendar cover: 10.8 x 8.4 in
    if (kind === "wide" || kind === "cover") {
      var cover = kind === "cover", yr = spec.year || 2027;
      if (style === "blueprint") {
        bg = C.navy;
        var wg = ""; for (var wx = 90; wx < W; wx += 90) wg += "M" + wx + " 90V" + (H - 90); for (var wy = 90; wy < H; wy += 90) wg += "M90 " + wy + "H" + (W - 90);
        pen.path(wg, 2, C.navyGrid); pen.rect(80, 80, W - 160, H - 160, 9, C.paleBlue); pen.rect(115, 115, W - 230, H - 230, 3, C.paleBlue);
        if (cover) {
          pen.text(String(yr), W / 2, 640, 400, { anchor: "middle", track: 0.08, c: "#FFFFFF", w: 32 });
          pen.text("BRIDGES OF THE WORLD", W / 2, 820, 100, { anchor: "middle", track: 0.3, c: C.paleBlue, max: 2700 });
          var gc = drawBridge(pen, b.form, { x: 420, y: 950, w: 2400, h: 1040 }, { c: C.paleBlue, w: 9, spans: b.spans, len: b.len, detail: 2, seed: seed });
          pen.text(name, W / 2, 2200, 90, { anchor: "middle", track: 0.15, c: "#FFFFFF", max: 2600, w: 9 });
          pen.text("ONLY BRIDGES  /  TWELVE BRIDGES, TWELVE MONTHS", W / 2, 2330, 46, { anchor: "middle", track: 0.25, c: C.paleBlue, max: 2600 });
        } else {
          pen.text("ELEVATION", 220, 290, 56, { track: 0.3, c: C.paleBlue });
          pen.text(drawingNo(b), W - 220, 290, 56, { anchor: "end", track: 0.2, c: C.paleBlue });
          var gw = drawBridge(pen, b.form, { x: 240, y: 380, w: 2760, h: 1300 }, { c: C.paleBlue, w: 9, spans: b.spans, len: b.len, detail: 3, seed: seed });
          corners(pen, 200, 340, 2840, 1380, 70, C.paleBlue, 4);
          dimension(pen, gw.from, gw.to, 1860, 56, C.paleBlue, 7, b.len ? "TOTAL LENGTH " + ft(b.len) : "");
          pen.text(name, W / 2, 2120, 160, { anchor: "middle", track: 0.1, c: "#FFFFFF", max: 2800, w: 16 });
          pen.text(placeText(b), W / 2, 2250, 60, { anchor: "middle", track: 0.25, c: C.paleBlue, max: 2700 });
          pen.text(specs, W / 2, 2350, 48, { anchor: "middle", track: 0.2, c: C.paleBlue, max: 2700 });
        }
      } else if (style === "line") {
        bg = C.cream;
        if (cover) {
          pen.text(String(yr), W / 2, 540, 360, { anchor: "middle", track: 0.12, c: C.ink, font: "serif", w: 20 });
          pen.line(W / 2 - 200, 625, W / 2 + 200, 625, 8, C.rust);
          pen.text("BRIDGES OF THE WORLD", W / 2, 790, 90, { anchor: "middle", track: 0.35, c: C.ink, font: "serif", max: 2700 });
          drawBridge(pen, b.form, { x: 440, y: 920, w: 2360, h: 1100 }, { c: C.ink, w: 6, spans: b.spans, len: b.len, detail: 2, seed: seed });
          pen.text(name, W / 2, 2230, 80, { anchor: "middle", track: 0.2, c: C.ink, font: "serif", max: 2600 });
          pen.text("ONLY BRIDGES", W / 2, 2370, 40, { anchor: "middle", track: 0.5, c: "#9AA5B1" });
        } else {
          drawBridge(pen, b.form, { x: 280, y: 300, w: 2680, h: 1450 }, { c: C.ink, w: 6, spans: b.spans, len: b.len, detail: 2, seed: seed });
          pen.text(name, W / 2, 2050, 140, { anchor: "middle", track: 0.18, c: C.ink, font: "serif", max: 2800, w: 10 });
          pen.line(W / 2 - 180, 2140, W / 2 + 180, 2140, 7, C.rust);
          pen.text(placeText(b), W / 2, 2260, 62, { anchor: "middle", track: 0.3, c: C.ink, font: "serif", max: 2700 });
          pen.text(coords(b) + (b.year ? "   /   EST. " + b.year : ""), W / 2, 2370, 46, { anchor: "middle", track: 0.25, c: "#52514e", max: 2700 });
        }
      } else {
        bg = C.green;
        if (cover) {
          badge(pen, 900, H / 2, 860, b, { ink: C.cream, knock: C.green, accent: C.amber });
          pen.text(String(yr), 2420, 1150, 400, { anchor: "middle", track: 0.06, c: C.cream, w: 32, max: 1300 });
          pen.text("BRIDGES OF", 2420, 1400, 110, { anchor: "middle", track: 0.3, c: C.amber, max: 1300 });
          pen.text("THE WORLD", 2420, 1560, 110, { anchor: "middle", track: 0.3, c: C.amber, max: 1300 });
          pen.text("ONLY BRIDGES", 2420, 1800, 46, { anchor: "middle", track: 0.5, c: C.cream });
        } else {
          badge(pen, 900, H / 2, 860, b, { ink: C.cream, knock: C.green, accent: C.amber });
          var wl = wrap(name, 14), wy0 = 1160 - (wl.length - 1) * 95;
          wl.forEach(function (ln, i) { pen.text(ln, 2420, wy0 + i * 190, 150, { anchor: "middle", track: 0.08, c: C.cream, max: 1300, w: 15 }); });
          pen.text(label, 2420, wy0 + wl.length * 190 + 20, 60, { anchor: "middle", track: 0.3, c: C.amber, max: 1300 });
          pen.text(coords(b), 2420, wy0 + wl.length * 190 + 140, 46, { anchor: "middle", track: 0.22, c: C.cream, max: 1300 });
          pen.star(2420 - 260, wy0 + wl.length * 190 + 260, 26, C.amber); pen.star(2420, wy0 + wl.length * 190 + 260, 26, C.amber); pen.star(2420 + 260, wy0 + wl.length * 190 + 260, 26, C.amber);
        }
      }
      credit(pen, kind, W, H, bg ? lum(bg) < 0.5 : dark); return { svg: pen.svg(W, H, S[2], S[3], bg), w: W, h: H };
    }

    if (style === "blueprint") {
      var paper = !dark && kind !== "shirt";   // paper and white mugs: a blueprint field; shirts and black mugs: lines only
      var L = paper ? C.paleBlue : ink, A = paper ? "#FFFFFF" : accent;
      if (kind === "poster") {
        bg = C.navy;
        var g = ""; for (var gx = 120; gx < W; gx += 120) g += "M" + gx + " 120V" + (H - 120); for (var gy = 120; gy < H; gy += 120) g += "M120 " + gy + "H" + (W - 120);
        pen.path(g, 2, C.navyGrid);
        pen.rect(110, 110, W - 220, H - 220, 10, L); pen.rect(150, 150, W - 300, H - 300, 3, L);
        pen.text("ELEVATION", 300, 470, 64, { track: 0.3, c: L });
        pen.text(drawingNo(b), W - 300, 470, 64, { anchor: "end", track: 0.2, c: L });
        var gb = drawBridge(pen, b.form, { x: 300, y: 600, w: 3000, h: 1900 }, { c: L, w: 11, spans: b.spans, len: b.len, detail: 3, seed: seed });
        corners(pen, 260, 560, 3080, 1980, 90, L, 5);
        dimension(pen, gb.from, gb.to, 2700, 70, L, 9, b.len ? "TOTAL LENGTH " + ft(b.len) : "ELEVATION, NOT TO SCALE");
        if (b.len && !CUR) { var sbm = Math.pow(10, Math.floor(Math.log10(b.len / 4))), sbpx = (gb.to - gb.from) * sbm / b.len; pen.rect(300, 2900, sbpx * 2, 30, 4, L); pen.rect(300, 2900, sbpx, 30, 0, "none", L); pen.text("0", 300, 2870, 44, { c: L, anchor: "middle" }); pen.text(ft(sbm * 2), 300 + sbpx * 2, 2870, 44, { c: L, anchor: "middle" }); }
        pen.text(name, W / 2, 3350, 230, { anchor: "middle", track: 0.12, c: A, max: 3000, w: 22 });
        pen.text(placeText(b), W / 2, 3540, 86, { anchor: "middle", track: 0.25, c: L, max: 2800 });
        pen.line(300, 3700, 3300, 3700, 5, L); pen.line(300, 4280, 3300, 4280, 5, L); pen.line(1300, 3700, 1300, 4280, 5, L); pen.line(2300, 3700, 2300, 4280, 5, L);
        [["TYPE", label.replace(" BRIDGE", "")], ["BUILT", b.year ? String(b.year) : "-"], ["LENGTH", b.len ? ft(b.len) : "-"]].forEach(function (cell, i) {
          pen.text(cell[0], 360 + i * 1000, 3820, 50, { track: 0.3, c: L }); pen.text(cell[1], 360 + i * 1000, 4060, 120, { track: 0.08, c: A, max: 880 });
          if (cell[0] === "LENGTH" && b.len) pen.text(fmt(b.len * 3.28084) + " FT", 360 + i * 1000, 4200, 54, { track: 0.2, c: L });
        });
        pen.text(coords(b), 300, 4430, 54, { track: 0.15, c: L });
        pen.text("ONLY BRIDGES  /  DRAWN FROM PUBLIC DATA  /  SHEET 1 OF 1", W - 300, 4430, 44, { anchor: "end", track: 0.2, c: L, max: 1500 });
      } else if (kind === "shirt") {
        pen.text("ELEVATION", 100, 440, 46, { track: 0.35, c: L });
        pen.text(drawingNo(b), 1700, 440, 46, { anchor: "end", track: 0.25, c: L });
        var gs = drawBridge(pen, b.form, { x: 110, y: 520, w: 1580, h: 960 }, { c: L, w: 7, spans: b.spans, len: b.len, detail: 2, seed: seed });
        corners(pen, 80, 490, 1640, 1020, 60, L, 4);
        dimension(pen, gs.from, gs.to, 1640, 46, L, 6, b.len ? ft(b.len) : "");
        pen.text(name, 900, 1880, 150, { anchor: "middle", track: 0.1, c: A, max: 1640, w: 15 });
        pen.text(placeText(b), 900, 2000, 56, { anchor: "middle", track: 0.25, c: L, max: 1600 });
        pen.text(specs, 900, 2110, 46, { anchor: "middle", track: 0.2, c: L, max: 1600 });
        pen.text(coords(b), 900, 2210, 40, { anchor: "middle", track: 0.2, c: L, max: 1600 });
      } else if (kind === "mug") {
        if (paper) { bg = C.navy; var mg = ""; for (var mx = 75; mx < W; mx += 75) mg += "M" + mx + " 0V" + H; for (var my = 75; my < H; my += 75) mg += "M0 " + my + "H" + W; pen.path(mg, 1.5, C.navyGrid); }
        var gm = drawBridge(pen, b.form, { x: 120, y: 150, w: 1300, h: 620 }, { c: L, w: 6, spans: b.spans, len: b.len, detail: 2, seed: seed });
        corners(pen, 90, 120, 1360, 680, 45, L, 3);
        dimension(pen, gm.from, gm.to, 900, 38, L, 5, b.len ? ft(b.len) : "");
        var lines = wrap(name, 16), ly = 420 - (lines.length - 1) * 75;
        lines.forEach(function (ln, i) { pen.text(ln, 2100, ly + i * 150, 110, { anchor: "middle", track: 0.08, c: A, max: 920, w: 11 }); });
        pen.text(placeText(b), 2100, ly + lines.length * 150 + 10, 46, { anchor: "middle", track: 0.25, c: L, max: 900 });
        pen.text(specs, 2100, ly + lines.length * 150 + 100, 40, { anchor: "middle", track: 0.18, c: L, max: 900 });
        pen.text(drawingNo(b) + "  /  ONLY BRIDGES", 2100, 990, 32, { anchor: "middle", track: 0.25, c: L, max: 900 });
      } else {   // magnet: a rounded blueprint card
        pen.rect(30, 30, W - 60, H - 60, 0, "none", C.navy, 150);
        var mg2 = ""; for (var m2 = 120; m2 < W - 60; m2 += 100) mg2 += "M" + m2 + " 80V" + (H - 80) + "M80 " + m2 + "H" + (W - 80); pen.path(mg2, 2, C.navyGrid);
        pen.rect(80, 80, W - 160, H - 160, 6, C.paleBlue, "none", 110);
        drawBridge(pen, b.form, { x: 170, y: 330, w: 1460, h: 780 }, { c: C.paleBlue, w: 9, spans: b.spans, len: b.len, detail: 2, seed: seed });
        pen.text("ELEVATION", 200, 280, 44, { track: 0.3, c: C.paleBlue });
        pen.text(name, 900, 1370, 125, { anchor: "middle", track: 0.08, c: "#FFFFFF", max: 1440, w: 13 });
        pen.text(placeText(b), 900, 1490, 52, { anchor: "middle", track: 0.25, c: C.paleBlue, max: 1400 });
        pen.text(specs, 900, 1590, 42, { anchor: "middle", track: 0.2, c: C.paleBlue, max: 1400 });
      }
    } else if (style === "line") {
      var serif = { font: "serif" };
      if (kind === "poster") {
        bg = C.cream;
        drawBridge(pen, b.form, { x: 350, y: 1000, w: 2900, h: 1600 }, { c: C.ink, w: 7, spans: b.spans, len: b.len, detail: 2, seed: seed });
        pen.text(name, W / 2, 3250, 200, { anchor: "middle", track: 0.18, c: C.ink, font: "serif", max: 3000, w: 14 });
        pen.line(W / 2 - 220, 3380, W / 2 + 220, 3380, 8, C.rust);
        pen.text(placeText(b), W / 2, 3560, 80, { anchor: "middle", track: 0.3, c: C.ink, font: "serif", max: 2800 });
        pen.text(coords(b), W / 2, 3720, 56, { anchor: "middle", track: 0.25, c: "#52514e", max: 2800 });
        if (b.year) pen.text("EST. " + b.year, W / 2, 3880, 56, { anchor: "middle", track: 0.4, c: "#52514e" });
        pen.text("ONLY BRIDGES", W / 2, 4500, 40, { anchor: "middle", track: 0.5, c: "#9AA5B1" });
      } else if (kind === "shirt") {
        drawBridge(pen, b.form, { x: 150, y: 640, w: 1500, h: 860 }, { c: ink, w: 6, spans: b.spans, len: b.len, detail: 2, seed: seed });
        pen.text(name, 900, 1760, 120, { anchor: "middle", track: 0.18, c: ink, font: "serif", max: 1600, w: 9 });
        pen.line(800, 1840, 1000, 1840, 6, accent);
        pen.text(placeText(b), 900, 1960, 52, { anchor: "middle", track: 0.3, c: ink, font: "serif", max: 1600 });
        pen.text(coords(b), 900, 2070, 42, { anchor: "middle", track: 0.25, c: ink, max: 1600 });
      } else if (kind === "mug") {
        drawBridge(pen, b.form, { x: 120, y: 180, w: 1300, h: 700 }, { c: ink, w: 5, spans: b.spans, len: b.len, detail: 2, seed: seed });
        var ml = wrap(name, 18), my2 = 470 - (ml.length - 1) * 65;
        ml.forEach(function (ln, i) { pen.text(ln, 2100, my2 + i * 130, 95, { anchor: "middle", track: 0.16, c: ink, font: "serif", max: 900, w: 7 }); });
        pen.line(2000, my2 + ml.length * 130 - 50, 2200, my2 + ml.length * 130 - 50, 5, accent);
        pen.text(placeText(b), 2100, my2 + ml.length * 130 + 50, 44, { anchor: "middle", track: 0.28, c: ink, font: "serif", max: 900 });
        pen.text(coords(b), 2100, my2 + ml.length * 130 + 140, 34, { anchor: "middle", track: 0.25, c: ink, max: 900 });
      } else {
        pen.circle(900, 900, 860, 0, "none", "#FFFFFF");
        pen.circle(900, 900, 820, 6, C.ink);
        drawBridge(pen, b.form, { x: 260, y: 420, w: 1280, h: 680 }, { c: C.ink, w: 7, spans: b.spans, len: b.len, detail: 2, seed: seed });
        pen.text(name, 900, 1300, 100, { anchor: "middle", track: 0.15, c: C.ink, font: "serif", max: 1150, w: 8 });
        pen.line(820, 1360, 980, 1360, 6, C.rust);
        pen.text(placeText(b), 900, 1450, 46, { anchor: "middle", track: 0.25, c: C.ink, font: "serif", max: 1050 });
        if (b.year) pen.text("EST. " + b.year, 900, 1540, 42, { anchor: "middle", track: 0.35, c: "#52514e" });
      }
    } else {   // badge
      if (kind === "poster") {
        bg = C.green;
        badge(pen, W / 2, 2100, 1350, b, { ink: C.cream, knock: C.green, accent: C.amber });
        pen.text(coords(b), W / 2, 3820, 70, { anchor: "middle", track: 0.25, c: C.cream, max: 3000 });
        pen.text(label, W / 2, 3990, 70, { anchor: "middle", track: 0.35, c: C.amber, max: 3000 });
        pen.text("ONLY BRIDGES", W / 2, 4520, 44, { anchor: "middle", track: 0.5, c: C.cream });
      } else if (kind === "shirt") {
        var shirtBg = /^#[0-9a-f]{6}$/i.test(spec.bg || "") ? spec.bg : (dark ? "#0c0c0c" : "#ffffff");
        badge(pen, 900, 1000, 820, b, { ink: ink, knock: shirtBg, accent: accent });
        pen.text(coords(b), 900, 2000, 46, { anchor: "middle", track: 0.25, c: ink, max: 1600 });
        pen.text(label, 900, 2110, 52, { anchor: "middle", track: 0.3, c: accent, max: 1600 });
      } else if (kind === "mug") {
        var mbg = dark ? "#111111" : "#FFFFFF";
        badge(pen, 700, 525, 470, b, { ink: ink, knock: mbg, accent: accent, disc: dark ? null : null });
        var bl = wrap(name, 16), by = 430 - (bl.length - 1) * 70;
        bl.forEach(function (ln, i) { pen.text(ln, 1950, by + i * 140, 100, { anchor: "middle", track: 0.1, c: ink, max: 950, w: 10 }); });
        pen.text(label, 1950, by + bl.length * 140 + 10, 46, { anchor: "middle", track: 0.3, c: accent, max: 950 });
        pen.text(coords(b), 1950, by + bl.length * 140 + 100, 36, { anchor: "middle", track: 0.22, c: ink, max: 950 });
        pen.star(1950 - 330, 860, 22, accent); pen.star(1950, 860, 22, accent); pen.star(1950 + 330, 860, 22, accent);
      } else {
        badge(pen, 900, 900, 870, b, { ink: C.navy, knock: C.cream, accent: C.rust, disc: C.cream });
      }
    }
    credit(pen, kind, W, H, bg ? lum(bg) < 0.5 : dark); return { svg: pen.svg(W, H, S[2], S[3], bg), w: W, h: H };
  }

  // ------------------------------------------------------------------ any bridge the site knows, as a design's bridge
  // keys: "Q123" (featured), "Q123@FR" (world catalogue, world/FR.json), "osm:FR:w123" (OpenStreetMap, osm/FR.json),
  // "nbi:PA-1742" (U.S. National Bridge Inventory, nbi/s/PA/<shard>.json)
  function fold(s) {
    s = String(s == null ? "" : s).replace(/Ø/g, "O").replace(/ø/g, "o").replace(/Æ/g, "AE").replace(/æ/g, "ae").replace(/ß/g, "ss").replace(/Ł/g, "L").replace(/ł/g, "l").replace(/Đ/g, "D").replace(/đ/g, "d").replace(/ı/g, "i").replace(/Œ/g, "OE").replace(/œ/g, "oe");
    if (s.normalize) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return s.replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim();
  }
  function printable(name) { var f = fold(name); return (f.match(/[A-Za-z]/g) || []).length >= 3 && f.length >= String(name || "").replace(/\s/g, "").length * 0.6 ? f : ""; }
  var KINDS = [[/bascule/, "bascule"], [/vertical-lift|lift bridge/, "lift"], [/swing bridge/, "swing"], [/suspension/, "suspension"], [/cable-stayed/, "stayed"], [/cantilever/, "cantilever"],
    [/through arch|tied-arch|tied arch/, "through-arch"], [/stone arch|roman bridge|stone bridge|masonry|ancient roman|aqueduct/, "stone-arch"], [/covered/, "covered"],
    [/deck arch|arch bridge|concrete arch/, "deck-arch"], [/truss/, "truss"], [/viaduct/, "viaduct"], [/girder|beam|box girder|prestressed|slab/, "girder"]];
  var BROAD = ["girder", "truss", "deck-arch", "suspension", "stayed", "bascule", "covered", "girder", "girder"];   // the world and OSM type index
  var NBI = { 9: "truss", 10: "truss", 11: "deck-arch", 12: "through-arch", 13: "suspension", 14: "stayed", 15: "lift", 16: "bascule", 17: "swing" };
  function parseKey(k) {
    k = String(k || ""); var m;
    if (/^Q\d{1,11}$/.test(k)) return { kind: "featured", q: k };
    if ((m = /^(Q\d{1,11})@([A-Z]{2})$/.exec(k))) return { kind: "world", q: m[1], iso: m[2], file: "world/" + m[2] + ".json", id: m[1] };
    if ((m = /^osm:([A-Z]{2}):([wrn]\d{1,12})$/.exec(k))) return { kind: "osm", iso: m[1], file: "osm/" + m[1] + ".json", id: m[2] };
    if ((m = /^nbi:([A-Z]{2})-([A-Za-z0-9 ._\-]{1,24})$/.exec(k))) { var h = 0; for (var i = 0; i < m[2].length; i++) h = (h * 31 + m[2].charCodeAt(i)) % 8; return { kind: "nbi", st: m[1], file: "nbi/s/" + m[1] + "/" + h + ".json", id: m[2] }; }
    return null;
  }
  function fromWorld(r, key, country) {
    var kinds = String(r[14] || "").toLowerCase(), form = null;
    for (var i = 0; i < KINDS.length && !form; i++) if (KINDS[i][0].test(kinds)) form = KINDS[i][1];
    var name = printable(r[1]); if (!name) return null;
    return { key: key, name: name.slice(0, 60), form: form || BROAD[r[5]] || "girder", year: +r[4] || 0, len: Math.round(+r[6] || 0), place: fold(String(r[10] || "").split("|")[0]).slice(0, 40), country: fold(country).slice(0, 40), lat: r[2], lon: r[3] };
  }
  function fromOsm(r, key, country) {
    var name = printable(r[1]); if (!name) return null;
    return { key: key, name: name.slice(0, 60), form: BROAD[r[5]] || "girder", year: +r[4] || 0, len: Math.round(+r[6] || 0), place: "", country: fold(country).slice(0, 40), lat: r[2], lon: r[3] };
  }
  function title(s) { return fold(String(s || "").split(";")[0]).toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).replace(/\b(Us|Sr|Cr|Ny|Pa|Ii|Iii|Iv|Nb|Sb|Eb|Wb|Csx|Rr|Ry|Bnsf|Ns|Cn|Cp|Septa|Lirr|Mta)\b/g, function (x) { return x.toUpperCase(); }).trim(); }
  function fromNbi(r, key, county, stateName) {
    var type = +r[6], mat = +r[5], form = NBI[type] || "girder";
    if (mat === 8 && (type === 11 || type === 19 || type === 1 || type === 2)) form = "stone-arch";
    if (mat === 7 && (type === 9 || type === 10)) form = "covered";
    if (form === "girder" && +r[9] >= 8 && +r[7] > 400) form = "viaduct";
    var ca = title(r[13]), cr = title(r[14]);
    return { key: key, name: ((ca || "Bridge") + (cr ? " over " + cr : "")).slice(0, 60), form: form, year: +r[3] || 0, len: Math.round(+r[7] || 0), spans: +r[9] || 0, place: fold(county).slice(0, 40), country: fold(stateName).slice(0, 40), lat: r[1], lon: r[2] };
  }

  return { traces: TRACES, design: design, FORMS: Object.keys(DRAW), parseKey: parseKey, fromWorld: fromWorld, fromOsm: fromOsm, fromNbi: fromNbi, fold: fold, STYLES: ["blueprint", "line", "badge"], label: function (f) { return LABEL[f] || "Bridge"; }, SIZE: SIZE, lum: lum, clean: clean };
}

window.OBART = makeArt({"sans":{" ":[378,""],"!":[315,"315 662 315 220;315 63 284 32 315 0 346 32 315 63"],"\"":[504,"220 662 220 441;472 662 472 441"],"#":[662,"441 788 220 -220;630 788 410 -220;220 378 662 378;189 189 630 189"],"$":[630,"346 788 346 -126;472 788 472 -126;630 567 567 630 472 662 346 662 252 630 189 567 189 504 220 441 252 410 315 378 504 315 567 284 598 252 630 189 630 94 567 32 472 0 346 0 252 32 189 94"],"%":[756,"756 662 189 0;346 662 410 598 410 536 378 472 315 441 252 441 189 504 189 567 220 630 284 662 346 662 410 630 504 598 598 598 693 630 756 662;630 220 567 189 536 126 536 63 598 0 662 0 724 32 756 94 756 158 693 220 630 220"],"&":[819,"819 378 819 410 788 441 756 441 724 410 693 346 630 189 567 94 504 32 441 0 315 0 252 32 220 63 189 126 189 189 220 252 252 284 472 410 504 441 536 504 536 567 504 630 441 662 378 630 346 567 346 504 378 410 441 315 598 94 662 32 724 0 788 0 819 32 819 63"],"'":[315,"252 598 220 630 252 662 284 630 284 567 252 504 220 472"],"(":[441,"441 788 378 724 315 630 252 504 220 346 220 220 252 63 315 -63 378 -158 441 -220"],")":[441,"189 788 252 724 315 630 378 504 410 346 410 220 378 63 315 -63 252 -158 189 -220"],"*":[504,"346 472 346 94;189 378 504 189;504 378 189 189"],"+":[819,"504 567 504 0;220 284 788 284"],",":[252,"252 126 220 94 189 126 220 158 252 126 252 63 189 0"],"-":[819,"220 284 788 284"],".":[252,"220 158 189 126 220 94 252 126 220 158"],"/":[693,"724 788 158 -220"],"0":[630,"378 662 284 630 220 536 189 378 189 284 220 126 284 32 378 0 441 0 536 32 598 126 630 284 630 378 598 536 536 630 441 662 378 662"],"1":[630,"284 536 346 567 441 662 441 0"],"2":[630,"220 504 220 536 252 598 284 630 346 662 472 662 536 630 567 598 598 536 598 472 567 410 504 315 189 0 630 0"],"3":[630,"252 662 598 662 410 410 504 410 567 378 598 346 630 252 630 189 598 94 536 32 441 0 346 0 252 32 220 63 189 126"],"4":[630,"504 662 189 220 662 220;504 662 504 0"],"5":[630,"567 662 252 662 220 378 252 410 346 441 441 441 536 410 598 346 630 252 630 189 598 94 536 32 441 0 346 0 252 32 220 63 189 126"],"6":[630,"598 567 567 630 472 662 410 662 315 630 252 536 220 378 220 220 252 94 315 32 410 0 441 0 536 32 598 94 630 189 630 220 598 315 536 378 441 410 410 410 315 378 252 315 220 220"],"7":[630,"630 662 315 0;189 662 630 662"],"8":[630,"346 662 252 630 220 567 220 504 252 441 315 410 441 378 536 346 598 284 630 220 630 126 598 63 567 32 472 0 346 0 252 32 220 63 189 126 189 220 220 284 284 346 378 378 504 410 567 441 598 504 598 567 567 630 472 662 346 662"],"9":[630,"598 441 567 346 504 284 410 252 378 252 284 284 220 346 189 441 189 472 220 567 284 630 378 662 410 662 504 630 567 567 598 441 598 284 567 126 504 32 410 0 346 0 252 32 220 94"],":":[252,"220 378 189 346 220 315 252 346 220 378;220 158 189 126 220 94 252 126 220 158"],";":[252,"220 378 189 346 220 315 252 346 220 378;252 126 220 94 189 126 220 158 252 126 252 63 189 0"],"<":[756,"724 567 220 284 724 0"],"=":[819,"220 378 788 378;220 189 788 189"],">":[756,"220 567 724 284 220 0"],"?":[567,"189 504 189 536 220 598 252 630 315 662 441 662 504 630 536 598 567 536 567 472 536 410 504 378 378 315 378 220;378 63 346 32 378 0 410 32 378 63"],"@":[850,"662 410 630 472 567 504 472 504 410 472 378 441 346 346 346 252 378 189 441 158 536 158 598 189 630 252;472 504 410 441 378 346 378 252 410 189 441 158;662 504 630 252 630 189 693 158 756 158 819 220 850 315 850 378 819 472 788 536 724 598 662 630 567 662 472 662 378 630 315 598 252 536 220 472 189 378 189 284 220 189 252 126 315 63 378 32 472 0 567 0 662 32 724 63 756 94;693 504 662 252 662 189 693 158"],"A":[567,"378 662 126 0;378 662 630 0;220 220 536 220"],"B":[662,"220 662 220 0;220 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346;220 346 504 346 598 315 630 284 662 220 662 126 630 63 598 32 504 0 220 0"],"C":[662,"662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158"],"D":[662,"220 662 220 0;220 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 220 0"],"E":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0"],"F":[567,"220 662 220 0;220 662 630 662;220 346 472 346"],"G":[662,"662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 662 252;504 252 662 252"],"H":[693,"220 662 220 0;662 662 662 0;220 346 662 346"],"I":[252,"220 662 220 0"],"J":[504,"472 662 472 158 441 63 410 32 346 0 284 0 220 32 189 63 158 158 158 220"],"K":[662,"220 662 220 0;662 662 220 220;378 378 662 0"],"L":[536,"220 662 220 0;220 0 598 0"],"M":[756,"220 662 220 0;220 662 472 0;724 662 472 0;724 662 724 0"],"N":[693,"220 662 220 0;220 662 662 0;662 662 662 0"],"O":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662"],"P":[662,"220 662 220 0;220 662 504 662 598 630 630 598 662 536 662 441 630 378 598 346 504 315 220 315"],"Q":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;472 126 662 -63"],"R":[662,"220 662 220 0;220 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346 220 346;441 346 662 0"],"S":[630,"630 567 567 630 472 662 346 662 252 630 189 567 189 504 220 441 252 410 315 378 504 315 567 284 598 252 630 189 630 94 567 32 472 0 346 0 252 32 189 94"],"T":[504,"346 662 346 0;126 662 567 662"],"U":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662"],"V":[567,"126 662 378 0;630 662 378 0"],"W":[756,"158 662 315 0;472 662 315 0;472 662 630 0;788 662 630 0"],"X":[630,"189 662 630 0;630 662 189 0"],"Y":[567,"126 662 378 346 378 0;630 662 378 346"],"Z":[630,"630 662 189 0;189 662 630 662;189 0 630 0"],"[":[441,"220 788 220 -220;252 788 252 -220;220 788 441 788;220 -220 441 -220"],"\\":[441,"94 662 536 -94"],"]":[441,"378 788 378 -220;410 788 410 -220;189 788 410 788;189 -220 410 -220"],"^":[504,"346 724 94 284;346 724 598 284"],"_":[567,"94 -220 662 -220"],"`":[252,"252 504 189 441 189 378 220 346 252 378 220 410 189 378"],"a":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"b":[598,"220 662 220 0;220 346 284 410 346 441 441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0 346 0 284 32 220 94"],"c":[567,"567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"d":[598,"567 662 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"e":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"f":[378,"410 662 346 662 284 630 252 536 252 0;158 441 378 441"],"g":[598,"567 441 567 -63 536 -158 504 -189 441 -220 346 -220 284 -189;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"h":[598,"220 662 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0"],"i":[252,"189 662 220 630 252 662 220 693 189 662;220 441 220 0"],"j":[315,"252 662 284 630 315 662 284 693 252 662;284 441 284 -94 252 -189 189 -220 126 -220"],"k":[536,"220 662 220 0;536 441 220 126;346 252 567 0"],"l":[252,"220 662 220 0"],"m":[945,"220 441 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0;567 315 662 410 724 441 819 441 882 410 914 315 914 0"],"n":[598,"220 441 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0"],"o":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441"],"p":[598,"220 441 220 -220;220 346 284 410 346 441 441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0 346 0 284 32 220 94"],"q":[598,"567 441 567 -220;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"r":[410,"220 441 220 0;220 252 252 346 315 410 378 441 472 441"],"s":[536,"536 346 504 410 410 441 315 441 220 410 189 346 220 284 284 252 441 220 504 189 536 126 536 94 504 32 410 0 315 0 220 32 189 94"],"t":[378,"252 662 252 126 284 32 346 0 410 0;158 441 378 441"],"u":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0"],"v":[504,"158 441 346 0;536 441 346 0"],"w":[693,"189 441 315 0;441 441 315 0;441 441 567 0;693 441 567 0"],"x":[536,"189 441 536 0;536 441 189 0"],"y":[504,"158 441 346 0;536 441 346 0 284 -126 220 -189 158 -220 126 -220"],"z":[536,"536 441 189 0;189 441 536 441;189 0 536 0"],"{":[441,"378 788 315 756 284 724 252 662 252 598 284 536 315 504 346 441 346 378 284 315;315 756 284 693 284 630 315 567 346 536 378 472 378 410 346 346 220 284 346 220 378 158 378 94 346 32 315 0 284 -63 284 -126 315 -189;284 252 346 189 346 126 315 63 284 32 252 -32 252 -94 284 -158 315 -189 378 -220"],"|":[252,"220 788 220 -220"],"}":[441,"252 788 315 756 346 724 378 662 378 598 346 536 315 504 284 441 284 378 346 315;315 756 346 693 346 630 315 567 284 536 252 472 252 410 284 346 410 284 284 220 252 158 252 94 284 32 315 0 346 -63 346 -126 315 -189;346 252 284 189 284 126 315 63 346 32 378 -32 378 -94 346 -158 315 -189 252 -220"],"~":[756,"189 189 189 252 220 346 284 378 346 378 410 346 536 252 598 220 662 220 724 252 756 315;189 252 220 315 284 346 346 346 410 315 536 220 598 189 662 189 724 220 756 315 756 378"],"\u00a0":[378,""],"\u00a1":[315,"252 0 252 441;252 598 284 630 252 662 220 630 252 598"],"\u00a2":[176,"567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;375 551 375 -154"],"\u00a5":[567,"126 662 378 346 378 0;630 662 378 346;236 158 520 158;236 252 520 252"],"\u00a6":[76,"236 236 236 -66;236 709 236 406"],"\u00a8":[567,"284 693 253 662 284 630 316 662 284 693;535 693 503 662 535 630 566 662 535 693"],"\u00a9":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;551 410 536 441 504 472 472 488 410 488 378 472 346 441 331 410 315 362 315 284 331 236 346 205 378 173 410 158 472 158 504 173 536 205 551 236"],"\u00aa":[299,"410 850 410 630;410 803 378 835 346 850 299 850 268 835 236 803 220 756 220 724 236 677 268 646 299 630 346 630 378 646 410 677"],"\u00ab":[454,"290 454 88 227 290 0;416 454 214 227 416 0"],"\u00ae":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;331 488 331 158;331 488 472 488 520 472 536 457 551 425 551 394 536 362 520 346 472 331 331 331;441 331 551 158"],"\u00b0":[249,"236 765 217 756 198 737 189 718 180 690 180 643 189 614 198 595 217 576 236 567 274 567 293 576 312 595 321 614 331 643 331 690 321 718 312 737 293 756 274 765 236 765"],"\u00b1":[655,"630 38 1084 38;857 643 857 189;630 416 1084 416"],"\u00b2":[315,"236 882 236 898 252 929 268 945 299 961 362 961 394 945 410 929 425 898 425 866 410 835 378 788 220 630 441 630"],"\u00b3":[315,"252 961 425 961 331 835 378 835 410 819 425 803 441 756 441 724 425 677 394 646 346 630 299 630 252 646 236 662 220 693"],"\u00b4":[378,"421 807 295 637"],"\u00b7":[363,"340 416 302 378 340 340 378 378 340 416"],"\u00b9":[315,"268 898 299 914 346 961 346 630"],"\u00ba":[249,"236 765 217 756 198 737 189 718 180 690 180 643 189 614 198 595 217 576 236 567 274 567 293 576 312 595 321 614 331 643 331 690 321 718 312 737 293 756 274 765 236 765"],"\u00bb":[454,"88 454 290 227 88 0;214 454 416 227 214 0"],"\u00bc":[680,"170 699 208 718 265 775 265 378;756 788 189 -220;775 397 586 132 869 132;775 397 775 0"],"\u00bd":[680,"170 699 208 718 265 775 265 378;756 788 189 -220;605 302 605 321 624 359 643 378 680 397 756 397 794 378 813 359 832 321 832 284 813 246 775 189 586 0 850 0"],"\u00be":[680,"151 775 359 775 246 624 302 624 340 605 359 586 378 529 378 491 359 435 321 397 265 378 208 378 151 397 132 416 113 454;756 788 189 -220;775 397 586 132 869 132;775 397 775 0"],"\u00bf":[567,"567 158 567 126 536 63 504 32 441 0 315 0 252 32 220 63 189 126 189 189 220 252 252 284 378 346 378 441;378 598 410 630 378 662 346 630 378 598"],"\u00c0":[567,"378 662 126 0;378 662 630 0;220 220 536 220;315 1024 406 901"],"\u00c1":[567,"378 662 126 0;378 662 630 0;220 220 536 220;515 989 389 819"],"\u00c2":[567,"378 662 126 0;378 662 630 0;220 220 536 220;274 810 381 910 488 810"],"\u00c3":[567,"378 662 126 0;378 662 630 0;220 220 536 220;227 775 227 813 246 869 284 888 321 888 359 869 435 813 472 794 510 794 548 813 567 850;227 813 246 850 284 869 321 869 359 850 435 794 472 775 510 775 548 794 567 850 567 888"],"\u00c4":[567,"378 662 126 0;378 662 630 0;220 220 536 220;291 914 260 882 291 850 323 882 291 914;528 914 496 882 528 850 559 882 528 914"],"\u00c5":[567,"378 662 126 0;378 662 630 0;220 220 536 220;359 1049 340 1040 321 1021 312 1002 302 973 302 926 312 898 321 879 340 860 359 850 397 850 416 860 435 879 444 898 454 926 454 973 444 1002 435 1021 416 1040 397 1049 359 1049"],"\u00c8":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;331 1024 422 901"],"\u00c9":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;517 1003 391 833"],"\u00ca":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;290 810 397 910 504 810"],"\u00cb":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;268 914 237 882 268 850 300 882 268 914;519 914 488 882 519 850 551 882 519 914"],"\u00cc":[252,"220 662 220 0;158 1024 249 901"],"\u00cd":[252,"220 662 220 0;366 1026 240 856"],"\u00ce":[252,"220 662 220 0;117 810 224 910 331 810"],"\u00cf":[252,"220 662 220 0;126 914 95 882 126 850 158 882 126 914;378 914 346 882 378 850 409 882 378 914"],"\u00d0":[662,"110 252 394 252;220 662 220 0;220 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 220 0"],"\u00d1":[693,"220 662 220 0;220 662 662 0;662 662 662 0;252 775 252 813 271 869 309 888 346 888 384 869 460 813 498 794 535 794 573 813 592 850;252 813 271 850 309 869 346 869 384 850 460 794 498 775 535 775 573 794 592 850 592 888"],"\u00d2":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;378 1024 469 901"],"\u00d3":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;580 996 454 826"],"\u00d4":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;337 810 444 910 551 810"],"\u00d5":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;252 775 252 813 271 869 309 888 346 888 384 869 460 813 498 794 535 794 573 813 592 850;252 813 271 850 309 869 346 869 384 850 460 794 498 775 535 775 573 794 592 850 592 888"],"\u00d6":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;316 914 285 882 316 850 348 882 316 914;566 914 534 882 566 850 597 882 566 914"],"\u00d7":[536,"189 441 536 0;536 441 189 0"],"\u00d8":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;680 765 170 -142"],"\u00d9":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;378 1024 469 901"],"\u00da":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;578 999 452 829"],"\u00db":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;337 810 444 910 551 810"],"\u00dc":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;310 914 279 882 310 850 342 882 310 914;572 914 540 882 572 850 603 882 572 914"],"\u00dd":[567,"126 662 378 346 378 0;630 662 378 346;503 1020 377 850"],"\u00e0":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;331 740 422 617"],"\u00e1":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;545 799 419 628"],"\u00e2":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;290 621 397 721 504 621"],"\u00e3":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;233 586 233 624 252 680 290 699 328 699 365 680 441 624 479 605 517 605 554 624 573 662;233 624 252 662 290 680 328 680 365 662 441 605 479 586 517 586 554 605 573 662 573 699"],"\u00e4":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;301 693 270 662 301 630 333 662 301 693;549 693 518 662 549 630 581 662 549 693"],"\u00e5":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;397 860 378 850 359 832 350 813 340 784 340 737 350 709 359 690 378 671 397 662 435 662 454 671 472 690 482 709 491 737 491 784 482 813 472 832 454 850 435 860 397 860"],"\u00e8":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;315 740 406 617"],"\u00e9":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;516 780 390 610"],"\u00ea":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;274 621 381 721 488 621"],"\u00eb":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;279 693 248 662 279 630 311 662 279 693;540 693 508 662 540 630 571 662 540 693"],"\u00ec":[252,"220 441 220 0;158 740 249 617"],"\u00ed":[252,"220 441 220 0;373 802 247 632"],"\u00ee":[252,"220 441 220 0;117 621 224 721 331 621"],"\u00ef":[252,"220 441 220 0;119 693 87 662 119 630 150 662 119 693;385 693 354 662 385 630 417 662 385 693"],"\u00f1":[598,"220 441 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0;233 586 233 624 252 680 290 699 328 699 365 680 441 624 479 605 517 605 554 624 573 662;233 624 252 662 290 680 328 680 365 662 441 605 479 586 517 586 554 605 573 662 573 699"],"\u00f2":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;331 740 422 617"],"\u00f3":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;546 817 420 646"],"\u00f4":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;290 621 397 721 504 621"],"\u00f5":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;233 586 233 624 252 680 290 699 328 699 365 680 441 624 479 605 517 605 554 624 573 662;233 624 252 662 290 680 328 680 365 662 441 605 479 586 517 586 554 605 573 662 573 699"],"\u00f6":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;302 693 271 662 302 630 334 662 302 693;548 693 517 662 548 630 580 662 548 693"],"\u00f7":[614,"378 567 346 536 378 504 410 536 378 567;378 252 346 220 378 189 410 220 378 252;165 378 591 378"],"\u00f8":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;573 573 176 -132"],"\u00f9":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;331 740 422 617"],"\u00fa":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;537 758 411 588"],"\u00fb":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;290 621 397 721 504 621"],"\u00fc":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;293 693 262 662 293 630 325 662 293 693;557 693 526 662 557 630 589 662 557 693"],"\u00fd":[504,"158 441 346 0;536 441 346 0 284 -126 220 -189 158 -220 126 -220;493 811 367 641"],"\u00ff":[504,"158 441 346 0;536 441 346 0 284 -126 220 -189 158 -220 126 -220;258 693 226 662 258 630 289 662 258 693;498 693 467 662 498 630 530 662 498 693"],"\u2013":[614,"165 284 591 284"],"\u2014":[819,"220 284 788 284"],"\u201c":[402,"213 652 184 595 184 539 198 510 213 539 198 567 184 539;354 652 326 595 326 539 340 510 354 539 340 567 326 539"],"\u201d":[402,"184 567 170 595 184 624 198 595 198 539 184 482 170 454;326 567 312 595 326 624 340 595 340 539 326 482 312 454"],"\u2039":[302,"290 454 88 227 290 0"],"\u203a":[302,"88 454 290 227 88 0"],"\u20ac":[662,"662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158;142 236 425 236;142 331 425 331"],"\u0178":[567,"126 662 378 346 378 0;630 662 378 346;278 914 247 882 278 850 310 882 278 914;541 914 509 882 541 850 572 882 541 914"],"\u00df":[662,"360 0 504 0 598 32 630 63 662 126 662 220 630 284 598 315 504 346 669 433 660 631 488 662 441 670 378 685 289 596 200 507 220 430 220 342 220 197 220 -80 220 -80"],"\u00b8":[662,"446 -2 438 -58 476 -48 523 -57 538 -152 450 -136 373 -153"],"\u00e7":[567,"397 1 395 -74 391 -46 438 -55 442 -122 418 -108 366 -109;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"\u00c7":[662,"446 -2 438 -58 476 -48 523 -57 538 -152 450 -136 373 -153;662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158"],"\u00a3":[536,"150 252 434 252;220 0 598 0;220 0 220 471 220 611 277 662 355 662 433 662 492 605 492 471"]},"serif":{" ":[378,""],"!":[315,"284 662 252 598 284 220 315 598 284 662;284 598 284 410;284 63 252 32 284 0 315 32 284 63"],"\"":[567,"220 662 189 630 189 441;220 630 189 441;220 662 252 630 189 441;504 662 472 630 472 441;504 630 472 441;504 662 536 630 472 441"],"#":[662,"410 788 189 -220;598 788 378 -220;189 378 630 378;158 189 598 189"],"$":[630,"315 788 315 -126;441 788 441 -126;567 567 536 536 567 504 598 536 598 567 536 630 441 662 315 662 220 630 158 567 158 504 189 441 220 410 284 378 472 315 536 284 598 220;158 504 220 441 284 410 472 346 536 315 567 284 598 220 598 94 536 32 441 0 315 0 220 32 158 94 158 126 189 158 220 126 189 94"],"%":[756,"724 662 158 0;315 662 378 598 378 536 346 472 284 441 220 441 158 504 158 567 189 630 252 662 315 662 378 630 472 598 567 598 662 630 724 662;598 220 536 189 504 126 504 63 567 0 630 0 693 32 724 94 724 158 662 220 598 220"],"&":[788,"724 410 693 378 724 346 756 378 756 410 724 441 693 441 662 410 630 346 567 189 504 94 441 32 378 0 284 0 189 32 158 94 158 189 189 252 378 378 441 441 472 504 472 567 441 630 378 662 315 630 284 567 284 504 315 410 378 315 536 94 598 32 693 0 724 0 756 32 756 63;284 0 220 32 189 94 189 189 220 252 284 315;284 504 315 441 567 94 630 32 693 0"],"'":[252,"189 662 158 441;220 662 158 441"],"(":[441,"410 788 346 724 284 630 220 504 189 346 189 220 220 63 284 -63 346 -158 410 -220;346 724 284 598 252 504 220 346 220 220 252 63 284 -32 346 -158"],")":[441,"158 788 220 724 284 630 346 504 378 346 378 220 346 63 284 -63 220 -158 158 -220;220 724 284 598 315 504 346 346 346 220 315 63 284 -32 220 -158"],"*":[504,"315 472 315 94;158 378 472 189;472 378 158 189"],"+":[819,"472 567 472 0;189 284 756 284"],",":[252,"220 126 189 94 158 126 189 158 220 126 220 63 158 0"],"-":[819,"189 284 756 284"],".":[252,"189 158 158 126 189 94 220 126 189 158"],"/":[693,"693 788 126 -220"],"0":[630,"346 662 252 630 189 536 158 378 158 284 189 126 252 32 346 0 410 0 504 32 567 126 598 284 598 378 567 536 504 630 410 662 346 662;346 662 284 630 252 598 220 536 189 378 189 284 220 126 252 63 284 32 346 0;410 0 472 32 504 63 536 126 567 284 567 378 536 536 504 598 472 630 410 662"],"1":[630,"252 536 315 567 410 662 410 0;378 630 378 0;252 0 536 0"],"2":[630,"189 536 220 504 189 472 158 504 158 536 189 598 220 630 315 662 441 662 536 630 567 598 598 536 598 472 567 410 472 346 315 284 252 252 189 189 158 94 158 0;441 662 504 630 536 598 567 536 567 472 536 410 441 346 315 284;158 63 189 94 252 94 410 32 504 32 567 63 598 94;252 94 410 0 536 0 567 32 598 94 598 158"],"3":[630,"189 536 220 504 189 472 158 504 158 536 189 598 220 630 315 662 441 662 536 630 567 567 567 472 536 410 441 378 346 378;441 662 504 630 536 567 536 472 504 410 441 378;441 378 504 346 567 284 598 220 598 126 567 63 536 32 441 0 315 0 220 32 189 63 158 126 158 158 189 189 220 158 189 126;536 315 567 220 567 126 536 63 504 32 441 0"],"4":[630,"441 598 441 0;472 662 472 0;472 662 126 189 630 189;346 0 567 0"],"5":[630,"220 662 158 346;158 346 220 410 315 441 410 441 504 410 567 346 598 252 598 189 567 94 504 32 410 0 315 0 220 32 189 63 158 126 158 158 189 189 220 158 189 126;410 441 472 410 536 346 567 252 567 189 536 94 472 32 410 0;220 662 536 662;220 630 378 630 536 662"],"6":[630,"536 567 504 536 536 504 567 536 567 567 536 630 472 662 378 662 284 630 220 567 189 504 158 378 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 220 567 315 504 378 410 410 378 410 284 378 220 315 189 220;378 662 315 630 252 567 220 504 189 378 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 220 536 315 472 378 410 410"],"7":[630,"158 662 158 472;158 536 189 598 252 662 315 662 472 567 536 567 567 598 598 662;189 598 252 630 315 630 472 567;598 662 598 567 567 472 441 315 410 252 378 158 378 0;567 472 410 315 378 252 346 158 346 0"],"8":[630,"315 662 220 630 189 567 189 472 220 410 315 378 441 378 536 410 567 472 567 567 536 630 441 662 315 662;315 662 252 630 220 567 220 472 252 410 315 378;441 378 504 410 536 472 536 567 504 630 441 662;315 378 220 346 189 315 158 252 158 126 189 63 220 32 315 0 441 0 536 32 567 63 598 126 598 252 567 315 536 346 441 378;315 378 252 346 220 315 189 252 189 126 220 63 252 32 315 0;441 0 504 32 536 63 567 126 567 252 536 315 504 346 441 378"],"9":[630,"567 441 536 346 472 284 378 252 346 252 252 284 189 346 158 441 158 472 189 567 252 630 346 662 410 662 504 630 567 567 598 472 598 284 567 158 536 94 472 32 378 0 284 0 220 32 189 94 189 126 220 158 252 126 220 94;346 252 284 284 220 346 189 441 189 472 220 567 284 630 346 662;410 662 472 630 536 567 567 472 567 284 536 158 504 94 441 32 378 0"],":":[252,"189 378 158 346 189 315 220 346 189 378;189 158 158 126 189 94 220 126 189 158"],";":[252,"189 378 158 346 189 315 220 346 189 378;220 126 189 94 158 126 189 158 220 126 220 63 158 0"],"<":[756,"693 567 189 284 693 0"],"=":[819,"189 378 756 378;189 189 756 189"],">":[756,"189 567 693 284 189 0"],"?":[567,"189 536 220 504 189 472 158 504 158 536 189 598 220 630 284 662 378 662 472 630 504 598 536 536 536 472 504 410 472 378 346 315 346 220;378 662 441 630 472 598 504 536 504 472 472 410 410 346;346 63 315 32 346 0 378 32 346 63"],"@":[850,"630 410 598 472 536 504 441 504 378 472 346 441 315 346 315 252 346 189 410 158 504 158 567 189 598 252;441 504 378 441 346 346 346 252 378 189 410 158;630 504 598 252 598 189 662 158 724 158 788 220 819 315 819 378 788 472 756 536 693 598 630 630 536 662 441 662 346 630 284 598 220 536 189 472 158 378 158 284 189 189 220 126 284 63 346 32 441 0 536 0 630 32 693 63 724 94;662 504 630 252 630 189 662 158"],"A":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0"],"B":[693,"220 662 220 0;252 662 252 0;126 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346;504 662 567 630 598 598 630 536 630 472 598 410 567 378 504 346;252 346 504 346 598 315 630 284 662 220 662 126 630 63 598 32 504 0 126 0;504 346 567 315 598 284 630 220 630 126 598 63 567 32 504 0"],"C":[662,"598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0"],"D":[693,"220 662 220 0;252 662 252 0;126 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 126 0;441 662 504 630 567 567 598 504 630 410 630 252 598 158 567 94 504 32 441 0"],"E":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0"],"F":[630,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 346 0"],"G":[724,"598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0;598 252 598 0;630 252 630 0;504 252 724 252"],"H":[756,"220 662 220 0;252 662 252 0;630 662 630 0;662 662 662 0;126 662 346 662;536 662 756 662;252 346 630 346;126 0 346 0;536 0 756 0"],"I":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0"],"J":[472,"378 662 378 126 346 32 284 0 220 0 158 32 126 94 126 158 158 189 189 158 158 126;346 662 346 126 315 32 284 0;252 662 472 662"],"K":[693,"220 662 220 0;252 662 252 0;662 662 252 252;410 378 662 0;378 378 630 0;126 662 346 662;536 662 724 662;126 0 346 0;536 0 724 0"],"L":[567,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 598 0 598 189 567 0"],"M":[788,"220 662 220 0;252 662 441 94;220 662 441 0;662 662 441 0;662 662 662 0;693 662 693 0;126 662 252 662;662 662 788 662;126 0 315 0;567 0 788 0"],"N":[724,"220 662 220 0;252 662 630 63;252 598 630 0;630 662 630 0;126 662 252 662;536 662 724 662;126 0 315 0"],"O":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662"],"P":[693,"220 662 220 0;252 662 252 0;126 662 504 662 598 630 630 598 662 536 662 441 630 378 598 346 504 315 252 315;504 662 567 630 598 598 630 536 630 441 598 378 567 346 504 315;126 0 346 0"],"Q":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;284 63 284 94 315 158 378 189 410 189 472 158 504 94 536 -126 567 -158 630 -158 662 -94 662 -63;504 94 536 -32 567 -94 598 -126 630 -126 662 -94"],"R":[693,"220 662 220 0;252 662 252 0;126 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346 252 346;504 662 567 630 598 598 630 536 630 472 598 410 567 378 504 346;126 0 346 0;410 346 472 315 504 284 598 63 630 32 662 32 693 63;472 315 504 252 567 32 598 0 662 0 693 63 693 94"],"S":[630,"567 567 598 662 598 472 567 567 504 630 410 662 315 662 220 630 158 567 158 504 189 441 220 410 284 378 472 315 536 284 598 220;158 504 220 441 284 410 472 346 536 315 567 284 598 220 598 94 536 32 441 0 346 0 252 32 189 94 158 189 158 0 189 94"],"T":[598,"346 662 346 0;378 662 378 0;158 662 126 472 126 662 598 662 598 472 567 662;252 0 472 0"],"U":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662"],"V":[630,"158 662 378 0;189 662 378 94;598 662 378 0;94 662 284 662;472 662 662 662"],"W":[756,"189 662 315 0;220 662 315 158;441 662 315 0;441 662 567 0;472 662 567 158;693 662 567 0;94 662 315 662;598 662 788 662"],"X":[630,"158 662 567 0;189 662 598 0;598 662 158 0;94 662 284 662;472 662 662 662;94 0 284 0;472 0 662 0"],"Y":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0"],"Z":[630,"567 662 158 0;598 662 189 0;189 662 158 472 158 662 598 662;158 0 598 0 598 189 567 0"],"[":[441,"189 788 189 -220;220 788 220 -220;189 788 410 788;189 -220 410 -220"],"\\":[441,"63 662 504 -94"],"]":[441,"346 788 346 -220;378 788 378 -220;158 788 378 788;158 -220 378 -220"],"^":[693,"158 220 410 378 662 220;158 220 410 346 662 220"],"_":[630,"63 -220 693 -220"],"`":[378,"189 662 346 472;189 662 158 630 346 472"],"a":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0"],"b":[662,"220 662 220 0;252 662 252 0;252 346 315 410 378 441 441 441 536 410 598 346 630 252 630 189 598 94 536 32 441 0 378 0 315 32 252 94;441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0;126 662 252 662"],"c":[598,"536 346 504 315 536 284 567 315 567 346 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0"],"d":[662,"536 662 536 0;567 662 567 0;536 346 472 410 410 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 472 32 536 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;441 662 567 662;536 0 662 0"],"e":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0"],"f":[410,"378 630 346 598 378 567 410 598 410 630 378 662 315 662 252 630 220 567 220 0;315 662 284 630 252 567 252 0;126 441 378 441;126 0 346 0"],"g":[598,"315 441 252 410 220 378 189 315 189 252 220 189 252 158 315 126 378 126 441 158 472 189 504 252 504 315 472 378 441 410 378 441 315 441;252 410 220 346 220 220 252 158;441 158 472 220 472 346 441 410;472 378 504 410 567 441 567 410 504 410;220 189 189 158 158 94 158 63 189 0 284 -32 441 -32 536 -63 567 -94;158 63 189 32 284 0 441 0 536 -32 567 -94 567 -126 536 -189 441 -220 252 -220 158 -189 126 -126 126 -94 158 -32 252 0"],"h":[693,"220 662 220 0;252 662 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;126 662 252 662;126 0 346 0;472 0 693 0"],"i":[346,"220 662 189 630 220 598 252 630 220 662;220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0"],"j":[346,"252 662 220 630 252 598 284 630 252 662;284 441 284 -126 252 -189 189 -220 126 -220 94 -189 94 -158 126 -126 158 -158 126 -189;252 441 252 -126 220 -189 189 -220;158 441 284 441"],"k":[662,"220 662 220 0;252 662 252 0;567 441 252 126;410 252 598 0;378 252 567 0;126 662 252 662;472 441 662 441;126 0 346 0;472 0 662 0"],"l":[346,"220 662 220 0;252 662 252 0;126 662 252 662;126 0 346 0"],"m":[1040,"220 441 220 0;252 441 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;598 346 662 410 756 441 819 441 914 410 945 346 945 0;819 441 882 410 914 346 914 0;126 441 252 441;126 0 346 0;472 0 693 0;819 0 1040 0"],"n":[693,"220 441 220 0;252 441 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;126 441 252 441;126 0 346 0;472 0 693 0"],"o":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441"],"p":[662,"220 441 220 -220;252 441 252 -220;252 346 315 410 378 441 441 441 536 410 598 346 630 252 630 189 598 94 536 32 441 0 378 0 315 32 252 94;441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0;126 441 252 441;126 -220 346 -220"],"q":[630,"536 441 536 -220;567 441 567 -220;536 346 472 410 410 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 472 32 536 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;441 -220 662 -220"],"r":[536,"220 441 220 0;252 441 252 0;252 252 284 346 346 410 410 441 504 441 536 410 536 378 504 346 472 378 504 410;126 441 252 441;126 0 346 0"],"s":[536,"472 378 504 441 504 315 472 378 441 410 378 441 252 441 189 410 158 378 158 315 189 284 252 252 410 189 472 158 504 126;158 346 189 315 252 284 410 220 472 189 504 158 504 63 472 32 410 0 284 0 220 32 189 63 158 126 158 0 189 63"],"t":[472,"220 662 220 126 252 32 315 0 378 0 441 32 472 94;252 662 252 126 284 32 315 0;126 441 378 441"],"u":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0"],"v":[567,"158 441 346 0;189 441 346 63;536 441 346 0;94 441 284 441;410 441 598 441"],"w":[756,"189 441 315 0;220 441 315 94;441 441 315 0;441 441 567 0;472 441 567 94;693 441 567 0;94 441 315 441;598 441 788 441"],"x":[630,"189 441 536 0;220 441 567 0;567 441 189 0;126 441 315 441;441 441 630 441;126 0 315 0;441 0 630 0"],"y":[598,"189 441 378 0;220 441 378 63;567 441 378 0 315 -126 252 -189 189 -220 158 -220 126 -189 158 -158 189 -189;126 441 315 441;441 441 630 441"],"z":[567,"504 441 158 0;536 441 189 0;189 441 158 315 158 441 536 441;158 0 536 0 536 126 504 0"],"{":[441,"346 788 284 756 252 724 220 662 220 598 252 536 284 504 315 441 315 378 252 315;284 756 252 693 252 630 284 567 315 536 346 472 346 410 315 346 189 284 315 220 346 158 346 94 315 32 284 0 252 -63 252 -126 284 -189;252 252 315 189 315 126 284 63 252 32 220 -32 220 -94 252 -158 284 -189 346 -220"],"|":[252,"189 788 189 -220"],"}":[441,"220 788 284 756 315 724 346 662 346 598 315 536 284 504 252 441 252 378 315 315;284 756 315 693 315 630 284 567 252 536 220 472 220 410 252 346 378 284 252 220 220 158 220 94 252 32 284 0 315 -63 315 -126 284 -189;315 252 252 189 252 126 284 63 315 32 346 -32 346 -94 315 -158 284 -189 220 -220"],"~":[756,"158 189 158 252 189 346 252 378 315 378 378 346 504 252 567 220 630 220 693 252 724 315;158 252 189 315 252 346 315 346 378 315 504 220 567 189 630 189 693 220 724 315 724 378"],"\u00a0":[378,""],"\u00a1":[315,"220 0 252 63 220 441 189 63 220 0;220 63 220 252;220 598 252 630 220 662 189 630 220 598"],"\u00a2":[151,"536 346 504 315 536 284 567 315 567 346 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;340 510 340 -94"],"\u00a5":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0;227 170 567 170;227 246 567 246"],"\u00a6":[76,"227 236 227 -66;227 709 227 406"],"\u00a8":[567,"256 724 224 693 256 662 287 693 256 724;500 724 469 693 500 662 532 693 500 724"],"\u00a9":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;410 630 315 598 252 504 220 410 220 252 252 158 315 63 410 32 472 32 567 63 630 158 662 252 662 410 630 504 567 598 472 630 410 630;551 410 536 441 504 472 472 488 410 488 378 472 346 441 331 410 315 362 315 284 331 236 346 205 378 173 410 158 472 158 504 173 536 205 551 236;551 410 536 410 520 441 504 457 472 472 410 472 378 457 346 410 331 362 331 284 346 236 378 189 410 173 472 173 504 189 520 205 536 236 551 236"],"\u00aa":[315,"236 819 236 803 220 803 220 819 236 835 268 850 331 850 362 835 378 819 394 788 394 677 410 646 425 630;378 819 378 677 394 646 425 630 441 630;378 788 362 772 268 756 220 740 205 709 205 677 220 646 268 630 315 630 346 646 378 677;268 756 236 740 220 709 220 677 236 646 268 630"],"\u00ab":[454,"277 454 76 227 277 0;403 454 202 227 403 0"],"\u00ae":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;410 630 315 598 252 504 220 410 220 252 252 158 315 63 410 32 472 32 567 63 630 158 662 252 662 410 630 504 567 598 472 630 410 630;331 488 331 158;346 472 346 158 331 158;331 488 457 488 504 472 520 457 536 425 536 378 520 346 504 331 457 315 346 315;346 472 457 472 504 457 520 425 520 378 504 346 457 331 346 331;425 315 520 158 536 158;441 315 536 158"],"\u00b0":[249,"236 765 208 756 189 737 180 718 170 680 170 652 180 614 189 595 208 576 236 567 255 567 284 576 302 595 312 614 321 652 321 680 312 718 302 737 284 756 255 765 236 765;236 765 217 756 198 737 189 718 180 680 180 652 189 614 198 595 217 576 236 567;255 567 274 576 293 595 302 614 312 652 312 680 302 718 293 737 274 756 255 765"],"\u00b1":[655,"605 38 1058 38;832 643 832 189;605 416 1058 416"],"\u00b2":[315,"220 898 236 882 220 866 205 882 205 898 220 929 236 945 284 961 346 961 394 945 410 929 425 898 425 866 410 835 362 803 284 772 252 756 220 724 205 677 205 630;346 961 378 945 394 929 410 898 410 866 394 835 346 803 284 772;205 662 220 677 252 677 331 646 378 646 410 662 425 677;252 677 331 630 394 630 410 646 425 677 425 709"],"\u00b3":[315,"220 898 236 882 220 866 205 882 205 898 220 929 236 945 284 961 346 961 394 945 410 914 410 866 394 835 346 819 299 819;346 961 378 945 394 914 394 866 378 835 346 819;346 819 378 803 410 772 425 740 425 693 410 662 394 646 346 630 284 630 236 646 220 662 205 693 205 709 220 724 236 709 220 693;394 788 410 740 410 693 394 662 378 646 346 630"],"\u00b4":[378,"410 788 252 598;410 788 441 756 252 598"],"\u00b7":[302,"302 378 265 340 302 302 340 340 302 378"],"\u00b9":[315,"252 898 284 914 331 961 331 630;315 945 315 630;252 630 394 630"],"\u00ba":[249,"236 765 208 756 189 737 180 718 170 680 170 652 180 614 189 595 208 576 236 567 255 567 284 576 302 595 312 614 321 652 321 680 312 718 302 737 284 756 255 765 236 765;236 765 217 756 198 737 189 718 180 680 180 652 189 614 198 595 217 576 236 567;255 567 274 576 293 595 302 614 312 652 312 680 302 718 293 737 274 756 255 765"],"\u00bb":[454,"76 454 277 227 76 0;202 454 403 227 202 0"],"\u00bc":[680,"151 699 189 718 246 775 246 378;227 756 227 378;151 378 321 378;724 788 158 -220;737 340 737 -19;756 378 756 -19;756 378 548 94 850 94;680 -19 813 -19"],"\u00bd":[680,"151 699 189 718 246 775 246 378;227 756 227 378;151 378 321 378;724 788 158 -220;586 302 605 284 586 265 567 284 567 302 586 340 605 359 662 378 737 378 794 359 813 340 832 302 832 265 813 227 756 189 662 151 624 132 586 94 567 38 567 -19;737 378 775 359 794 340 813 302 813 265 794 227 737 189 662 151;567 19 586 38 624 38 718 0 775 0 813 19 832 38;624 38 718 -19 794 -19 813 0 832 38 832 76"],"\u00be":[680,"113 699 132 680 113 662 94 680 94 699 113 737 132 756 189 775 265 775 321 756 340 718 340 662 321 624 265 605 208 605;265 775 302 756 321 718 321 662 302 624 265 605;265 605 302 586 340 548 359 510 359 454 340 416 321 397 265 378 189 378 132 397 113 416 94 454 94 472 113 491 132 472 113 454;321 567 340 510 340 454 321 416 302 397 265 378;724 788 158 -220;737 340 737 -19;756 378 756 -19;756 378 548 94 850 94;680 -19 813 -19"],"\u00bf":[567,"504 126 472 158 504 189 536 158 536 126 504 63 472 32 410 0 315 0 220 32 189 63 158 126 158 189 189 252 220 284 346 346 346 441;315 0 252 32 220 63 189 126 189 189 220 252 284 315;346 598 378 630 346 662 315 630 346 598"],"\u00c0":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;252 1040 410 850;252 1040 220 1008 410 850"],"\u00c1":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;693 1071 536 882;693 1071 724 1040 536 882"],"\u00c2":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;268 788 394 866 520 788;268 788 394 850 520 788"],"\u00c3":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;220 813 220 850 239 907 277 926 315 926 353 907 428 850 466 832 504 832 542 850 561 888;220 850 239 888 277 907 315 907 353 888 428 832 466 813 504 813 542 832 561 888 561 926"],"\u00c4":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;288 945 256 914 288 882 319 914 288 945;531 945 500 914 531 882 563 914 531 945"],"\u00c5":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;350 1049 321 1040 302 1021 293 1002 284 964 284 936 293 898 302 879 321 860 350 850 369 850 397 860 416 879 425 898 435 936 435 964 425 1002 416 1021 397 1040 369 1049 350 1049;350 1049 331 1040 312 1021 302 1002 293 964 293 936 302 898 312 879 331 860 350 850;369 850 387 860 406 879 416 898 425 936 425 964 416 1002 406 1021 387 1040 369 1049"],"\u00c8":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;268 1040 425 850;268 1040 236 1008 425 850"],"\u00c9":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;646 1071 488 882;646 1071 677 1040 488 882"],"\u00ca":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;276 788 402 866 528 788;276 788 402 850 528 788"],"\u00cb":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;298 945 267 914 298 882 330 914 298 945;552 945 521 914 552 882 584 914 552 945"],"\u00cc":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;110 1040 268 850;110 1040 79 1008 268 850"],"\u00cd":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;488 1071 331 882;488 1071 520 1040 331 882"],"\u00ce":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;118 788 244 866 370 788;118 788 244 850 370 788"],"\u00cf":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;136 945 105 914 136 882 168 914 136 945;399 945 368 914 399 882 431 914 399 945"],"\u00d0":[693,"94 252 378 252;220 662 220 0;252 662 252 0;126 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 126 0;441 662 504 630 567 567 598 504 630 410 630 252 598 158 567 94 504 32 441 0"],"\u00d1":[724,"220 662 220 0;252 662 630 63;252 598 630 0;630 662 630 0;126 662 252 662;536 662 724 662;126 0 315 0;239 813 239 850 258 907 296 926 334 926 372 907 447 850 485 832 523 832 561 850 580 888;239 850 258 888 296 907 334 907 372 888 447 832 485 813 523 813 561 832 580 888 580 926"],"\u00d2":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;284 1040 441 850;284 1040 252 1008 441 850"],"\u00d3":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;662 1071 504 882;662 1071 693 1040 504 882"],"\u00d4":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;284 788 410 866 536 788;284 788 410 850 536 788"],"\u00d5":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;233 813 233 850 252 907 290 926 328 926 365 907 441 850 479 832 517 832 554 850 573 888;233 850 252 888 290 907 328 907 365 888 441 832 479 813 517 813 554 832 573 888 573 926"],"\u00d6":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;313 945 282 914 313 882 345 914 313 945;569 945 537 914 569 882 600 914 569 945"],"\u00d7":[567,"189 441 536 0 567 0;189 441 220 441 567 0;567 441 536 441 189 0;567 441 220 0 189 0"],"\u00d8":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;652 737 142 -170"],"\u00d9":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;315 1040 472 850;315 1040 284 1008 472 850"],"\u00da":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;693 1071 536 882;693 1071 724 1040 536 882"],"\u00db":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;299 788 425 866 551 788;299 788 425 850 551 788"],"\u00dc":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;348 945 316 914 348 882 379 914 348 945;597 945 566 914 597 882 629 914 597 945"],"\u00dd":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0;646 1071 488 882;646 1071 677 1040 488 882"],"\u00e0":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;220 819 378 630;220 819 189 788 378 630"],"\u00e1":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;536 788 378 598;536 788 567 756 378 598"],"\u00e2":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;268 536 394 614 520 536;268 536 394 598 520 536"],"\u00e3":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;202 605 202 643 220 699 258 718 296 718 334 699 410 643 447 624 485 624 523 643 542 680;202 643 220 680 258 699 296 699 334 680 410 624 447 605 485 605 523 624 542 680 542 718"],"\u00e4":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;279 724 248 693 279 662 311 693 279 724;540 724 508 693 540 662 571 693 540 724"],"\u00e5":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;331 860 302 850 284 832 274 813 265 775 265 747 274 709 284 690 302 671 331 662 350 662 378 671 397 690 406 709 416 747 416 775 406 813 397 832 378 850 350 860 331 860;331 860 312 850 293 832 284 813 274 775 274 747 284 709 293 690 312 671 331 662;350 662 369 671 387 690 397 709 406 747 406 775 397 813 387 832 369 850 350 860"],"\u00e8":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;205 819 362 630;205 819 173 788 362 630"],"\u00e9":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;520 788 362 598;520 788 551 756 362 598"],"\u00ea":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;260 536 386 614 512 536;260 536 386 598 512 536"],"\u00eb":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;263 724 231 693 263 662 294 693 263 724;525 724 493 693 525 662 556 693 525 724"],"\u00ec":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;79 819 236 630;79 819 47 788 236 630"],"\u00ed":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;394 788 236 598;394 788 425 756 236 598"],"\u00ee":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;118 536 244 614 370 536;118 536 244 598 370 536"],"\u00ef":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;148 724 116 693 148 662 179 693 148 724;388 724 356 693 388 662 419 693 388 724"],"\u00f1":[693,"220 441 220 0;252 441 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;126 441 252 441;126 0 346 0;472 0 693 0;214 605 214 643 233 699 271 718 309 718 346 699 422 643 460 624 498 624 535 643 554 680;214 643 233 680 271 699 309 699 346 680 422 624 460 605 498 605 535 624 554 680 554 718"],"\u00f2":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;220 819 378 630;220 819 189 788 378 630"],"\u00f3":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;536 788 378 598;536 788 567 756 378 598"],"\u00f4":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;268 536 394 614 520 536;268 536 394 598 520 536"],"\u00f5":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;202 605 202 643 220 699 258 718 296 718 334 699 410 643 447 624 485 624 523 643 542 680;202 643 220 680 258 699 296 699 334 680 410 624 447 605 485 605 523 624 542 680 542 718"],"\u00f6":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;280 724 249 693 280 662 312 693 280 724;539 724 507 693 539 662 570 693 539 724"],"\u00f7":[614,"346 567 315 536 346 504 378 536 346 567;346 252 315 220 346 189 378 220 346 252;142 378 567 378"],"\u00f8":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;551 551 154 -154"],"\u00f9":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;252 819 410 630;252 819 220 788 410 630"],"\u00fa":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;567 788 410 598;567 788 598 756 410 598"],"\u00fb":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;284 536 410 614 536 536;284 536 410 598 536 536"],"\u00fc":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;320 724 289 693 320 662 352 693 320 724;562 724 530 693 562 662 593 693 562 724"],"\u00fd":[598,"189 441 378 0;220 441 378 63;567 441 378 0 315 -126 252 -189 189 -220 158 -220 126 -189 158 -158 189 -189;126 441 315 441;441 441 630 441;520 788 362 598;520 788 551 756 362 598"],"\u00ff":[598,"189 441 378 0;220 441 378 63;567 441 378 0 315 -126 252 -189 189 -220 158 -220 126 -189 158 -158 189 -189;126 441 315 441;441 441 630 441;271 724 240 693 271 662 303 693 271 724;516 724 485 693 516 662 548 693 516 724"],"\u2013":[614,"142 284 567 284"],"\u2014":[819,"189 284 756 284"],"\u201c":[472,"198 709 269 539;198 709 184 680 269 539;340 709 411 539;340 709 326 680 411 539"],"\u201d":[472,"170 652 99 482;170 652 184 624 99 482;312 652 241 482;312 652 326 624 241 482"],"\u2039":[302,"277 454 76 227 277 0"],"\u203a":[302,"76 454 277 227 76 0"],"\u20ac":[662,"598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0;94 227 435 227;94 302 435 302"],"\u0178":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0;301 945 270 914 301 882 333 914 301 945;549 945 518 914 549 882 581 914 549 945"],"\u00b8":[662,"412 2 -5 410 -17 411 -33 411 -33 464 -63 441 -172 304 -110 346 -110 394 -124 404 -97 416 -60 377 -51 378 0"],"\u00e7":[598,"401 -46 454 -76 441 -172 304 -110 346 -110 394 -124 404 -97 416 -60 377 -51 378 -2 -5 386 -25 391 -30 401 -46;536 346 504 315 536 284 567 315 567 346 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0"],"\u00a3":[567,"174 252 458 252;126 0 598 0 598 189 567 0;220 0 220 465 220 620 260 662 398 662 438 500 438 662 403 662;252 0 252 0 252 369 252 465 252 560 273 643 393 656"],"\u00df":[693,"468 662 531 630 562 598 594 536 594 472 562 410 531 378 468 346;250 0 126 0;504 346 567 315 598 284 630 220 630 126 598 63 567 32 504 0;464 346 504 346 598 315 630 284 662 220 662 126 630 63 598 32 504 0 382 0 382 110;468 346 562 378 594 410 626 472 626 536 594 598 562 630 468 662 416 662 378 662 284 630 252 598 220 536 220 447 220 0;378 662 315 630 284 598 252 536 252 457 252 0"],"\u00c7":[662,"412 2 -5 410 -17 411 -33 411 -33 464 -63 441 -172 304 -110 346 -110 394 -124 404 -97 416 -60 377 -51 378 0;598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0"]}});
})();
