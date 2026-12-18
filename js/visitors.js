// Owner-only view: site visits (counted without names, emails or IP addresses) and customer analysis.
import { api } from "./api.js";
import { esc, money } from "./ui.js";

const IST = "Asia/Kolkata";
const whole = (n) => money(Math.round(n));
const percent = (n) => `${Math.round(n)}%`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const isLost = (o) => ["rejected", "cancelled"].includes(o.status);
const dayKey = (date) => new Date(date).toLocaleDateString("en-CA", { timeZone: IST });
const PAGE_NAMES = {
  "#/": "Home", "#/p": "Product pages", "#/c": "Category pages", "#/shop": "Shop", "#/search": "Search", "#/bag": "Bag",
  "#/checkout": "Checkout", "#/orders": "My orders", "#/account": "Account", "#/wishlist": "Wishlist", "#/deals": "Deals",
  "#/help": "Help", "#/membership": "Membership", "#/games": "Holiday games", "#/other": "Other",
};
const SOURCE_NAMES = { direct: "Direct or app", "instagram.com": "Instagram", "l.instagram.com": "Instagram", ig: "Instagram",
  "google.com": "Google", "google.co.in": "Google", "facebook.com": "Facebook", "m.facebook.com": "Facebook", "l.facebook.com": "Facebook",
  "t.co": "X (Twitter)", "youtube.com": "YouTube", "bing.com": "Bing", "wa.me": "WhatsApp", whatsapp: "WhatsApp" };

const table = (head, rows, empty) => (rows.length
  ? `<div class="size-table-wrap"><table class="size-table"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`
  : `<p class="muted small">${esc(empty)}</p>`);
const panel = (title, inner, cls = "") => `<section class="panel ${cls}"><h3>${esc(title)}</h3>${inner}</section>`;
const tile = (label, text, extra = "") => `<div class="stat"><span class="mono muted">${esc(label)}</span><strong>${text}</strong>${extra}</div>`;
const change = (now, before) => {
  if (before === null || before === undefined || !before) return "";
  const delta = Math.round(((now - before) / before) * 100);
  return `<small class="muted">${delta >= 0 ? "Up" : "Down"} ${Math.abs(delta)}% vs previous</small>`;
};

function sourceName(source) {
  if (SOURCE_NAMES[source]) return SOURCE_NAMES[source];
  if (/(^|\.)google\./.test(source)) return "Google";
  if (/instagram/.test(source)) return "Instagram";
  if (/facebook|fb/.test(source)) return "Facebook";
  return source;
}

function merge(rows, keyOf, valueOf) {
  const map = new Map();
  rows.forEach((r) => map.set(keyOf(r), (map.get(keyOf(r)) || 0) + valueOf(r)));
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

function dailyChart(stats, days) {
  const byDay = new Map(stats.daily.map((d) => [d.day, d]));
  const keys = [];
  const count = days || Math.max(1, Math.min(365, Math.ceil((Date.now() - new Date(stats.first_visit || Date.now())) / 86400000) + 1));
  for (let i = count - 1; i >= 0; i -= 1) keys.push(dayKey(Date.now() - i * 86400000));
  const rows = keys.map((key) => ({ key, label: new Date(`${key}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), ...(byDay.get(key) || { views: 0, visits: 0, visitors: 0 }) }));
  const max = Math.max(...rows.map((r) => r.visitors), 1);
  return { rows, html: `<div class="chart">
    <div class="chart-area">
      <span class="chart-max mono">${max}</span>
      <div class="chart-plot" id="visit-plot">${rows.map((r, i) => `<button type="button" class="bar-col" data-i="${i}" aria-label="${esc(r.label)}: ${plural(r.visitors, "visitor")}, ${plural(r.views, "page view")}"><i style="height:${r.visitors ? Math.max((r.visitors / max) * 100, 2) : 0}%"></i></button>`).join("")}</div>
      <div class="chart-tip" id="visit-tip" hidden></div>
    </div>
    <div class="chart-x mono"><span>${esc(rows[0]?.label || "")}</span><span>${esc(rows.length > 1 ? rows[rows.length - 1].label : "")}</span></div>
  </div>` };
}

function bindChart(body, rows) {
  const plot = body.querySelector("#visit-plot");
  const tip = body.querySelector("#visit-tip");
  if (!plot) return;
  const show = (button) => {
    const r = rows[Number(button.dataset.i)];
    tip.textContent = `${r.label}: ${plural(r.visitors, "visitor")} · ${plural(r.visits, "visit")} · ${plural(r.views, "page view")}`;
    tip.hidden = false;
    const box = button.getBoundingClientRect();
    const area = plot.parentElement.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(box.left - area.left + box.width / 2, half), area.width - half)}px`;
  };
  ["mouseover", "focusin", "click"].forEach((type) => plot.addEventListener(type, (e) => { const b = e.target.closest(".bar-col"); if (b) show(b); }));
  plot.addEventListener("mouseleave", () => { tip.hidden = true; });
  plot.addEventListener("focusout", () => { tip.hidden = true; });
}

/** Customer numbers from orders and sign-ups. Staff test orders (the owner account) are left out. */
function customerFigures(orders, profiles, days) {
  const staff = new Set(profiles.filter((p) => p.role !== "customer").map((p) => p.id));
  const customers = profiles.filter((p) => p.role === "customer");
  const start = days ? Date.now() - days * 86400000 : 0;
  const inPeriod = (date) => new Date(date).getTime() >= start;
  const real = orders.filter((o) => !staff.has(o.user_id) && !isLost(o)).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const byCustomer = new Map();
  real.forEach((o) => {
    const c = byCustomer.get(o.user_id) || { orders: [], spend: 0, name: "", city: "" };
    c.orders.push(o);
    c.spend += o.total_inr;
    c.name = o.customer_name;
    c.city = o.city;
    byCustomer.set(o.user_id, c);
  });
  const all = [...byCustomer.values()];
  const periodOrders = real.filter((o) => inPeriod(o.created_at));
  const firstOrder = new Map(all.map((c) => [c.orders[0].user_id, c.orders[0].id]));
  const newOrders = periodOrders.filter((o) => firstOrder.get(o.user_id) === o.id).length;
  const repeaters = all.filter((c) => c.orders.length > 1);
  const gaps = repeaters.map((c) => (new Date(c.orders[1].created_at) - new Date(c.orders[0].created_at)) / 86400000);
  const buyersInPeriod = new Set(periodOrders.map((o) => o.user_id));
  return {
    signedUp: customers.length,
    newSignups: customers.filter((p) => inPeriod(p.created_at)).length,
    buyers: all.length,
    neverOrdered: customers.filter((p) => !byCustomer.has(p.id)).length,
    buyersInPeriod: buyersInPeriod.size,
    periodOrders: periodOrders.length,
    newOrders,
    returningOrders: periodOrders.length - newOrders,
    repeatRate: all.length ? (repeaters.length / all.length) * 100 : 0,
    ordersEach: all.length ? real.length / all.length : 0,
    lifetime: all.length ? all.reduce((s, c) => s + c.spend, 0) / all.length : 0,
    gapDays: gaps.length ? gaps.reduce((s, g) => s + g, 0) / gaps.length : null,
    top: all.sort((a, b) => b.spend - a.spend).slice(0, 10),
    cities: merge(all, (c) => (c.city || "").trim() || "Unknown", () => 1).slice(0, 10),
  };
}

export async function drawVisitors(body, ctx) {
  const [orders, profiles] = await Promise.all([api.reportOrders(), api.customerProfiles()]);
  const products = new Map(ctx.store.products.map((p) => [p.slug, p.name]));
  const periods = [[7, "7 days"], [30, "30 days"], [90, "90 days"], [0, "All time"]];

  const draw = async (days) => {
    body.innerHTML = `<p class="muted">Loading…</p>`;
    const stats = await api.visitStats(days);
    const c = customerFigures(orders, profiles, days);
    const prev = stats.prev || {};
    const chart = dailyChart(stats, days);
    const conversion = stats.visitors ? (c.buyersInPeriod / stats.visitors) * 100 : 0;
    const devices = stats.devices.map((d) => [d.device[0].toUpperCase() + d.device.slice(1), `${percent((d.visitors / Math.max(stats.visitors, 1)) * 100)} of visitors`]);
    const busiest = [...stats.hours].sort((a, b) => b.visits - a.visits).slice(0, 5)
      .map((h) => [new Date(2026, 0, 1, h.hour).toLocaleTimeString("en-IN", { hour: "numeric", hour12: true }), plural(h.visits, "visit")]);
    const funnel = [
      ["Visitors", stats.visitors],
      ["Looked at a product", stats.product_visitors],
      ["Signed in", stats.signed_in_visitors],
      ["Placed an order", c.buyersInPeriod],
    ];

    body.innerHTML = `<div class="chips">${periods.map(([d, label]) => `<button class="chip ${d === days ? "on" : ""}" data-days="${d}">${label}</button>`).join("")}</div>
      <h3 class="mono kicker">Site visits</h3>
      <div class="stats">
        ${tile("Visitors", stats.visitors, change(stats.visitors, prev.visitors))}
        ${tile("New visitors", stats.new_visitors)}
        ${tile("Visits", stats.visits)}
        ${tile("Page views", stats.views, change(stats.views, prev.views))}
        ${tile("Pages per visit", stats.visits ? (stats.views / stats.visits).toFixed(1) : "0")}
        ${tile("Visitors who ordered", percent(conversion))}
      </div>
      <section class="panel chart-panel"><h3>Visitors per day</h3>${chart.html}</section>
      <div class="report-grid">
        ${panel("From visitor to order", table(["Step", "People", "Of visitors"], funnel.map(([k, n]) => [k, String(n), stats.visitors ? percent((n / stats.visitors) * 100) : "–"]), "No visits yet."))}
        ${panel("Where visitors come from", table(["Source", "Visits"], merge(stats.sources, (s) => sourceName(s.source), (s) => s.visits).map(([k, n]) => [k, String(n)]), "No visits yet."))}
        ${panel("Most viewed products", table(["Product", "Visitors", "Views"], stats.products.map((p) => [products.get(p.slug) || p.slug, String(p.visitors), String(p.views)]), "No product views yet."))}
        ${panel("Pages", table(["Page", "Views"], merge(stats.pages, (p) => PAGE_NAMES[p.page] || p.page, (p) => p.views).map(([k, n]) => [k, String(n)]), "No visits yet."))}
        ${panel("Devices", table(["Device", "Share"], devices, "No visits yet."))}
        ${panel("Busiest hours", table(["Hour (IST)", "Visits"], busiest, "No visits yet."))}
      </div>

      <h3 class="mono kicker">Customers</h3>
      <div class="stats">
        ${tile("Signed up", c.signedUp, `<small class="muted">${c.newSignups} new in this period</small>`)}
        ${tile("Have ordered", c.buyers, `<small class="muted">${c.neverOrdered} signed up but never ordered</small>`)}
        ${tile("Repeat customers", percent(c.repeatRate))}
        ${tile("Orders per customer", c.ordersEach.toFixed(1))}
        ${tile("Average lifetime spend", whole(c.lifetime))}
        ${tile("Days to second order", c.gapDays === null ? "–" : Math.round(c.gapDays))}
      </div>
      <div class="report-grid">
        ${panel("Orders in this period", table(["", "Orders"], [["From new customers", String(c.newOrders)], ["From returning customers", String(c.returningOrders)], ["Customers who ordered", String(c.buyersInPeriod)]], ""))}
        ${panel("Top customers (all time)", table(["Customer", "Orders", "Spent", "Last order"], c.top.map((t) => [`${t.name}${t.city ? `, ${t.city}` : ""}`, String(t.orders.length), whole(t.spend), new Date(t.orders[t.orders.length - 1].created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST })]), "No orders yet."))}
        ${panel("Where customers live", table(["City", "Customers"], c.cities.map(([k, n]) => [k, String(n)]), "No orders yet."))}
      </div>
      <p class="muted small">Visits are counted from ${stats.first_visit ? new Date(stats.first_visit).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: IST }) : "today"}. A visitor is one browser: no names, emails or IP addresses are recorded, browsers that ask not to be tracked aren't counted, and neither are staff accounts. Visits are kept for 13 months. Customer figures leave out declined and cancelled orders and the owner's own test orders.</p>`;
    body.querySelectorAll("[data-days]").forEach((button) => button.addEventListener("click", () => draw(Number(button.dataset.days))));
    bindChart(body, chart.rows);
  };
  await draw(30);
}
