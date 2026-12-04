/* ===== Only Bridges · five-item nav (tools/cms-nav-five.js keeps this between the OBNB markers in site.js) ===== */
(function () {
  var MENU = /*OBNB_MENU*/{};
  function href(link) {
    if (!link) return "index.html";
    if (link === "/" || link === "index") return "index.html";
    if (/^(https?:|mailto:|tel:|#\/?)/i.test(link)) return link;
    if (/\.html$|\//.test(link)) return link;
    return link + ".html";
  }
  function here() {
    var p = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "");
    return p || "index";
  }
  function place(box, wrap) {
    box.classList.remove("obnb-end");
    box.style.display = "block";
    var r = box.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) box.classList.add("obnb-end");
    box.style.display = "";
  }
  function bindDropdown(link, items, name) {
    if (!link || !items || !items.length || link.closest(".obnb-dd")) return;
    var wrap = document.createElement("div");
    wrap.className = "obnb-dd";
    wrap.setAttribute("data-obnb", name);
    link.parentNode.insertBefore(wrap, link);
    wrap.appendChild(link);
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "obnb-btn";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-label", "Show the " + name + " menu");
    var id = "obnb-menu-" + name.replace(/\s+/g, "-").toLowerCase();
    btn.setAttribute("aria-controls", id);
    wrap.appendChild(btn);
    var box = document.createElement("div");
    box.className = "obnb-menu"; box.id = id;
    var now = here();
    items.forEach(function (item) {
      var a = document.createElement("a");
      a.href = href(item.link);
      a.textContent = item.label;
      if (item.link === now || (item.link === "index" && (now === "index" || now === ""))) a.setAttribute("aria-current", "page");
      box.appendChild(a);
    });
    wrap.appendChild(box);
    if (items.some(function (item) { return item.link === now; })) link.setAttribute("aria-current", "page");
    function set(open) {
      wrap.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) place(box, wrap);
    }
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); set(!wrap.classList.contains("open")); });
    wrap.addEventListener("mouseenter", function () { if (window.matchMedia("(min-width: 801px)").matches) place(box, wrap); });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) set(false); });
    wrap.addEventListener("keydown", function (e) { if (e.key === "Escape") { set(false); link.focus(); } });
  }
  function findLink(nav, slugs, label) {
    var links = nav.querySelectorAll(":scope > a");
    var byLabel = Array.prototype.find.call(links, function (a) {
      return label && (a.textContent || "").trim().toLowerCase() === label.toLowerCase();
    });
    if (byLabel) return byLabel;
    return Array.prototype.find.call(links, function (a) {
      var h = (a.getAttribute("href") || "").replace(/\.html$/i, "").replace(/^.*\//, "").toLowerCase();
      return slugs.some(function (s) { return h === s; });
    });
  }
  function cleanHowTo() {
    // The How To guides block (OBGS) used to wrap How To again, which added a second caret.
    // Remove a nested .obgs-dd inside our How To (or any) OBNB dropdown; leave Games/Forum alone.
    var nav = document.getElementById("menu");
    if (!nav) return;
    nav.querySelectorAll(".obnb-dd .obgs-dd").forEach(function (extra) {
      var host = extra.closest(".obnb-dd");
      var link = extra.querySelector(":scope > a");
      if (host && link) host.insertBefore(link, extra);
      extra.parentNode && extra.parentNode.removeChild(extra);
    });
  }
  function build() {
    var nav = document.getElementById("menu");
    if (!nav || nav.getAttribute("data-obnb") === "five") { cleanHowTo(); return; }
    nav.setAttribute("data-obnb", "five");
    bindDropdown(findLink(nav, ["world-map", "bridges"], "Bridges"), MENU.bridges, "Bridges");
    bindDropdown(findLink(nav, ["how-to"], "How To"), MENU.howto, "How To");
    cleanHowTo();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
  document.addEventListener("DOMContentLoaded", cleanHowTo);
  window.addEventListener("load", cleanHowTo);
  setTimeout(cleanHowTo, 0);
})();
