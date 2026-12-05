/* ===================== ONLY BRIDGES · the community (appended to the template's site.js after bridges.js) =====================
   Profiles (a name and a secret key this browser keeps; no password or email), the forum (forum.html, .ob-forum), profile
   pages (profile.html?u=<id>, .ob-profile), the bridge passport (passport.html, .ob-passport, and the "I've crossed it"
   button on every bridge's photo gallery), Bridge of the day on the homepage, and then-and-now (a Library of Congress survey
   photograph beside the newest visitor photo). Server: tools/wall-worker (users, threads, posts, crossings in social.sql). */
(function () {
  "use strict";
  var WALL = "https://onlybridges-wall.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function ago(t) { var s = (Date.now() - t) / 1000; return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + " min ago" : s < 129600 ? Math.round(s / 3600) + " h ago" : s < 5184000 ? Math.round(s / 86400) + " days ago" : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  // forum text: plain text with paragraphs, line breaks and bare links made clickable
  function rich(t, mine) {
    return String(t || "").split(/\n{2,}/).map(function (p) {
      if (/^> /.test(p)) return '<blockquote class="ob-pquote">' + esc(p.replace(/^> ?/gm, "")).replace(/^@([^:\n]{1,40}):/, "<b>$1</b>").replace(/\n/g, "<br>") + "</blockquote>";
      return "<p>" + esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" rel="nofollow ugc noopener" target="_blank">$1</a>')
        .replace(/\[img:(\d{1,9})\]/g, function (_, id) {
          return '<span class="ob-fimg"><a href="' + WALL + "/fp/" + id + '.jpg" target="_blank" rel="noopener"><img src="' + WALL + "/fp/" + id + '.jpg" alt="Picture shared in the forum" loading="lazy"></a>' +
            (mine ? '<button type="button" class="ob-fimg-av" data-av="' + id + '">Use as my profile photo</button>' : "") + "</span>";
        }) + "</p>";
    }).join("").replace(/<p>(<br>)*<\/p>/g, "");
  }
  // a post's text in a list: pictures become a camera
  function plain(t) { return String(t || "").replace(/\[img:\d{1,9}\]/g, "📷").replace(/\s+/g, " ").trim(); }
  // pictures for posts: resized in the browser (1600 px, thumbnail 480 px), uploaded, and written into the text as [img:<id>]
  function shrink(file, max, q) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
        var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(u); ok({ data: c.toDataURL("image/jpeg", q), w: w, h: h });
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error("That file isn't a picture this browser can open.")); };
      im.src = u;
    });
  }
  function uploadPic(file) {
    return Promise.all([shrink(file, 1600, .85), shrink(file, 480, .8)]).then(function (a) {
      return api("/forum/pic", { img: a[0].data, thumb: a[1].data, w: a[0].w, h: a[0].h });
    });
  }
  // the "Add pictures" button under a post's text box
  function picButton(ta, row) {
    var inp = el("input", { type: "file", accept: "image/*", multiple: "", hidden: "" });
    var bt = el("button", { type: "button", "class": "ob-fan-cancel ob-pic-add" }, "📷 Add pictures");
    var strip = el("div", { "class": "ob-pic-strip" });
    row.insertBefore(bt, row.children[1] || null); row.parentNode.insertBefore(strip, row); row.appendChild(inp);
    bt.addEventListener("click", function () { needProfile().then(function () { inp.click(); }).catch(function () {}); });
    inp.addEventListener("change", function () {
      var files = [].slice.call(inp.files || [], 0, 6); inp.value = "";
      files.reduce(function (chain, f) {
        return chain.then(function () {
          var tile = el("span", { "class": "ob-pic-tile ob-pic-wait" }, "Uploading…"); strip.appendChild(tile);
          return uploadPic(f).then(function (j) {
            if (!j.ok) { tile.textContent = j.error || "That didn't work."; tile.classList.add("ob-pic-err"); return; }
            tile.className = "ob-pic-tile"; tile.innerHTML = '<img src="' + WALL + "/fp/" + j.id + '/t.jpg" alt="">';
            var tag = "[img:" + j.id + "]", at = ta.selectionStart != null ? ta.selectionStart : ta.value.length, before = ta.value.slice(0, at), after = ta.value.slice(at);
            ta.value = before + (before && !/\n$/.test(before) ? "\n" : "") + tag + "\n" + after;
            ta.removeAttribute("required");
          }).catch(function (e) { tile.textContent = e.message || "That didn't work."; tile.classList.add("ob-pic-err"); });
        });
      }, Promise.resolve());
    });
  }

  // ------------------------------------------------------------------ who you are
  var ME = null; try { ME = JSON.parse(localStorage.getItem("ob-me") || "null"); } catch (e) {}
  function save(m) { ME = m; try { if (m) localStorage.setItem("ob-me", JSON.stringify(m)); else localStorage.removeItem("ob-me"); } catch (e) {} paintChip(); }
  function api(path, body) {
    var h = { "Content-Type": "application/json" }; if (ME) h["X-User-Key"] = ME.key;
    return fetch(WALL + path, body ? { method: "POST", headers: h, body: JSON.stringify(body) } : { headers: ME ? { "X-User-Key": ME.key } : {} })
      .then(function (r) { return r.json(); });
  }
  function avatar(name, big, av) {
    if (av > 0) return '<img class="ob-fan-av ob-av-img' + (big ? " ob-av-big" : "") + '" src="' + WALL + "/fp/" + av + '/t.jpg" alt="" loading="lazy">';
    var n = String(name || "Visitor").trim() || "Visitor", hue = 0; for (var i = 0; i < n.length; i++) hue = (hue * 31 + n.charCodeAt(i)) % 360;
    return '<span class="ob-fan-av' + (big ? " ob-av-big" : "") + '" style="background:hsl(' + hue + ',55%,42%)" aria-hidden="true">' + esc(n.charAt(0).toUpperCase()) + "</span>";
  }
  function who(uid, name) { return uid ? '<a class="ob-who" href="profile.html?u=' + uid + '">' + esc(name || "Traveller") + "</a>" : "<b>" + esc(name || "Visitor") + "</b>"; }

  // the profile dialog: make one, edit yours, or sign in on this device with your recovery code
  function dialog(mode) {
    return new Promise(function (resolve) {
      var ov = el("div", { "class": "ob-dlg-back", role: "dialog", "aria-modal": "true", "aria-labelledby": "ob-dlg-h" }), last = document.activeElement;
      function close(v) { ov.remove(); document.removeEventListener("keydown", key); if (last && last.focus) last.focus(); resolve(v || ME); }
      function key(e) { if (e.key === "Escape") close(); }
      document.addEventListener("keydown", key);
      function form() {
        var edit = !!ME;
        ov.innerHTML = '<form class="ob-dlg"><button type="button" class="ob-dlg-x" aria-label="Close">×</button><h2 id="ob-dlg-h">' + (edit ? "Your profile" : "Join Only Bridges") + "</h2>" +
          (edit ? "" : '<p class="ob-small">Just a name: no password, no email. This browser remembers you, and you get a recovery code to sign in anywhere else.</p>') +
          '<label>Your name<input name="name" maxlength="30" required value="' + esc(ME ? ME.name : "") + '"></label>' +
          '<label>Home town <small>(optional)</small><input name="home" maxlength="60" value="' + esc(ME && ME.home || "") + '"></label>' +
          '<label>About you <small>(optional)</small><textarea name="bio" maxlength="300" rows="3">' + esc(ME && ME.bio || "") + "</textarea></label>" +
          (edit ? '<fieldset class="ob-avpick" data-av="' + (ME.av || 0) + '"><legend>Profile photo</legend><p class="ob-small">Pick one of the pictures you\'ve posted in the forum, or upload a new one.</p><div class="ob-avpick-grid"><span class="ob-small">Loading…</span></div></fieldset>' : "") +
          '<p class="ob-dlg-msg" role="status"></p><div class="ob-fan-row"><button type="submit" class="ob-fan-post">' + (edit ? "Save" : "Join") + "</button>" +
          (edit ? '<button type="button" class="ob-fan-cancel ob-dlg-code">Show my recovery code</button><button type="button" class="ob-fan-cancel ob-dlg-out">Sign out</button>' : '<button type="button" class="ob-fan-cancel ob-dlg-in">I have a recovery code</button>') + "</div></form>";
        $("input", ov).focus();
        if (edit) avPicker($(".ob-avpick", ov));
      }
      function avPicker(fs) {
        var grid = $(".ob-avpick-grid", fs);
        function paint(pics) {
          var cur = +fs.getAttribute("data-av") || 0;
          grid.innerHTML = '<button type="button" class="ob-avpick-o' + (cur ? "" : " on") + '" data-av="0" aria-pressed="' + !cur + '">' + avatar(ME.name) + "<small>Letter</small></button>" +
            pics.map(function (p) { return '<button type="button" class="ob-avpick-o' + (p.id === cur ? " on" : "") + '" data-av="' + p.id + '" aria-pressed="' + (p.id === cur) + '"><img src="' + WALL + "/fp/" + p.id + '/t.jpg" alt="Your picture"></button>'; }).join("") +
            '<label class="ob-avpick-o ob-avpick-up"><input type="file" accept="image/*" hidden><span>＋</span><small>Upload</small></label>';
        }
        api("/forum/pics").then(function (j) { paint(j.pics || []); fs._pics = j.pics || []; }).catch(function () { paint([]); fs._pics = []; });
        grid.addEventListener("click", function (e) {
          var o = e.target.closest("button.ob-avpick-o"); if (!o) return;
          fs.setAttribute("data-av", o.getAttribute("data-av")); paint(fs._pics || []);
        });
        grid.addEventListener("change", function (e) {
          var f = e.target.files && e.target.files[0]; if (!f) return;
          grid.insertAdjacentHTML("beforeend", '<span class="ob-small ob-avpick-wait">Uploading…</span>');
          uploadPic(f).then(function (j) {
            if (!j.ok) throw new Error(j.error);
            fs._pics = [{ id: j.id }].concat(fs._pics || []); fs.setAttribute("data-av", j.id); paint(fs._pics);
          }).catch(function (er) { var w = $(".ob-avpick-wait", grid); if (w) w.textContent = er.message || "That didn't work."; });
        });
      }
      function shown(code) {
        ov.innerHTML = '<div class="ob-dlg"><button type="button" class="ob-dlg-x" aria-label="Close">×</button><h2 id="ob-dlg-h">Keep your recovery code</h2>' +
          '<p>It is the only way to sign in to this profile on another phone or computer, or after clearing this browser. Copy it somewhere safe.</p>' +
          '<p class="ob-code"><code>' + esc(code) + '</code></p><div class="ob-fan-row"><button type="button" class="ob-fan-post ob-dlg-copy">Copy</button><button type="button" class="ob-fan-cancel ob-dlg-done">Done</button></div></div>';
      }
      ov.addEventListener("click", function (e) {
        var t = e.target;
        if (t === ov || t.closest(".ob-dlg-x") || t.closest(".ob-dlg-done")) return close();
        if (t.closest(".ob-dlg-copy") && navigator.clipboard) { navigator.clipboard.writeText(ME.key).then(function () { t.textContent = "✓ Copied"; }); return; }
        if (t.closest(".ob-dlg-code")) return shown(ME.key);
        if (t.closest(".ob-dlg-out") && confirm("Sign out on this device? Without your recovery code you can't get this profile back.")) { save(null); return close(null); }
        if (t.closest(".ob-dlg-in")) {
          ov.innerHTML = '<form class="ob-dlg ob-dlg-signin"><button type="button" class="ob-dlg-x" aria-label="Close">×</button><h2 id="ob-dlg-h">Sign in with your recovery code</h2>' +
            '<label>Recovery code<input name="code" required autocomplete="off" spellcheck="false"></label><p class="ob-dlg-msg" role="status"></p><div class="ob-fan-row"><button type="submit" class="ob-fan-post">Sign in</button></div></form>';
          $("input", ov).focus();
        }
      });
      ov.addEventListener("submit", function (e) {
        e.preventDefault(); var f = e.target, msg = $(".ob-dlg-msg", f);
        if (f.classList.contains("ob-dlg-signin")) {
          var code = f.code.value.trim();
          fetch(WALL + "/me", { headers: { "X-User-Key": code } }).then(function (r) { return r.json(); }).then(function (j) {
            if (j.error) { msg.textContent = j.error; return; }
            save({ id: j.id, key: code, name: j.name, bio: j.bio, home: j.home, av: j.av || 0 }); close();
          }).catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
          return;
        }
        var b = { name: f.name.value.trim(), home: f.home.value.trim(), bio: f.bio.value.trim() }, pick = $(".ob-avpick", f);
        if (pick) b.avatar = +pick.getAttribute("data-av") || 0;
        api("/me", b).then(function (j) {
          if (!j.ok) { msg.textContent = j.error || "That didn't work."; return; }
          var fresh = !ME;
          save({ id: j.id, key: j.key || ME.key, name: b.name, home: b.home, bio: b.bio, av: j.av != null ? j.av : (ME && ME.av) || 0 });
          if (fresh) shown(ME.key); else close();
        }).catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
      });
      document.body.appendChild(ov);
      if (mode === "signin") $(".ob-dlg-in", ov) ? null : null;
      form();
    });
  }
  function needProfile() { return ME ? Promise.resolve(ME) : dialog().then(function (m) { if (!m) throw new Error("no profile"); return m; }); }

  // the header: your name, or Join
  function paintChip() {
    var tools = $(".obh-tools"); if (!tools) return;
    var chip = $(".obh-me", tools);
    if (!chip) { chip = el("a", { "class": "obh-me" }); tools.appendChild(chip); }
    if (ME) { chip.href = "profile.html?u=" + ME.id; chip.innerHTML = avatar(ME.name, false, ME.av) + '<span class="obh-me-n">' + esc(ME.name) + "</span>"; chip.setAttribute("aria-label", "Your profile"); }
    else { chip.href = "#join"; chip.innerHTML = '<span class="obh-me-n">Join</span>'; chip.setAttribute("aria-label", "Join Only Bridges"); }
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest('.obh-me[href="#join"], a[href="#join"], .ob-join-btn'); if (!a) return;
    e.preventDefault(); dialog();
  });
  setTimeout(paintChip, 0);

  // ------------------------------------------------------------------ the bridge passport and its badges
  var BADGES = [
    ["first", "🌉", "First crossing", "Cross your first bridge", function (c) { return c.length >= 1; }],
    ["ten", "🎒", "Day tripper", "10 bridges", function (c) { return c.length >= 10; }],
    ["fifty", "🧭", "Road warrior", "50 bridges", function (c) { return c.length >= 50; }],
    ["hundred", "🏆", "Pontist", "100 bridges", function (c) { return c.length >= 100; }],
    ["covered", "🏚️", "Kissing bridges", "5 covered bridges", function (c) { return kinds(c, /covered/i) >= 5; }],
    ["truss", "🔩", "Truss me", "10 truss bridges", function (c) { return kinds(c, /truss/i) >= 10; }],
    ["arch", "🌈", "Arch enemy", "10 arch bridges", function (c) { return kinds(c, /arch/i) >= 10; }],
    ["susp", "🪢", "Hanging around", "3 suspension bridges", function (c) { return kinds(c, /suspension/i) >= 3; }],
    ["cable", "📐", "Stay with me", "3 cable-stayed bridges", function (c) { return kinds(c, /cable/i) >= 3; }],
    ["move", "↕️", "It moves", "3 movable bridges", function (c) { return kinds(c, /movable|bascule|lift|swing/i) >= 3; }],
    ["old", "🏛️", "Antiquarian", "A bridge built before 1900", function (c) { return c.some(function (x) { return x.year && x.year < 1900; }); }],
    ["ancient", "🗿", "Time traveller", "A bridge built before 1800", function (c) { return c.some(function (x) { return x.year && x.year < 1800; }); }],
    ["states5", "🗺️", "State hopper", "Bridges in 5 states", function (c) { return places(c, false) >= 5; }],
    ["states50", "🇺🇸", "Coast to coast", "Bridges in 50 states", function (c) { return places(c, false) >= 50; }],
    ["world", "✈️", "Globetrotter", "Bridges in 3 countries", function (c) { return places(c, true) + (places(c, false) ? 1 : 0) >= 3; }],
    ["world10", "🌍", "Citizen of the world", "Bridges in 10 countries", function (c) { return places(c, true) + (places(c, false) ? 1 : 0) >= 10; }]
  ];
  function kinds(c, re) { return c.filter(function (x) { return re.test(x.kind || ""); }).length; }
  function places(c, abroad) { var s = {}; c.forEach(function (x) { var p = x.place || ""; if (abroad ? p.charAt(0) === "@" : /^[A-Z]{2}$/.test(p)) s[p] = 1; }); return Object.keys(s).length; }
  function passportHtml(c, own) {
    var got = BADGES.filter(function (b) { return b[4](c); });
    return '<div class="ob-pass-stats"><div><b>' + fmt(c.length) + "</b><span>bridges crossed</span></div><div><b>" + places(c, false) + "</b><span>U.S. states</span></div><div><b>" +
      (places(c, true) + (places(c, false) ? 1 : 0)) + "</b><span>countries</span></div><div><b>" + got.length + " / " + BADGES.length + "</b><span>badges</span></div></div>" +
      '<ul class="ob-badges">' + BADGES.map(function (b) { var on = got.indexOf(b) >= 0; return '<li class="' + (on ? "on" : "") + '" title="' + esc(b[3]) + '"><span class="ob-badge-i" aria-hidden="true">' + b[1] + "</span><b>" + esc(b[2]) + "</b><small>" + esc(b[3]) + "</small>" + (on ? '<span class="ob-sr"> (earned)</span>' : "") + "</li>"; }).join("") + "</ul>" +
      (c.length ? '<div class="ob-pass-map" role="region" aria-label="Map of the bridges crossed"></div><ol class="ob-pass-list">' + c.map(function (x) {
        return "<li><a href=\"" + esc(x.url || "#") + '">' + esc(x.label || x.bridge) + "</a><small>" + esc([x.year || "", x.kind || ""].filter(Boolean).join(" · ")) + " · crossed " + ago(x.t) + "</small></li>"; }).join("") + "</ol>"
        : '<p class="ob-fan-empty">' + (own ? "<b>Your passport is empty.</b> Open any bridge you've crossed and press “I've crossed this bridge”." : "<b>No bridges yet.</b>") + "</p>");
  }
  function passportMap(host, c) {
    var m = $(".ob-pass-map", host); if (!m || !window.OBX) return;
    var pts = c.filter(function (x) { return x.lat != null && x.lon != null; }); if (!pts.length) { m.remove(); return; }
    var go = function (L) {
      var map = L.map(m, { scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      pts.forEach(function (x) { L.circleMarker([x.lat, x.lon], { radius: 7, color: "#fff", weight: 2, fillColor: "#E07B39", fillOpacity: 1 }).bindTooltip(x.label || "").on("click", function () { if (x.url) location.href = x.url; }).addTo(map); });
      map.fitBounds(pts.map(function (x) { return [x.lat, x.lon]; }), { padding: [30, 30], maxZoom: 12 });
    };
    if (window.L && window.L.map) go(window.L);
    else {
      var base = [].filter.call(document.scripts, function (s) { return /site\.js(\?|$)/.test(s.src); })[0], root = base ? base.src.replace(/site\.js(\?.*)?$/, "") : "";
      var c1 = el("link", { rel: "stylesheet", href: root + "vendor/leaflet.css" }); document.head.appendChild(c1);
      var s = el("script", { src: root + "vendor/leaflet.js" }); s.onload = function () { go(window.L); }; document.head.appendChild(s);
    }
  }
  // the button on every bridge's gallery
  function crossButton(host, o) {
    if (!host || !o.key) return;
    var b = el("button", { type: "button", "class": "ob-cross", "aria-pressed": "false" }, "✓ I've crossed this bridge");
    host.appendChild(b);
    var cnt = el("span", { "class": "ob-cross-n" }); host.appendChild(cnt);
    function paint(j) { b.classList.toggle("on", !!j.mine); b.setAttribute("aria-pressed", !!j.mine); b.textContent = j.mine ? "✓ In your passport" : "✓ I've crossed this bridge"; cnt.textContent = j.n ? fmt(j.n) + " traveller" + (j.n > 1 ? "s" : "") + " crossed it" : ""; }
    api("/cross?bridge=" + encodeURIComponent(o.key)).then(paint).catch(function () {});
    b.addEventListener("click", function () {
      needProfile().then(function () {
        var on = b.getAttribute("aria-pressed") !== "true";
        return api("/cross", { bridge: o.key, label: o.label || "", url: o.url || "", lat: o.lat, lon: o.lon, kind: o.kind || "", year: o.year || 0, place: o.place || "", on: on }).then(function (j) { if (j.ok) paint(j); else alert(j.error); });
      }).catch(function () {});
    });
  }

  // ------------------------------------------------------------------ then and now: a survey photograph beside the newest visitor photo
  function thenNow(host, o, photos) {
    if (!host || !photos.length || !window.OBX || !window.OBX.blueprints) return;
    window.OBX.blueprints().then(function (D) {
      var b = (D.rows || []).filter(function (r) { return r[6] && (r[11] === o.key || "nbi:" + r[10] === o.key); })[0]; if (!b) return;
      var old = b[6].replace(/_150px\.jpg$/, "v.jpg"), now = WALL + "/p/" + photos[0].id + ".jpg";
      var box = el("figure", { "class": "ob-tn" }, '<div class="ob-tn-frame"><img class="ob-tn-now" src="' + esc(now) + '" alt="Today: a visitor photo"><div class="ob-tn-then"><img src="' + esc(old) + '" alt="Then: Historic American Engineering Record photograph"></div>' +
        '<span class="ob-tn-l">Then</span><span class="ob-tn-r">Now</span><input type="range" min="0" max="100" value="50" aria-label="Slide between then and now"></div>' +
        '<figcaption><b>Then and now.</b> Left: ' + esc(b[2]) + ', Historic American Engineering Record, Library of Congress (public domain). Right: a visitor photo. Drag to compare.</figcaption>');
      host.parentNode.insertBefore(box, host.nextSibling);
      var r = $("input", box), t = $(".ob-tn-then", box);
      function set() { t.style.setProperty("--p", r.value + "%"); } r.addEventListener("input", set); set();
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ the forum (forum.html, .ob-forum)
  var CATS = [["general", "General", "Anything about bridges."], ["spotting", "Bridge spotting", "Bridges you found, visited or want to find."],
    ["engineering", "Engineering", "How they stand up, and why some don't."], ["history", "History", "Old bridges, lost bridges, and the people who built them."],
    ["photography", "Photography", "Shooting bridges: spots, light, lenses."], ["trips", "Road trips", "Routes, covered-bridge loops and bridge holidays."],
    ["condition", "Condition and safety", "Ratings, repairs, closures and replacements."], ["feedback", "Site feedback", "Ideas and bugs for Only Bridges."]];
  var CAT = {}; CATS.forEach(function (c) { CAT[c[0]] = c; });
  function initForum(box) {
    var q = new URLSearchParams(location.search), tid = parseInt(q.get("t"), 10), cat = q.get("cat") || "";
    box.innerHTML = '<div class="ob-forum-cols"><div class="ob-forum-main"><p class="ob-small">Loading the forum…</p></div><aside class="ob-forum-side"></aside></div>';
    var main = $(".ob-forum-main", box), side = $(".ob-forum-side", box);
    leaders(side);
    if (tid) { if (box.parentElement) box.parentElement.classList.add("ob-forum-in-thread"); window.scrollTo(0, 0); return thread(main, tid); }
    var page = Math.max(0, parseInt(q.get("page"), 10) || 0);
    api("/forum?cat=" + encodeURIComponent(cat) + "&page=" + page).then(function (j) {
      var counts = {}; (j.cats || []).forEach(function (c) { counts[c.cat] = c; });
      var head = cat && CAT[cat] ? '<p class="ob-back"><a href="forum.html">← All topics</a></p><h2>' + esc(CAT[cat][1]) + "</h2><p>" + esc(CAT[cat][2]) + "</p>"
        : '<ul class="ob-cats">' + CATS.map(function (c) { var n = counts[c[0]] || {}; return '<li><a href="forum.html?cat=' + c[0] + '"><b>' + esc(c[1]) + "</b><span>" + esc(c[2]) + "</span><small>" + fmt(n.n) + " threads · " + fmt((n.n || 0) + (n.r || 0)) + " posts" + (n.last ? " · last " + ago(n.last) : "") + "</small></a></li>"; }).join("") + "</ul>";
      main.innerHTML = head + '<div class="ob-forum-bar"><h2>' + (cat ? "Threads" : "Latest threads") + '</h2><button type="button" class="ob-fan-post ob-newt">+ New thread</button></div><div class="ob-newt-box"></div>' +
        (j.threads.length ? '<ol class="ob-threads">' + j.threads.map(function (t) {
          return '<li>' + avatar(t.name, false, t.av) + '<div><a class="ob-tt" href="forum.html?t=' + t.id + '">' + esc(t.title) + '</a><p>' + esc(plain(t.body)) + "</p><small>" + who(t.uid, t.name) + " · " + '<a href="forum.html?cat=' + esc(t.cat) + '">' + esc((CAT[t.cat] || ["", "General"])[1]) + "</a>" +
            (t.label ? ' · on <a href="' + esc(t.url || "#") + '">' + esc(t.label) + "</a>" : "") + " · " + ago(t.t) + '</small></div><div class="ob-tn-n"><b>' + fmt(t.replies) + "</b><span>replies</span><b>" + fmt(t.views) + "</b><span>views</span></div></li>";
        }).join("") + "</ol>" : '<p class="ob-fan-empty"><b>No threads yet.</b> Start the first one.</p>') +
        '<p class="ob-pager">' + (page ? '<a href="forum.html?' + (cat ? "cat=" + cat + "&" : "") + "page=" + (page - 1) + '">← Newer</a> ' : "") + (j.more ? '<a href="forum.html?' + (cat ? "cat=" + cat + "&" : "") + "page=" + (page + 1) + '">Older →</a>' : "") + "</p>";
      $(".ob-newt", main).addEventListener("click", function () { newThread($(".ob-newt-box", main), { cat: cat }); });
      if (q.get("new") === "1") newThread($(".ob-newt-box", main), { cat: cat, bridge: q.get("bridge"), label: q.get("label"), url: q.get("url") });
    }).catch(function () { main.innerHTML = "<p>The forum isn't answering right now. Try again in a minute.</p>"; });
  }
  function newThread(host, o) {
    needProfile().then(function () {
      host.innerHTML = '<form class="ob-newt-form"><label>Topic<select name="cat">' + CATS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === (o.cat || "general") ? " selected" : "") + ">" + esc(c[1]) + "</option>"; }).join("") + "</select></label>" +
        (o.label ? '<p class="ob-small">About <b>' + esc(o.label) + "</b></p>" : "") +
        '<label>Title<input name="title" maxlength="140" required></label><label>Your post<textarea name="body" rows="7" maxlength="8000" required></textarea></label>' +
        '<div class="ob-fan-row"><button type="submit" class="ob-fan-post">Post thread</button><span class="ob-fan-msg" role="status"></span></div></form>';
      $("input", host).focus();
      picButton($("textarea", host), $(".ob-fan-row", host));
      $("form", host).addEventListener("submit", function (e) {
        e.preventDefault(); var f = e.target;
        api("/forum/thread", { cat: f.cat.value, title: f.title.value, body: f.body.value, bridge: o.bridge || "", label: o.label || "", url: o.url || "" }).then(function (j) {
          if (j.ok) location.href = "forum.html?t=" + j.id; else $(".ob-fan-msg", f).textContent = j.error;
        });
      });
    }).catch(function () {});
  }
  function thread(main, id) {
    api("/forum/t?id=" + id).then(function (j) {
      if (j.error) { main.innerHTML = "<p>" + esc(j.error) + ' <a href="forum.html">Back to the forum</a>.</p>'; return; }
      var t = j.thread; document.title = t.title + " | Only Bridges forum";
      var LK = {}, BODY = {}; (j.liked || []).forEach(function (k) { LK[k] = 1; });
      var post = function (p, first) {
        var k = first ? "thread" : "post", id = first ? t.id : p.id, mine = ME && ME.id === p.uid, on = LK[k[0] + id], n = p.likes || 0;
        BODY[k + id] = { body: p.body, name: p.name, title: first ? t.title : "" };
        return '<article class="ob-post' + (first ? " ob-post-op" : "") + '" id="p' + (first ? "0" : p.id) + '" data-k="' + k + '" data-id="' + id + '">' + avatar(p.name, false, p.av) + '<div><header>' + who(p.uid, p.name) +
          ' <small><a class="ob-plink" href="#p' + (first ? "0" : p.id) + '">' + ago(p.t) + "</a>" + (p.edited ? " · edited" : "") + '</small></header><div class="ob-pbody">' + rich(p.body, mine) + "</div>" +
          '<div class="ob-pacts"><button type="button" class="ob-like' + (on ? " on" : "") + '" aria-pressed="' + !!on + '">👍 <span>' + (n ? n : "Like") + "</span></button>" +
          '<button type="button" class="ob-quote">↩ Reply</button><button type="button" class="ob-copy">🔗 Link</button>' +
          (mine ? '<button type="button" class="ob-edit">✏️ Edit</button><button type="button" class="ob-del">🗑 Delete</button>' : "") +
          '<button type="button" class="ob-fan-flag" data-k="' + k + '" data-id="' + id + '">Report</button></div></div></article>';
      };
      main.innerHTML = '<p class="ob-back"><a href="forum.html?cat=' + esc(t.cat) + '">← ' + esc((CAT[t.cat] || ["", "General"])[1]) + "</a></p><h2 class=\"ob-thread-h\">" + esc(t.title) + "</h2>" +
        (t.label ? '<p class="ob-small">About <a href="' + esc(t.url || "#") + '">' + esc(t.label) + "</a></p>" : "") +
        post(t, true) + j.posts.map(function (p) { return post(p); }).join("") +
        '<form class="ob-reply">' + avatar(ME ? ME.name : "", false, ME && ME.av) + '<div><label class="ob-sr" for="ob-reply-b">Your reply</label><textarea id="ob-reply-b" name="body" rows="4" maxlength="8000" placeholder="Write a reply…" required></textarea>' +
        '<div class="ob-fan-row"><button type="submit" class="ob-fan-post">Reply</button><span class="ob-fan-msg" role="status"></span></div></div></form>';
      picButton($(".ob-reply textarea", main), $(".ob-reply .ob-fan-row", main));
      var target = /^#p\d+$/.test(location.hash) && $(location.hash, main); if (target) { target.classList.add("ob-post-new"); setTimeout(function () { target.scrollIntoView({ block: "center" }); }, 50); }
      $(".ob-reply", main).addEventListener("submit", function (e) {
        e.preventDefault(); var f = e.target;
        needProfile().then(function () {
          return api("/forum/reply", { id: t.id, body: f.body.value }).then(function (r) {
            if (!r.ok) { $(".ob-fan-msg", f).textContent = r.error; return; }
            f.insertAdjacentHTML("beforebegin", post(r.post)); f.body.value = ""; var np = $("#p" + r.post.id, main); if (np) { np.classList.add("ob-post-new"); np.scrollIntoView({ block: "center" }); } f.body.setAttribute("required", ""); var sp = $(".ob-pic-strip", f); if (sp) sp.innerHTML = "";
          });
        }).catch(function () {});
      });
      main.addEventListener("click", function (e) {
        var art = e.target.closest(".ob-post"), k = art && art.getAttribute("data-k"), pid = art && +art.getAttribute("data-id"), B = art && BODY[k + pid];
        var lb = e.target.closest(".ob-like");
        if (lb && art) {
          needProfile().then(function () { return api("/forum/like", { kind: k, id: pid }); }).then(function (r) {
            if (!r || !r.ok) { if (r) alert(r.error); return; }
            lb.classList.toggle("on", r.on); lb.setAttribute("aria-pressed", r.on); $("span", lb).textContent = r.n ? r.n : "Like";
          }).catch(function () {});
          return;
        }
        if (e.target.closest(".ob-quote") && B) {
          var ta = $(".ob-reply textarea", main), q = plain(B.body.replace(/^> .*$/gm, "")).slice(0, 220);
          ta.value = "> @" + B.name + ": " + q + (q.length >= 220 ? "…" : "") + "\n\n" + ta.value.replace(/^> [^\n]*\n\n/, "");
          ta.scrollIntoView({ block: "center", behavior: "smooth" }); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
          return;
        }
        var cp = e.target.closest(".ob-copy");
        if (cp && art) {
          var link = location.origin + location.pathname + "?t=" + t.id + "#" + art.id;
          if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { cp.textContent = "✓ Copied"; setTimeout(function () { cp.textContent = "🔗 Link"; }, 2000); }); else prompt("Copy this link:", link);
          return;
        }
        if (e.target.closest(".ob-edit") && B) {
          var pb = $(".ob-pbody", art);
          pb.innerHTML = '<form class="ob-pedit">' + (k === "thread" ? '<input name="title" maxlength="140" value="' + esc(B.title) + '" aria-label="Title">' : "") + '<textarea name="body" rows="6" maxlength="8000" aria-label="Your post">' + esc(B.body) + '</textarea><div class="ob-fan-row"><button type="submit" class="ob-fan-post">Save</button><button type="button" class="ob-fan-cancel ob-pedit-x">Cancel</button><span class="ob-fan-msg" role="status"></span></div></form>';
          var ef = $("form", pb); ef.body.focus();
          ef.addEventListener("submit", function (ev) {
            ev.preventDefault();
            api("/forum/edit", { kind: k, id: pid, body: ef.body.value, title: ef.title ? ef.title.value : "" }).then(function (r) {
              if (!r.ok) { $(".ob-fan-msg", ef).textContent = r.error; return; }
              B.body = r.body; if (ef.title) { B.title = ef.title.value; $(".ob-thread-h", main).textContent = B.title; }
              pb.innerHTML = rich(r.body, true); var sm = $("header small", art); if (sm && !/edited/.test(sm.textContent)) sm.insertAdjacentHTML("beforeend", " · edited");
            });
          });
          $(".ob-pedit-x", ef).addEventListener("click", function () { pb.innerHTML = rich(B.body, true); });
          return;
        }
        if (e.target.closest(".ob-del") && art) {
          if (!confirm(k === "thread" ? "Delete your whole thread, with its replies?" : "Delete your post?")) return;
          api("/forum/delete", { kind: k, id: pid }).then(function (r) {
            if (!r.ok) { alert(r.error); return; }
            if (k === "thread") location.href = "forum.html?cat=" + encodeURIComponent(t.cat); else art.remove();
          });
          return;
        }
        var ub = e.target.closest(".ob-fimg-av");
        if (ub && ME) {
          api("/me", { name: ME.name, bio: ME.bio || "", home: ME.home || "", avatar: +ub.getAttribute("data-av") }).then(function (j) {
            if (!j.ok) { ub.textContent = j.error || "That didn't work."; return; }
            ME.av = j.av; save(ME); ub.textContent = "✓ Your profile photo"; ub.disabled = true;
          });
          return;
        }
        var fl = e.target.closest(".ob-fan-flag"); if (!fl || !confirm("Report this to the moderators?")) return;
        api("/flag", { kind: fl.getAttribute("data-k"), id: +fl.getAttribute("data-id") }).then(function () { fl.textContent = "Reported"; fl.disabled = true; });
      });
    }).catch(function () { main.innerHTML = "<p>The thread couldn't be loaded.</p>"; });
  }
  function leaders(side) {
    side.innerHTML = '<div class="ob-side-card ob-side-me"></div><div class="ob-side-card"><h3>Top travellers</h3><ol class="ob-lead-list ob-l1"><li class="ob-small">…</li></ol></div>' +
      '<div class="ob-side-card"><h3>Top photographers</h3><ol class="ob-lead-list ob-l2"></ol></div><div class="ob-side-card"><h3>Most posts</h3><ol class="ob-lead-list ob-l3"></ol></div>';
    $(".ob-side-me", side).innerHTML = ME ? avatar(ME.name, false, ME.av) + ' <a href="profile.html?u=' + ME.id + '">' + esc(ME.name) + '</a><p class="ob-small"><a href="passport.html">Your bridge passport</a></p>'
      : "<h3>Join the crossing</h3><p class=\"ob-small\">Pick a name to post, share photos and keep a passport of the bridges you've crossed. No password, no email.</p><button type=\"button\" class=\"ob-fan-post ob-join-btn\">Join</button>";
    if (ME) {
      var inbox = el("div", { "class": "ob-side-card ob-inbox" }, "<h3>🔔 Replies for you</h3><ol class=\"ob-inbox-l\"><li class=\"ob-small\">…</li></ol>");
      side.insertBefore(inbox, side.children[1] || null);
      var seen = 0; try { seen = +localStorage.getItem("ob-inbox-seen") || 0; } catch (e) {}
      api("/forum/inbox").then(function (j) {
        var rows = (j.replies || []).slice(0, 8), fresh = rows.filter(function (r) { return r.t > seen; }).length;
        $("h3", inbox).innerHTML = "🔔 Replies for you" + (fresh ? ' <span class="ob-inbox-n">' + fresh + " new</span>" : "");
        $(".ob-inbox-l", inbox).innerHTML = rows.length ? rows.map(function (r) { return '<li class="' + (r.t > seen ? "new" : "") + '"><a href="forum.html?t=' + r.thread + "#p" + r.id + '"><b>' + esc(r.name) + "</b> in " + esc(r.title) + "</a><small>" + esc(plain(r.body).slice(0, 80)) + " · " + ago(r.t) + "</small></li>"; }).join("")
          : '<li class="ob-small">When someone replies to your threads, or to a thread you posted in, it shows up here.</li>';
        if (rows.length) try { localStorage.setItem("ob-inbox-seen", String(rows[0].t)); } catch (e) {}
      }).catch(function () { inbox.remove(); });
    }
    api("/leaders").then(function (j) {
      var li = function (rows, f) { return rows.length ? rows.map(function (r) { return "<li>" + avatar(r.name, false, r.av) + " " + who(r.id, r.name) + "<span>" + f(r) + "</span></li>"; }).join("") : '<li class="ob-small">Nobody yet. Be the first.</li>'; };
      $(".ob-l1", side).innerHTML = li(j.travellers || [], function (r) { return fmt(r.n) + " bridges"; });
      $(".ob-l2", side).innerHTML = li(j.photographers || [], function (r) { return fmt(r.n) + " photos"; });
      $(".ob-l3", side).innerHTML = li(j.posters || [], function (r) { return fmt(r.n) + " posts"; });
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ profiles (profile.html?u=<id>, .ob-profile) and the passport page
  function initProfile(box) {
    var id = parseInt(new URLSearchParams(location.search).get("u"), 10) || (ME && ME.id);
    if (!id) { box.innerHTML = '<p>Open a traveller from the <a href="forum.html">forum</a>, or <button type="button" class="ob-fan-post ob-join-btn">join</button> to get a profile of your own.</p>'; return; }
    box.innerHTML = '<p class="ob-small">Loading…</p>';
    api("/u?id=" + id).then(function (j) {
      if (j.error) { box.innerHTML = "<p>" + esc(j.error) + "</p>"; return; }
      var u = j.user, own = ME && ME.id === u.id; document.title = u.name + " | Only Bridges";
      box.innerHTML = '<header class="ob-prof-head">' + avatar(u.name, true, u.av) + "<div><h1>" + esc(u.name) + "</h1><p>" + esc([u.home, "joined " + ago(u.t)].filter(Boolean).join(" · ")) + "</p>" + (u.bio ? '<p class="ob-prof-bio">' + esc(u.bio) + "</p>" : "") +
        (own ? '<button type="button" class="ob-fan-cancel ob-prof-edit">Edit profile</button>' : "") + '</div><ul class="ob-prof-n"><li><b>' + fmt(j.crossings.length) + "</b>bridges</li><li><b>" + fmt(j.photos.length) + "</b>photos</li><li><b>" + fmt(j.threads.length + j.posts.length) + "</b>posts</li></ul></header>" +
        '<div class="ob-tabs" role="tablist"><button role="tab" aria-selected="true" data-t="pass">Passport</button><button role="tab" aria-selected="false" data-t="photos">Photos</button><button role="tab" aria-selected="false" data-t="posts">Forum</button></div>' +
        '<section class="ob-tab" data-t="pass">' + passportHtml(j.crossings, own) + "</section>" +
        '<section class="ob-tab" data-t="photos" hidden>' + (j.photos.length ? '<div class="ob-fan-grid ob-fan-n5">' + j.photos.map(function (p) { return '<a class="ob-fan-tile" href="' + esc((p.url || "#") + "#photos") + '"><img src="' + WALL + "/p/" + p.id + '/t.jpg" alt="' + esc(p.caption || p.label) + '" loading="lazy"><span class="ob-fan-meta">' + esc(p.label) + "</span></a>"; }).join("") + "</div>" : '<p class="ob-fan-empty"><b>No photos yet.</b></p>') + "</section>" +
        '<section class="ob-tab" data-t="posts" hidden>' + (j.threads.length + j.posts.length ? '<ol class="ob-pass-list">' + j.threads.map(function (t) { return '<li><a href="forum.html?t=' + t.id + '">' + esc(t.title) + "</a><small>started " + ago(t.t) + " · " + fmt(t.replies) + " replies</small></li>"; }).join("") +
          j.posts.map(function (p) { return '<li><a href="forum.html?t=' + p.thread + "#p" + p.id + '">Re: ' + esc(p.title) + "</a><small>" + esc(plain(p.body)) + " · " + ago(p.t) + "</small></li>"; }).join("") + "</ol>" : '<p class="ob-fan-empty"><b>No posts yet.</b></p>') + "</section>";
      passportMap(box, j.crossings);
      box.addEventListener("click", function (e) {
        var tb = e.target.closest(".ob-tabs button");
        if (tb) { [].forEach.call(box.querySelectorAll(".ob-tabs button"), function (b) { b.setAttribute("aria-selected", b === tb); }); [].forEach.call(box.querySelectorAll(".ob-tab"), function (s) { s.hidden = s.getAttribute("data-t") !== tb.getAttribute("data-t"); }); }
        if (e.target.closest(".ob-prof-edit")) dialog().then(function () { initProfile(box); });
      });
    }).catch(function () { box.innerHTML = "<p>The profile couldn't be loaded.</p>"; });
  }
  function initPassport(box) {
    if (!ME) {
      box.innerHTML = '<div class="ob-pass-pitch"><p class="ob-lead">Keep a passport of every bridge you cross. Open any bridge on Only Bridges and press “I\'ve crossed this bridge”: it lands on your map, counts toward ' + BADGES.length + " badges, and shows on your profile.</p>" +
        '<ul class="ob-badges">' + BADGES.map(function (b) { return '<li><span class="ob-badge-i" aria-hidden="true">' + b[1] + "</span><b>" + esc(b[2]) + "</b><small>" + esc(b[3]) + "</small></li>"; }).join("") + "</ul>" +
        '<p><button type="button" class="ob-fan-post ob-join-btn">Start your passport</button> <a class="ob-btn ob-btn-alt" href="near.html">Find bridges near me</a></p></div>';
      return;
    }
    location.replace("profile.html?u=" + ME.id);
  }

  // ------------------------------------------------------------------ Bridge of the day (the homepage, after the first section)
  function botd() {
    var main = $("main"); if (!main || !window.OBX) return;
    var first = main.querySelector("section"); if (!first) return;
    window.OBX.getJSON("world/pages.json").then(function (PG) {
      var pages = Object.keys(PG).map(function (k) { return PG[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
      if (!pages.length) return;
      var day = Math.floor(Date.now() / 86400000), url = pages[(day * 7919) % pages.length];
      return fetch(url).then(function (r) { return r.text(); }).then(function (h) {
        var d = new DOMParser().parseFromString(h, "text/html");
        var name = (d.querySelector("main h1") || {}).textContent || "", img = (d.querySelector('meta[property="og:image"]') || {}).content || "", desc = (d.querySelector('meta[name="description"]') || {}).content || "";
        if (!name) return;
        var sec = el("section", { "class": "ob-botd", "aria-labelledby": "ob-botd-h" },
          '<div class="ob-botd-in">' + (img ? '<a class="ob-botd-pic" href="' + esc(url) + '"><img src="' + esc(img) + '" alt="' + esc(name) + '" loading="lazy"></a>' : "") +
          '<div class="ob-botd-txt"><p class="ob-botd-k">Bridge of the day · ' + new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + '</p><h2 id="ob-botd-h"><a href="' + esc(url) + '">' + esc(name.trim()) + "</a></h2><p>" + esc(desc) +
          '</p><p><a class="ob-btn" href="' + esc(url) + '">Meet today\'s bridge</a> <a class="ob-btn ob-btn-alt" href="passport.html">Start your bridge passport</a></p></div></div>');
        first.parentNode.insertBefore(sec, first.nextSibling);
      });
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ email alerts: follow a bridge (and its county), alerts.html
  var AT = ""; try { AT = localStorage.getItem("ob-alerts-t") || ""; } catch (e) {}
  function followButton(bar, o) {
    if (!bar || !o.key) return;
    var b = el("button", { type: "button", "class": "ob-follow" }, "🔔 Email me updates");
    bar.appendChild(b);
    b.addEventListener("click", function () {
      if (bar.querySelector(".ob-follow-form")) return;
      var f = el("form", { "class": "ob-follow-form", autocomplete: "on" },
        (AT ? "" : '<label class="ob-sr" for="ob-fl-e">Your email</label><input id="ob-fl-e" type="email" name="email" placeholder="you@example.com" required autocomplete="email">') +
        (o.county ? '<label class="ob-fl-c"><input type="checkbox" name="county"> Also every bridge in ' + esc(o.countyName || "its county") + "</label>" : "") +
        '<input class="ob-hp" name="hp" tabindex="-1" aria-hidden="true"><button type="submit" class="ob-fan-post">Follow</button>' +
        '<p class="ob-small">One short weekly email when there are new photos, forum threads, graffiti or a new inspection rating. Unsubscribe in one click.</p><p class="ob-fan-msg" role="status"></p>');
      bar.appendChild(f); var inp = f.querySelector("input"); if (inp) inp.focus();
      f.addEventListener("submit", function (e) {
        e.preventDefault(); var msg = $(".ob-fan-msg", f), email = f.email ? f.email.value.trim() : "";
        var go = function (target, label, url) { return fetch(WALL + "/alerts/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email, t: AT, target: target, label: label, url: url, hp: f.hp.value }) }).then(function (r) { return r.json(); }); };
        go(o.key, o.label || "", o.url || "").then(function (j) {
          if (!j.ok) { msg.textContent = j.error || "That didn't work."; return; }
          var more = f.county && f.county.checked ? go("county:" + o.county, (o.countyName || "County") + ": every bridge", "") : Promise.resolve(j);
          return more.then(function () {
            if (j.t) { AT = j.t; try { localStorage.setItem("ob-alerts-t", AT); } catch (x) {} }
            b.textContent = "🔔 Following"; b.classList.add("on");
            f.innerHTML = j.pending ? "<p><b>Almost done.</b> " + esc(j.note || "Check your inbox and click the link to confirm.") + "</p>" : '<p><b>Done.</b> You\'ll hear about it in your weekly digest. <a href="alerts.html?t=' + esc(AT) + '">Manage your alerts</a></p>';
          });
        }).catch(function () { msg.textContent = "Couldn't reach the server. Try again."; });
      });
    });
  }
  function initAlerts(box) {
    var q = new URLSearchParams(location.search), t = q.get("t") || AT;
    if (!t) { box.innerHTML = '<p>Open any bridge and press <b>🔔 Email me updates</b> to follow it. Your confirmation email has a link back to this page, where you can see and change everything you follow.</p>'; return; }
    function show(note) {
      fetch(WALL + "/alerts/me?t=" + encodeURIComponent(t)).then(function (r) { return r.json(); }).then(function (j) {
        if (j.error) { box.innerHTML = "<p>" + esc(j.error) + "</p>"; try { localStorage.removeItem("ob-alerts-t"); } catch (e) {} return; }
        box.innerHTML = (note ? '<p class="ob-alert-ok">' + note + "</p>" : "") + "<p>Alerts for <b>" + esc(j.email) + "</b>" + (j.confirmed ? "" : " (not confirmed yet: check your inbox)") + ".</p>" +
          (j.follows.length ? '<ul class="ob-follow-list">' + j.follows.map(function (f) {
            return "<li>" + (f.url ? '<a href="' + esc(f.url) + '">' + esc(f.label || f.target) + "</a>" : "<b>" + esc(f.label || f.target) + "</b>") + (f.ok ? "" : " <small>waiting for confirmation</small>") +
              ' <button type="button" class="ob-fan-cancel" data-u="' + esc(f.target) + '">Unfollow</button></li>'; }).join("") + "</ul>" : "<p>You don't follow anything right now.</p>") +
          '<p><button type="button" class="ob-fan-cancel ob-unsub-all">Unsubscribe from everything</button></p>';
      });
    }
    box.addEventListener("click", function (e) {
      var u = e.target.closest("[data-u]");
      if (u) fetch(WALL + "/alerts/unfollow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: t, target: u.getAttribute("data-u") }) }).then(function () { show("Unfollowed."); });
      if (e.target.closest(".ob-unsub-all") && confirm("Stop all emails and delete everything this address follows?"))
        fetch(WALL + "/alerts/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: t }) }).then(function () {
          try { localStorage.removeItem("ob-alerts-t"); } catch (x) {} box.innerHTML = "<p><b>You're unsubscribed.</b> No more emails, and everything you followed is deleted.</p>"; });
    });
    if (q.get("confirm") === "1") fetch(WALL + "/alerts/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: t }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.ok) { AT = t; try { localStorage.setItem("ob-alerts-t", t); } catch (e) {} history.replaceState(null, "", "alerts.html?t=" + t); show("✓ Confirmed. Your first digest arrives within a week, whenever something happens."); } else box.innerHTML = "<p>" + esc(j.error) + "</p>";
    });
    else show("");
  }

  window.OBS = { rich: rich, plain: plain, picButton: picButton, ago: ago, fmt: fmt, dialog: dialog, uploadPic: uploadPic, followButton: followButton, me: function () { return ME; }, api: api, needProfile: needProfile, crossButton: crossButton, thenNow: thenNow, avatar: avatar, who: who };
  // the forum itself lives in cms/forum.js (OBFOR), which takes .ob-forum; initForum stays as its fallback
  if (!document.querySelector("script[data-no-forum2]")) window.OBS.initForum = initForum;
  document.querySelectorAll(".ob-profile").forEach(initProfile);
  document.querySelectorAll(".ob-passport").forEach(initPassport);
  document.querySelectorAll(".ob-alerts").forEach(initAlerts);
  if (/(^|\/)(index\.html)?$/.test(location.pathname)) botd();
})();
