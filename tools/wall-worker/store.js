/* Only Bridges: the bridge shop (store.sql). Printful prints and ships everything; Stripe takes the money.

   GET  /store/config                       { open, confirm }   open once STRIPE_KEY and PRINTFUL_KEY are set
   GET  /store/art/<kind>-<style>[-<shirt hex>]/<bridge key>.svg
                                            the print file (and preview) of a design, drawn here from the bridge's own data
                                            (store-art.js): famous bridges from the catalogue (store-data.js), U.S. bridges from
                                            the National Bridge Inventory files on the site. Printful fetches these to print.
   POST /store/quote     { items, to }      the subtotal (our prices, never the browser's) and Printful's shipping options
   POST /store/checkout  { items, to, email, ship }   saves the order and returns a Stripe Checkout address
   POST /store/stripe                       Stripe's webhook (checkout.session.completed / async_payment_succeeded / async_payment_failed /
                                            expired, signed with STRIPE_WEBHOOK_SECRET). fulfil() runs here and from the order page,
                                            claims the order once, then
                                            marks the order paid, sends it to Printful and emails the customer
   POST /store/printful/<PRINTFUL_HOOK>     Printful's webhook: shipped (tracking, emailed), failed, canceled, on hold
   GET  /store/order?o=<id>&t=<token>       an order's status, refreshed from Printful
   Moderators (X-Mod-Key): GET /store/admin/orders, POST /store/admin/retry { id }, POST /store/admin/hook (registers
   the Printful webhook), POST /store/admin/confirm { id } (confirms a draft order at Printful).
   items: [{ p: product id, v: Printful variant id, b: bridge key, s: style, q: quantity }]
   to: { name, address1, address2, city, state, country (ISO 2), zip, phone }
   Secrets: STRIPE_KEY, STRIPE_WEBHOOK_SECRET, PRINTFUL_KEY, PRINTFUL_HOOK; optional PRINTFUL_STORE (store id for an
   account-level token). Var STORE_CONFIRM = "auto" sends orders straight to production; otherwise they wait as drafts
   in Printful for a look before you confirm them (Printful dashboard, or the shop admin page). */
import { ART } from "./store-art.js";
import { CATALOG, PRODUCTS } from "./store-data.js";
import { send } from "./alerts.js";

const SITE = "https://onlybridges.tenshisystems.com/";
const WALL = "https://onlybridges-wall.jcali0351.workers.dev";
const KINDS = { shirt: 1, mug: 1, mugdark: 1, magnet: 1, poster: 1, wide: 1, cover: 1 };
const STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };
const H = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const ART_V = "7";   // bump when the artwork changes, so the year-long cache of print files starts afresh

// the photo line art (tools/store/photo_trace.py): one JSON per design in the repository, read once and kept in memory.
// Only designs with a trace are sold: every product is drawn from a real photograph of that very thing.
const TRACE_BASE = "https://raw.githubusercontent.com/jcali0351/onlybridges/main/data/site/store/trace/";
const TR = new Map();
async function getTrace(key) {
  if (key === "logo") return true;
  if (TR.has(key)) return TR.get(key);
  let j = null;
  try { const r = await fetch(TRACE_BASE + String(key).replace(/[^A-Za-z0-9_-]/g, "_") + ".json.gz", { cf: { cacheTtl: 3600, cacheEverything: true } }); if (r.ok) j = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json(); } catch (e) {}
  if (TR.size > 400) TR.clear();
  TR.set(key, j); if (j) ART.traces[key] = j;
  return j;
}
const money = (c) => "$" + (c / 100).toFixed(2);

let CAT = null;
function catalog() { if (!CAT) { CAT = new Map(); for (const c of CATALOG) CAT.set(c[0], c); } return CAT; }
function product(id) { return PRODUCTS.find((p) => p.id === id); }
function variant(p, v) {
  if (p.colors) { for (const c of p.colors) { const s = c.sizes.find((x) => x[0] === v); if (s) return { id: v, label: c.name + " · " + s[1], price: s[2], hex: c.hex }; } return null; }
  const r = (p.variants || []).find((x) => x[0] === v); return r ? { id: v, label: r[1], price: r[2] } : null;
}
// a product's artwork: p.art is the design shape (hoodies use the shirt's, stickers and ornaments the magnet's, canvas the
// poster's, puzzles and calendar pages the landscape one); shirts and hoodies carry their colour so the ink suits the fabric
function artUrl(p, v, style, key, shape) {
  const art = shape || p.art || p.kind, k = art === "mug" && p.dark ? "mugdark" : art;
  return WALL + "/store/art/" + k + "-" + style + (art === "shirt" ? "-" + v.hex.replace("#", "").toLowerCase() : "") + "/" + encodeURIComponent(key) + ".svg?v=" + ART_V;
}
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function printFiles(p, v, style, key) {
  if (!p.calendar) return [{ type: p.file || "default", url: artUrl(p, v, style, key) }];
  return [{ type: "cover", url: artUrl(p, v, style, key, "cover") }].concat(p.calendar.map((q, i) => ({ type: MONTHS[i], url: artUrl(p, v, style, q, "wide") })));
}

// ---- a bridge's details, from our own data only
// the site's data files are big (a country's or a state's bridges), so only the one row needed is cut out and parsed
function cut(text, at) {
  const open = text[at], close = open === "[" ? "]" : "}"; let depth = 0, str = false;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (str) { if (c === "\\") i++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true; else if (c === "[" || c === "{") depth++; else if (c === "]" || c === "}") { depth--; if (!depth) return text.slice(at, i + 1); }
  }
  return null;
}
function rowOf(text, id) { const at = text.indexOf('["' + id + '",'); if (at < 0) return null; try { return JSON.parse(cut(text, at)); } catch (e) { return null; } }
function fieldOf(text, name) { const at = text.indexOf('"' + name + '":'); if (at < 0) return null; let i = at + name.length + 3; while (text[i] === " ") i++; try { return text[i] === '"' ? JSON.parse(text.slice(i, text.indexOf('"', i + 1) + 1)) : JSON.parse(cut(text, i)); } catch (e) { return null; } }
async function bridge(key) {
  const k = ART.parseKey(key); if (!k) return null;
  if (k.kind === "featured") {
    const c = catalog().get(key); if (!c) return null;
    return { key, name: c[1], form: c[2], year: c[3], len: c[4], place: c[5], country: c[6], lat: c[7], lon: c[8] };
  }
  const r = await fetch(SITE + k.file, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) return null;
  const text = await r.text(), row = rowOf(text, k.id); if (!row) return null;
  if (k.kind === "world") return ART.fromWorld(row, key, fieldOf(text, "country") || k.iso);
  if (k.kind === "osm") return ART.fromOsm(row, key, fieldOf(text, "country") || k.iso);
  return ART.fromNbi(row, key, (fieldOf(text, "counties") || {})[row[12]] || "", STATES[k.st] || k.st);
}

// ---- Printful and Stripe
// An account-level Printful token needs a store id on every call: PRINTFUL_STORE if set, otherwise the store the
// token can see that is named "Only Bridges" (or its only API store), looked up once and remembered.
let PF_STORE = null;
async function pfStore(env) {
  if (env.PRINTFUL_STORE) return env.PRINTFUL_STORE;
  if (PF_STORE) return PF_STORE;
  const r = await fetch("https://api.printful.com/stores", { headers: { Authorization: "Bearer " + env.PRINTFUL_KEY } });
  const j = await r.json().catch(() => ({}));
  const stores = Array.isArray(j.result) ? j.result : [];
  const pick = stores.find((s) => /only\s*bridges/i.test(s.name || "")) || stores.find((s) => /api|manual|native/i.test(s.type || "")) || (stores.length === 1 ? stores[0] : null);
  if (pick) PF_STORE = String(pick.id);
  return PF_STORE;
}
async function pf(env, method, path, body) {
  const h = { Authorization: "Bearer " + env.PRINTFUL_KEY, "Content-Type": "application/json" };
  const sid = await pfStore(env).catch(() => null);
  if (sid) h["X-PF-Store-Id"] = sid;
  const r = await fetch("https://api.printful.com" + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.code >= 400) throw new Error("Printful: " + ((j.error && j.error.message) || j.result || r.status));
  return j.result;
}
function form(obj, pre, out) {
  out = out || [];
  for (const k of Object.keys(obj)) {
    const v = obj[k], key = pre ? pre + "[" + k + "]" : k;
    if (v === undefined || v === null) continue;
    if (typeof v === "object") form(v, key, out); else out.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(v)));
  }
  return out.join("&");
}
async function stripe(env, path, params) {
  const r = await fetch("https://api.stripe.com/v1" + path, params ? { method: "POST", headers: { Authorization: "Bearer " + env.STRIPE_KEY, "Content-Type": "application/x-www-form-urlencoded" }, body: form(params) }
    : { headers: { Authorization: "Bearer " + env.STRIPE_KEY } });
  const j = await r.json(); if (!r.ok) { const e = new Error("Stripe: " + ((j.error && j.error.message) || r.status)); e.stripe = j.error || {}; throw e; } return j;
}
// Stripe Tax product tax codes: shirts are clothing; mugs, magnets and posters are general tangible goods; shipping is shipping
const TAX_CODE = { shirt: "txcd_30011000", hoodie: "txcd_30011000" };   // everything else is general tangible goods (txcd_99999999)
const SHIPPING_TAX_CODE = "txcd_92010001";
async function verifyStripe(env, raw, header) {
  if (!env.STRIPE_WEBHOOK_SECRET || !header) return false;
  const parts = {}; header.split(",").forEach((p) => { const i = p.indexOf("="); const k = p.slice(0, i); (parts[k] = parts[k] || []).push(p.slice(i + 1)); });
  const t = parts.t && parts.t[0]; if (!t || Math.abs(Date.now() / 1000 - +t) > 600) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(t + "." + raw)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return (parts.v1 || []).some((v) => v.length === sig.length && [...v].reduce((d, c, i) => d | (c.charCodeAt(0) ^ sig.charCodeAt(i)), 0) === 0);
}

// ---- checking a cart
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
function address(t) {
  t = t || {};
  const a = { name: clean(t.name, 80), address1: clean(t.address1, 120), address2: clean(t.address2, 120), city: clean(t.city, 80), state_code: clean(t.state, 40).toUpperCase(), country_code: clean(t.country, 2).toUpperCase(), zip: clean(t.zip, 20), phone: clean(t.phone, 30) };
  if (!a.name || !a.address1 || !a.city || !/^[A-Z]{2}$/.test(a.country_code)) return null;
  if (["US", "CA", "AU"].includes(a.country_code) && !a.state_code) return null;
  if (a.country_code === "US" && !/^\d{5}(-\d{4})?$/.test(a.zip)) return null;
  return a;
}
async function lines(items) {
  if (!Array.isArray(items) || !items.length || items.length > 20) throw new Error("Your cart is empty.");
  const out = [];
  for (const it of items) {
    const p = product(String(it.p)), v = p && variant(p, +it.v), style = ART.STYLES.includes(it.s) && (!p || !p.styles || p.styles.includes(it.s)) ? it.s : null, q = Math.max(1, Math.min(25, parseInt(it.q, 10) || 1));
    if (!p || !v || !style) throw new Error("Something in your cart isn't sold any more. Remove it and try again.");
    const b = await bridge(String(it.b || ""));
    if (!b) throw new Error("A bridge in your cart couldn't be found.");
    if (!(await getTrace(b.key))) throw new Error("Something in your cart isn't sold any more. Remove it and try again.");
    out.push({ p: p.id, v: v.id, s: style, q, b: b.key, price: v.price, title: b.name + " · " + p.name + " (" + style + ")", label: v.label, art: artUrl(p, v, style, b.key), files: printFiles(p, v, style, b.key) });
  }
  return out;
}
async function rates(env, to, items) {
  const r = await pf(env, "POST", "/shipping/rates", { recipient: { address1: to.address1, city: to.city, country_code: to.country_code, state_code: to.state_code || undefined, zip: to.zip }, items: items.map((i) => ({ variant_id: i.v, quantity: i.q })), currency: "USD", locale: "en_US" });
  return r.map((x) => ({ id: x.id, name: x.name, rate: Math.round(parseFloat(x.rate) * 100), min: x.minDeliveryDays, max: x.maxDeliveryDays }));
}

// ---- fulfilment: called by the webhook and by the order page (Stripe: fulfil from both, exactly once).
// The order row is claimed with one conditional UPDATE, so only one caller ever goes on to Printful and the email.
async function fulfil(env, sessionId) {
  const s = await stripe(env, "/checkout/sessions/" + encodeURIComponent(sessionId));
  if (s.payment_status === "unpaid") return { done: false, status: "pending" };
  const id = (s.metadata || {}).order || s.client_reference_id;
  const o = await env.DB.prepare("SELECT * FROM store_orders WHERE id = ? AND stripe_session = ?").bind(id || "", s.id).first();
  if (!o) return { done: false, status: "unknown" };
  const tax = (s.total_details && s.total_details.amount_tax) || 0, total = s.amount_total || o.total, now = Date.now();
  const claim = await env.DB.prepare("UPDATE store_orders SET status = 'paid', stripe_pi = ?, tax = ?, total = ?, updated = ? WHERE id = ? AND status = 'pending'").bind(String(s.payment_intent || ""), tax, total, now, o.id).run();
  if (!claim.meta.changes) return { done: false, status: "already" };
  o.tax = tax; o.total = total;
  await submit(env, o);
  const m = mail(o, "Thank you! Your order is in.", "We've got your order. Each piece is printed just for you, usually within 2 to 7 working days, and we'll email you the tracking number the moment it ships.");
  await send(env, o.email, "Your Only Bridges order " + o.id, m.html, m.text).catch(() => {});
  return { done: true, status: "paid" };
}

// ---- sending an order to Printful, and the emails
async function submit(env, o) {
  const items = JSON.parse(o.items), to = JSON.parse(o.addr);
  const body = { external_id: o.id, shipping: o.ship_id, recipient: Object.assign({}, to, { email: o.email }),
    items: items.map((i) => ({ variant_id: i.v, quantity: i.q, retail_price: (i.price / 100).toFixed(2), name: i.title.slice(0, 120), files: i.files || [{ type: "default", url: i.art }] })),
    retail_costs: { currency: "USD", subtotal: (o.subtotal / 100).toFixed(2), shipping: (o.shipping / 100).toFixed(2), tax: (o.tax / 100).toFixed(2) },
    packing_slip: { message: "Thank you for supporting Only Bridges. Go cross something beautiful." } };
  try {
    const r = await pf(env, "POST", "/orders" + (env.STORE_CONFIRM === "auto" ? "?confirm=1" : ""), body);
    await env.DB.prepare("UPDATE store_orders SET printful_id = ?, printful_status = ?, status = ?, error = '', updated = ? WHERE id = ?").bind(String(r.id), r.status, env.STORE_CONFIRM === "auto" ? "production" : "review", Date.now(), o.id).run();
    return { ok: true, id: r.id, status: r.status };
  } catch (e) {
    await env.DB.prepare("UPDATE store_orders SET status = 'paid', error = ?, updated = ? WHERE id = ?").bind(String(e.message).slice(0, 300), Date.now(), o.id).run();
    return { ok: false, error: e.message };
  }
}
function mail(o, head, intro, extra) {
  const items = JSON.parse(o.items), link = SITE + "order.html?o=" + o.id + "&t=" + o.token;
  const rows = items.map((i) => "<tr><td style=\"padding:4px 0\">" + H(i.title) + "<br><small style=\"color:#52514e\">" + H(i.label) + " × " + i.q + "</small></td><td style=\"text-align:right\">" + money(i.price * i.q) + "</td></tr>").join("");
  const html = "<div style=\"font:16px/1.5 Arial,sans-serif;color:#1F2A36;max-width:560px\"><h2 style=\"margin:0 0 8px\">" + H(head) + "</h2><p>" + intro + "</p>" + (extra || "") +
    "<table style=\"width:100%;border-collapse:collapse;margin:14px 0\">" + rows + "<tr><td>Shipping</td><td style=\"text-align:right\">" + money(o.shipping) + "</td></tr><tr><td><b>Total</b></td><td style=\"text-align:right\"><b>" + money(o.total) + "</b></td></tr></table>" +
    "<p><a href=\"" + link + "\" style=\"background:#E8B04A;color:#1A1F27;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:bold\">See your order</a></p><p style=\"color:#6B7783;font-size:13px\">Order " + o.id + " · Only Bridges · Made to order and shipped by our print partner, Printful.</p></div>";
  return { html, text: head + "\n\n" + intro.replace(/<[^>]+>/g, "") + "\n\n" + items.map((i) => "- " + i.title + " (" + i.label + ") x" + i.q).join("\n") + "\n\nTotal " + money(o.total) + "\nYour order: " + link };
}

export async function store(req, env, url, path, h) {
  const { json, visitor, isMod } = h;
  const now = Date.now();
  const open = !!(env.STRIPE_KEY && env.PRINTFUL_KEY);

  if (req.method === "GET" && path === "/store/config") return json(req, { open, confirm: env.STORE_CONFIRM === "auto" ? "auto" : "review" }, 200, { "Cache-Control": "public, max-age=60" });

  const am = /^\/store\/art\/([a-z]+)-([a-z]+)(?:-([0-9a-f]{6}))?\/(.+)\.svg$/.exec(path);
  if (req.method === "GET" && am) {
    const cache = caches.default, ck = new Request(url.toString(), { method: "GET" });
    const hit = await cache.match(ck); if (hit) return hit;
    const kind = am[1], style = am[2], key = decodeURIComponent(am[4]);
    if (!KINDS[kind] || !ART.STYLES.includes(style)) return new Response("Unknown design", { status: 404 });
    const b = await bridge(key); if (!b) return new Response("Unknown bridge", { status: 404 });
    if (!(await getTrace(key))) return new Response("There is no photo line art for that design.", { status: 404 });
    const d = ART.design({ b, kind: kind === "mugdark" ? "mug" : kind, dark: kind === "mugdark", style, bg: am[3] ? "#" + am[3] : null });
    const res = new Response(d.svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } });
    await cache.put(ck, res.clone());
    return res;
  }

  if (req.method === "GET" && path === "/store/order") {
    const o = await env.DB.prepare("SELECT * FROM store_orders WHERE id = ?").bind(url.searchParams.get("o") || "").first();
    if (!o || o.token !== url.searchParams.get("t")) return json(req, { error: "That order couldn't be found." }, 404);
    if (open && o.status === "pending" && o.stripe_session) {
      try { const f = await fulfil(env, o.stripe_session); if (f.done || f.status === "already") Object.assign(o, await env.DB.prepare("SELECT * FROM store_orders WHERE id = ?").bind(o.id).first()); } catch (e) {}
    }
    if (open && o.printful_id && !["shipped", "canceled"].includes(o.status) && now - o.updated > 600e3) {
      try {
        const r = await pf(env, "GET", "/orders/@" + o.id);
        const ship = (r.shipments || []).map((s) => ({ carrier: s.carrier, service: s.service, number: s.tracking_number, url: s.tracking_url, at: s.ship_date }));
        const st = r.status === "fulfilled" || ship.length ? "shipped" : r.status === "canceled" ? "canceled" : r.status === "failed" ? "failed" : r.status === "draft" ? "review" : r.status === "onhold" ? "hold" : "production";
        await env.DB.prepare("UPDATE store_orders SET printful_status = ?, status = ?, tracking = ?, updated = ? WHERE id = ?").bind(r.status, st, JSON.stringify(ship), now, o.id).run();
        o.status = st; o.tracking = JSON.stringify(ship);
      } catch (e) {}
    }
    return json(req, { id: o.id, status: o.status, created: o.created, email: o.email.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + "•".repeat(Math.min(6, b.length)) + c), items: JSON.parse(o.items), subtotal: o.subtotal, shipping: o.shipping, tax: o.tax, total: o.total, ship: o.ship_name, tracking: JSON.parse(o.tracking || "[]"), city: (JSON.parse(o.addr) || {}).city || "" });
  }

  if (path.startsWith("/store/admin/")) {
    if (!isMod(req)) return json(req, { error: "Wrong moderator key." }, 403);
    if (req.method === "GET" && path === "/store/admin/orders") {
      const r = await env.DB.prepare("SELECT id, token, created, updated, status, email, name, items, subtotal, shipping, tax, total, ship_name, printful_id, printful_status, error FROM store_orders ORDER BY created DESC LIMIT 200").all();
      const sum = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(total) AS total FROM store_orders WHERE status NOT IN ('pending', 'canceled', 'expired')").first();
      return json(req, { orders: r.results.map((o) => Object.assign(o, { items: JSON.parse(o.items) })), paid: sum, open, confirm: env.STORE_CONFIRM === "auto" ? "auto" : "review" });
    }
    const b = await req.json().catch(() => ({}));
    if (path === "/store/admin/retry") {
      const o = await env.DB.prepare("SELECT * FROM store_orders WHERE id = ?").bind(b.id || "").first();
      if (!o || o.status !== "paid" || o.printful_id) return json(req, { error: "Only a paid order that didn't reach Printful can be sent again." }, 400);
      return json(req, await submit(env, o));
    }
    if (path === "/store/admin/confirm") {
      const o = await env.DB.prepare("SELECT * FROM store_orders WHERE id = ?").bind(b.id || "").first();
      if (!o || !o.printful_id) return json(req, { error: "That order isn't at Printful yet." }, 400);
      const r = await pf(env, "POST", "/orders/" + o.printful_id + "/confirm");
      await env.DB.prepare("UPDATE store_orders SET status = 'production', printful_status = ?, updated = ? WHERE id = ?").bind(r.status, now, o.id).run();
      return json(req, { ok: true, status: r.status });
    }
    if (path === "/store/admin/printful") {   // what the Printful token can see (names and ids only)
      const r = await fetch("https://api.printful.com/stores", { headers: { Authorization: "Bearer " + env.PRINTFUL_KEY } });
      const j = await r.json().catch(() => ({}));
      return json(req, { http: r.status, stores: Array.isArray(j.result) ? j.result.map((s) => ({ id: s.id, name: s.name, type: s.type })) : [], error: j.error ? j.error.message || j.error.reason : (Array.isArray(j.result) ? "" : String(j.result || "")).slice(0, 200), picked: await pfStore(env).catch(() => null) });
    }
    if (path === "/store/admin/hook") {
      if (!env.PRINTFUL_HOOK) return json(req, { error: "Set the PRINTFUL_HOOK secret first." }, 400);
      const r = await pf(env, "POST", "/webhooks", { url: WALL + "/store/printful/" + env.PRINTFUL_HOOK, types: ["package_shipped", "order_failed", "order_canceled", "order_put_hold", "order_updated"] });
      return json(req, { ok: true, types: r.types });
    }
    return json(req, { error: "not found" }, 404);
  }

  if (req.method === "POST" && path === "/store/stripe") {
    const raw = await req.text();
    if (!(await verifyStripe(env, raw, req.headers.get("Stripe-Signature")))) return new Response("Bad signature", { status: 400 });
    const ev = JSON.parse(raw), s = ev.data && ev.data.object;
    if ((ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") && s && s.id) {
      try { await fulfil(env, s.id); } catch (e) { return new Response("Try again", { status: 500 }); }   // Stripe retries on errors
    }
    if (ev.type === "checkout.session.async_payment_failed" && s) await env.DB.prepare("UPDATE store_orders SET status = 'failed', error = 'The payment did not go through.', updated = ? WHERE stripe_session = ? AND status = 'pending'").bind(now, s.id).run();
    if (ev.type === "checkout.session.expired" && s) await env.DB.prepare("UPDATE store_orders SET status = 'expired', updated = ? WHERE stripe_session = ? AND status = 'pending'").bind(now, s.id).run();
    return json(req, { received: true });
  }

  const hm = /^\/store\/printful\/([A-Za-z0-9_-]{16,})$/.exec(path);
  if (req.method === "POST" && hm) {
    if (!env.PRINTFUL_HOOK || hm[1] !== env.PRINTFUL_HOOK) return new Response("Not found", { status: 404 });
    const ev = await req.json().catch(() => ({})), d = ev.data || {}, ord = d.order || {};
    const o = ord.external_id ? await env.DB.prepare("SELECT * FROM store_orders WHERE id = ?").bind(ord.external_id).first() : null;
    if (!o) return json(req, { ok: true });
    if (ev.type === "package_shipped") {
      const sh = d.shipment || {}, t = JSON.parse(o.tracking || "[]");
      t.push({ carrier: sh.carrier, service: sh.service, number: sh.tracking_number, url: sh.tracking_url, at: sh.ship_date });
      await env.DB.prepare("UPDATE store_orders SET status = 'shipped', printful_status = ?, tracking = ?, updated = ? WHERE id = ?").bind(ord.status || "fulfilled", JSON.stringify(t), now, o.id).run();
      const m = mail(o, "Your bridge is on its way", "Good news: your order has shipped" + (sh.carrier ? " with " + H(sh.carrier) : "") + ".",
        sh.tracking_url ? "<p><a href=\"" + H(sh.tracking_url) + "\">Track your package" + (sh.tracking_number ? " (" + H(sh.tracking_number) + ")" : "") + "</a></p>" : "");
      await send(env, o.email, "Shipped: your Only Bridges order " + o.id, m.html, m.text).catch(() => {});
    } else {
      const st = { order_failed: "failed", order_canceled: "canceled", order_put_hold: "hold" }[ev.type];
      if (st) await env.DB.prepare("UPDATE store_orders SET status = ?, printful_status = ?, error = ?, updated = ? WHERE id = ?").bind(st, ord.status || st, clean(d.reason || "", 300), now, o.id).run();
      else if (ev.type === "order_updated" && ord.status) await env.DB.prepare("UPDATE store_orders SET printful_status = ?, status = CASE WHEN ? = 'inprocess' OR ? = 'pending' THEN 'production' ELSE status END, updated = ? WHERE id = ?").bind(ord.status, ord.status, ord.status, now, o.id).run();
    }
    return json(req, { ok: true });
  }

  if (req.method === "POST" && (path === "/store/quote" || path === "/store/checkout")) {
    if (!open) return json(req, { error: "The shop opens very soon. Your cart will keep until then." }, 503);
    const b = await req.json().catch(() => ({}));
    const who = await visitor(req, env);
    const hits = await env.DB.prepare("SELECT COUNT(*) AS n FROM store_hits WHERE who = ? AND t > ?").bind(who, now - 3600e3).first();
    if (hits.n >= 60) return json(req, { error: "Too many tries. Wait a little and try again." }, 429);
    await env.DB.prepare("INSERT INTO store_hits (who, t) VALUES (?, ?)").bind(who, now).run();
    const to = address(b.to); if (!to) return json(req, { error: "Check the delivery address: name, street, city, country, and the state and ZIP code in the U.S." }, 400);
    let items; try { items = await lines(b.items); } catch (e) { return json(req, { error: e.message }, 400); }
    const subtotal = items.reduce((s, i) => s + i.price * i.q, 0);
    let opts; try { opts = await rates(env, to, items); } catch (e) { return json(req, { error: "Shipping couldn't be worked out for that address. Check it and try again. (" + e.message + ")" }, 400); }
    if (path === "/store/quote") return json(req, { subtotal, options: opts, items: items.map((i) => ({ title: i.title, label: i.label, price: i.price, q: i.q })) });
    const ship = opts.find((x) => x.id === b.ship) || opts[0];
    const email = clean(b.email, 120);
    if (!/^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[a-z]{2,24}$/i.test(email)) return json(req, { error: "Enter your email address for the receipt and tracking." }, 400);
    const id = "OB-" + rand(4).toUpperCase(), token = rand(16), total = subtotal + ship.rate;
    await env.DB.prepare("INSERT INTO store_orders (id, token, created, updated, status, email, name, addr, items, subtotal, shipping, tax, total, ship_id, ship_name, who) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)")
      .bind(id, token, now, now, email, to.name, JSON.stringify(to), JSON.stringify(items), subtotal, ship.rate, total, ship.id, ship.name + (ship.min ? " (" + ship.min + "-" + ship.max + " days)" : ""), who).run();
    let s;
    try {
      const taxOn = env.STRIPE_TAX !== "0";
      const addr = { line1: to.address1, line2: to.address2 || undefined, city: to.city, state: to.state_code || undefined, postal_code: to.zip || undefined, country: to.country_code };
      const cus = await stripe(env, "/customers", { email, name: to.name, phone: to.phone || undefined, address: addr, shipping: { name: to.name, phone: to.phone || undefined, address: addr }, metadata: { order: id } });
      const session = (tax) => {
        const li = {}; items.forEach((i, k) => { li[k] = { quantity: i.q, price_data: { currency: "usd", unit_amount: i.price, tax_behavior: tax ? "exclusive" : undefined,
          product_data: { name: i.title.slice(0, 250), description: i.label, tax_code: tax ? TAX_CODE[(product(i.p) || {}).kind] || "txcd_99999999" : undefined } } }; });
        return stripe(env, "/checkout/sessions", {
          mode: "payment", customer: cus.id, client_reference_id: id, line_items: li,
          success_url: SITE + "order.html?o=" + id + "&t=" + token, cancel_url: SITE + "cart.html?cancelled=1",
          shipping_options: { 0: { shipping_rate_data: { type: "fixed_amount", display_name: ship.name.slice(0, 100), fixed_amount: { amount: ship.rate, currency: "usd" },
            tax_behavior: tax ? "exclusive" : undefined, tax_code: tax ? SHIPPING_TAX_CODE : undefined } } },
          metadata: { order: id }, payment_intent_data: { metadata: { order: id }, description: "Only Bridges order " + id },
          automatic_tax: tax ? { enabled: "true" } : undefined,
        });
      };
      // Stripe Tax is on unless STRIPE_TAX = "0"; if Tax isn't set up in the Stripe account yet, the order still goes through without it
      try { s = await session(taxOn); } catch (e) { if (taxOn && /tax/i.test(e.message)) s = await session(false); else throw e; }
    } catch (e) {
      await env.DB.prepare("UPDATE store_orders SET status = 'expired', error = ? WHERE id = ?").bind(String(e.message).slice(0, 300), id).run();
      return json(req, { error: "Payment couldn't be started. Try again in a minute." }, 502);
    }
    await env.DB.prepare("UPDATE store_orders SET stripe_session = ? WHERE id = ?").bind(s.id, id).run();
    return json(req, { ok: true, url: s.url, id });
  }
  return null;
}
