// Owner-only Campaigns tab: what each campaign sold, what it cost, and what it earned.
import { api } from "./api.js";
import { esc, money, toast, openModal } from "./ui.js";
import { withDefaults } from "./margin.js";
import { isCounted, isLost, itemCoster, orderEconomics, totals, campaignOrders } from "./profit.js";

const whole = (n) => (Math.round(n) < 0 ? `-${money(-Math.round(n))}` : money(Math.round(n)));
const percent = (n) => `${Math.round(n)}%`;
const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const spendOf = (c) => (c.costs || []).reduce((sum, line) => sum + (Number(line.amount_inr) || 0), 0);
const GROUP_NAMES = { "christmas game": "Christmas game prizes", "review thank-you": "Review thank-you coupons", gift: "Gifts to people you know" };

export async function drawCampaigns(body, ctx) {
  const [campaigns, orders, coupons, record, overrides] = await Promise.all([
    api.campaigns(), api.reportOrders(), api.coupons(), api.costs(), api.productCosts(),
  ]);
  const products = ctx.store.products;
  const costs = withDefaults(record.costs);
  const costOf = itemCoster(costs, products, overrides);
  const today = todayIST();

  const report = (c) => {
    const mine = campaignOrders(c, orders, coupons, products);
    const counted = mine.filter(isCounted);
    const waiting = mine.filter((o) => o.status === "pending");
    const lost = mine.filter(isLost);
    const t = totals(counted.map((o) => orderEconomics(o, costs, costOf, products)));
    const spend = spendOf(c);
    const profit = t.profit - spend;
    const groups = (c.coupon_notes || []).map((note) => {
      const list = coupons.filter((k) => k.note === note);
      return [`${GROUP_NAMES[note] || note} handed out`, `${list.length} given · ${list.filter((k) => k.used_count > 0).length} used`];
    });
    const codes = new Map();
    counted.filter((o) => o.coupon_code).forEach((o) => {
      const key = (c.coupon_codes || []).includes(o.coupon_code) ? o.coupon_code : (GROUP_NAMES[coupons.find((k) => k.code === o.coupon_code)?.note] || "Other coupons");
      const row = codes.get(key) || { orders: 0, discount: 0 };
      row.orders += 1;
      row.discount += o.coupon_discount_inr || 0;
      codes.set(key, row);
    });
    return { t, spend, profit, margin: t.net > 0 ? (profit / t.net) * 100 : 0, roi: spend > 0 ? (t.profit / spend) : null, waiting, lost, groups, codes };
  };

  const state = (c) => (today < c.starts_on ? ["Upcoming", "upcoming"] : today > c.ends_on ? ["Ended", "ended"] : ["Running", "running"]);
  const tile = (label, value, extra = "") => `<div class="stat"><span class="mono muted">${label}</span><strong>${value}</strong>${extra}</div>`;
  const rows = (list) => `<table class="rank-table"><tbody>${list.map(([k, v, strong]) => `<tr class="${strong ? "strong" : ""}"><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>`;

  const card = (c) => {
    const r = report(c);
    const [label, cls] = state(c);
    return `<article class="panel campaign">
      <header class="row-between">
        <div><h3>${esc(c.name)}</h3><p class="muted small">${day(c.starts_on)} to ${day(c.ends_on)} <span class="camp-state ${cls}">${label}</span></p>${c.note ? `<p class="small">${esc(c.note)}</p>` : ""}</div>
        <div class="row"><button class="btn small" data-edit="${esc(c.id)}">Edit</button><button class="btn small ghost" data-del="${esc(c.id)}">Delete</button></div>
      </header>
      <div class="stats">
        ${tile("Orders", r.t.orders, `<small class="muted">${r.t.units} items${r.waiting.length ? ` · ${r.waiting.length} waiting` : ""}${r.lost.length ? ` · ${r.lost.length} cancelled` : ""}</small>`)}
        ${tile("Sales after discounts", whole(r.t.goods), `<small class="muted">${whole(r.t.list)} at full price</small>`)}
        ${tile("Discounts given", `-${whole(r.t.discounts)}`, `<small class="muted">Coupons ${whole(r.t.coupon)} · Members ${whole(r.t.member)} · UPI ${whole(r.t.other)}</small>`)}
        ${tile("Campaign costs", `-${whole(r.spend)}`)}
        ${tile("Profit after everything", whole(r.profit), r.roi !== null ? `<small class="muted">Each ₹1 spent brought ${money(Math.round(r.roi * 100) / 100)} profit</small>` : "")}
        ${tile("Margin", percent(r.margin))}
      </div>
      <div class="report-grid">
        <section><h4>Money in and out</h4>${rows([
          ["Sales at full price", whole(r.t.list)], ["Coupon discounts", `-${whole(r.t.coupon)}`], ["Member discounts", `-${whole(r.t.member)}`], ["UPI and other discounts", `-${whole(r.t.other)}`],
          ["Shipping and COD fees charged", whole(r.t.shippingIn)], ...(r.t.gst ? [["GST", `-${whole(r.t.gst)}`]] : []),
          ["Making the products", `-${whole(r.t.making)}`], ["Courier and returns", `-${whole(r.t.courier + r.t.returns)}`], ["Payment fees", `-${whole(r.t.fees)}`], ...(r.t.ads ? [["Ads per order", `-${whole(r.t.ads)}`]] : []),
          ["Profit before campaign costs", whole(r.t.profit), true], ["Campaign costs", `-${whole(r.spend)}`], ["Profit after campaign costs", whole(r.profit), true],
        ])}</section>
        <section><h4>Campaign costs</h4>${(c.costs || []).length ? rows(c.costs.map((l) => [l.label, whole(Number(l.amount_inr) || 0)])) : '<p class="muted small">None added yet. Use Edit to add ad spend, giveaways, samples or anything else.</p>'}</section>
        <section><h4>Coupons</h4>${r.codes.size || r.groups.length ? rows([...[...r.codes.entries()].map(([k, v]) => [k, `${v.orders} order${v.orders === 1 ? "" : "s"} · ${whole(v.discount)} off`]), ...r.groups]) : '<p class="muted small">No coupons used yet.</p>'}</section>
      </div>
    </article>`;
  };

  const draw = () => {
    body.innerHTML = `<div class="row-between"><p class="muted small">An order counts for a campaign when it was placed in the campaign's dates and used one of its coupons or bought from its collections. Profit uses your Margin tab costs.</p><button class="btn primary small" id="camp-new">New campaign</button></div>
      ${campaigns.length ? [...campaigns].sort((a, b) => b.starts_on.localeCompare(a.starts_on)).map(card).join("") : '<p class="panel muted">No campaigns yet.</p>'}`;
    body.querySelector("#camp-new").addEventListener("click", () => edit(null));
    body.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => edit(campaigns.find((c) => c.id === b.dataset.edit))));
    body.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
      const c = campaigns.find((x) => x.id === b.dataset.del);
      if (!confirm(`Delete the campaign "${c.name}"? Its orders and coupons stay; only this report and its cost lines are removed.`)) return;
      try {
        await api.deleteCampaign(c.id);
        campaigns.splice(campaigns.indexOf(c), 1);
        toast("Campaign deleted");
        draw();
      } catch (error) {
        toast(error.message, "bad");
      }
    }));
  };

  const edit = (c) => {
    const value = c ? structuredClone(c) : { name: "", starts_on: today, ends_on: today, coupon_codes: [], coupon_notes: [], collections: [], costs: [], note: "" };
    const storeCodes = coupons.filter((k) => !k.owner_user && k.note !== "gift").map((k) => k.code);
    const groups = [...new Set(coupons.filter((k) => (k.owner_user || k.note === "gift") && k.note).map((k) => k.note))];
    const collections = [...new Set(products.map((p) => p.collection).filter(Boolean))];
    const checks = (name, list, chosen, labelOf = (x) => x) => list.length
      ? `<div class="pick-list">${list.map((x) => `<label class="check"><input type="checkbox" name="${name}" value="${esc(x)}" ${chosen.includes(x) ? "checked" : ""}><span>${esc(labelOf(x))}</span></label>`).join("")}</div>`
      : '<p class="muted small">None yet.</p>';
    const costRow = (l = { label: "", amount_inr: "" }) => `<div class="cost-line"><input data-cl="label" maxlength="60" placeholder="What it was, e.g. Instagram ads" value="${esc(l.label)}"><input data-cl="amount_inr" type="number" min="0" step="1" placeholder="₹" value="${esc(l.amount_inr)}"><button type="button" class="pf-x" data-cl-del aria-label="Remove this cost">×</button></div>`;
    openModal(`<h2>${c ? "Edit campaign" : "New campaign"}</h2>
      <form class="form" id="camp-form">
        <label class="field"><span>Name</span><input name="name" required maxlength="80" value="${esc(value.name)}" placeholder="Diwali 2027"></label>
        <div class="cols"><label class="field"><span>Starts</span><input name="starts_on" type="date" required value="${esc(value.starts_on)}"></label><label class="field"><span>Ends</span><input name="ends_on" type="date" required value="${esc(value.ends_on)}"></label></div>
        <h4>Coupon codes</h4>${checks("code", storeCodes, value.coupon_codes)}
        <h4>Personal coupon groups</h4><p class="muted small">Coupons made for one customer each, like game prizes.</p>${checks("group", groups, value.coupon_notes, (x) => GROUP_NAMES[x] || x)}
        <h4>Collections</h4>${checks("collection", collections, value.collections)}
        <h4>Campaign costs</h4><p class="muted small">Money spent on the campaign itself: ads, influencers, giveaways, samples, printing posters.</p>
        <div id="cost-lines">${(value.costs.length ? value.costs : [undefined]).map(costRow).join("")}</div>
        <button type="button" class="btn small" id="cost-add">Add a cost</button>
        <label class="field"><span>Note (optional)</span><textarea name="note" rows="2" maxlength="500">${esc(value.note || "")}</textarea></label>
        <p class="error" id="camp-error" hidden></p>
        <button class="btn primary wide">Save campaign</button>
      </form>`, (modal, close) => {
      const form = modal.querySelector("#camp-form");
      const lines = modal.querySelector("#cost-lines");
      const bindLines = () => lines.querySelectorAll("[data-cl-del]").forEach((b) => { b.onclick = () => { b.parentElement.remove(); }; });
      bindLines();
      modal.querySelector("#cost-add").addEventListener("click", () => { lines.insertAdjacentHTML("beforeend", costRow()); bindLines(); });
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const error = modal.querySelector("#camp-error");
        const picked = (name) => [...form.querySelectorAll(`[name="${name}"]:checked`)].map((x) => x.value);
        const values = {
          name: form.elements.name.value.trim(), starts_on: form.elements.starts_on.value, ends_on: form.elements.ends_on.value,
          coupon_codes: picked("code"), coupon_notes: picked("group"), collections: picked("collection"), note: form.elements.note.value.trim(),
          costs: [...lines.querySelectorAll(".cost-line")].map((row) => ({ label: row.querySelector('[data-cl="label"]').value.trim(), amount_inr: Math.max(Math.round(Number(row.querySelector('[data-cl="amount_inr"]').value) || 0), 0) }))
            .filter((l) => l.label || l.amount_inr),
        };
        if (values.ends_on < values.starts_on) { error.textContent = "The end date must be on or after the start date."; error.hidden = false; return; }
        if (values.costs.some((l) => !l.label)) { error.textContent = "Give each cost a short description."; error.hidden = false; return; }
        try {
          const saved = await api.saveCampaign(c ? { id: c.id, ...values } : values);
          if (c) Object.assign(c, saved); else campaigns.push(saved);
          close();
          toast("Campaign saved");
          draw();
        } catch (e) {
          error.textContent = e.message;
          error.hidden = false;
        }
      });
    });
  };

  draw();
}
