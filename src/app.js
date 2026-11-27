import { getVerdict, VERDICTS } from "./verdict.js";
import { tickTimer, initialTimer, remainingMs, isCheckoutLocked, showOverBudgetMessage, formatClock, durationMs } from "./timer.js";
import { parseCsv, summarise } from "./csv.js";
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

// ---- State (persisted in localStorage) ----
const saved = loadState();
const state = {
  budget: Number.isFinite(saved.budget) ? saved.budget : 200,
  demoSpeed: !!saved.demoSpeed,
  cart: Array.isArray(saved.cart) ? saved.cart : [], // {id, name, price, verdict}
  timer: saved.timer && saved.timer.phase ? saved.timer : initialTimer(),
  customRows: Array.isArray(saved.customRows) ? saved.customRows : null, // rows from an uploaded CSV
};
let products = [];
let sampleRows = [];
let orderMsg = "";
const persist = () => saveState(state);

// ---- Products ----
function setProducts() {
  const rows = state.customRows || sampleRows;
  products = summarise(rows);
  $("dataSource").textContent = state.customRows
    ? `Using your CSV: ${products.length} products from ${rows.length} price points.`
    : `Sample data: ${products.length} products, ${rows.length} price points over the last 90 days.`;
  renderProducts();
}

function renderProducts() {
  const box = $("products");
  box.replaceChildren();
  if (!products.length) box.append(el("p", "muted", "No products with a Black Friday price found."));
  for (const p of products) {
    const v = getVerdict(p);
    const row = el("div", "item");
    const left = el("div");
    left.append(el("div", "name", p.name));
    left.append(el("div", "meta",
      `30 days ago: ${p.price30 == null ? "unknown" : eur(p.price30)} · 90-day low: ${p.low90 == null ? "unknown" : eur(p.low90)}`));
    left.append(el("span", "verdict " + v.cls, v.text));
    const side = el("div", "side");
    side.append(el("div", "price", eur(p.bf)));
    const add = el("button", "small", "Add");
    add.setAttribute("aria-label", `Add ${p.name} to cart`);
    add.addEventListener("click", () => addToCart(p.name, p.bf, v.key));
    side.append(add);
    row.append(left, side);
    box.append(row);
  }
}

// ---- Cart ----
function addToCart(name, price, verdictKey) {
  state.cart.push({ id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), name, price, verdict: verdictKey });
  orderMsg = "";
  update();
  persist();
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
  $("total").textContent = eur(status.total);
  const fill = $("meterFill");
  fill.style.width = status.pct + "%";
  fill.className = status.level === "ok" ? "" : status.level;
  $("meter").setAttribute("aria-valuenow", Math.round(status.pct));
  $("sBudget").textContent = eur(status.budget);
  $("sLeft").textContent = eur(status.left);
  $("sOver").textContent = eur(status.overBy);
  $("sOver").parentElement.className = status.over ? "bad" : "";

  // Cooling-off box
  const box = $("coolingBox");
  const clock = formatClock(remainingMs(state.timer, now));
  if (showOverBudgetMessage(state.timer)) {
    if (box.dataset.mode !== "cooling") {
      box.dataset.mode = "cooling";
      box.replaceChildren();
      const lock = el("div", "lock");
      lock.append(el("div", null, `Over budget by ${eur(status.overBy)}. Checkout is locked while you cool off.`));
      lock.firstChild.id = "overText";
      const t = el("div", "timer", clock);
      t.id = "timerClock";
      lock.append(t, el("div", "muted", "Still want everything? Ask yourself which item you would drop first."));
      box.append(lock);
    } else {
      $("overText").textContent = `Over budget by ${eur(status.overBy)}. Checkout is locked while you cool off.`;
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

  // Items
  const items = $("items");
  const sig = state.cart.map((i) => i.id).join("|");
  const cartChanged = items.dataset.sig !== sig; // rebuild rows only when the cart changes, so taps are never lost
  if (cartChanged) {
    items.dataset.sig = sig;
    items.replaceChildren();
    if (!state.cart.length) items.append(el("p", "muted", "Your cart is empty."));
  }
  for (const i of cartChanged ? state.cart : []) {
    const v = verdictByKey(i.verdict);
    const row = el("div", "item");
    const left = el("div");
    left.append(el("div", "name", i.name), el("span", "verdict " + v.cls, v.label));
    const side = el("div", "side");
    side.append(el("div", "price", eur(i.price)));
    const rm = el("button", "ghost small", "Remove");
    rm.setAttribute("aria-label", `Remove ${i.name}`);
    rm.addEventListener("click", () => {
      state.cart = state.cart.filter((x) => x.id !== i.id);
      update();
      persist();
    });
    side.append(rm);
    row.append(left, side);
    items.append(row);
  }
  const notDeals = state.cart.filter((i) => i.verdict === "not").length;
  $("headsUp").textContent = notDeals
    ? `Heads up: ${notDeals} item${notDeals > 1 ? "s" : ""} in your cart ${notDeals > 1 ? "are" : "is"} not a real deal.`
    : "";

  $("buyBtn").disabled = !state.cart.length || isCheckoutLocked(state.timer);
  $("buyBtn").textContent = isCheckoutLocked(state.timer) ? `Checkout locked ${clock}` : "Check out";
  const mini = $("miniBar");
  mini.hidden = !state.cart.length;
  mini.className = "minibar" + (status.over ? " over" : "");
  mini.textContent = `Cart ${eur(status.total)} · ` +
    (isCheckoutLocked(state.timer) ? `locked ${clock}` : status.over ? `over by ${eur(status.overBy)}` : `${eur(status.left)} left`) + "  ↓";
  $("buyMsg").hidden = !orderMsg;
  $("buyMsg").textContent = orderMsg;
}

// ---- Events ----
$("budget").value = state.budget;
$("demoSpeed").checked = state.demoSpeed;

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
  orderMsg = "";
  update();
  persist();
});

$("buyBtn").addEventListener("click", () => {
  if (!state.cart.length || isCheckoutLocked(state.timer)) return;
  const total = cartTotal(state.cart);
  const n = state.cart.length;
  state.cart = [];
  orderMsg = `Order confirmed (simulated): ${n} item${n > 1 ? "s" : ""}, total ${eur(total)}. No payment was taken.`;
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
  if (!(p.bf >= 0) || p.bf == null) return;
  addToCart($("mName").value.trim() || "Custom item", p.bf, getVerdict(p).key);
  persist();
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
