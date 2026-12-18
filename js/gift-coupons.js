// Coupons tab: a one-use coupon for someone the owner knows, sent from the owner's own WhatsApp.
import { api } from "./api.js";
import { esc, money, toast } from "./ui.js";

const SITE = "https://wearafterhours.store";
const digitsOf = (text) => {
  const d = String(text || "").replace(/\D/g, "");
  const ten = d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
};
const nameCode = (name) => {
  const base = String(name || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "GIFT";
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
  return `${base}${tail}`;
};
const dayText = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const offText = (c) => (c.kind === "percent" ? `${c.value}% off${c.max_discount_inr ? ` (up to ${money(c.max_discount_inr)})` : ""}` : `${money(c.value)} off`);

/** The WhatsApp message. Friendly, personal, one clear code, no pressure. */
export function giftMessage(c) {
  const first = (c.gift_name || "").trim().split(/\s+/)[0] || "there";
  const min = c.min_order_inr ? ` on orders over ${money(c.min_order_inr)}` : "";
  const until = c.expires_at ? ` It's valid till ${dayText(c.expires_at)}.` : "";
  return `Hi ${first}! A small gift from Wear.AfterHours: ${offText(c)} on our graphic tees and hoodies${min}.\n\nYour code: *${c.code}*\nJust enter it at checkout. It works once.${until}\n\n${SITE}\n\nNo pressure at all, just wanted you to have it. 🙂`;
}
const waLink = (c) => `https://wa.me/91${c.gift_phone}?text=${encodeURIComponent(giftMessage(c))}`;

export function drawGiftCoupons(area, gifts, redraw) {
  const now = new Date();
  const state = (c) => (c.used_count >= (c.usage_limit || 1) ? ["Used", "delivered"] : !c.active ? ["Off", "rejected"] : c.expires_at && new Date(c.expires_at) < now ? ["Expired", "rejected"] : [c.gift_sent_at ? "Sent, not used yet" : "Not sent yet", "pending"]);
  area.innerHTML = `<form id="gift-form" class="panel form">
      <h3>Gift a coupon to someone you know</h3>
      <p class="muted small">Makes a one-time code just for them, then opens WhatsApp with a friendly message ready. You check it and press Send yourself. Only send to people who know you and would be happy to hear from you.</p>
      <div class="cols">
        <label class="field"><span>Their name</span><input name="name" required maxlength="60" autocomplete="off" placeholder="Priya Sharma"></label>
        <label class="field"><span>Their WhatsApp number</span><input name="phone" required inputmode="tel" maxlength="16" autocomplete="off" placeholder="98765 43210"></label>
      </div>
      <div class="cols">
        <label class="field"><span>Type</span><select name="kind"><option value="percent">Percent off</option><option value="flat">Rupees off</option></select></label>
        <label class="field"><span>Amount</span><input name="value" type="number" min="1" step="1" required value="10"></label>
      </div>
      <div class="cols">
        <label class="field"><span>Maximum discount (₹, for percent)</span><input name="max" type="number" min="1" step="1" value="150"></label>
        <label class="field"><span>Minimum order (₹)</span><input name="min" type="number" min="0" step="1" value="0"></label>
      </div>
      <div class="cols">
        <label class="field"><span>Valid for (days)</span><input name="days" type="number" min="1" max="365" step="1" required value="30"></label>
        <label class="field"><span>Code</span><input name="code" required minlength="3" maxlength="20" pattern="[A-Za-z0-9]+" autocomplete="off"></label>
      </div>
      <div class="gift-preview" id="gift-preview" aria-live="polite"></div>
      <p class="error" id="gift-error" hidden></p>
      <button class="btn primary wide">Create and open WhatsApp</button>
    </form>
    <section class="panel">
      <h3>Gifts you've given</h3>
      ${gifts.length ? `<div class="gift-list">${gifts.map((c) => {
        const [label, cls] = state(c);
        const open = label !== "Used" && cls === "pending";
        return `<article class="gift-row">
          <div class="grow"><strong>${esc(c.gift_name || "Someone")}</strong> <span class="mono small">${esc(c.code)}</span>
            <p class="muted small">${esc(offText(c))}${c.min_order_inr ? `, orders over ${money(c.min_order_inr)}` : ""}${c.expires_at ? ` · till ${dayText(c.expires_at)}` : ""}${c.gift_phone ? ` · +91 ${esc(c.gift_phone)}` : ""}</p></div>
          <span class="status ${cls}">${label}</span>
          <div class="row">
            ${open && c.gift_phone ? `<a class="btn small wa-link" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-gift-send="${esc(c.id)}">${c.gift_sent_at ? "Send again" : "Send on WhatsApp"}</a>` : ""}
            ${open ? `<button type="button" class="btn small ghost" data-gift-copy="${esc(c.id)}">Copy message</button><button type="button" class="btn small ghost" data-gift-off="${esc(c.id)}">Turn off</button>` : ""}
          </div>
        </article>`;
      }).join("")}</div>` : '<p class="muted small">None yet.</p>'}
    </section>`;

  const form = area.querySelector("#gift-form");
  const f = form.elements;
  let codeTouched = false;
  const draft = () => ({
    code: (f.code.value || "").trim().toUpperCase(), kind: f.kind.value, value: Number(f.value.value) || 0,
    max_discount_inr: f.kind.value === "percent" && Number(f.max.value) > 0 ? Number(f.max.value) : null,
    min_order_inr: Math.max(Number(f.min.value) || 0, 0), gift_name: f.name.value.trim(),
    expires_at: new Date(Date.now() + (Number(f.days.value) || 30) * 86400000).toISOString(),
  });
  const preview = () => {
    f.max.closest(".field").hidden = f.kind.value !== "percent";
    area.querySelector("#gift-preview").innerHTML = `<span class="muted small">Message preview</span><p>${esc(giftMessage(draft())).replace(/\n/g, "<br>")}</p>`;
  };
  f.name.addEventListener("input", () => { if (!codeTouched) f.code.value = nameCode(f.name.value); });
  f.code.addEventListener("input", () => { codeTouched = true; });
  f.code.value = nameCode("");
  form.addEventListener("input", preview);
  preview();

  // Opened synchronously from the click so the browser allows the new tab; filled in once the coupon is saved.
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const box = area.querySelector("#gift-error");
    const fail = (m) => { box.textContent = m; box.hidden = false; };
    box.hidden = true;
    const phone = digitsOf(f.phone.value);
    const d = draft();
    if (!phone) return fail("Enter a 10-digit Indian mobile number, like 98765 43210.");
    if (!/^[A-Z0-9]{3,20}$/.test(d.code)) return fail("The code can have 3 to 20 letters and numbers.");
    if (d.kind === "percent" && d.value > 50) return fail("A gift can be at most 50% off.");
    if (d.kind === "flat" && d.value > 1000) return fail("A gift can be at most ₹1,000 off.");
    const tab = window.open("about:blank", "_blank");
    const values = { ...d, active: true, usage_limit: 1, note: "gift", gift_phone: phone, gift_sent_at: new Date().toISOString() };
    try {
      await api.addCoupon(values);
      if (tab) tab.location.href = waLink(values);
      else location.href = waLink(values);
      toast(`Gift coupon ${d.code} made for ${d.gift_name}`);
      redraw();
    } catch (error) {
      tab?.close();
      fail(/duplicate|unique/i.test(error.message) ? "That code is already taken. Change it a little and try again." : error.message);
    }
  });

  const byId = (id) => gifts.find((c) => c.id === id);
  area.querySelectorAll("[data-gift-send]").forEach((a) => a.addEventListener("click", () => {
    api.updateCoupon(a.dataset.giftSend, { gift_sent_at: new Date().toISOString() }).catch(() => {});
  }));
  area.querySelectorAll("[data-gift-copy]").forEach((b) => b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(giftMessage(byId(b.dataset.giftCopy)));
      toast("Message copied");
    } catch {
      toast("Couldn't copy. Use Send on WhatsApp instead.", "bad");
    }
  }));
  area.querySelectorAll("[data-gift-off]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm(`Turn off ${byId(b.dataset.giftOff).code}? It will stop working at checkout.`)) return;
    try {
      await api.updateCoupon(b.dataset.giftOff, { active: false });
      redraw();
    } catch (error) {
      toast(error.message, "bad");
    }
  }));
}
