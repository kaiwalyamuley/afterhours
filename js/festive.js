// Christmas and New Year season: festive look, campaign banner, home section and the prize games.
// Everything here switches itself off after 5 January 2027 (India time); the server closes the games then too.
// The dates live in js/seasons.js.
import { esc } from "./ui.js";
import { SEASONS, currentSeason, now } from "./seasons.js";

const FESTIVE = SEASONS.find((s) => s.id === "festive");
const END = Date.parse(FESTIVE.end);
const CODE = FESTIVE.code;

export const isFestive = () => currentSeason()?.id === "festive";
export const season = () => (now() >= Date.parse(FESTIVE.newYearFrom) ? "newyear" : "christmas");
const shortDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

/* ---------- the look ---------- */
export function applyFestive() {
  const on = isFestive();
  document.documentElement.classList.toggle("festive", on);
  document.documentElement.classList.toggle("newyear", on && season() === "newyear");
  let bar = document.getElementById("festive-bar");
  if (!on) { bar?.remove(); return; }
  if (bar?.dataset.season !== season()) {
    bar?.remove();
    document.getElementById("nav").insertAdjacentHTML("beforebegin",
      `<div id="festive-bar" class="festive-bar" data-season="${season()}"><span>${season() === "newyear" ? "New Year" : "Christmas"} sale: <b>${CODE}</b> for ${FESTIVE.offer} till ${FESTIVE.lastDay}</span><a href="#/games">Play &amp; win prizes →</a></div>`);
  }
}

/** Brings the festive hero to life: light snow behind its text, and the countdown. Both stop when the hero leaves the page. */
export function bindFestive(root) {
  const hero = root.querySelector(".festive-hero");
  if (!hero) return;
  const clock = hero.querySelector("[data-countdown]");
  const tick = () => {
    if (!clock.isConnected) return clearInterval(timer);
    const left = Math.max(0, Math.floor((END - now()) / 1000));
    const parts = [[Math.floor(left / 86400), "days"], [Math.floor(left / 3600) % 24, "hours"], [Math.floor(left / 60) % 60, "min"], [left % 60, "sec"]];
    clock.innerHTML = parts.map(([n, word]) => `<span><b>${String(n).padStart(2, "0")}</b><small>${word}</small></span>`).join("");
  };
  const timer = setInterval(tick, 1000);
  tick();
  startSnow(hero);
}

/** Light snowfall inside the hero, behind its text. Not drawn for people who prefer less motion; pauses off screen. */
function startSnow(hero) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "snow";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, raf = 0;
  const flakes = [];
  const size = () => {
    w = canvas.width = hero.clientWidth;
    h = canvas.height = hero.clientHeight;
    const want = Math.round(Math.min(60, w / 14));
    while (flakes.length < want) flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.2, s: 0.3 + Math.random() * 0.9, d: Math.random() * 6 });
    flakes.length = want;
  };
  let seen = true;
  const tick = () => {
    if (!canvas.isConnected) return stop();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.7)";
    for (const f of flakes) {
      f.y += f.s;
      f.d += 0.01;
      f.x += Math.sin(f.d) * 0.3;
      if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(tick);
  };
  const visibility = () => { cancelAnimationFrame(raf); if (!document.hidden && seen) raf = requestAnimationFrame(tick); };
  const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; visibility(); });
  const stop = () => {
    cancelAnimationFrame(raf);
    watch.disconnect();
    removeEventListener("resize", size);
    document.removeEventListener("visibilitychange", visibility);
  };
  size();
  watch.observe(canvas);
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", visibility);
}

/* ---------- home page section ---------- */
/** The season's own collection, or the first few everyday designs when it has none. Devotional designs are never used to sell Christmas. */
export function festivePicks(products) {
  const own = products.filter((p) => p.collection === FESTIVE.collection);
  return (own.length ? own : products.filter((p) => p.collection !== "Devotional")).slice(0, 4);
}

export function festiveHome(products) {
  if (!isFestive()) return "";
  const picks = festivePicks(products);
  const own = picks[0]?.collection === FESTIVE.collection;
  const ny = season() === "newyear";
  return `<section class="section festive-home">
    <div class="festive-hero">
      <div>
        <span class="kicker">${ny ? "New Year" : "Christmas"} at AfterHours</span>
        <h2>${ny ? "New year. Same night owl." : own ? "Holiday Hours are here." : "Gifts for night owls."}</h2>
        <p class="lead">${ny ? "Start the year in something that gets your hours." : "A gift for the friend who's always awake."} Use <b>${CODE}</b> for ${FESTIVE.offer}, and play a game every day for a coupon.</p>
        <div class="countdown" data-countdown role="timer" aria-live="off" aria-label="Time left until the offer ends on 5 January"></div>
        <div class="row"><a class="btn primary" href="${own ? "#/shop/Holiday%20Hours" : "#/shop"}">${own ? "Shop Holiday Hours" : "Shop the tees"}</a><a class="btn" href="#/games">Play &amp; win</a></div>
        <details class="offer-terms"><summary>Offer and prize details</summary><p>${esc(FESTIVE.terms)}</p><p>Every game play wins one prize: 5% off (up to ₹100), free shipping, or, about once in 100 plays, ₹300 off orders over ₹999. One play per game per day.</p></details>
      </div>
      <div class="festive-gifts" aria-hidden="true">${giftSvg("#1f5a41", "#e6b955")}${giftSvg("#b3261e", "#efe6d6")}${giftSvg("#e6b955", "#1f5a41")}</div>
    </div>
    ${picks.length ? `<div class="row-of-4 festive-picks" data-festive-picks></div>` : ""}
  </section>`;
}

function giftSvg(box, ribbon) {
  return `<svg viewBox="0 0 120 120"><rect x="14" y="46" width="92" height="64" rx="6" fill="${box}"/><rect x="8" y="32" width="104" height="22" rx="5" fill="${box}" opacity=".85"/>
    <rect x="52" y="32" width="16" height="78" fill="${ribbon}"/><path d="M60 32 C40 6 20 22 40 32 Z M60 32 C80 6 100 22 80 32 Z" fill="${ribbon}"/></svg>`;
}

/* ---------- the games ---------- */
const GAMES = {
  "gift-catcher": { name: "Gift Catcher", blurb: "Catch 10 presents in 30 seconds. Dodge the coal!" },
  "pick-a-present": { name: "Pick a Present", blurb: "Three presents under the tree. Pick one and open it." },
};

/** Draws the games page. deps: { app, api, store, signIn, rewardWords, openModal } */
export async function pageGames(deps) {
  const { app, api, store, signIn } = deps;
  if (!isFestive()) {
    app.innerHTML = `<section class="section first empty"><h2>The holiday games are over</h2><p class="muted">Thanks to everyone who played. See you next season!</p><a class="btn primary" href="#/shop">Shop now</a></section>`;
    return;
  }
  const played = store.profile ? await api.myGamesToday().catch(() => []) : [];
  const done = new Map(played.map((g) => [g.game, g]));
  app.innerHTML = `<section class="shop-head festive-head"><span class="kicker">Until 5 January</span><h1>Play &amp; win</h1>
      <p class="lead">Play each game once a day and win a coupon every time. Free to play, nothing to buy.</p></section>
    <section class="section first">
      ${store.profile ? "" : `<div class="panel notice-box">Sign in to play: prizes are coupons saved to your account. <button class="btn small primary" id="games-signin">Sign in</button></div>`}
      <div class="games">${Object.entries(GAMES).map(([id, g]) => `<article class="panel game-card">
        <h3>${esc(g.name)}</h3><p class="muted">${esc(g.blurb)}</p>
        ${done.has(id) ? `<p class="small">Played today. You won <b>${esc(done.get(id).label)}</b>: <span class="mono">${esc(done.get(id).code)}</span>. Come back tomorrow!</p>`
          : `<button class="btn primary" data-play="${id}" ${store.profile ? "" : "disabled"}>Play</button>`}
      </article>`).join("")}</div>
      <div id="game-stage"></div>
      <details class="panel game-rules" open><summary>Prizes and rules</summary><ul class="small muted">
        <li>Every play wins one prize: 5% off (up to ₹100), free shipping, or, about once in 100 plays, ₹300 off orders over ₹999.</li>
        <li>One play per game per day, per account, until 5 January 2027. Prizes are decided by our server at random.</li>
        <li>Each prize is a coupon for your account only, usable once by 5 January 2027. One coupon per order.</li>
        <li>No purchase is needed to play. Staff can't win.</li></ul></details>
    </section>`;
  app.querySelector("#games-signin")?.addEventListener("click", () => signIn("Sign in to play the holiday games."));
  app.querySelectorAll("[data-play]").forEach((b) => b.addEventListener("click", () => {
    const stage = app.querySelector("#game-stage");
    stage.scrollIntoView({ behavior: "smooth", block: "start" });
    if (b.dataset.play === "gift-catcher") giftCatcher(stage, () => claim("gift-catcher", deps));
    else pickAPresent(stage, () => claim("pick-a-present", deps));
  }));
}

async function claim(game, deps) {
  const { api, openModal, rewardWords } = deps;
  try {
    const prize = await api.playGame(game);
    openModal(`<h2>${prize.prize === "big" ? "Jackpot!" : "You won!"}</h2>
      <p class="muted">${esc(prize.label)} on your next order.</p>
      <div class="reward-code"><span class="mono">${esc(prize.code)}</span><button type="button" class="btn small" id="copy-code">Copy</button></div>
      <p class="muted small">${esc(rewardWords(prize))}. Works once, on your account only, until ${esc(shortDate(prize.expires_at))}. It waits for you at checkout.</p>
      <a class="btn primary wide" href="#/shop/Holiday%20Hours" id="prize-shop">Shop Holiday Hours</a>`, (modal, close) => {
      modal.querySelector("#copy-code").addEventListener("click", async (event) => {
        try { await navigator.clipboard.writeText(prize.code); event.target.textContent = "Copied"; } catch { /* shown on screen */ }
      });
      modal.querySelector("#prize-shop").addEventListener("click", () => close());
    }, () => pageGames(deps));
  } catch (error) {
    openModal(`<h2>Hmm</h2><p class="muted">${esc(error.message)}</p>`, () => {}, () => pageGames(deps));
  }
}

/* Gift Catcher: move the sack (finger, mouse or arrow keys) to catch presents; coal costs two. */
function giftCatcher(stage, win) {
  const GOAL = 10, SECONDS = 30;
  stage.innerHTML = `<div class="panel game-box"><div class="game-hud"><span>Presents <b id="gc-score">0</b> / ${GOAL}</span><span id="gc-time">${SECONDS}s</span></div>
    <canvas id="gc" width="360" height="480" aria-label="Gift Catcher game: move the sack left and right to catch presents"></canvas>
    <p class="muted small">Drag, move the mouse or use ← → to move the sack.</p></div>`;
  const canvas = stage.querySelector("#gc");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  let sack = W / 2, score = 0, left = SECONDS, items = [], last = performance.now(), spawn = 0, over = false, keys = {};
  const colours = ["#ff6a13", "#d4a64a", "#efe6d6", "#22e1ff", "#ff2e88"];
  const toX = (clientX) => { const r = canvas.getBoundingClientRect(); return ((clientX - r.left) / r.width) * W; };
  canvas.addEventListener("pointermove", (e) => { sack = Math.max(36, Math.min(W - 36, toX(e.clientX))); });
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); sack = toX(e.clientX); });
  const key = (e) => { if (["ArrowLeft", "ArrowRight"].includes(e.key)) { keys[e.key] = e.type === "keydown"; e.preventDefault(); } };
  addEventListener("keydown", key);
  addEventListener("keyup", key);
  const timer = setInterval(() => { left -= 1; stage.querySelector("#gc-time").textContent = `${left}s`; if (left <= 0) end(); }, 1000);
  function end() {
    if (over) return;
    over = true;
    clearInterval(timer);
    removeEventListener("keydown", key);
    removeEventListener("keyup", key);
    if (score >= GOAL) {
      stage.innerHTML = `<div class="panel game-box"><h3>${score} presents! 🎁</h3><p class="muted">Opening your prize…</p></div>`;
      win();
    } else {
      stage.innerHTML = `<div class="panel game-box"><h3>${score} of ${GOAL}. So close!</h3><p class="muted">You can try again as many times as you like until you win.</p><button class="btn primary" id="gc-again">Try again</button></div>`;
      stage.querySelector("#gc-again").addEventListener("click", () => giftCatcher(stage, win));
    }
  }
  function frame(now) {
    if (over) return;
    const dt = Math.min(50, now - last);
    last = now;
    if (keys.ArrowLeft) sack = Math.max(36, sack - dt * 0.45);
    if (keys.ArrowRight) sack = Math.min(W - 36, sack + dt * 0.45);
    spawn -= dt;
    if (spawn <= 0) {
      const coal = Math.random() < 0.22;
      items.push({ x: 20 + Math.random() * (W - 40), y: -20, v: 0.12 + Math.random() * 0.1 + (SECONDS - left) * 0.003, coal, c: colours[Math.floor(Math.random() * colours.length)] });
      spawn = 520 + Math.random() * 380;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#101418";
    ctx.fillRect(0, 0, W, H);
    for (const it of items) {
      it.y += it.v * dt;
      if (it.coal) {
        ctx.fillStyle = "#3a3a3a";
        ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = it.c; ctx.fillRect(it.x - 13, it.y - 13, 26, 26);
        ctx.fillStyle = "#0b0b0b"; ctx.fillRect(it.x - 2, it.y - 13, 4, 26); ctx.fillRect(it.x - 13, it.y - 2, 26, 4);
      }
      if (!it.hit && it.y > H - 58 && it.y < H - 26 && Math.abs(it.x - sack) < 42) {
        it.hit = true;
        score = Math.max(0, score + (it.coal ? -2 : 1));
        stage.querySelector("#gc-score").textContent = score;
      }
    }
    items = items.filter((it) => !it.hit && it.y < H + 20);
    ctx.fillStyle = "#c4342f";
    ctx.beginPath(); ctx.moveTo(sack - 40, H - 46); ctx.lineTo(sack + 40, H - 46); ctx.lineTo(sack + 32, H - 12); ctx.lineTo(sack - 32, H - 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#efe6d6"; ctx.fillRect(sack - 42, H - 52, 84, 9);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* Pick a Present: three wrapped boxes; the one you tap shakes and opens. */
function pickAPresent(stage, win) {
  const looks = [["#ff6a13", "#d4a64a"], ["#efe6d6", "#ff6a13"], ["#d4a64a", "#efe6d6"]];
  stage.innerHTML = `<div class="panel game-box"><h3>Pick one present</h3><div class="presents">${looks.map(([b, r], i) =>
    `<button type="button" class="present" data-i="${i}" aria-label="Present ${i + 1}">${giftSvg(b, r)}</button>`).join("")}</div>
    <p class="muted small">Every present has a prize inside.</p></div>`;
  stage.querySelectorAll(".present").forEach((b) => b.addEventListener("click", () => {
    stage.querySelectorAll(".present").forEach((x) => { x.disabled = true; x.classList.toggle("dim", x !== b); });
    b.classList.add("shake");
    setTimeout(() => { b.classList.add("open"); win(); }, 900);
  }, { once: true }));
}

