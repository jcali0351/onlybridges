/* ===== Only Bridges · the header (installers put this last, between the OBHDR markers) =====
   Adds the search field (goes to the world search) and the Near me button (near.html) to the header, a search icon that opens
   the field on phones, and the slim state once the page scrolls. */
(function () {
  "use strict";
  var inner = document.querySelector(".top .top-in");
  if (!inner || inner.querySelector(".obh-tools")) return;
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>';
  var ICON_PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>';
  var tools = document.createElement("div");
  tools.className = "obh-tools";
  tools.innerHTML = '<form class="obh-search" role="search" action="world-directory.html" method="get">' + ICON_SEARCH +
    '<label class="ob-sr" for="obh-q">Search every bridge</label><input id="obh-q" name="q" type="search" placeholder="Search 273,000 bridges" autocomplete="off" required></form>' +
    '<button type="button" class="obh-search-btn" aria-label="Search every bridge" aria-expanded="false">' + ICON_SEARCH + "</button>" +
    '<a class="obh-near" href="near.html">' + ICON_PIN + "<span>Near me</span></a>";
  var menuBtn = inner.querySelector(".menu-btn");
  var menu = inner.querySelector(".menu");
  // on wide screens the tools sit after the menu; on phones, before the Menu button
  inner.insertBefore(tools, window.matchMedia("(max-width: 800px)").matches && menuBtn ? menuBtn : (menu ? menu.nextSibling : null));
  var sb = tools.querySelector(".obh-search-btn"), input = tools.querySelector("input");
  sb.addEventListener("click", function () {
    var on = !document.body.classList.contains("obh-searching");
    document.body.classList.toggle("obh-searching", on); sb.setAttribute("aria-expanded", on);
    if (on) input.focus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("obh-searching")) { document.body.classList.remove("obh-searching"); sb.setAttribute("aria-expanded", "false"); sb.focus(); }
    if (e.key === "/" && !/input|textarea|select/i.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); if (getComputedStyle(input).display !== "none" && input.offsetParent) input.focus(); else sb.click(); }
  });
  // the How To dropdown (built by the guides block, OBGS) also lists the guide to buying a bridge, before "All How To guides"
  function addBuyGuide(tries) {
    var menus = document.querySelectorAll(".obgs-dd-menu, .obnb-dd[data-obnb='howto'] .obnb-menu, .obnb-dd[data-obnb='How To'] .obnb-menu");
    if (!menus.length) { if (tries < 20) setTimeout(function () { addBuyGuide(tries + 1); }, 150); return; }
    [].forEach.call(menus, function (m) {
      if (m.querySelector('a[href="buying-a-bridge.html"]')) return;
      var a = document.createElement("a"); a.href = "buying-a-bridge.html"; a.textContent = "How to buy a bridge (and why not to)";
      if (/buying-a-bridge\.html$/.test(location.pathname)) a.setAttribute("aria-current", "page");
      var all = m.querySelector('a[href="how-to.html"]');
      m.insertBefore(a, all || null);
    });
  }
  addBuyGuide(0);
  // the Bridges dropdown (OBNB) also lists the statistics page
  function addStats(tries) {
    var m = document.querySelector(".obnb-dd[data-obnb='Bridges'] .obnb-menu");
    if (!m) { if (tries < 20) setTimeout(function () { addStats(tries + 1); }, 150); return; }
    if (m.querySelector('a[href="statistics.html"]')) return;
    var a = document.createElement("a"); a.href = "statistics.html"; a.textContent = "Bridge statistics";
    if (/statistics\.html$/.test(location.pathname)) { a.setAttribute("aria-current", "page"); var top = m.parentNode.querySelector(":scope > a"); if (top) top.setAttribute("aria-current", "page"); }
    m.appendChild(a);
  }
  addStats(0);
  // the Games & Extras dropdown, styled like the Bridges and How To menus (OBNB)
  var EXTRAS = [["adopt", "Adopt a bridge"], ["bridgle", "Bridgle"], ["bridge-madness", "Bridge Madness"], ["truss-builder", "Truss builder"], ["passport", "Bridge passport"],
    ["repair-bill", "The repair bill"], ["bridges-in-film", "Bridges in film"], ["downloads", "Free data downloads"], ["news", "Bridge news"], ["challenge", "Spotter challenge"],
    ["inspection-changes", "Inspection changes"], ["bridges-in-3d", "Bridges in 3D"], ["timeline", "The bridge timeline"], ["engineering", "The engineer's view"], ["bridge-or-not", "Bridge or not?"], ["street-view", "Bridge Street View (360°)"], ["camwall", "Live bridge wall"], ["city", "Your city's bridge story"], ["poster", "Bridge posters"], ["sounds", "Bridge sounds"], ["extras", "All games & extras"]];
  (function extras() {
    var link = menu && menu.querySelector(':scope > a[href="extras.html"]');
    if (!link || link.closest(".obnb-dd")) return;
    if (/^Games & Extras$/.test(link.textContent.trim())) link.innerHTML = 'Games<span class="obh-ext">&nbsp;&amp; Extras</span>';
    var now = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
    var wrap = document.createElement("div"); wrap.className = "obnb-dd"; wrap.setAttribute("data-obnb", "extras");
    link.parentNode.insertBefore(wrap, link); wrap.appendChild(link);
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "obnb-btn";
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-haspopup", "true"); btn.setAttribute("aria-label", "Show the Games & Extras menu"); btn.setAttribute("aria-controls", "obnb-menu-extras");
    wrap.appendChild(btn);
    var box = document.createElement("div"); box.className = "obnb-menu"; box.id = "obnb-menu-extras";
    EXTRAS.forEach(function (e) { var a = document.createElement("a"); a.href = e[0] + ".html"; a.textContent = e[1]; if (e[0] === now) a.setAttribute("aria-current", "page"); box.appendChild(a); });
    wrap.appendChild(box);
    if (EXTRAS.some(function (e) { return e[0] === now; })) link.setAttribute("aria-current", "page");
    function set(open) { wrap.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); set(!wrap.classList.contains("open")); });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) set(false); });
    wrap.addEventListener("keydown", function (e) { if (e.key === "Escape") { set(false); link.focus(); } });
  })();
  // tighten the bar step by step (obh-c1 ... obh-c6 in header.css) until everything fits on one line
  function fit() {
    var b = document.body;
    b.classList.add("obh-fitting");
    for (var i = 1; i <= 6; i++) b.classList.remove("obh-c" + i);
    for (var n = 1; n <= 6 && inner.scrollWidth > inner.clientWidth + 1; n++) b.classList.add("obh-c" + n);
    b.classList.remove("obh-fitting");
  }
  fit();
  var fitT; window.addEventListener("resize", function () { clearTimeout(fitT); fitT = setTimeout(fit, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener("load", fit);
  // the dropdown arrows and the profile chip arrive a moment later: measure again when the bar changes
  if (window.MutationObserver) new MutationObserver(function () { clearTimeout(fitT); fitT = setTimeout(fit, 60); }).observe(inner, { childList: true, subtree: true, characterData: true });
  // the slim header once the page has scrolled
  var ticking = false;
  function onScroll() { ticking = false; document.body.classList.toggle("ob-scrolled", window.scrollY > 40); }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
})();
