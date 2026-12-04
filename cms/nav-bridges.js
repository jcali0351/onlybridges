/* ===== Only Bridges · Bridges dropdown (tools/cms-nav-bridges.js keeps this between the OBNB markers in site.js) ===== */
(function () {
  var ITEMS = /*OBNB_MENU*/[];
  function href(link) {
    if (!link) return "index.html";
    if (/^(https?:|mailto:|tel:|#\/?)/i.test(link)) return link;
    if (/\.html$|\//.test(link)) return link;
    return (link === "index" ? "index" : link) + ".html";
  }
  function here() {
    return (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  }
  function build() {
    var nav = document.getElementById("menu");
    if (!nav || nav.querySelector(".obnb-dd") || !ITEMS.length) return;
    var link = Array.prototype.find.call(nav.querySelectorAll(":scope > a"), function (a) {
      return (a.textContent || "").trim().toLowerCase() === "bridges";
    });
    if (!link) return;
    var wrap = document.createElement("div");
    wrap.className = "obnb-dd";
    link.parentNode.insertBefore(wrap, link);
    wrap.appendChild(link);
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "obnb-btn";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-label", "Show the Bridges menu");
    btn.setAttribute("aria-controls", "obnb-menu");
    wrap.appendChild(btn);
    var box = document.createElement("div");
    box.className = "obnb-menu"; box.id = "obnb-menu";
    var now = here();
    ITEMS.forEach(function (item) {
      if (item.type === "label") {
        var p = document.createElement("div"); p.className = "obnb-label"; p.textContent = item.label; box.appendChild(p); return;
      }
      var a = document.createElement("a");
      a.href = href(item.link);
      a.textContent = item.label;
      if (item.link === now || (item.link === "index" && now === "index")) a.setAttribute("aria-current", "page");
      box.appendChild(a);
    });
    wrap.appendChild(box);
    if (ITEMS.some(function (item) { return item.link === now; })) link.removeAttribute("aria-current");
    function set(open) { wrap.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); set(!wrap.classList.contains("open")); });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) set(false); });
    wrap.addEventListener("keydown", function (e) { if (e.key === "Escape") { set(false); link.focus(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
