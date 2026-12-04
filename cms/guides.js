/* ===== Only Bridges · How To dropdown (tools/cms_guides.js keeps this between the OBG markers in site.js) ===== */
(function () {
  var MENU = /*OBG_MENU*/[];
  window.OBGS_MENU = MENU;
  function build() {
    var nav = document.getElementById("menu"); if (!nav || nav.querySelector(".obgs-dd")) return;
    var link = nav.querySelector('a[href="how-to.html"], a[href$="/how-to.html"], a[href="how-to"], a[href$="/how-to"]'); if (!link || !MENU.length) return;
    if (link.closest(".obnb-dd")) return; // already wrapped by tools/cms-nav-five.js; do not add a second caret
    var wrap = document.createElement("div"); wrap.className = "obgs-dd";
    link.parentNode.insertBefore(wrap, link); wrap.appendChild(link);
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "obgs-dd-btn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", "Show the How To guides");
    var id = "obgs-dd-menu"; btn.setAttribute("aria-controls", id); wrap.appendChild(btn);
    var box = document.createElement("div"); box.className = "obgs-dd-menu"; box.id = id;
    var here = location.pathname.split("/").pop().replace(/\.html$/, "");
    MENU.forEach(function (m) { var a = document.createElement("a"); a.href = m.link + ".html"; a.textContent = m.label; if (m.link === here) a.setAttribute("aria-current", "page"); box.appendChild(a); });
    var all = document.createElement("a"); all.href = "how-to.html"; all.textContent = "All How To guides"; box.appendChild(all);
    wrap.appendChild(box);
    if (here === "how-to" || MENU.some(function (m) { return m.link === here; })) link.setAttribute("aria-current", "page");
    function set(open) { wrap.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); set(!wrap.classList.contains("open")); });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) set(false); });
    wrap.addEventListener("keydown", function (e) { if (e.key === "Escape") { set(false); link.focus(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
