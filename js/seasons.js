// Every seasonal theme in one list. A season switches itself on at `start` and off at `end` (India time), with no publish needed.
// To add one (Wari, Ganesh Utsav, Mahashivratri...), add an entry and style html.<id> in css/premium.css.
// To preview any moment, add ?date=2027-01-06 or ?date=2027-01-05T23:59:50 to the address. It only changes the look:
// prices, coupons and prizes are decided by the server's own clock.
export const SEASONS = [
  {
    id: "festive",
    start: "2026-12-18T00:00:00+05:30",
    end: "2027-01-06T00:00:00+05:30",
    newYearFrom: "2026-12-26T00:00:00+05:30",
    collection: "Holiday Hours",
    code: "XMAS15",
    offer: "15% off (up to ₹200)",
    lastDay: "5 Jan",
    terms: "XMAS15 takes 15% off your items, up to ₹200, on any order amount. Once per customer, until 5 January 2027. One coupon per order. It can't be combined with a member discount: you get whichever saves more. Paying in full by UPI still takes its extra discount off.",
  },
];

const forced = (() => {
  const text = new URLSearchParams(globalThis.location?.search || "").get("date");
  if (!text) return null;
  const at = Date.parse(/T/.test(text) ? `${text}+05:30` : `${text}T12:00:00+05:30`);
  return Number.isNaN(at) ? null : at - Date.now();
})();

/** The store's clock: real time, or the previewed date, which keeps ticking. */
export const now = () => Date.now() + (forced || 0);
export const today = () => new Date(now()).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const running = (s, at) => at >= Date.parse(s.start) && at < Date.parse(s.end);
export const currentSeason = (at = now()) => SEASONS.find((s) => running(s, at)) || null;
/** Collections whose season is over: they go back to an ordinary place in the shop. */
export const endedCollections = (at = now()) => SEASONS.filter((s) => at >= Date.parse(s.end)).map((s) => s.collection);

/** Runs the handler when the next season starts, changes or ends, so a page left open changes by itself. */
export function onSeasonChange(handler) {
  const at = now();
  const next = SEASONS.flatMap((s) => [s.start, s.newYearFrom, s.end]).filter(Boolean).map((t) => Date.parse(t)).filter((t) => t > at).sort((a, b) => a - b)[0];
  if (!next) return;
  const wait = Math.min(next - at + 50, 2 ** 31 - 1);
  setTimeout(() => { if (now() >= next) handler(); onSeasonChange(handler); }, wait);
}
