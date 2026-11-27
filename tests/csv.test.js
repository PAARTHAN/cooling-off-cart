import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCsv, summarise } from "../src/csv.js";
import { getVerdict } from "../src/verdict.js";
import { cartTotal, budgetStatus } from "../src/budget.js";

test("parseCsv reads product,date,price rows", () => {
  const { rows, errors } = parseCsv("product,date,price\nKettle,2026-11-27,19.99\n\"Mug, large\",2026-10-01,€5\n");
  assert.deepEqual(errors, []);
  assert.deepEqual(rows, [
    { product: "Kettle", date: "2026-11-27", price: 19.99 },
    { product: "Mug, large", date: "2026-10-01", price: 5 },
  ]);
});
test("parseCsv accepts any column order and reports bad rows without failing", () => {
  const { rows, errors } = parseCsv("date,price,product\r\n2026-11-27,10,A\r\nnot-a-date,10,B\r\n2026-11-27,abc,C\r\n2026-11-27,,D\r\n");
  assert.equal(rows.length, 1);
  assert.equal(errors.length, 3);
});
test("parseCsv rejects a wrong header", () => {
  assert.equal(parseCsv("name,when,cost\nA,2026-11-27,1").errors[0], "Header must be: product,date,price");
  assert.equal(parseCsv("").rows.length, 0);
});
test("summarise picks the BF price, the price 30 days before, and the 90-day low", () => {
  const { rows } = parseCsv([
    "product,date,price",
    "X,2026-08-01,10", // older than 90 days: ignored for the low
    "X,2026-09-15,60",
    "X,2026-10-20,80", // in effect 30 days before BF (2026-10-28)
    "X,2026-11-10,90",
    "X,2026-11-27,70",
  ].join("\n"));
  assert.deepEqual(summarise(rows, "2026-11-27"), [{ name: "X", bf: 70, price30: 80, low90: 60, points: 5 }]);
});
test("summarise gives nulls when there is only a Black Friday price", () => {
  const [p] = summarise([{ product: "Y", date: "2026-11-27", price: 5 }], "2026-11-27");
  assert.equal(p.price30, null);
  assert.equal(p.low90, null);
  assert.equal(getVerdict(p).key, "none");
});
test("the seeded demo CSV parses cleanly and covers all four verdicts", () => {
  const { rows, errors } = parseCsv(readFileSync(new URL("../data/prices.csv", import.meta.url), "utf8"));
  assert.deepEqual(errors, []);
  const verdicts = Object.fromEntries(summarise(rows).map((p) => [p.name, getVerdict(p).key]));
  assert.deepEqual(verdicts, {
    "Wireless noise-cancelling headphones": "not",
    "Smart watch": "good",
    "5L air fryer": "good",
    "Robot vacuum": "real",
    "Running shoes": "not",
    "Espresso machine": "not",
    "Winter jacket": "real",
    "Bluetooth speaker": "good",
    "4K streaming stick": "none",
  });
});
test("budget maths", () => {
  assert.equal(cartTotal([{ price: 0.1 }, { price: 0.2 }]), 0.3);
  assert.equal(cartTotal([]), 0);
  assert.deepEqual(budgetStatus(150, 200), { total: 150, budget: 200, left: 50, overBy: 0, over: false, pct: 75, level: "ok" });
  assert.equal(budgetStatus(170, 200).level, "warn");
  assert.equal(budgetStatus(200, 200).over, false);
  const o = budgetStatus(238.5, 200);
  assert.equal(o.over, true);
  assert.equal(o.overBy, 38.5);
  assert.equal(o.left, 0);
  assert.equal(o.pct, 100);
  assert.equal(o.level, "over");
  assert.equal(budgetStatus(10, 0).over, true);
  assert.equal(budgetStatus(0, 0).over, false);
});
