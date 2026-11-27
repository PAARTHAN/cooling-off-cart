// Impulse check: decides when to pause the shopper before an add-to-cart,
// and what to say back to them. Pure logic, no DOM.

export const REASONS = [
  { key: "planned", label: "I planned to buy this", impulse: false },
  { key: "discount", label: "The discount caught my eye", impulse: true },
  { key: "fomo", label: "I'm afraid it will sell out", impulse: true },
  { key: "mood", label: "I'm bored, stressed or treating myself", impulse: true },
];

export const MOODS = [
  { key: "excited", emoji: "🤩", label: "Excited", say: "Excitement fades faster than a bank statement. If you still want it when the timer ends, it will still be here." },
  { key: "fomo", emoji: "😰", label: "Afraid to miss out", say: "Sales are built to make you feel this. Most Black Friday prices come back within weeks." },
  { key: "stressed", emoji: "😮‍💨", label: "Stressed", say: "Shopping can feel like relief, but the bill arrives after the feeling has gone. Take three slow breaths first." },
  { key: "bored", emoji: "🥱", label: "Bored", say: "Boredom buys a lot of things nobody uses. Is there one item here you would not miss?" },
  { key: "calm", emoji: "😌", label: "Calm", say: "Good. Decide with this head, not the one that saw the red sale banner." },
];

/**
 * Should we stop and ask before adding this item?
 * Returns null (add straight away) or a trigger: "over" | "not" | "none".
 */
export function pauseTrigger({ verdictKey, price, cartTotal, budget, offList = false }) {
  if (cartTotal + price > budget) return "over";
  if (verdictKey === "not") return "not";
  if (verdictKey === "none") return "none";
  if (offList) return "offlist"; // the shopper wrote a list and this is not on it
  return null;
}

/** Is this product on the shopper's wish list? Matches on any word of 3+ letters. */
export function onWishList(name, wishlist) {
  const n = String(name).toLowerCase();
  return (wishlist || []).some((w) => {
    const words = String(w).toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length >= 3);
    return words.length > 0 && words.some((x) => n.includes(x));
  });
}

const money = (n) => "€" + Number(n).toFixed(2);

/** The honest fact we show at the top of the impulse check. */
export function pauseFact({ trigger, price, price30, cartTotal, budget, occasion }) {
  if (trigger === "offlist") return `This is not on the list you made${occasion ? ` for ${occasion}` : ""}.`;
  if (trigger === "over") return `This takes your cart to ${money(cartTotal + price)}, which is ${money(cartTotal + price - budget)} over your ${money(budget)} budget.`;
  if (trigger === "not") {
    if (price30 != null && price > price30) return `It says sale, but it was ${money(price30)} a month ago. Today it costs ${money(price - price30)} more.`;
    return "It says sale, but the price is the same as a month ago. There is no discount here.";
  }
  return "We have no price history for this, so we cannot tell you if the discount is real.";
}

/** What we say after the shopper tells us why they want it. */
export function reflection(reasonKey) {
  switch (reasonKey) {
    case "planned": return "Planned purchases are the good kind. Adding it.";
    case "discount": return "That is the sale talking. A discount on something you did not plan to buy is still money spent.";
    case "fomo": return "Scarcity is a sales tactic. If it sells out, you are exactly where you were this morning.";
    case "mood": return "Fair enough, and very human. The feeling will pass in a few minutes. The charge will not.";
    default: return "";
  }
}

export const isImpulse = (reasonKey) => !!REASONS.find((r) => r.key === reasonKey)?.impulse;

/** Summary of impulse items in a cart of {price, qty, impulse}. */
export function impulseSummary(cart) {
  const items = (cart || []).filter((i) => i.impulse);
  return {
    count: items.reduce((n, i) => n + (i.qty || 1), 0),
    total: Math.round(items.reduce((s, i) => s + i.price * (i.qty || 1), 0) * 100) / 100,
  };
}

/** Regret forecast from a review summary: what happened to people who bought this on impulse. */
export function regretForecast(sum) {
  if (!sum || !sum.impulse || !sum.regret) return "";
  return `${sum.regret} of ${sum.impulse} buyers who bought this on impulse say they regret it.`;
}

/** End-of-session recap for a cart of {price, qty, impulse}. */
export function sessionRecap(cart, kept = 0) {
  const sum = (list) => Math.round(list.reduce((s, i) => s + i.price * (i.qty || 1), 0) * 100) / 100;
  const items = cart || [];
  const impulse = sum(items.filter((i) => i.impulse));
  const total = sum(items);
  return {
    total,
    impulse,
    planned: Math.round((total - impulse) * 100) / 100,
    impulsePct: total > 0 ? Math.round((impulse / total) * 100) : 0,
    kept: Math.round(kept * 100) / 100,
  };
}
