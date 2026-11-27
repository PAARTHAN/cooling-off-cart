// Sale-pressure tactics: the tricks shops use to rush you, and what they really mean.
// The per-product tactics are fictional sample data for the demo.

export const TACTICS = {
  countdown: { icon: "⏰", hype: "Ends in 02:14:09", label: "Countdown clock", truth: "A ticking clock is there to stop you comparing prices. Most of these sales restart or return." },
  scarcity: { icon: "📦", hype: "Only 2 left!", label: "Low-stock warning", truth: "Low-stock messages are often automated and rarely tell you when more arrives." },
  social: { icon: "👀", hype: "38 people are looking at this", label: "Crowd pressure", truth: "Other people looking is not a reason for you to buy." },
  anchor: { icon: "🏷️", hype: "Was a much higher price", label: "Inflated was-price", truth: "The crossed-out price is one it rarely or never sold at. Compare with last month instead." },
  bundle: { icon: "🚚", hype: "Add €15 for free delivery", label: "Spend-more nudge", truth: "Spending €15 to save a €5 delivery fee costs you €10." },
};

export const SAMPLE_PRESSURE = {
  "Wireless noise-cancelling headphones": ["countdown", "anchor", "scarcity"],
  "Smart watch": ["countdown", "social"],
  "5L air fryer": ["social"],
  "Robot vacuum": [],
  "Running shoes": ["anchor", "scarcity"],
  "Espresso machine": ["anchor", "countdown", "bundle"],
  "Winter jacket": [],
  "Bluetooth speaker": ["bundle"],
  "4K streaming stick": ["scarcity", "social"],
};

/** Tactics for a product. A "not a deal" verdict always implies an inflated was-price. */
export function tacticsFor(name, verdictKey) {
  const keys = [...(SAMPLE_PRESSURE[name] || [])];
  if (verdictKey === "not" && !keys.includes("anchor")) keys.unshift("anchor");
  return keys.filter((k) => TACTICS[k]).map((k) => ({ key: k, ...TACTICS[k] }));
}
