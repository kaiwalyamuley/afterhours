// Fills the policy pages with the store's own settings, so fees and contact details are only ever typed once.
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const digits = (text) => String(text || "").replace(/\D/g, "").slice(-10);
const link = (href, text) => Object.assign(document.createElement("a"), { href, textContent: text });

async function fill() {
  const reply = await fetch(`${SUPABASE_URL}/rest/v1/store_settings?select=*&id=eq.1`, { headers: { apikey: SUPABASE_KEY } });
  if (!reply.ok) return;
  const [s] = await reply.json();
  if (!s) return;
  const phone = digits(s.support_phone);
  const advance = s.upi_id ? `a ${money(s.advance_inr || 99)} UPI advance` : "";
  const text = {
    shipping: s.shipping_inr ? `Shipping is ${money(s.shipping_inr)} per order, and free on orders over ${money(s.free_shipping_over)}.` : "Shipping is free on every order.",
    delivery: s.delivery_note,
    refund: s.refund_days ? `Once we receive and check the item, your refund will be processed within ${s.refund_days} working days. For COD orders, refunds are sent to your UPI ID.` : "",
    returnShipping: { store: "We pay the return shipping.", customer: "You pay the return shipping, unless the item is damaged, defective or wrong, in which case we pay it." }[s.return_shipping] || "",
    cod: [
      advance && s.cod_enabled ? `Choose cash on delivery with ${advance} and pay the rest in cash when it arrives, or pay the full amount on delivery.` : "",
      advance && !s.cod_enabled ? `Choose cash on delivery with ${advance}. The advance covers the COD charges, and you pay the rest in cash when it arrives.` : "",
      !advance && s.cod_enabled ? "Pay the full amount in cash when it arrives." : "",
      s.cod_enabled && s.cod_fee_inr ? `Full cash on delivery orders have an extra ${money(s.cod_fee_inr)} cash handling fee.` : "No extra COD fee is charged.",
    ].filter(Boolean).join(" "),
  };
  document.querySelectorAll("[data-fill]").forEach((el) => { if (text[el.dataset.fill]) { el.textContent = text[el.dataset.fill]; el.hidden = false; } });
  document.querySelectorAll("[data-whatsapp]").forEach((el) => { if (phone) el.replaceChildren(link(`https://wa.me/91${phone}?text=${encodeURIComponent(el.dataset.whatsapp)}`, `WhatsApp (+91 ${phone})`)); });
  document.querySelectorAll("[data-contact]").forEach((box) => {
    const line = (label, node) => { const p = document.createElement("p"); p.append(`${label}: `, node); box.append(p); };
    box.replaceChildren();
    if (s.business_name) line("Business", s.business_name);
    if (s.business_address) line("Address", s.business_address);
    if (s.gstin) line("GSTIN", s.gstin);
    if (phone) line("Phone and WhatsApp", link(`tel:+91${phone}`, `+91 ${phone}`));
    if (s.support_email) line("Email", link(`mailto:${s.support_email}`, s.support_email));
    if (/^https:\/\//.test(s.instagram_url)) line("Instagram", link(s.instagram_url, `@${s.instagram_url.replace(/[?#].*$/, "").replace(/\/$/, "").split("/").pop()}`));
  });
}
fill().catch(() => { /* the written text stands on its own */ });
