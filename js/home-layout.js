// What the owner can change about the home page, and the defaults.
export const HOME_SECTIONS = [
  ["categories", "Shop by category"],
  ["gang", "Family chat (characters)"],
  ["deals", "Deals of the day"],
  ["featured", "Picked for you"],
  ["marquee", "Scrolling text"],
  ["trust", "Why shop with us"],
  ["member", "Membership banner"],
  ["collections", "Collections"],
  ["lookbook", "Lookbook photos"],
  ["pricing", "Pricing"],
  ["how", "How it works"],
];

export const DEFAULT_LOOKBOOK = Array.from({ length: 12 }, (_, i) => ({ src: `assets/lookbook/${String(i + 1).padStart(2, "0")}.webp`, caption: "", link: "" }));

// The boxes in "Why shop with us" and "How it works". The payment box follows the store's payment settings until the owner rewrites it.
export const DEFAULT_TRUST = [
  { auto: "payment", title: "Pay your way", text: "Pay by UPI, or cash when it arrives.", on: true },
  { title: "Checked by hand", text: "Every piece is checked for colour, finish and fit before it ships.", on: true },
  { title: "Tees printed for you", text: "Graphic tees go to print after your order is accepted.", on: true },
  { title: "Cancel before we accept", text: "Cancel an unpaid order yourself, or contact us about a paid one.", on: true },
  { title: "Follow every step", text: "See it move from accepted to printing to delivered.", on: true },
  { title: "Safe Google sign-in", text: "We never see or store your Google password.", on: true },
];
export const DEFAULT_HOW = {
  kicker: "How it works", title: "Printed for you, not for a shelf",
  items: [
    { title: "Choose", text: "Pick a graphic, your colour and your size.", on: true },
    { title: "We confirm", text: "We check your order and accept it, usually the same day.", on: true },
    { title: "We print it", text: "Your tee is printed just for you, then checked and packed.", on: true },
    { title: "Delivered", text: "Track every step from your orders page until it arrives.", on: true },
  ],
};
export const DEFAULT_PRICING = { kicker: "Pricing", title: "Prices at a glance", hidden: [], shipping: true };
export const SHIPPING_TILE = "__shipping";

const DEFAULT_HERO = { kicker: "Graphic tees for night people", line1: "Made for", line2: "after hours.", text: "Original graphic tees, printed the moment you order. A new design drops every day.", product: "" };

/** Fills in anything not saved yet, so new sections appear without a data change. */
export function homeLayout(saved) {
  const value = saved || {};
  const known = new Set(HOME_SECTIONS.map(([id]) => id));
  const sections = (value.sections || []).filter((s) => known.has(s.id));
  // A section added after the owner saved a layout goes in its default place, switched on.
  HOME_SECTIONS.forEach(([id], index) => {
    if (!sections.some((s) => s.id === id)) sections.splice(Math.min(index, sections.length), 0, { id, on: true });
  });
  return {
    banner: { on: false, text: "", until: "", ...(value.banner || {}) },
    hero: { ...DEFAULT_HERO, ...(value.hero || {}) },
    banners: value.banners || [],
    lookbook: value.lookbook || [],
    lookbook_title: value.lookbook_title || "",
    featured: value.featured || [],
    featured_title: value.featured_title || "",
    marquee: value.marquee || [],
    characters: { on: true, title: "", products: [], names: {}, lines: {}, ...(value.characters || {}) },
    footer_text: value.footer_text || "",
    sections,
    collections: value.collections || [],
    deals: value.deals || [],
    trust: Array.isArray(value.trust) ? value.trust : structuredClone(DEFAULT_TRUST),
    how: { ...structuredClone(DEFAULT_HOW), ...(value.how || {}) },
    pricing: { ...structuredClone(DEFAULT_PRICING), ...(value.pricing || {}) },
  };
}
