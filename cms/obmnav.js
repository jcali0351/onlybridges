/* OBMNAV-START */
/* ===== Only Bridges · mobile menu behaviour (tools/cms-mobile-nav.js keeps this between the OBMNAV markers, inside OBNB in site.js) =====
   Phones only (<= 800px). Desktop keeps hover/click behaviour exactly as before.
   - Opening one top-level dropdown (About, Bridges, How To, Media) closes the others.
   - Closing the hamburger panel closes every dropdown inside it.
   - Escape closes the panel. Tapping the page below the panel closes it.
   - While the panel is open, the page behind it does not scroll (html.obmnav-lock).
   - The header search box and the menu panel are mutually exclusive: opening one closes the other.
   - Phones <= 424px (header cart hidden): a "Cart" link is added to the panel, with the header cart's href.
   - Resizing/rotating to desktop while open closes the panel and removes the lock. */
(function () {
  "use strict";
  var PHONE = window.matchMedia("(max-width: 800px)");
  var btn = document.querySelector(".menu-btn"), menu = document.getElementById("menu");
  if (!btn || !menu || menu.getAttribute("data-obmnav") === "on") return;
  menu.setAttribute("data-obmnav", "on");
  function isOpen() { return menu.classList.contains("open"); }
  function closeDropdowns(except) {
    menu.querySelectorAll(".obnb-dd.open").forEach(function (dd) {
      if (dd === except) return;
      dd.classList.remove("open");
      var b = dd.querySelector(":scope > .obnb-btn"); if (b) b.setAttribute("aria-expanded", "false");
      dd.querySelectorAll(".obnb-sub.open").forEach(function (s) {
        s.classList.remove("open");
        var sb = s.querySelector(":scope > .obnb-sub-btn"); if (sb) sb.setAttribute("aria-expanded", "false");
      });
    });
  }
  function sync() {
    var lock = isOpen() && PHONE.matches;
    document.documentElement.classList.toggle("obmnav-lock", lock);
    if (!isOpen() && PHONE.matches) closeDropdowns(null);
  }
  function closePanel() {
    if (!isOpen()) return;
    menu.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    sync();
  }
  function closeSearch() {
    if (!document.body.classList.contains("obh-searching")) return;
    document.body.classList.remove("obh-searching");
    var sb = document.querySelector(".obh-search-btn"); if (sb) sb.setAttribute("aria-expanded", "false");
  }
  // the hamburger's own handler (top of site.js) toggles .open first; we run after it. Opening the menu closes the search box.
  btn.addEventListener("click", function () { setTimeout(function () { if (isOpen() && PHONE.matches) closeSearch(); sync(); }, 0); });
  // the search icon is added later by the header code, so listen on the document: opening the search box closes the menu panel
  document.addEventListener("click", function (e) {
    var s = e.target.closest && e.target.closest(".obh-search-btn");
    if (!s || !PHONE.matches) return;
    setTimeout(function () { if (document.body.classList.contains("obh-searching")) closePanel(); }, 0);
  }, true);
  // one top-level dropdown at a time, phones only
  menu.addEventListener("click", function (e) {
    if (!PHONE.matches) return;
    var caret = e.target.closest && e.target.closest(".obnb-dd > .obnb-btn");
    if (!caret || !menu.contains(caret)) return;
    var dd = caret.parentNode;
    setTimeout(function () { if (dd.classList.contains("open")) closeDropdowns(dd); }, 0);
  }, true);
  // capture phase: the dropdown code (OBNB) stops Escape inside its submenus, so a bubble listener would miss it
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && PHONE.matches && isOpen()) { closePanel(); btn.focus(); }
  }, true);
  // tap on the page below the open panel closes it (the tap still does whatever it would do)
  document.addEventListener("click", function (e) {
    if (!PHONE.matches || !isOpen()) return;
    if (menu.contains(e.target) || btn.contains(e.target) || (e.target.closest && e.target.closest(".top"))) return;
    closePanel();
  });
  // Cart link in the panel (the header cart is hidden on phones <= 424px by the OBMNAV css; the link is shown by the same media query)
  function addCart(tries) {
    var hc = document.querySelector(".obh-cart");
    if (!hc && tries < 20) { setTimeout(function () { addCart(tries + 1); }, 150); return; }
    var href = (hc && hc.getAttribute("href")) || "cart.html";
    var a = menu.querySelector("a.obmnav-cart");
    if (!a) {
      a = document.createElement("a"); a.className = "obmnav-cart"; a.textContent = "Cart";
      menu.insertBefore(a, menu.querySelector(":scope > a.tc-cta, :scope > a.btn"));
    }
    a.setAttribute("href", href);
    if (/(^|\/)cart\.html$/.test(location.pathname)) a.setAttribute("aria-current", "page");
  }
  addCart(0);
  if (PHONE.addEventListener) PHONE.addEventListener("change", function () { if (!PHONE.matches) closePanel(); sync(); });
  sync();
})();
/* OBMNAV-END */
