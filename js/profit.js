// Profit on real orders, after coupons, member and UPI discounts. Shared by the Margin and Campaigns tabs.
import { costsFor, teeCost } from "./margin.js";

export const isLost = (o) => ["rejected", "cancelled"].includes(o.status);
export const isRefused = (o) => /RTO|RETURN|UNDELIVERED/i.test(o.shipping_status || "");
/** Orders that cost us something: accepted or later, not cancelled or declined. */
export const isCounted = (o) => !isLost(o) && o.status !== "pending";

/** Returns a function giving the making cost of one unit of an order item. */
export function itemCoster(costs, products, overrides) {
  const byId = new Map(products.map((p) => [p.id, p]));
  return (item) => {
    const product = byId.get(item.product_id);
    const override = overrides.has(item.product_id) ? overrides.get(item.product_id) : undefined;
    return teeCost(costsFor(costs, product?.category), override);
  };
}

/** Everything about one order's money. Refused parcels earn nothing and cost both ways. */
export function orderEconomics(o, costs, costOf, products) {
  const items = o.order_items || [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const hoodie = items.some((i) => byId.get(i.product_id)?.category === "hoodie");
  const parcel = costsFor(costs, hoodie ? "hoodie" : "tee");
  const list = items.reduce((sum, i) => sum + i.unit_price_inr * i.quantity, 0);
  const extras = o.shipping_inr + (o.cod_fee_inr || 0);
  const paidGoods = Math.max(o.total_inr - extras, 0);
  const coupon = o.coupon_discount_inr || 0;
  const member = o.member_discount_inr || 0;
  const other = Math.max(list - paidGoods - coupon - member, 0);
  const refused = isRefused(o);
  const goods = refused ? 0 : paidGoods;
  const shippingIn = refused ? 0 : extras;
  const gst = (goods * costs.gstPct) / (100 + costs.gstPct);
  const making = items.reduce((sum, i) => sum + i.quantity * costOf(i), 0);
  const courier = parcel.courier;
  const returns = refused ? parcel.returnCourier : 0;
  const fees = refused ? 0 : (o.total_inr * costs.feePct) / 100;
  const ads = costs.adCost;
  const cost = making + courier + returns + fees + ads;
  const profit = goods - gst + shippingIn - cost;
  const net = goods - gst;
  return { list, coupon, member, other, discounts: coupon + member + other, goods, shippingIn, gst, making, courier, returns, fees, ads, cost, profit, net, refused,
    units: items.reduce((sum, i) => sum + i.quantity, 0), marginPct: net > 0 ? (profit / net) * 100 : 0 };
}

/** Adds up many orders' economics. */
export function totals(list) {
  const keys = ["list", "coupon", "member", "other", "discounts", "goods", "shippingIn", "gst", "making", "courier", "returns", "fees", "ads", "cost", "profit", "net", "units"];
  const sum = Object.fromEntries(keys.map((k) => [k, list.reduce((s, e) => s + e[k], 0)]));
  return { ...sum, orders: list.length, marginPct: sum.net > 0 ? (sum.profit / sum.net) * 100 : 0 };
}

/** Per product: units, what customers really paid after the order's discounts, making cost and profit before parcel costs. */
export function productTotals(orders, costOf) {
  const rows = new Map();
  orders.forEach((o) => {
    const items = o.order_items || [];
    const list = items.reduce((sum, i) => sum + i.unit_price_inr * i.quantity, 0) || 1;
    const paid = isRefused(o) ? 0 : Math.max(o.total_inr - o.shipping_inr - (o.cod_fee_inr || 0), 0);
    items.forEach((i) => {
      const value = i.unit_price_inr * i.quantity;
      const row = rows.get(i.product_id || i.name) || { name: i.name, units: 0, list: 0, paid: 0, making: 0 };
      row.units += i.quantity;
      row.list += value;
      row.paid += (paid * value) / list;
      row.making += i.quantity * costOf(i);
      rows.set(i.product_id || i.name, row);
    });
  });
  return [...rows.values()].map((r) => ({ ...r, profit: r.paid - r.making, marginPct: r.paid > 0 ? ((r.paid - r.making) / r.paid) * 100 : 0 }))
    .sort((a, b) => b.paid - a.paid);
}

const IST_DAY = (date) => new Date(date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Orders that belong to a campaign: placed in its dates and using one of its coupons or buying from its collections. */
export function campaignOrders(campaign, orders, coupons, products) {
  const codes = new Set((campaign.coupon_codes || []).map((c) => c.toUpperCase()));
  const notes = new Set(campaign.coupon_notes || []);
  const noteOf = new Map(coupons.map((c) => [String(c.code).toUpperCase(), c.note || ""]));
  const collections = new Set(campaign.collections || []);
  const collectionOf = new Map(products.map((p) => [p.id, p.collection]));
  return orders.filter((o) => {
    const day = IST_DAY(o.created_at);
    if (day < campaign.starts_on || day > campaign.ends_on) return false;
    const code = String(o.coupon_code || "").toUpperCase();
    if (code && (codes.has(code) || notes.has(noteOf.get(code)))) return true;
    return (o.order_items || []).some((i) => collections.has(collectionOf.get(i.product_id)));
  });
}
