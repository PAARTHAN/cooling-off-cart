import { getVerdict, VERDICTS } from "./verdict.js";
import { tickTimer, initialTimer, remainingMs, isCheckoutLocked, showOverBudgetMessage, formatClock, durationMs } from "./timer.js";
import { parseCsv, summarise, BLACK_FRIDAY } from "./csv.js";
import { cartTotal, budgetStatus } from "./budget.js";
import { loadState, saveState } from "./storage.js";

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
};
let products = [];
let sampleRows = [];
let order = null; // last simulated order, shown in the drawer
let filter = "all";
let query = "";
let sort = "best";
const persist = () => saveState(state);
const cartCount = () => state.cart.reduce((n, i) => n + i.qty, 0);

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
  const color = { "v-real": "#0a7d45", "v-good": "#b57a00", "v-not": "#b3261e" }[cls] || "#666c78";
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
    img.style.background = art.bg;
    img.setAttribute("aria-hidden", "true");
    const badge = el("span", "verdict " + v.cls, v.label);
    img.append(badge);
    if (p.price30 != null && p.price30 > 0 && p.bf !== p.price30) {
      const pct = Math.round(((p.bf - p.price30) / p.price30) * 100);
      img.append(el("span", "off" + (pct > 0 ? " up" : ""), (pct > 0 ? "+" : "−") + Math.abs(pct) + "% vs last month"));
    }
    const body = el("div", "pbody");
    body.append(el("div", "pname", p.name));
    const prices = el("div", "prices");
    prices.append(el("span", "price", eur(p.bf)));
    if (p.price30 != null && p.bf < p.price30) prices.append(el("span", "was", eur(p.price30)));
    body.append(prices);
    const why = el("div", "why");
    why.append(el("b", null, v.label + ": "), v.text.split(": ").slice(1).join(": "));
    body.append(why);
    if (p.history.length > 1) body.append(sparkline(p.history, v.cls));
    const hist = el("div", "hist");
    hist.append(el("span", null, "30 days ago " + (p.price30 == null ? "unknown" : eur(p.price30))), el("span", null, "90-day low " + (p.low90 == null ? "unknown" : eur(p.low90))));
    body.append(hist);
    const add = el("button", "btn", "Add to cart");
    add.type = "button";
    add.setAttribute("aria-label", `Add ${p.name} to cart`);
    add.addEventListener("click", () => addToCart(p.name, p.bf, v.key));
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

function addToCart(name, price, verdictKey) {
  const existing = state.cart.find((i) => i.name === name && i.price === price && i.verdict === verdictKey);
  if (existing) existing.qty += 1;
  else state.cart.push({ id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), name, price, verdict: verdictKey, qty: 1 });
  order = null;
  update();
  persist();
  const status = budgetStatus(cartTotal(state.cart), state.budget);
  if (status.over) openCart(); // going over budget is the moment to slow down, so show the timer
  else toast(`Added ${name}. ${eur(status.left)} of your budget left.`);
}

function changeQty(id, delta) {
  const it = state.cart.find((i) => i.id === id);
  if (!it) return;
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
  if (before !== state.timer) persist();
  render(status, now);
}

function render(status, now) {
  const locked = isCheckoutLocked(state.timer);
  const clock = formatClock(remainingMs(state.timer, now));
  const count = cartCount();

  // Header
  $("cartCount").textContent = count;
  const pill = $("budgetPill");
  pill.className = "pill" + (status.level === "ok" ? "" : " " + status.level);
  pill.textContent = locked ? `Cooling off ${clock}` : status.over ? `Over by ${eur(status.overBy)}` : `${eur(status.left)} left of ${eur(status.budget)}`;

  // Budget meter
  $("total").textContent = eur(status.total);
  $("total2").textContent = eur(status.total);
  const fill = $("meterFill");
  fill.style.width = status.pct + "%";
  fill.className = status.level === "ok" ? "" : status.level;
  $("meter").setAttribute("aria-valuenow", Math.round(status.pct));
  $("sLeft").textContent = eur(status.left);
  $("sOver").textContent = eur(status.overBy);
  $("sOver").parentElement.className = status.over ? "bad" : "";

  // Cooling-off box
  const box = $("coolingBox");
  const overText = `Over budget by ${eur(status.overBy)}. Checkout is locked while you cool off.`;
  if (showOverBudgetMessage(state.timer)) {
    if (box.dataset.mode !== "cooling") {
      box.dataset.mode = "cooling";
      const lock = el("div", "lock");
      const t1 = el("div", "t1", overText);
      t1.id = "overText";
      const t = el("div", "timer", clock);
      t.id = "timerClock";
      lock.append(t1, t, el("div", "t2", "Still want everything? Ask yourself which item you would drop first."));
      box.replaceChildren(lock);
    } else {
      $("overText").textContent = overText;
      $("timerClock").textContent = clock;
    }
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
    msg.replaceChildren(el("b", null, "Order confirmed"), `Order ${order.id}: ${order.count} item${order.count > 1 ? "s" : ""}, total ${eur(order.total)}. This is a simulation and no payment was taken.`);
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
      img.style.background = art.bg;
      const mid = el("div");
      mid.append(el("div", "pname", i.name), el("span", "verdict " + v.cls, v.label));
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
document.addEventListener("keydown", (e) => e.key === "Escape" && closeCart());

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
  if (!state.cart.length || isCheckoutLocked(state.timer)) return;
  order = { id: "CC-" + String(Date.now()).slice(-6), total: cartTotal(state.cart), count: cartCount() };
  state.cart = [];
  update();
  persist();
});

// Manual entry
const num = (id) => ($(id).value === "" ? null : Number($(id).value));
const manualProduct = () => ({ bf: num("mBf"), price30: num("m30"), low90: num("mLow") });
function previewManual() {
  const p = manualProduct();
  $("manualPreview").textContent = p.bf == null ? "" : "Verdict: " + getVerdict(p).text;
}
["mBf", "m30", "mLow"].forEach((id) => $(id).addEventListener("input", previewManual));
$("manualForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const p = manualProduct();
  if (p.bf == null || !(p.bf >= 0)) return;
  addToCart($("mName").value.trim() || "Custom item", p.bf, getVerdict(p).key);
  e.target.reset();
  previewManual();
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
}
start();
window.addEventListener("pagehide", persist);
