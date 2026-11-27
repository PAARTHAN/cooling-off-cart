import { getVerdict, VERDICTS } from "./verdict.js";
import { tickTimer, initialTimer, showOverBudgetMessage, formatClock, durationMs, startImpulseLock, impulseRemainingMs, impulseLockMs, totalLockMs } from "./timer.js";
import { parseCsv, summarise, BLACK_FRIDAY } from "./csv.js";
import { cartTotal, budgetStatus, workTime } from "./budget.js";
import { loadState, saveState } from "./storage.js";
import { REASONS, MOODS, pauseTrigger, pauseFact, reflection, isImpulse, impulseSummary, onWishList, regretForecast, sessionRecap } from "./impulse.js";
import { tacticsFor } from "./pressure.js";
import { lowestPoint, formatDate, occasionFor } from "./history.js";
import { SAMPLE_REVIEWS, FEELINGS, reviewSummary } from "./reviews.js";

const $ = (id) => document.getElementById(id);
const eur = (n) => "€" + Number(n).toFixed(2);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const verdictByKey = (k) => Object.values(VERDICTS).find((v) => v.key === k) || VERDICTS.NONE;

// Product "photos" are emoji on a tinted tile, so the repo ships no image files.
const ART = [
  [/headphone|earbud/i, "🎧", "#e7ecff"], [/watch/i, "⌚", "#e6f4f1"], [/fryer|oven|cook/i, "🍟", "#fff0d9"],
  [/vacuum|robot/i, "🤖", "#e9eef3"], [/shoe|trainer|runner/i, "👟", "#ffe9e4"], [/espresso|coffee|kettle/i, "☕", "#f3e9df"],
  [/jacket|coat/i, "🧥", "#e4f0fb"], [/speaker/i, "🔊", "#efe7fb"], [/stream|tv|stick/i, "📺", "#e8eaf0"],
  [/lamp|light/i, "💡", "#fff6cc"], [/phone/i, "📱", "#e7ecff"], [/laptop|tablet/i, "💻", "#e9eef3"],
];
const artFor = (name) => {
  const hit = ART.find(([re]) => re.test(name));
  return hit ? { emoji: hit[1], bg: hit[2] } : { emoji: "🛍️", bg: "#ecebe7" };
};

// ---- State (persisted in localStorage) ----
const saved = loadState();
const state = {
  budget: Number.isFinite(saved.budget) ? saved.budget : 200,
  demoSpeed: !!saved.demoSpeed,
  cart: Array.isArray(saved.cart) ? saved.cart.map((i) => ({ ...i, qty: i.qty > 0 ? i.qty : 1 })) : [], // {id, name, price, verdict, qty}
  timer: saved.timer && saved.timer.phase ? saved.timer : initialTimer(),
  customRows: Array.isArray(saved.customRows) ? saved.customRows : null, // rows from an uploaded CSV
  kept: Number.isFinite(saved.kept) ? saved.kept : 0, // money not spent after an impulse check
  impulseLockEndsAt: Number.isFinite(saved.impulseLockEndsAt) ? saved.impulseLockEndsAt : null, // "think again" lock
  mood: typeof saved.mood === "string" ? saved.mood : null,
  plan: saved.plan && Array.isArray(saved.plan.wishlist) ? saved.plan : { occasion: "", wishlist: [], set: false },
};
let products = [];
let sampleRows = [];
let order = null; // last simulated order, shown in the drawer
let filter = "all";
let query = "";
let sort = "best";
const persist = () => saveState(state);
const cartCount = () => state.cart.reduce((n, i) => n + i.qty, 0);
const lockMs = (now) => totalLockMs(state.timer, state.impulseLockEndsAt, now);
const isLocked = () => lockMs(Date.now()) > 0;
const listed = (name) => onWishList(name, state.plan.wishlist);
const work = (price) => workTime(price, state.plan.hourly);
// state.mood: last mood picked on the lock screen, shown in the recap

// ---- Products ----
function setProducts() {
  const rows = state.customRows || sampleRows;
  const history = new Map();
  for (const r of rows) {
    if (!history.has(r.product)) history.set(r.product, []);
    history.get(r.product).push(r);
  }
  products = summarise(rows).map((p) => ({
    ...p,
    verdict: getVerdict(p),
    history: history.get(p.name).filter((r) => r.date <= BLACK_FRIDAY).sort((a, b) => a.date.localeCompare(b.date)),
  }));
  $("dataSource").dataset.base = state.customRows
    ? `Your CSV: ${rows.length} price points.`
    : `Sample data: ${rows.length} price points over the last 90 days.`;
  renderProducts();
}

function sparkline(history, cls) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 34");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("class", "spark");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Price over the last 90 days");
  const t = history.map((r) => Date.parse(r.date)), v = history.map((r) => r.price);
  const t0 = Math.min(...t), t1 = Math.max(...t), v0 = Math.min(...v), v1 = Math.max(...v);
  const x = (d) => (t1 === t0 ? 50 : 3 + ((d - t0) / (t1 - t0)) * 94);
  const y = (p) => (v1 === v0 ? 17 : 29 - ((p - v0) / (v1 - v0)) * 24);
  // Step line: a price stays in effect until the next recorded change.
  let d = "";
  history.forEach((r, i) => {
    const px = x(t[i]), py = y(r.price);
    d += i === 0 ? `M${px},${py}` : `H${px}V${py}`;
  });
  const color = { "v-real": "#7ad9a4", "v-good": "#f2d08a", "v-not": "#ff9b90" }[cls] || "#aaa7ba";
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", color);
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("vector-effect", "non-scaling-stroke");
  svg.append(path);
  return svg;
}

const RANK = { real: 0, good: 1, none: 2, not: 3 };
function renderProducts() {
  const box = $("products");
  let list = products.filter((p) => (filter === "all" || p.verdict.key === filter) && p.name.toLowerCase().includes(query));
  if (sort === "low") list.sort((a, b) => a.bf - b.bf);
  else if (sort === "high") list.sort((a, b) => b.bf - a.bf);
  else list = list.map((p, i) => [p, i]).sort((a, b) => RANK[a[0].verdict.key] - RANK[b[0].verdict.key] || a[1] - b[1]).map((x) => x[0]);
  $("dataSource").textContent = `${list.length} of ${products.length} products. ${$("dataSource").dataset.base || ""}`;
  box.replaceChildren();
  if (!list.length) box.append(el("p", "muted", "No products match. Try another filter or search."));
  for (const p of list) {
    const v = p.verdict, art = artFor(p.name);
    const card = el("article", "pcard");
    const img = el("div", "pimg", art.emoji);
    img.setAttribute("aria-hidden", "true");
    const badge = el("span", "verdict " + v.cls, v.label);
    img.append(badge);
    img.style.cursor = "pointer";
    img.addEventListener("click", () => openDetail(p));
    if (listed(p.name)) img.append(el("span", "onlist", "✓ On your list"));
    if (p.price30 != null && p.price30 > 0 && p.bf !== p.price30) {
      const pct = Math.round(((p.bf - p.price30) / p.price30) * 100);
      img.append(el("span", "off" + (pct > 0 ? " up" : ""), (pct > 0 ? "+" : "−") + Math.abs(pct) + "% vs last month"));
    }
    const body = el("div", "pbody");
    const nameBtn = el("button", "plink pname", p.name);
    nameBtn.type = "button";
    nameBtn.addEventListener("click", () => openDetail(p));
    body.append(nameBtn);
    const prices = el("div", "prices");
    prices.append(el("span", "price", eur(p.bf)));
    if (p.price30 != null && p.bf < p.price30) prices.append(el("span", "was", eur(p.price30)));
    body.append(prices);
    if (work(p.bf)) body.append(el("div", "work", `⏱ ${work(p.bf)} of your work`));
    const tactics = tacticsFor(p.name, v.key);
    if (tactics.length) body.append(el("span", "pressure", `${tactics.map((t) => t.icon).join(" ")} ${tactics.length} pressure tactic${tactics.length > 1 ? "s" : ""}`));
    const why = el("div", "why");
    why.append(el("b", null, v.label + ": "), v.text.split(": ").slice(1).join(": "));
    body.append(why);
    if (p.history.length > 1) body.append(sparkline(p.history, v.cls));
    const hist = el("div", "hist");
    hist.append(el("span", null, "30 days ago " + (p.price30 == null ? "unknown" : eur(p.price30))), el("span", null, "90-day low " + (p.low90 == null ? "unknown" : eur(p.low90))));
    body.append(hist);
    const more = el("button", "more", "Price history and buyer feelings");
    more.type = "button";
    more.addEventListener("click", () => openDetail(p));
    body.append(more);
    const add = el("button", "btn", "Add to cart");
    add.type = "button";
    add.setAttribute("aria-label", `Add ${p.name} to cart`);
    add.addEventListener("click", () => requestAdd(p.name, p.bf, v.key, p.price30));
    body.append(add);
    card.append(img, body);
    box.append(card);
  }
}

// ---- Cart ----
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 1800);
}

// Ask "why do you want this?" before adding anything risky: over budget, not a deal, or no history.
function requestAdd(name, price, verdictKey, price30 = null) {
  const total = cartTotal(state.cart);
  const offList = state.plan.wishlist.length > 0 && !listed(name);
  const trigger = pauseTrigger({ verdictKey, price, cartTotal: total, budget: state.budget, offList });
  if (!trigger) return addToCart(name, price, verdictKey, false);
  const body = $("pauseBody");
  const close = () => ($("pause").hidden = true);
  $("pauseTitle").textContent = `Pause. Do you want the ${name}, or the feeling of a bargain?`;
  let factText = pauseFact({ trigger, price, price30, cartTotal: total, budget: state.budget, occasion: state.plan.occasion });
  if (trigger !== "offlist" && offList) factText += " " + pauseFact({ trigger: "offlist", occasion: state.plan.occasion });
  if (trigger === "over" && verdictKey === "not") factText += " " + pauseFact({ trigger: "not", price, price30 });
  const fact = el("p", "fact", factText);
  const forecastText = [regretForecast(reviewSummary(SAMPLE_REVIEWS[name])), work(price) ? `It would cost you ${work(price)} of work.` : ""].filter(Boolean).join(" ");
  const forecast = el("p", "forecast", forecastText);
  forecast.hidden = !forecastText;
  const reasons = el("div", "reasons");
  for (const r of REASONS) {
    const b = el("button", null, r.label);
    b.type = "button";
    b.addEventListener("click", () => {
      if (!isImpulse(r.key)) {
        close();
        return addToCart(name, price, verdictKey, false);
      }
      const leave = el("button", "btn", `Leave it and keep ${eur(price)}`);
      leave.type = "button";
      leave.addEventListener("click", () => {
        state.kept += price;
        persist();
        close();
        update();
        toast(`Nice. You kept ${eur(price)} in your pocket.`);
      });
      const anyway = el("button", "btn ghost", "Add it anyway");
      anyway.type = "button";
      anyway.addEventListener("click", () => {
        close();
        addToCart(name, price, verdictKey, true);
      });
      const actions = el("div", "actions");
      actions.append(leave, anyway);
      body.replaceChildren(fact, forecast, el("p", "reflect", reflection(r.key)), actions);
    });
    reasons.append(b);
  }
  body.replaceChildren(fact, forecast, el("p", "ask", "Be honest with yourself. What is pulling you towards it?"), reasons);
  $("pause").hidden = false;
  reasons.firstChild.focus();
}

function addToCart(name, price, verdictKey, impulse = false) {
  const existing = state.cart.find((i) => i.name === name && i.price === price && i.verdict === verdictKey && !!i.impulse === impulse);
  if (existing) existing.qty += 1;
  else state.cart.push({ id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), name, price, verdict: verdictKey, qty: 1, impulse });
  order = null;
  // An impulse add locks checkout for 5 minutes: think again before you spend.
  if (impulse) state.impulseLockEndsAt = startImpulseLock(state.impulseLockEndsAt, Date.now(), state.demoSpeed);
  update();
  persist();
  const status = budgetStatus(cartTotal(state.cart), state.budget);
  if (status.over || impulse) openCart(); // the moment to slow down, so show the timer
  else toast(`Added ${name}. ${eur(status.left)} of your budget left.`);
}

function changeQty(id, delta) {
  const it = state.cart.find((i) => i.id === id);
  if (!it) return;
  // Taking out an impulse item, or anything while cooling off, counts as money kept.
  if (delta < 0 && (it.impulse || state.timer.phase === "cooling")) state.kept += it.price;
  it.qty += delta;
  if (it.qty <= 0) state.cart = state.cart.filter((i) => i.id !== id);
  update();
  persist();
}

function openCart() {
  $("toast").hidden = true;
  $("drawer").classList.add("open");
  $("drawer").setAttribute("aria-hidden", "false");
  $("scrim").hidden = false;
  document.body.classList.add("noscroll");
}
function closeCart() {
  $("drawer").classList.remove("open");
  $("drawer").setAttribute("aria-hidden", "true");
  $("scrim").hidden = true;
  document.body.classList.remove("noscroll");
}

function update() {
  const now = Date.now();
  const status = budgetStatus(cartTotal(state.cart), state.budget);
  const before = state.timer;
  state.timer = tickTimer(state.timer, { overBudget: status.over && state.cart.length > 0, now, demoSpeed: state.demoSpeed });
  if (state.impulseLockEndsAt && (!state.cart.some((i) => i.impulse) || impulseRemainingMs(state.impulseLockEndsAt, now) === 0)) {
    state.impulseLockEndsAt = null; // lock over, or the impulse item was taken out
    persist();
  }
  if (before !== state.timer) persist();
  render(status, now);
}

function render(status, now) {
  const locked = lockMs(now) > 0;
  const clock = formatClock(lockMs(now));
  const thinkOnly = locked && !showOverBudgetMessage(state.timer);
  const count = cartCount();

  // Header
  if ($("cartCount").textContent !== String(count)) {
    $("cartCount").textContent = count;
    $("cartCount").classList.remove("bump");
    void $("cartCount").offsetWidth; // restart the bump animation
    $("cartCount").classList.add("bump");
  }
  const pill = $("budgetPill");
  pill.className = "pill" + (status.level === "ok" ? "" : " " + status.level);
  pill.textContent = locked ? `${thinkOnly ? "Think again" : "Cooling off"} ${clock}` : status.over ? `Over by ${eur(status.overBy)}` : `${eur(status.left)} left of ${eur(status.budget)}`;

  $("kept").hidden = !(state.kept > 0);
  $("kept").textContent = `💛 You have kept ${eur(state.kept)} by pausing`;

  // Budget meter
  $("total").textContent = eur(status.total);
  $("total2").textContent = eur(status.total);
  $("totalWork").textContent = work(status.total) && status.total > 0 ? `That is ${work(status.total)} of your work` : "";
  const fill = $("meterFill");
  fill.style.width = status.pct + "%";
  fill.className = status.level === "ok" ? "" : status.level;
  $("meter").setAttribute("aria-valuenow", Math.round(status.pct));
  $("sLeft").textContent = eur(status.left);
  $("sOver").textContent = eur(status.overBy);
  $("sOver").parentElement.className = status.over ? "bad" : "";

  // Cooling-off box
  const box = $("coolingBox");
  const overText = thinkOnly
    ? "Think again before you spend. You told us this was an impulse buy, so checkout is locked for a few minutes."
    : `Over budget by ${eur(status.overBy)}. Checkout is locked while you cool off.`;
  if (locked) {
    if (box.dataset.mode !== "cooling") {
      box.dataset.mode = "cooling";
      const lock = el("div", "lock");
      lock.id = "lockBox";
      const t1 = el("div", "t1", overText);
      t1.id = "overText";
      const t = el("div", "timer", clock);
      t.id = "timerClock";
      const imp = el("div", "impnote");
      imp.id = "impNote";
      const say = el("div", "moodsay", "");
      const moods = el("div", "moods");
      for (const m of MOODS) {
        const b = el("button", null, `${m.emoji} ${m.label}`);
        b.type = "button";
        b.addEventListener("click", () => {
          for (const c of moods.children) c.classList.toggle("on", c === b);
          say.textContent = m.say;
          state.mood = m.label;
          persist();
        });
        moods.append(b);
      }
      lock.append(t1, t, imp, el("div", "moodq", "While you wait: how are you feeling right now?"), moods, say);
      box.replaceChildren(lock);
      $("impNote").textContent = "";
    } else {
      $("overText").textContent = overText;
      $("timerClock").textContent = clock;
    }
    $("lockBox").className = "lock" + (thinkOnly ? " think" : "");
    const imp = impulseSummary(state.cart);
    $("impNote").textContent = imp.count
      ? `${imp.count} item${imp.count > 1 ? "s" : ""} here ${imp.count > 1 ? "were" : "was"} an impulse add, worth ${eur(imp.total)}. Drop ${imp.count > 1 ? "them" : "it"} first?`
      : "Which item would you drop first?";
  } else if (state.timer.phase === "done") {
    if (box.dataset.mode !== "done") {
      box.dataset.mode = "done";
      box.replaceChildren(el("div", "unlocked", "Cooling-off finished. Checkout is unlocked. The choice is yours."));
    }
  } else if (box.dataset.mode !== "idle") {
    box.dataset.mode = "idle";
    box.replaceChildren();
  }

  // Order confirmation
  const msg = $("buyMsg");
  msg.hidden = !order;
  if (order && msg.dataset.id !== order.id) {
    msg.dataset.id = order.id;
    const r = order.recap;
    const grid = el("div", "recap");
    const cells = [["Planned spend", eur(r.planned)], ["Impulse spend", `${eur(r.impulse)} (${r.impulsePct}%)`], ["Kept by pausing", eur(r.kept)]];
    if (order.work) cells.push(["Cost in your work", order.work]);
    if (order.mood) cells.push(["You said you felt", order.mood]);
    for (const [k, val] of cells) {
      const c = el("div");
      c.append(el("span", null, k), el("b", null, val));
      grid.append(c);
    }
    const note = r.impulse > 0
      ? `${r.impulsePct}% of this order was unplanned. Next time, try leaving the impulse items for a day.`
      : r.kept > 0 ? `Everything here was planned, and you walked away from ${eur(r.kept)} of impulse buys. Well done.` : "Everything here was planned. That is how to do a sale.";
    msg.replaceChildren(el("b", null, "Order confirmed"), `Order ${order.id}: ${order.count} item${order.count > 1 ? "s" : ""}, total ${eur(order.total)}. This is a simulation and no payment was taken.`, grid, el("p", "recapnote", note));
  }

  // Items: rebuild rows only when the cart changes, so taps are never lost
  const items = $("items");
  const sig = state.cart.map((i) => i.id + "x" + i.qty).join("|") + (order ? "o" : "");
  if (items.dataset.sig !== sig) {
    items.dataset.sig = sig;
    items.replaceChildren();
    if (!state.cart.length && !order) items.append(el("p", "empty", "Your cart is empty. Add something and watch the budget meter."));
    for (const i of state.cart) {
      const v = verdictByKey(i.verdict), art = artFor(i.name);
      const row = el("div", "citem");
      const img = el("div", "cimg", art.emoji);
      const mid = el("div");
      mid.append(el("div", "pname", i.name), el("span", "verdict " + v.cls, v.label));
      if (i.impulse) mid.append(el("span", "tag-impulse", "Impulse add"));
      const right = el("div", "cright");
      right.append(el("div", "price", eur(i.price * i.qty)));
      const qty = el("div", "qty");
      const minus = el("button", null, i.qty === 1 ? "🗑" : "−");
      minus.type = "button";
      minus.setAttribute("aria-label", i.qty === 1 ? `Remove ${i.name}` : `One fewer ${i.name}`);
      minus.addEventListener("click", () => changeQty(i.id, -1));
      const plus = el("button", null, "+");
      plus.type = "button";
      plus.setAttribute("aria-label", `One more ${i.name}`);
      plus.addEventListener("click", () => changeQty(i.id, 1));
      qty.append(minus, el("span", null, i.qty), plus);
      right.append(qty);
      row.append(img, mid, right);
      items.append(row);
    }
  }
  const notDeals = state.cart.filter((i) => i.verdict === "not").length;
  $("headsUp").hidden = !notDeals;
  $("headsUp").textContent = notDeals ? `Heads up: ${notDeals} item${notDeals > 1 ? "s" : ""} in your cart ${notDeals > 1 ? "are" : "is"} not a real deal.` : "";

  $("buyBtn").disabled = !state.cart.length || locked;
  $("buyBtn").textContent = locked ? `Checkout locked ${clock}` : "Check out";
  $("planText").replaceChildren(...planSummary());

  const mini = $("miniBar");
  mini.hidden = !state.cart.length;
  mini.className = "minibar" + (status.over ? " over" : "");
  mini.replaceChildren(
    el("span", null, `View cart (${count})`),
    el("span", null, locked ? `Locked ${clock}` : status.over ? `Over by ${eur(status.overBy)}` : `${eur(status.total)} · ${eur(status.left)} left`),
  );
}

// ---- Events ----
$("budget").value = state.budget;
$("demoSpeed").checked = state.demoSpeed;

$("cartBtn").addEventListener("click", openCart);
$("budgetPill").addEventListener("click", openCart);
$("miniBar").addEventListener("click", openCart);
$("closeCart").addEventListener("click", closeCart);
$("scrim").addEventListener("click", closeCart);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("pause").hidden) $("pause").hidden = true;
  else if (!$("detail").hidden) $("detail").hidden = true;
  else closeCart();
});
$("pause").addEventListener("click", (e) => e.target === $("pause") && ($("pause").hidden = true));

$("search").addEventListener("input", (e) => {
  query = e.target.value.trim().toLowerCase();
  renderProducts();
});
$("sort").addEventListener("change", (e) => {
  sort = e.target.value;
  renderProducts();
});
$("filters").addEventListener("click", (e) => {
  const b = e.target.closest(".chip");
  if (!b) return;
  filter = b.dataset.f;
  for (const c of $("filters").children) c.classList.toggle("on", c === b);
  renderProducts();
});

$("budget").addEventListener("input", (e) => {
  state.budget = Math.max(0, Number(e.target.value) || 0);
  update();
  persist();
});

$("demoSpeed").addEventListener("change", (e) => {
  state.demoSpeed = e.target.checked;
  // If a countdown is already running, restart it at the new speed.
  if (state.timer.phase === "cooling") state.timer = { phase: "cooling", endsAt: Date.now() + durationMs(state.demoSpeed) };
  if (state.impulseLockEndsAt) state.impulseLockEndsAt = Date.now() + impulseLockMs(state.demoSpeed);
  update();
  persist();
});

$("clearBtn").addEventListener("click", () => {
  state.cart = [];
  order = null;
  update();
  persist();
});

$("buyBtn").addEventListener("click", () => {
  if (!state.cart.length || isLocked()) return;
  order = { id: "CC-" + String(Date.now()).slice(-6), total: cartTotal(state.cart), count: cartCount(), recap: sessionRecap(state.cart, state.kept), work: work(cartTotal(state.cart)), mood: state.mood };
  state.mood = null;
  state.cart = [];
  update();
  persist();
});

// CSV upload (read locally, never sent anywhere)
$("csvFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const { rows, errors } = parseCsv(await file.text());
  if (!rows.length) {
    $("csvMsg").textContent = "Could not load that file. " + (errors[0] || "");
    return;
  }
  state.customRows = rows;
  persist();
  setProducts();
  $("csvMsg").textContent = `Loaded ${rows.length} rows from ${file.name}.` + (errors.length ? ` Skipped ${errors.length} bad row${errors.length > 1 ? "s" : ""} (${errors[0]}).` : "");
});
$("resetData").addEventListener("click", () => {
  state.customRows = null;
  $("csvFile").value = "";
  $("csvMsg").textContent = "Back to the sample data.";
  persist();
  setProducts();
});

// ---- Plan: occasion, budget and wish list ----
const OCCASIONS = ["Christmas gifts", "A birthday", "New flat", "Treating myself", "Just browsing"];
function planSummary() {
  const { occasion, wishlist } = state.plan;
  const parts = [document.createTextNode("Shopping for "), el("b", null, occasion || "no particular occasion"), document.createTextNode(` with ${eur(state.budget)}. `)];
  parts.push(document.createTextNode(wishlist.length ? "On your list: " + wishlist.join(", ") + "." : "No list yet, so nothing counts as planned."));
  return parts;
}
function renderPlanChips() {
  const occ = $("occChips");
  occ.replaceChildren();
  for (const o of OCCASIONS) {
    const b = el("button", "chip" + ($("occasion").value === o ? " on" : ""), o);
    b.type = "button";
    b.addEventListener("click", () => {
      $("occasion").value = o;
      renderPlanChips();
    });
    occ.append(b);
  }
  const box = $("wishChips");
  box.replaceChildren();
  const names = [...new Set([...products.map((p) => p.name), ...state.plan.wishlist])];
  for (const n of names) {
    const on = state.plan.wishlist.includes(n);
    const b = el("button", "chip" + (on ? " on" : ""), (on ? "✓ " : "+ ") + n);
    b.type = "button";
    b.setAttribute("aria-pressed", on);
    b.addEventListener("click", () => {
      state.plan.wishlist = on ? state.plan.wishlist.filter((x) => x !== n) : [...state.plan.wishlist, n];
      renderPlanChips();
    });
    box.append(b);
  }
}
function openPlan() {
  $("occasion").value = state.plan.occasion;
  $("planBudget").value = state.budget;
  $("hourly").value = state.plan.set ? state.plan.hourly || "" : 15;
  renderPlanChips();
  $("plan").hidden = false;
}
function addWish() {
  const v = $("wishInput").value.trim();
  if (v && !state.plan.wishlist.includes(v)) state.plan.wishlist.push(v);
  $("wishInput").value = "";
  renderPlanChips();
}
$("wishAdd").addEventListener("click", addWish);
$("wishInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addWish();
  }
});
$("editPlan").addEventListener("click", openPlan);
$("planForm").addEventListener("submit", (e) => {
  e.preventDefault();
  addWish();
  state.plan.occasion = $("occasion").value.trim();
  state.plan.set = true;
  state.plan.hourly = Math.max(0, Number($("hourly").value) || 0);
  state.budget = Math.max(0, Number($("planBudget").value) || 0);
  $("budget").value = state.budget;
  $("plan").hidden = true;
  persist();
  renderProducts();
  update();
});

// ---- Product page ----
function bigChart(history, low) {
  const ns = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, text) => {
    const n = document.createElementNS(ns, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  const W = 560, H = 190, L = 52, R = 14, T = 14, B = 30;
  const svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": "Price history chart" });
  const t = history.map((r) => Date.parse(r.date)), v = history.map((r) => r.price);
  const t0 = Math.min(...t), t1 = Math.max(...t);
  const pad = (Math.max(...v) - Math.min(...v)) * 0.15 || 1;
  const v0 = Math.min(...v) - pad, v1 = Math.max(...v) + pad;
  const x = (d) => (t1 === t0 ? (L + W - R) / 2 : L + ((d - t0) / (t1 - t0)) * (W - L - R));
  const y = (p) => T + (1 - (p - v0) / (v1 - v0)) * (H - T - B);
  for (const val of [Math.min(...v), Math.max(...v)]) {
    svg.append(mk("line", { x1: L, x2: W - R, y1: y(val), y2: y(val), stroke: "currentColor", "stroke-opacity": 0.25, "stroke-dasharray": "3 4" }));
    svg.append(mk("text", { x: L - 6, y: y(val) + 4, "text-anchor": "end", "font-size": 11, fill: "currentColor" }, "€" + val));
  }
  let d = "";
  history.forEach((r, i) => (d += i === 0 ? `M${x(t[i])},${y(r.price)}` : `H${x(t[i])}V${y(r.price)}`));
  svg.append(mk("path", { d, fill: "none", stroke: "#e2cfa8", "stroke-width": 2.5, "stroke-linejoin": "round" }));
  history.forEach((r, i) => svg.append(mk("circle", { cx: x(t[i]), cy: y(r.price), r: 3, fill: "#e2cfa8" })));
  if (low) svg.append(mk("circle", { cx: x(Date.parse(low.date)), cy: y(low.price), r: 6, fill: "#ff8b3d", stroke: "#060d1f", "stroke-width": 2 }));
  const last = history.length - 1;
  svg.append(mk("circle", { cx: x(t[last]), cy: y(v[last]), r: 5, fill: "#f5ecdc", stroke: "#060d1f", "stroke-width": 2 }));
  svg.append(mk("text", { x: L, y: H - 8, "font-size": 11, fill: "currentColor" }, formatDate(history[0].date)));
  svg.append(mk("text", { x: W - R, y: H - 8, "text-anchor": "end", "font-size": 11, fill: "currentColor" }, formatDate(history[last].date) + " (today)"));
  return svg;
}

function openDetail(p) {
  const v = p.verdict, art = artFor(p.name);
  const reviews = SAMPLE_REVIEWS[p.name] || [];
  const sum = reviewSummary(reviews);
  const low = lowestPoint(p.history);
  const body = $("detailBody");
  const grid = el("div", "dgrid");
  const img = el("div", "dimg", art.emoji);
  img.setAttribute("aria-hidden", "true");
  const info = el("div", "dinfo");
  const h = el("h2", null, p.name);
  h.id = "detailTitle";
  info.append(h);
  if (sum.n) info.append(el("div", "stars", "★".repeat(Math.round(sum.avg)) + "☆".repeat(5 - Math.round(sum.avg)) + `  ${sum.avg} (${sum.n} sample reviews)`));
  const prices = el("div", "prices");
  prices.append(el("span", "price", eur(p.bf)));
  if (p.price30 != null && p.bf < p.price30) prices.append(el("span", "was", eur(p.price30)));
  prices.append(el("span", "verdict " + v.cls, v.label));
  info.append(prices, el("div", "why", v.text));
  if (work(p.bf)) info.append(el("div", "work", `⏱ ${work(p.bf)} of your work to pay for it`));
  if (listed(p.name)) info.append(el("div", "why", "✓ This is on your list."));
  const add = el("button", "btn big", "Add to cart");
  add.type = "button";
  add.style.marginTop = "12px";
  add.addEventListener("click", () => {
    $("detail").hidden = true;
    requestAdd(p.name, p.bf, v.key, p.price30);
  });
  info.append(add);
  grid.append(img, info);

  const priceSec = el("section", "dsec");
  priceSec.append(el("h3", null, "Price history"));
  if (low && p.history.length > 1) {
    const lb = el("div", "lowbox");
    const isToday = low.price === p.bf && low.date === p.history[p.history.length - 1].date;
    lb.append(el("span", null, "Lowest price we have seen"), el("b", null, `${eur(low.price)} on ${formatDate(low.date)}`));
    lb.append(el("span", null, isToday
      ? "That is today, on " + occasionFor(low.date) + ". This is as cheap as it has been."
      : `That was during ${low.occasion}. Today's price is ${eur(p.bf - low.price)} ${p.bf > low.price ? "more" : "less"} than that.`));
    priceSec.append(lb, bigChart(p.history, low));
    const facts = el("div", "facts");
    for (const [k, val] of [["Today", eur(p.bf)], ["30 days ago", p.price30 == null ? "unknown" : eur(p.price30)], ["90-day low", p.low90 == null ? "unknown" : eur(p.low90)]]) {
      const c = el("div");
      c.append(el("span", null, k), el("b", null, val));
      facts.append(c);
    }
    priceSec.append(facts);
  } else priceSec.append(el("p", "muted", "No price history: check it yourself."));

  const feelSec = el("section", "dsec");
  feelSec.append(el("h3", null, "How buyers felt afterwards"));
  if (sum.n) {
    feelSec.append(el("p", null, sum.regret
      ? `${sum.regret} of ${sum.n} buyers said they bought this on impulse and regret it.`
      : `None of these ${sum.n} buyers regret it.`));
    const bar = el("div", "feelbar");
    for (const [cls, pct] of [["f-good", sum.plannedPct], ["f-warn", sum.gladPct], ["f-bad", sum.regretPct]]) {
      const seg = el("i", cls);
      seg.style.width = pct + "%";
      bar.append(seg);
    }
    const key = el("div", "feelkey");
    for (const [label, n, color] of [["Planned it", sum.planned, "var(--good)"], ["Impulse, glad", sum.glad, "var(--accent)"], ["Impulse, regret", sum.regret, "var(--bad)"]]) {
      const k = el("span", null, `${label}: ${n}`);
      k.style.setProperty("--k", color);
      key.append(k);
    }
    feelSec.append(bar, key);
    for (const r of reviews) {
      const f = FEELINGS[r.feeling];
      const card = el("div", "review");
      const head = el("div", "rhead");
      const left = el("span");
      left.append(el("span", "stars", "★".repeat(r.stars) + "☆".repeat(5 - r.stars)), document.createTextNode("  " + r.who));
      head.append(left, el("span", "ftag " + f.tone, f.label));
      card.append(head, el("p", null, r.text));
      feelSec.append(card);
    }
    feelSec.append(el("p", "muted", "Sample reviews written for this demo."));
  } else feelSec.append(el("p", "muted", "No reviews yet for this product."));

  const tactics = tacticsFor(p.name, v.key);
  const pressSec = el("section", "dsec");
  pressSec.append(el("h3", null, "Sale pressure on this product"));
  if (!tactics.length) pressSec.append(el("p", "muted", "None spotted. No clock, no low-stock warning, no inflated was-price."));
  for (const t of tactics) {
    const row = el("div", "tactic");
    const hype = el("div", "hype");
    hype.append(el("s", null, t.hype), document.createTextNode("  " + t.label));
    row.append(el("span", "ticon", t.icon), hype, el("div", "truth", t.truth));
    pressSec.append(row);
  }
  if (tactics.length) pressSec.append(el("p", "muted", "Sample tactics for this demo, shown the way a typical sale page would use them."));
  body.replaceChildren(grid, pressSec, priceSec, feelSec);
  $("detail").hidden = false;
  $("detail").scrollTop = 0;
}
$("closeDetail").addEventListener("click", () => ($("detail").hidden = true));
$("detail").addEventListener("click", (e) => e.target === $("detail") && ($("detail").hidden = true));

// ---- Start ----
async function start() {
  try {
    const res = await fetch("data/prices.csv");
    if (!res.ok) throw new Error(res.status);
    sampleRows = parseCsv(await res.text()).rows;
  } catch {
    $("csvMsg").textContent = "Could not load the sample CSV. If you opened index.html directly, run a local server instead (see README).";
  }
  setProducts();
  update();
  setInterval(update, 250);
  if (!state.plan.set) openPlan(); // first visit: make a plan before the sale banners get to you
}
start();
window.addEventListener("pagehide", persist);
