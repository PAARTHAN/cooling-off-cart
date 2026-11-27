import { test } from "node:test";
import assert from "node:assert/strict";
import { occasionFor, lowestPoint, formatDate } from "../src/history.js";
import { SAMPLE_REVIEWS, reviewSummary, FEELINGS } from "../src/reviews.js";
import { pauseTrigger, pauseFact, onWishList } from "../src/impulse.js";
import { IMPULSE_SECONDS, impulseLockMs, startImpulseLock, impulseRemainingMs, totalLockMs } from "../src/timer.js";

test("occasionFor names the retail moment around a date", () => {
  assert.equal(occasionFor("2026-11-27"), "Black Friday");
  assert.equal(occasionFor("2025-11-28"), "Black Friday");
  assert.equal(occasionFor("2026-11-11"), "Singles' Day");
  assert.equal(occasionFor("2026-11-16"), "the early Black Friday build-up");
  assert.equal(occasionFor("2026-09-18"), "the end-of-summer clearance");
  assert.equal(occasionFor("2026-08-30"), "the back-to-school sales");
  assert.equal(occasionFor("2026-01-02"), "the January sales");
  assert.equal(occasionFor("2026-03-10"), "an ordinary week, with no sale on");
});
test("lowestPoint finds the cheapest price, earliest date on a tie", () => {
  const h = [{ date: "2026-09-15", price: 119 }, { date: "2026-10-10", price: 129 }, { date: "2026-11-27", price: 119 }];
  assert.deepEqual(lowestPoint(h), { price: 119, date: "2026-09-15", occasion: "the end-of-summer clearance" });
  assert.equal(lowestPoint([]), null);
  assert.equal(formatDate("2026-09-05"), "5 Sep 2026");
});
test("review summary counts feelings", () => {
  const s = reviewSummary(SAMPLE_REVIEWS["Espresso machine"]);
  assert.equal(s.n, 3);
  assert.equal(s.regret, 2);
  assert.equal(s.planned, 1);
  assert.equal(s.regretPct, 67);
  assert.equal(s.avg, 3.3);
  assert.deepEqual(reviewSummary(undefined), { n: 0, planned: 0, glad: 0, regret: 0, impulse: 0, regretPct: 0, plannedPct: 0, gladPct: 0, avg: 0 });
  for (const list of Object.values(SAMPLE_REVIEWS)) for (const r of list) assert.ok(FEELINGS[r.feeling]);
});
test("wish list matching and the off-list pause", () => {
  assert.equal(onWishList("Winter jacket", ["a warm jacket"]), true);
  assert.equal(onWishList("Winter jacket", ["Winter jacket"]), true);
  assert.equal(onWishList("Espresso machine", ["jacket", "speaker"]), false);
  assert.equal(onWishList("Smart watch", []), false);
  assert.equal(onWishList("Smart watch", ["a"]), false);
  assert.equal(pauseTrigger({ verdictKey: "good", price: 10, cartTotal: 0, budget: 200, offList: true }), "offlist");
  assert.equal(pauseTrigger({ verdictKey: "good", price: 10, cartTotal: 0, budget: 200, offList: false }), null);
  assert.equal(pauseFact({ trigger: "offlist", occasion: "Christmas gifts" }), "This is not on the list you made for Christmas gifts.");
});
test("impulse lock lasts 5 minutes, or 10 seconds at demo speed", () => {
  assert.equal(IMPULSE_SECONDS, 300);
  assert.equal(impulseLockMs(false), 300_000);
  assert.equal(impulseLockMs(true), 10_000);
  const end = startImpulseLock(null, 1000, false);
  assert.equal(end, 301_000);
  assert.equal(impulseRemainingMs(end, 1000), 300_000);
  assert.equal(impulseRemainingMs(end, 301_000), 0);
  assert.equal(impulseRemainingMs(null, 5), 0);
});
test("a second impulse add restarts the 5 minutes but never shortens a lock", () => {
  assert.equal(startImpulseLock(301_000, 60_000, false), 360_000);
  assert.equal(startImpulseLock(301_000, 60_000, true), 301_000);
});
test("checkout lock is the longer of the over-budget countdown and the impulse lock", () => {
  const cooling = { phase: "cooling", endsAt: 600_000 };
  assert.equal(totalLockMs(cooling, 300_000, 0), 600_000);
  assert.equal(totalLockMs({ phase: "idle", endsAt: null }, 300_000, 100_000), 200_000);
  assert.equal(totalLockMs({ phase: "done", endsAt: null }, null, 0), 0);
});
