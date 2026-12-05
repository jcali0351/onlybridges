/* ===================== ONLY BRIDGES · Adopt a Bridge (between the OBADP markers in site.js; Worker /adopt, adopt.js) =====================
   On every bridge page (bridges.js gallery() calls OBA.panel): the bridge's guardians, Adopt this bridge, its logbook
   (visits, condition checks, clean-ups, stories, with pictures and thanks) and the guardian's certificate.
   .ob-adopt-hub   adopt.html: the numbers, your bridges (due visits, last check), your level, points and badges, bridges near
                   any place that still need a guardian (poor and old first), the map of adopted bridges, the guardian
                   leaderboard (all or one state), the newest adoptions and the latest logbook entries.
   Profiles (.ob-profile) get a Guardian section. */
(function () {
  "use strict";
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function ago(t) { var s = (Date.now() - t) / 1000; return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + " min ago" : s < 129600 ? Math.round(s / 3600) + " h ago" : s < 86400 * 60 ? Math.round(s / 86400) + " days ago" : new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" }); }
  function day(t) { return new Date(t).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }); }
  function S() { return window.OBS; }
  function api(p, b) { return S() ? S().api(p, b) : fetch(WALL + p, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : {}).then(function (r) { return r.json(); }); }
  function av(name, big, a) { return S() ? S().avatar(name, big, a) : ""; }
  function who(uid, name) { return S() ? S().who(uid, name) : "<b>" + esc(name) + "</b>"; }
  function getJSON(p) { return window.OBX ? window.OBX.getJSON(p) : fetch(p).then(function (r) { return r.json(); }); }
  var ROOT = (function () { var s = [].filter.call(document.scripts, function (x) { return /site\.js(\?|$)/.test(x.src); })[0]; return s ? s.src.replace(/site\.js(\?.*)?$/, "") : ""; })();
  function leaflet(cb) {
    if (window.L && window.L.map) return cb(window.L);
    document.head.appendChild(el("link", { rel: "stylesheet", href: ROOT + "vendor/leaflet.css" }));
    var s = el("script", { src: ROOT + "vendor/leaflet.js" }); s.onload = function () { cb(window.L); }; document.head.appendChild(s);
  }
  function osm(L, map) { L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); }

  // ------------------------------------------------------------------ levels, badges, logbook kinds
  var LEVELS = [[0, "Watcher", "🌱"], [30, "Keeper", "🔦"], [100, "Guardian", "🛡"], [300, "Steward", "🏅"], [800, "Bridge Legend", "👑"]];
  function level(p) { var i = 0; while (i < LEVELS.length - 1 && p >= LEVELS[i + 1][0]) i++; return { i: i, name: LEVELS[i][1], icon: LEVELS[i][2], next: LEVELS[i + 1] || null, from: LEVELS[i][0] }; }
  function levelChip(p) { var l = level(p || 0); return '<span class="ob-ad-lvl ob-ad-lvl' + l.i + '">' + l.icon + " " + l.name + "</span>"; }
  var KINDS = { visit: ["👣", "Visit", "I visited it", 5], check: ["🔍", "Condition check", "I checked how it looks", 10], cleanup: ["🧹", "Clean-up", "I cleaned up around it", 15], story: ["📖", "Story", "A story or memory", 5] , photo: ["📷", "Photos", "Photos of the bridge", 5] };
  var STATUS = { good: ["✅", "Looks good"], worn: ["🟡", "Some wear"], attention: ["🟠", "Needs attention"], danger: ["🔴", "Looks dangerous"] };
  var BADGES = [
    ["first", "🤝", "First adoption", "Adopt your first bridge", function (d) { return d.adoptions.length >= 1; }],
    ["trail", "🚩", "Trailblazer", "Be a bridge's very first guardian", function (d) { return d.adoptions.some(function (a) { return a.head; }); }],
    ["five", "🖐", "Keeper of five", "Guard five bridges", function (d) { return d.adoptions.length >= 5; }],
    ["life", "🛟", "Lifeline", "Adopt a bridge rated poor", function (d) { return d.adoptions.some(function (a) { return a.cond === "P"; }); }],
    ["century", "🕰", "Centurion", "Adopt a bridge over 100 years old", function (d) { return d.adoptions.some(function (a) { return a.year && a.year <= new Date().getFullYear() - 100; }); }],
    ["covered", "🏚", "Under cover", "Adopt a covered bridge", function (d) { return d.adoptions.some(function (a) { return /covered/i.test(a.kind); }); }],
    ["wander", "🧭", "Wanderer", "Guard bridges in three states or countries", function (d) { var p = {}; d.adoptions.forEach(function (a) { if (a.place) p[a.place] = 1; }); return Object.keys(p).length >= 3; }],
    ["faith", "👣", "Faithful", "Log ten visits", function (d) { return (d.counts.visit || 0) >= 10; }],
    ["insp", "🔍", "Inspector", "Make five condition checks", function (d) { return (d.counts.check || 0) >= 5; }],
    ["sweep", "🧹", "Clean sweep", "Log a clean-up", function (d) { return (d.counts.cleanup || 0) >= 1; }],
    ["story", "📖", "Storyteller", "Write three stories", function (d) { return (d.counts.story || 0) >= 3; }],
    ["loved", "🙏", "Beloved", "Be thanked ten times", function (d) { return (d.thanks || 0) >= 10; }]];
  function badgesHtml(d, all) {
    return '<ul class="ob-ad-badges">' + BADGES.filter(function (b) { return all || b[4](d); }).map(function (b) { var got = b[4](d); return '<li class="' + (got ? "got" : "") + '" title="' + esc(b[3]) + '"><span aria-hidden="true">' + b[1] + "</span><b>" + esc(b[2]) + "</b><small>" + esc(b[3]) + "</small></li>"; }).join("") + "</ul>";
  }
  function progressHtml(p) {
    var l = level(p || 0);
    if (!l.next) return '<p class="ob-ad-prog">' + levelChip(p) + " <b>" + fmt(p) + "</b> points: the highest level there is.</p>";
    var pct = Math.round(100 * (p - l.from) / (l.next[0] - l.from));
    return '<div class="ob-ad-prog">' + levelChip(p) + " <b>" + fmt(p) + "</b> points · " + fmt(l.next[0] - p) + " to " + l.next[2] + " " + esc(l.next[1]) + '<span class="ob-ad-bar"><span style="width:' + pct + '%"></span></span></div>';
  }

  // ------------------------------------------------------------------ the certificate (a PNG made in the browser)
  function certificate(o) {
    var cv = el("canvas", { width: 1600, height: 1130 }), c = cv.getContext("2d"), W = 1600, H = 1130;
    c.fillStyle = "#FBF6EA"; c.fillRect(0, 0, W, H);
    c.strokeStyle = "#1F2A36"; c.lineWidth = 14; c.strokeRect(40, 40, W - 80, H - 80);
    c.strokeStyle = "#C9A24A"; c.lineWidth = 4; c.strokeRect(70, 70, W - 140, H - 140);
    for (var i = 0; i < 4; i++) { var x = i % 2 ? W - 110 : 110, y = i < 2 ? 110 : H - 110; c.fillStyle = "#C9A24A"; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); }
    // a bridge drawn across the top
    c.strokeStyle = "#1F2A36"; c.lineWidth = 5; c.beginPath(); c.moveTo(420, 260); c.lineTo(1180, 260); c.stroke();
    c.beginPath(); c.moveTo(420, 260); c.quadraticCurveTo(800, 120, 1180, 260); c.stroke();
    for (var k = 0; k <= 12; k++) { var px = 420 + k * 760 / 12, t = k / 12, py = (1 - t) * (1 - t) * 260 + 2 * (1 - t) * t * 120 + t * t * 260; c.beginPath(); c.moveTo(px, py); c.lineTo(px, 260); c.stroke(); }
    c.lineWidth = 3; c.strokeStyle = "#2a78d6"; for (var w = 0; w < 3; w++) { c.beginPath(); for (var q = 0; q <= 760; q += 20) c.lineTo(420 + q, 290 + w * 14 + Math.sin(q / 30 + w) * 4); c.stroke(); }
    function text(s, y, size, font, color, max) { c.fillStyle = color; c.textAlign = "center"; var z = size; do { c.font = font.replace("%", z + "px"); z -= 3; } while (c.measureText(s).width > (max || 1300) && z > 20); c.fillText(s, W / 2, y); }
    text("CERTIFICATE OF GUARDIANSHIP", 410, 64, "700 % Georgia, 'Times New Roman', serif", "#1F2A36");
    text("This certifies that", 490, 34, "italic 400 % Georgia, serif", "#52514e");
    text(o.name, 580, 84, "700 % Georgia, serif", "#8A5A12");
    text("is a " + (o.head ? "founding guardian" : "guardian") + " of", 650, 34, "italic 400 % Georgia, serif", "#52514e");
    text(o.label || "a bridge", 745, 70, "700 % Georgia, serif", "#1F2A36");
    if (o.nickname) text("known to its guardian as “" + o.nickname + "”", 805, 32, "italic 400 % Georgia, serif", "#52514e");
    if (o.pledge) text("“" + o.pledge + "”", 870, 28, "400 % Georgia, serif", "#3A444F", 1200);
    c.strokeStyle = "#1F2A36"; c.lineWidth = 2; c.beginPath(); c.moveTo(260, 980); c.lineTo(660, 980); c.moveTo(940, 980); c.lineTo(1340, 980); c.stroke();
    c.font = "400 26px Georgia, serif"; c.fillStyle = "#1F2A36"; c.textAlign = "center";
    c.fillText(day(o.t || Date.now()), 460, 965); c.fillText("Only Bridges", 1140, 965);
    c.font = "400 20px Georgia, serif"; c.fillStyle = "#6B7783"; c.fillText("Adopted on", 460, 1012); c.fillText("onlybridges.tenshisystems.com", 1140, 1012);
    // the seal
    c.fillStyle = o.head ? "#B8862E" : "#2a78d6"; c.beginPath(); for (var a = 0; a < 48; a++) { var r = a % 2 ? 78 : 92, an = a * Math.PI / 24; c.lineTo(800 + r * Math.cos(an), 985 + r * Math.sin(an)); } c.closePath(); c.fill();
    c.fillStyle = "#FBF6EA"; c.font = "700 22px Georgia, serif"; c.fillText(o.head ? "FOUNDING" : "OFFICIAL", 800, 975); c.fillText("GUARDIAN", 800, 1005);
    cv.toBlob(function (b) { var aa = el("a", { href: URL.createObjectURL(b), download: "guardian-" + String(o.label || "bridge").replace(/[^a-z0-9]+/gi, "-").toLowerCase() + ".png" }); document.body.appendChild(aa); aa.click(); aa.remove(); }, "image/png");
  }

  // ------------------------------------------------------------------ a dialog for adopting and for the logbook
  function modal(html) {
    var ov = el("div", { "class": "ob-dlg-back", role: "dialog", "aria-modal": "true" }, '<form class="ob-dlg ob-ad-dlg"><button type="button" class="ob-dlg-x" aria-label="Close">×</button>' + html + "</form>");
    document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener("keydown", key); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    ov.addEventListener("click", function (e) { if (e.target === ov || e.target.closest(".ob-dlg-x") || e.target.closest(".ob-ad-cancel")) close(); });
    var first = ov.querySelector("input:not([type=hidden]):not([type=radio]), textarea"); if (first) first.focus();
    return { el: ov, form: $("form", ov), close: close };
  }
  function adoptDialog(o, cur) {
    return new Promise(function (done) {
      var m = modal('<h2>' + (cur ? "Your pledge" : "Adopt " + esc(o.label || "this bridge")) + "</h2>" +
        (cur ? "" : '<p class="ob-small">As its guardian you keep an eye on it: visit now and then, log how it looks, tidy up, tell its stories. You\'ll get points, badges and a certificate. It\'s free, and other guardians can share it with you.</p>') +
        '<label>A name for it <small>(optional)</small><input name="nickname" maxlength="60" placeholder="e.g. Old Grey" value="' + esc(cur ? cur.nickname : "") + '"></label>' +
        '<label>Why this bridge? <small>(optional, shown on the bridge page)</small><textarea name="pledge" maxlength="280" rows="3" placeholder="I cross it every morning on the way to work…">' + esc(cur ? cur.pledge : "") + "</textarea></label>" +
        '<p class="ob-dlg-msg" role="status"></p><div class="ob-fan-row"><button type="submit" class="ob-fan-post">' + (cur ? "Save" : "🛡 Adopt it") + '</button><button type="button" class="ob-fan-cancel ob-ad-cancel">Cancel</button></div>');
      m.form.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = $(".ob-dlg-msg", m.el); msg.textContent = "Saving…";
        api("/adopt", { bridge: o.key, label: o.label || "", url: o.url || location.pathname.split("/").pop() + location.search, lat: o.lat, lon: o.lon, place: o.place || "", kind: o.kind || "", year: o.year || 0, cond: o.cond || "", nickname: m.form.nickname.value, pledge: m.form.pledge.value, on: true })
          .then(function (j) { if (!j.ok) { msg.textContent = j.error; return; } m.close(); done(j); }).catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
      });
    });
  }
  function logDialog(o, photosOnly) {
    return new Promise(function (done) {
      var kinds = photosOnly ? ["photo"] : Object.keys(KINDS);
      var m = modal("<h2>" + (photosOnly ? "Add photos of " + esc(o.label || "this bridge") : "Write in the logbook") + "</h2>" +
        (photosOnly ? '<p class="ob-small">Share photos you took of this bridge: they go in its logbook for everyone to see. +5 points.</p><input type="hidden" name="kind" value="photo">'
          : "<fieldset class=\"ob-ad-kinds\"><legend>What did you do?</legend>" + kinds.map(function (k, i) { return '<label><input type="radio" name="kind" value="' + k + '"' + (i ? "" : " checked") + '><span>' + KINDS[k][0] + " " + esc(KINDS[k][2]) + "<small>+" + KINDS[k][3] + " points</small></span></label>"; }).join("") + "</fieldset>") +
        '<fieldset class="ob-ad-status" hidden><legend>How does it look?</legend>' + Object.keys(STATUS).map(function (k) { return '<label><input type="radio" name="status" value="' + k + '"><span>' + STATUS[k][0] + " " + STATUS[k][1] + "</span></label>"; }).join("") +
        '<p class="ob-small">"Needs attention" and "Looks dangerous" also go to everyone who follows this bridge by email. If it\'s an emergency, call 911 or the road\'s owner first.</p></fieldset>' +
        '<div class="ob-ad-drop"><label class="ob-fan-post ob-ad-pic">📷 Choose photos<input type="file" accept="image/*" multiple hidden></label><span class="ob-small">Up to 6, ones you took yourself. You can also drop them here.</span><div class="ob-ad-picp"></div></div>' +
        '<label>' + (photosOnly ? "Caption <small>(optional)</small>" : "Notes") + '<textarea name="note" maxlength="1000" rows="3" placeholder="' + (photosOnly ? "Where you stood, the light, the moment…" : "What did you see?") + '"></textarea></label>' +
        '<p class="ob-dlg-msg" role="status"></p><div class="ob-fan-row"><button type="submit" class="ob-fan-post">' + (photosOnly ? "Add to the logbook" : "Add to the logbook") + '</button><button type="button" class="ob-fan-cancel ob-ad-cancel">Cancel</button></div>');
      var f = m.form, msg = $(".ob-dlg-msg", m.el), pics = [], busy = 0, strip = $(".ob-ad-picp", f);
      function paint() {
        strip.innerHTML = pics.map(function (id, i) { return '<span class="ob-ad-pt"><img src="' + WALL + "/fp/" + id + '/t.jpg" alt="Your photo ' + (i + 1) + '"><button type="button" data-rm="' + i + '" aria-label="Remove photo ' + (i + 1) + '">×</button></span>'; }).join("") +
          (busy ? '<span class="ob-ad-pt wait">Uploading ' + busy + "…</span>" : "");
      }
      function add(files) {
        if (!S() || !S().uploadPic) { msg.textContent = "Photos can't be added here."; return; }
        [].slice.call(files || []).filter(function (x) { return /^image\//.test(x.type); }).slice(0, Math.max(0, 6 - pics.length - busy)).reduce(function (chain, file) {
          busy++; paint();
          return chain.then(function () {
            return S().uploadPic(file).then(function (j) { if (!j.ok) throw new Error(j.error); pics.push(j.id); }).catch(function (er) { msg.textContent = er.message || "A photo didn't upload."; }).then(function () { busy--; paint(); });
          });
        }, Promise.resolve());
      }
      f.addEventListener("change", function (e) {
        if (e.target.name === "kind") $(".ob-ad-status", f).hidden = e.target.value !== "check";
        if (e.target.type === "file") { add(e.target.files); e.target.value = ""; }
      });
      strip.addEventListener("click", function (e) { var b = e.target.closest("[data-rm]"); if (b) { pics.splice(+b.getAttribute("data-rm"), 1); paint(); } });
      var drop = $(".ob-ad-drop", f);
      drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("over"); });
      drop.addEventListener("dragleave", function () { drop.classList.remove("over"); });
      drop.addEventListener("drop", function (e) { e.preventDefault(); drop.classList.remove("over"); add(e.dataTransfer.files); });
      f.addEventListener("submit", function (e) {
        e.preventDefault(); if (busy) { msg.textContent = "Wait for the photos to finish uploading."; return; }
        var kind = f.kind.value || (f.kind.length ? "" : "photo");
        if (kind === "photo" && !pics.length) { msg.textContent = "Choose at least one photo."; return; }
        msg.textContent = "Saving…";
        api("/adopt/log", { bridge: o.key, kind: kind, status: f.status ? f.status.value : "", note: f.note.value, pics: pics, label: o.label || "", url: o.url || location.pathname.split("/").pop() + location.search })
          .then(function (j) { if (!j.ok) { msg.textContent = j.error; return; } m.close(); done(j); }).catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
      });
    });
  }
  function toast(t) { var d = el("div", { "class": "ob-ad-toast", role: "status" }, t); document.body.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 3200); setTimeout(function () { d.remove(); }, 3800); }

  // ------------------------------------------------------------------ logbook entries
  function photos(x) {
    var ids = String(x.pics || "").split(",").map(Number).filter(Boolean); if (!ids.length && x.pic) ids = [x.pic];
    if (!ids.length) return "";
    return '<div class="ob-ad-photos n' + Math.min(ids.length, 4) + '">' + ids.map(function (id) { return '<a href="' + WALL + "/fp/" + id + '.jpg" target="_blank" rel="noopener"><img src="' + WALL + "/fp/" + id + '/t.jpg" alt="Photo of ' + esc(x.label || "the bridge") + " by " + esc(x.name) + '" loading="lazy"></a>'; }).join("") + "</div>";
  }
  function entry(x, withBridge) {
    var k = KINDS[x.kind] || ["•", x.kind], s = STATUS[x.status];
    return '<li class="ob-ad-e" data-id="' + x.id + '">' + av(x.name, false, x.av) + '<div><p class="ob-ad-eh">' + who(x.uid, x.name) + " <span>" + k[0] + " " + esc(k[1]) + "</span>" + (s ? ' <span class="ob-ad-st ob-ad-st-' + x.status + '">' + s[0] + " " + s[1] + "</span>" : "") +
      (withBridge ? ' · <a href="' + esc(x.url || "#") + '">' + esc(x.label) + "</a>" : "") + ' <small>' + ago(x.t) + "</small></p>" +
      (x.note ? '<p class="ob-ad-note">' + esc(x.note) + "</p>" : "") + photos(x) +
      '<p class="ob-ad-acts"><button type="button" class="ob-ad-thx' + (x.thanked ? " on" : "") + '"' + (x.thanked ? " disabled" : "") + ">🙏 Thanks" + (x.thanks ? " · " + x.thanks : "") + '</button><button type="button" class="ob-ad-flag">Report</button></p></div></li>';
  }
  function entryActions(box) {
    box.addEventListener("click", function (e) {
      var li = e.target.closest(".ob-ad-e"); if (!li) return;
      var id = +li.getAttribute("data-id");
      var t = e.target.closest(".ob-ad-thx");
      if (t) { t.disabled = true; api("/adopt/thanks", { id: id }).then(function (j) { if (j.ok) { t.classList.add("on"); t.textContent = "🙏 Thanks · " + j.thanks; } else { t.disabled = false; toast(j.error); } }); }
      var fl = e.target.closest(".ob-ad-flag");
      if (fl && confirm("Report this logbook entry to the moderators?")) api("/adopt/flag", { id: id }).then(function () { fl.textContent = "Reported"; fl.disabled = true; });
    });
  }

  // ------------------------------------------------------------------ the panel on a bridge page
  function panel(fan, o) {
    if (!o || !o.key || !fan || !fan.parentNode || $(".ob-adopt")) return;
    var box = el("section", { "class": "ob-adopt", id: "guardians", "aria-labelledby": "ob-ad-h" });
    fan.parentNode.insertBefore(box, fan);
    entryActions(box);
    var data = null;
    function load(after) {
      api("/adopt?b=" + encodeURIComponent(o.key)).then(function (j) { data = j; paint(); if (after) after(); }).catch(function () { box.innerHTML = ""; });
    }
    function paint() {
      var g = data.guardians, me = S() && S().me(), mine = me && g.filter(function (x) { return x.uid === me.id; })[0];
      box.innerHTML = '<div class="ob-ad-head"><h2 id="ob-ad-h">🛡 ' + (g.length ? "Guardians of this bridge" : "This bridge needs a guardian") + "</h2>" + (g.length ? '<span class="ob-fan-count">' + g.length + " guardian" + (g.length > 1 ? "s" : "") + "</span>" : "") + "</div>" +
        (g.length ? "" : '<p class="ob-ad-empty">Nobody is looking after it yet. Adopt it: visit now and then, log how it looks and tell its stories. You\'ll earn points, badges and a certificate, and be its <b>founding guardian</b> forever.</p>') +
        (g.length ? '<ul class="ob-ad-gs">' + g.map(function (x, i) {
          return "<li>" + av(x.name, false, x.av) + "<div><p>" + who(x.uid, x.name) + " " + levelChip(x.pts) + (i === 0 ? ' <span class="ob-ad-head1">Founding guardian</span>' : "") + "</p>" +
            "<small>Since " + day(x.t) + (x.nickname ? " · calls it “" + esc(x.nickname) + "”" : "") + "</small>" + (x.pledge ? '<blockquote>' + esc(x.pledge) + "</blockquote>" : "") + "</div></li>";
        }).join("") + "</ul>" : "") +
        '<div class="ob-fan-row ob-ad-btns">' + (mine ? '<button type="button" class="ob-fan-post ob-ad-log">✍ Write in the logbook</button><button type="button" class="ob-lb-unit ob-ad-cert">📜 My certificate</button><button type="button" class="ob-lb-unit ob-ad-edit">Edit my pledge</button><button type="button" class="ob-lb-unit ob-ad-leave">Let it go</button>'
          : '<button type="button" class="ob-fan-post ob-ad-go">🛡 ' + (g.length ? "Become a guardian too" : "Adopt this bridge") + "</button>") + '<button type="button" class="ob-lb-unit ob-ad-photo-btn">📷 Add photos</button>' + '<a class="ob-lb-unit" href="adopt.html">How it works</a></div>' +
        '<h3>The logbook</h3>' + (data.log.length ? '<ol class="ob-ad-log-l">' + data.log.map(function (x) { return entry(x); }).join("") + "</ol>" : '<p class="ob-small">' + (g.length ? "No entries yet. Guardians: tell everyone how it's doing. Everyone: add your photos." : "Its guardians' visits, condition checks, clean-ups and stories will appear here, and anyone can add photos.") + "</p>");
    }
    box.addEventListener("click", function (e) {
      var me = S() && S().me(), mine = me && data && data.guardians.filter(function (x) { return x.uid === me.id; })[0];
      if (e.target.closest(".ob-ad-go")) {
        if (!S()) return;
        S().needProfile().then(function () { return adoptDialog(o); }).then(function (j) {
          load(function () { toast(j.head ? "🎉 You're its founding guardian! +10 points" : "🛡 You're one of its guardians now! +10 points"); var c = $(".ob-ad-cert", box); if (c) c.classList.add("ob-ad-glow"); });
        }).catch(function () {});
      }
      if (e.target.closest(".ob-ad-edit") && mine) adoptDialog(o, mine).then(function () { load(); });
      if (e.target.closest(".ob-ad-log")) logDialog(o).then(function (j) { toast("✍ Logged. +" + j.points + " points"); load(); });
      if (e.target.closest(".ob-ad-photo-btn") && S()) S().needProfile().then(function () { return logDialog(o, true); }).then(function (j) { toast("📷 Thanks! Your photos are in the logbook. +" + j.points + " points"); load(); }).catch(function () {});
      if (e.target.closest(".ob-ad-cert") && mine) certificate({ name: me.name, label: o.label, nickname: mine.nickname, pledge: mine.pledge, t: mine.t, head: data.guardians[0].uid === me.id });
      if (e.target.closest(".ob-ad-leave") && confirm("Stop being a guardian of this bridge? Your logbook entries stay.")) api("/adopt", { bridge: o.key, on: false }).then(function () { load(); });
    });
    load(function () {
      if (location.hash === "#guardians" || location.hash === "#adopt") {
        setTimeout(function () { box.scrollIntoView({ behavior: "smooth", block: "start" }); }, 400);
        if (location.hash === "#adopt" && !(S() && S().me() && data.guardians.some(function (x) { return x.uid === S().me().id; }))) { var b = $(".ob-ad-go", box); if (b) setTimeout(function () { b.click(); }, 700); }
      }
    });
  }

  // ------------------------------------------------------------------ adopt.html
  var STNAMES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };
  function placeName(p) { return p.charAt(0) === "@" ? p.slice(1) : STNAMES[p] || p; }
  var TYPE = { 1: "slab", 2: "beam", 3: "girder", 4: "tee beam", 5: "box beam", 6: "box beam", 7: "frame", 9: "truss", 10: "truss", 11: "arch", 12: "arch", 13: "suspension", 14: "cable-stayed", 15: "lift", 16: "bascule", 17: "swing", 19: "culvert", 21: "box girder" };
  function hub(box) {
    box.innerHTML = '<div class="ob-ad-stats"></div>' +
      '<section class="ob-ad-you"></section>' +
      '<section><h2 id="find">Find a bridge that needs you</h2><p>Bridges near any U.S. place that have no guardian yet, the ones in poor condition and the oldest first.</p>' +
      '<form class="ob-lb-form ob-ad-find"><div class="ob-sk-search"><input name="q" placeholder="Your town, e.g. Burlington, VT" aria-label="A town or address"><button type="submit" class="ob-fan-post">Find bridges</button></div><button type="button" class="ob-lb-unit ob-ad-here">📍 Near me</button><span class="ob-fan-msg" role="status"></span></form>' +
      '<div class="ob-ad-map"></div><ol class="ob-ad-need"></ol></section>' +
      '<div class="ob-ad-cols"><section><h2>The guardians</h2><label class="ob-ad-pl">Show <select class="ob-ad-place"><option value="">everywhere</option></select></label><ol class="ob-ad-lead"></ol></section>' +
      '<section><h2>Newest adoptions</h2><ol class="ob-ad-recent"></ol></section></div>' +
      '<section><h2>Latest from the logbooks</h2><ol class="ob-ad-log-l ob-ad-feed"></ol></section>' +
      '<section class="ob-ad-how"><h2>How it works</h2><ol class="ob-ad-steps"><li><b>Pick a bridge.</b> Any bridge on Only Bridges: the one you cross every day, an old truss down the road, a famous one you love. Press <b>Adopt this bridge</b> on its page.</li>' +
      "<li><b>Look after it.</b> Visit now and then and write in its logbook: how it looks, a clean-up, a story, a photo.</li><li><b>Raise the alarm.</b> If it needs attention, say so: everyone who follows the bridge by email hears about it in their weekly digest.</li>" +
      '<li><b>Earn your stripes.</b> Points, levels, badges and a certificate to print and frame. Several people can guard the same bridge; the first is its founding guardian.</li></ol>' +
      '<h3>Points and levels</h3><p>10 points for each bridge you adopt, 5 for a visit or a story, 10 for a condition check, 15 for a clean-up and 2 every time someone thanks you.</p><ul class="ob-ad-levels">' +
      LEVELS.map(function (l) { return "<li>" + levelChip(l[0]) + "<small>" + fmt(l[0]) + "+ points</small></li>"; }).join("") + "</ul><h3>Badges</h3>" + badgesHtml({ adoptions: [], counts: {}, thanks: 0 }, true) +
      '<p class="ob-small">Adopting is a promise to care, not a job: Only Bridges isn\'t connected with any bridge owner, and guardians never need to go anywhere unsafe. Stay off the roadway and out of the water, and report emergencies to 911.</p></section>';
    entryActions(box);
    var board = null, map = null, L = null, needLayer = null;
    function you() {
      var me = S() && S().me(), host = $(".ob-ad-you", box);
      if (!me) { host.innerHTML = '<div class="ob-lf-card"><p class="ob-lf-k">Adopt a bridge</p><p class="ob-lf-big"><b>Every bridge deserves someone who cares.</b></p><p>Join with just a name, pick a bridge and become its guardian.</p><p><button type="button" class="ob-fan-post ob-ad-join">Join and get started</button> <a class="ob-lb-unit" href="#find">Find a bridge</a></p></div>'; return; }
      api("/adopt/mine").then(function (d) {
        if (d.error) { host.innerHTML = ""; return; }
        var due = d.adoptions.filter(function (a) { return !a.visit || Date.now() - a.visit > 30 * 86400e3; });
        host.innerHTML = '<div class="ob-lf-card"><p class="ob-lf-k">Your guardianship</p><p class="ob-lf-big"><b>' + d.adoptions.length + "</b> bridge" + (d.adoptions.length === 1 ? "" : "s") + (d.rank ? " · <b>#" + d.rank + "</b> of all guardians" : "") + "</p>" + progressHtml(d.pts) +
          (d.adoptions.length && due.length ? '<p class="ob-ad-due">⏰ ' + due.length + " of your bridges " + (due.length === 1 ? "hasn't" : "haven't") + " had a visit in a month.</p>" : "") + "</div>" +
          (d.adoptions.length ? '<ul class="ob-ad-mine">' + d.adoptions.map(function (a) {
            var st = STATUS[a.status], late = !a.visit || Date.now() - a.visit > 30 * 86400e3;
            return '<li><a href="' + esc(a.url || "#") + '#guardians"><b>' + esc(a.nickname || a.label) + "</b>" + (a.nickname ? "<small>" + esc(a.label) + "</small>" : "") + "</a><small>" + (a.head ? "Founding guardian · " : "") + "since " + day(a.t) + (a.guardians > 1 ? " · " + a.guardians + " guardians" : "") + "</small>" +
              '<p><span class="ob-ad-chip' + (late ? " late" : "") + '">👣 ' + (a.visit ? "Visited " + ago(a.visit) : "No visit yet") + "</span>" + (st ? '<span class="ob-ad-st ob-ad-st-' + a.status + '">' + st[0] + " " + st[1] + "</span>" : "") +
              '<button type="button" class="ob-lb-unit ob-ad-c" data-b="' + esc(a.bridge) + '">📜 Certificate</button></p></li>';
          }).join("") + "</ul>" : '<p class="ob-fan-empty"><b>You haven\'t adopted a bridge yet.</b> Find one below, or press <b>Adopt this bridge</b> on any bridge page.</p>') +
          "<h3>Your badges</h3>" + badgesHtml(d, true);
        host._d = d;
      });
    }
    box.addEventListener("click", function (e) {
      if (e.target.closest(".ob-ad-join") && S()) S().needProfile().then(you).catch(function () {});
      var c = e.target.closest(".ob-ad-c"), d = $(".ob-ad-you", box)._d;
      if (c && d) { var a = d.adoptions.filter(function (x) { return x.bridge === c.getAttribute("data-b"); })[0]; if (a) certificate({ name: S().me().name, label: a.label, nickname: a.nickname, pledge: a.pledge, t: a.t, head: !!a.head }); }
      if (e.target.closest(".ob-ad-here")) {
        var msg = $(".ob-ad-find .ob-fan-msg", box); msg.textContent = "Finding you…";
        navigator.geolocation.getCurrentPosition(function (p) { msg.textContent = ""; near(p.coords.latitude, p.coords.longitude, "you"); }, function () { msg.textContent = "Your location isn't available. Type a town instead."; }, { timeout: 10000 });
      }
    });
    function paintBoard(place) {
      api("/adopt/board" + (place ? "?place=" + encodeURIComponent(place) : "")).then(function (j) {
        board = j;
        var s = j.stats || {};
        $(".ob-ad-stats", box).innerHTML = [[s.guardians, "guardians"], [s.bridges, "bridges adopted"], [s.places, "states and countries"], [s.logs, "logbook entries"]].map(function (x) { return "<div><b>" + fmt(x[0]) + "</b><small>" + x[1] + "</small></div>"; }).join("");
        var sel = $(".ob-ad-place", box);
        if (sel.options.length === 1) j.places.forEach(function (p) { sel.appendChild(el("option", { value: p.place }, esc(placeName(p.place)) + " (" + p.n + ")")); });
        $(".ob-ad-lead", box).innerHTML = j.leaders.length ? j.leaders.map(function (x, i) { return '<li><span class="ob-ad-rank">' + (i + 1) + "</span>" + av(x.name, false, x.av) + "<div>" + who(x.id, x.name) + " " + levelChip(x.pts) + "<small>" + fmt(x.pts) + " points · " + x.n + " bridge" + (x.n > 1 ? "s" : "") + "</small></div></li>"; }).join("") : '<li class="ob-small">No guardians here yet. Be the first!</li>';
        $(".ob-ad-recent", box).innerHTML = j.recent.length ? j.recent.map(function (x) { return "<li>" + av(x.name, false, x.av) + "<div>" + who(x.uid, x.name) + ' adopted <a href="' + esc(x.url || "#") + '#guardians">' + esc(x.label) + "</a>" + (x.nickname ? " (“" + esc(x.nickname) + "”)" : "") + "<small>" + [x.kind, x.year, x.place ? placeName(x.place) : "", ago(x.t)].filter(Boolean).map(esc).join(" · ") + "</small></div></li>"; }).join("") : '<li class="ob-small">No adoptions yet.</li>';
        if (!place) $(".ob-ad-feed", box).innerHTML = j.log.length ? j.log.map(function (x) { return entry(x, true); }).join("") : '<li class="ob-small">The logbooks are empty so far.</li>';
        drawMap();
      });
    }
    $(".ob-ad-place", box).addEventListener("change", function (e) { paintBoard(e.target.value); });
    function drawMap() {
      leaflet(function (LL) {
        L = LL;
        if (!map) { map = L.map($(".ob-ad-map", box), { scrollWheelZoom: false }).setView([39.5, -98], 4); osm(L, map); }
        if (map._adopted) map.removeLayer(map._adopted);
        map._adopted = L.layerGroup((board ? board.adopted : []).map(function (a) { return L.circleMarker([a.lat, a.lon], { radius: 7, color: "#fff", weight: 2, fillColor: "#6250d6", fillOpacity: 1 }).bindTooltip("🛡 " + a.label).on("click", function () { location.href = (a.url || "#") + "#guardians"; }); })).addTo(map);
      });
    }
    function near(lat, lon, label) {
      var msg = $(".ob-ad-find .ob-fan-msg", box), R = 15, dl = R / 111.2, dn = R / (111.2 * Math.cos(lat * Math.PI / 180)), keys = [];
      msg.textContent = "Looking for bridges…";
      for (var a = Math.floor(lat - dl); a <= Math.floor(lat + dl); a++) for (var b = Math.floor(lon - dn); b <= Math.floor(lon + dn); b++) keys.push(a + "_" + b);
      getJSON("nbi/t/index.json").then(function (ix) {
        return Promise.all(keys.filter(function (k) { return ix[k]; }).map(function (k) { return getJSON("nbi/t/" + k + ".json").catch(function () { return { rows: [] }; }); }));
      }).then(function (ts) {
        var taken = {}; (board ? board.adopted : []).forEach(function (x) { taken[x.bridge] = 1; });
        var rows = [];
        ts.forEach(function (t) { t.rows.forEach(function (x) { var d = Math.hypot((x[2] - lat) * 111.2, (x[3] - lon) * 111.2 * Math.cos(lat * Math.PI / 180)); if (d <= R && !taken["nbi:" + x[0] + "-" + x[1]]) rows.push(x.concat([d])); }); });
        var rank = { P: 0, F: 1, G: 2 };
        rows.sort(function (a, b) { return ((rank[a[6]] != null ? rank[a[6]] : 3) - (rank[b[6]] != null ? rank[b[6]] : 3)) || ((a[4] || 3000) - (b[4] || 3000)); });
        rows = rows.slice(0, 30);
        msg.textContent = rows.length ? "" : "No U.S. highway bridges without a guardian near " + label + ". Try another place.";
        var nm = function (x) { return (x[8] || "Bridge") + (x[9] ? " over " + x[9] : ""); }, link = function (x) { return "bridge.html?id=" + encodeURIComponent(x[0] + "-" + x[1]); };
        $(".ob-ad-need", box).innerHTML = rows.map(function (x) {
          return '<li><div><a href="' + link(x) + '#guardians"><b>' + esc(nm(x)) + "</b></a><small>" + [x[4] ? "built " + x[4] : "", TYPE[x[5]] || "", x[10] ? (/county|parish|borough/i.test(x[10]) ? x[10] : x[10] + " County") : "", x[11].toFixed(1) + " km away"].filter(Boolean).map(esc).join(" · ") + "</small></div>" +
            '<span class="ob-grade ob-grade-' + (x[6] || "x") + '"><b>' + ({ G: "Good", F: "Fair", P: "Poor" }[x[6]] || "Not rated") + '</b></span><a class="ob-fan-post ob-ad-adopt" href="' + link(x) + '#adopt">🛡 Adopt</a></li>';
        }).join("");
        leaflet(function () {
          if (needLayer) map.removeLayer(needLayer);
          var col = { G: "#0ca30c", F: "#fab219", P: "#d03b3b" };
          needLayer = L.layerGroup(rows.map(function (x) { return L.circleMarker([x[2], x[3]], { radius: 6, color: "#fff", weight: 1, fillColor: col[x[6]] || "#898781", fillOpacity: .95 }).bindTooltip(nm(x) + " · needs a guardian").on("click", function () { location.href = link(x) + "#adopt"; }); })).addTo(map);
          if (rows.length) map.fitBounds(rows.map(function (x) { return [x[2], x[3]]; }).concat([[lat, lon]]), { padding: [24, 24], maxZoom: 14 });
        });
      }).catch(function () { msg.textContent = "Something went wrong. Try again."; });
    }
    $(".ob-ad-find", box).addEventListener("submit", function (e) {
      e.preventDefault(); var q = e.target.q.value.trim(), msg = $(".ob-fan-msg", e.target); if (!q) return;
      msg.textContent = "Finding it…";
      fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "en" } }).then(function (r) { return r.json(); })
        .then(function (j) { if (!j.length) { msg.textContent = "Couldn't find “" + q + "”."; return; } near(+j[0].lat, +j[0].lon, j[0].display_name.split(",")[0]); }).catch(function () { msg.textContent = "The place search isn't answering. Try again."; });
    });
    you(); paintBoard("");
  }

  // ------------------------------------------------------------------ profiles: the guardian section
  function profile(pbox) {
    var tries = 0;
    (function wait() {
      var head = $(".ob-prof-head", pbox);
      if (!head) { if (++tries < 40) setTimeout(wait, 250); return; }
      if ($(".ob-ad-prof", pbox)) return;
      var id = parseInt(new URLSearchParams(location.search).get("u"), 10) || (S() && S().me() && S().me().id); if (!id) return;
      api("/adopt/user?id=" + id).then(function (d) {
        if (!d.adoptions || !d.adoptions.length || $(".ob-ad-prof", pbox)) return;
        var sec = el("section", { "class": "ob-ad-prof" }, '<h2>🛡 Guardian of ' + d.adoptions.length + " bridge" + (d.adoptions.length > 1 ? "s" : "") + "</h2>" + progressHtml(d.pts) +
          '<ul class="ob-ad-mine">' + d.adoptions.map(function (a) { return '<li><a href="' + esc(a.url || "#") + '#guardians"><b>' + esc(a.nickname || a.label) + "</b>" + (a.nickname ? "<small>" + esc(a.label) + "</small>" : "") + "</a><small>" + (a.head ? "Founding guardian · " : "") + "since " + day(a.t) + "</small></li>"; }).join("") + "</ul>" + badgesHtml(d, false));
        head.parentNode.insertBefore(sec, head.nextSibling);
      });
    })();
  }

  window.OBA = { panel: panel, certificate: certificate };
  document.querySelectorAll(".ob-adopt-hub").forEach(hub);
  document.querySelectorAll(".ob-profile").forEach(profile);
})();
