import { test } from "node:test";
import assert from "node:assert/strict";
import { workTime } from "../src/budget.js";
import { regretForecast, sessionRecap } from "../src/impulse.js";
import { reviewSummary, SAMPLE_REVIEWS } from "../src/reviews.js";
import { tacticsFor, SAMPLE_PRESSURE, TACTICS } from "../src/pressure.js";

test("workTime turns a price into hours of work", () => {
  assert.equal(workTime(299, 15), "19 h 56 min");
  assert.equal(workTime(30, 15), "2 h");
  assert.equal(workTime(5, 15), "20 min");
  assert.equal(workTime(100, 0), "");
  assert.equal(workTime(100, null), "");
});
test("regret forecast counts regret among impulse buyers only", () => {
  assert.equal(regretForecast(reviewSummary(SAMPLE_REVIEWS["Espresso machine"])), "2 of 2 buyers who bought this on impulse say they regret it.");
  assert.equal(regretForecast(reviewSummary(SAMPLE_REVIEWS["Smart watch"])), "1 of 2 buyers who bought this on impulse say they regret it.");
  assert.equal(regretForecast(reviewSummary(SAMPLE_REVIEWS["Winter jacket"])), "");
  assert.equal(regretForecast(reviewSummary([])), "");
});
test("session recap splits planned and impulse spend", () => {
  assert.deepEqual(sessionRecap([{ price: 85, qty: 1 }, { price: 89, qty: 1, impulse: true }], 149), { total: 174, impulse: 89, planned: 85, impulsePct: 51, kept: 149 });
  assert.deepEqual(sessionRecap([], 0), { total: 0, impulse: 0, planned: 0, impulsePct: 0, kept: 0 });
});
test("sale-pressure tactics", () => {
  assert.deepEqual(tacticsFor("Robot vacuum", "real"), []);
  assert.deepEqual(tacticsFor("Smart watch", "good").map((t) => t.key), ["countdown", "social"]);
  assert.equal(tacticsFor("Some uploaded product", "not")[0].key, "anchor");
  assert.equal(tacticsFor("Running shoes", "not").filter((t) => t.key === "anchor").length, 1);
  for (const keys of Object.values(SAMPLE_PRESSURE)) for (const k of keys) assert.ok(TACTICS[k]);
});
