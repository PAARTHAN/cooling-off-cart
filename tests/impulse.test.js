import { test } from "node:test";
import assert from "node:assert/strict";
import { pauseTrigger, pauseFact, reflection, isImpulse, impulseSummary, REASONS, MOODS } from "../src/impulse.js";

test("no pause for a real or good deal that fits the budget", () => {
  assert.equal(pauseTrigger({ verdictKey: "real", price: 85, cartTotal: 0, budget: 200 }), null);
  assert.equal(pauseTrigger({ verdictKey: "good", price: 100, cartTotal: 100, budget: 200 }), null);
});
test("pause when the item would push the cart over budget, whatever the verdict", () => {
  assert.equal(pauseTrigger({ verdictKey: "real", price: 85, cartTotal: 150, budget: 200 }), "over");
});
test("pause for items that are not a deal or have no history", () => {
  assert.equal(pauseTrigger({ verdictKey: "not", price: 10, cartTotal: 0, budget: 200 }), "not");
  assert.equal(pauseTrigger({ verdictKey: "none", price: 10, cartTotal: 0, budget: 200 }), "none");
});
test("pauseFact states the real numbers", () => {
  assert.equal(pauseFact({ trigger: "over", price: 299, cartTotal: 85, budget: 200 }), "This takes your cart to €384.00, which is €184.00 over your €200.00 budget.");
  assert.match(pauseFact({ trigger: "not", price: 149, price30: 129 }), /was €129.00 a month ago.*€20.00 more/);
  assert.match(pauseFact({ trigger: "not", price: 74.99, price30: 74.99 }), /same as a month ago/);
  assert.match(pauseFact({ trigger: "none", price: 5 }), /no price history/);
});
test("only the planned reason is not an impulse, and every reason has a reflection", () => {
  assert.equal(isImpulse("planned"), false);
  for (const r of REASONS) {
    assert.ok(reflection(r.key).length > 0);
    if (r.key !== "planned") assert.equal(isImpulse(r.key), true);
  }
  assert.equal(isImpulse("unknown"), false);
});
test("every mood has something to say", () => {
  assert.equal(MOODS.length, 5);
  for (const m of MOODS) assert.ok(m.say.length > 20);
});
test("impulseSummary counts impulse items and their value", () => {
  assert.deepEqual(impulseSummary([{ price: 10, qty: 2, impulse: true }, { price: 5, qty: 1 }, { price: 0.1, qty: 3, impulse: true }]), { count: 5, total: 20.3 });
  assert.deepEqual(impulseSummary([]), { count: 0, total: 0 });
});
