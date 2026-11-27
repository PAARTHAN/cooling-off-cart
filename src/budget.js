// Budget maths, in cents internally to avoid floating point drift.
const cents = (n) => Math.round((Number(n) || 0) * 100);

export function cartTotal(items) {
  return (items || []).reduce((s, i) => s + cents(i.price) * (i.qty || 1), 0) / 100;
}

/** level: "ok" (green), "warn" (amber, over 80% used), "over" (red) */
export function budgetStatus(total, budget) {
  const t = cents(total), b = Math.max(0, cents(budget));
  const over = t > b;
  const pct = b > 0 ? Math.min(100, (t / b) * 100) : t > 0 ? 100 : 0;
  return {
    total: t / 100,
    budget: b / 100,
    left: over ? 0 : (b - t) / 100,
    overBy: over ? (t - b) / 100 : 0,
    over,
    pct,
    level: over ? "over" : pct > 80 ? "warn" : "ok",
  };
}

/** What a price costs in working time, e.g. "9 h 20 min". Returns "" without a valid hourly pay. */
export function workTime(price, hourly) {
  if (!(hourly > 0) || !(price >= 0)) return "";
  const mins = Math.round((price / hourly) * 60);
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
