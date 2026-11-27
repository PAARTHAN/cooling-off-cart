import { test } from "node:test";
import assert from "node:assert/strict";
import { getVerdict } from "../src/verdict.js";

const key = (p) => getVerdict(p).key;

test("real deal when BF price is below the 90-day low", () => {
  assert.equal(key({ bf: 85, price30: 120, low90: 110 }), "real");
});
test("real deal when BF price equals the 90-day low", () => {
  assert.equal(key({ bf: 219, price30: 249, low90: 219 }), "real");
});
test("good deal when below the 30-day price but above the 90-day low", () => {
  assert.equal(key({ bf: 179, price30: 199, low90: 169 }), "good");
});
test("not a deal when BF price equals the 30-day price", () => {
  assert.equal(key({ bf: 74.99, price30: 74.99, low90: 59.99 }), "not");
});
test("not a deal when BF price is higher than the 30-day price", () => {
  assert.equal(key({ bf: 149, price30: 129, low90: 119 }), "not");
});
test("real deal wins over good deal", () => {
  assert.equal(key({ bf: 50, price30: 80, low90: 50 }), "real");
});
test("no price history when both reference prices are missing", () => {
  const v = getVerdict({ bf: 34.99, price30: null, low90: null });
  assert.equal(v.key, "none");
  assert.equal(v.text, "No price history: check it yourself.");
});
test("no price history for missing or invalid BF price", () => {
  assert.equal(key({}), "none");
  assert.equal(key(), "none");
  assert.equal(key({ bf: NaN, price30: 10, low90: 5 }), "none");
});
test("partial history: only a 90-day low", () => {
  assert.equal(key({ bf: 40, price30: null, low90: 45 }), "real");
  assert.equal(key({ bf: 50, price30: null, low90: 45 }), "none");
});
test("partial history: only a 30-day price", () => {
  assert.equal(key({ bf: 40, price30: 45, low90: null }), "good");
  assert.equal(key({ bf: 45, price30: 45, low90: null }), "not");
});
