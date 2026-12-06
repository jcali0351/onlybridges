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
