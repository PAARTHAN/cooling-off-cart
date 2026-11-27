// Pure verdict logic. No DOM, no storage, so it can be unit-tested.

export const VERDICTS = {
  REAL: { key: "real", cls: "v-real", label: "Real deal", text: "Real deal: at or below the 90-day low" },
  GOOD: { key: "good", cls: "v-good", label: "Good deal", text: "Good deal: cheaper than 30 days ago" },
  NOT: { key: "not", cls: "v-not", label: "Not a deal", text: "Not a deal: same or higher than 30 days ago" },
  NONE: { key: "none", cls: "v-none", label: "No price history", text: "No price history: check it yourself." },
};

const isPrice = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;

/**
 * @param {{bf:number, price30?:number|null, low90?:number|null}} p
 *   bf      Black Friday price
 *   price30 price 30 days ago
 *   low90   lowest price in the 90 days before Black Friday
 */
export function getVerdict({ bf, price30, low90 } = {}) {
  if (!isPrice(bf)) return VERDICTS.NONE;
  const has30 = isPrice(price30);
  const hasLow = isPrice(low90);
  if (!has30 && !hasLow) return VERDICTS.NONE;
  if (hasLow && bf <= low90) return VERDICTS.REAL;
  if (has30 && bf < price30) return VERDICTS.GOOD;
  // Without a 30-day price we cannot say "same or higher than last month".
  if (!has30) return VERDICTS.NONE;
  return VERDICTS.NOT;
}
