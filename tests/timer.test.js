import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialTimer, tickTimer, remainingMs, isCheckoutLocked, showOverBudgetMessage,
  formatClock, durationMs, FULL_SECONDS, DEMO_SECONDS,
} from "../src/timer.js";

const T0 = 1_000_000;

test("durations: 10 minutes normally, 10 seconds at demo speed", () => {
  assert.equal(FULL_SECONDS, 600);
  assert.equal(DEMO_SECONDS, 10);
  assert.equal(durationMs(false), 600_000);
  assert.equal(durationMs(true), 10_000);
});
test("stays idle and unlocked while within budget", () => {
  const s = tickTimer(initialTimer(), { overBudget: false, now: T0 });
  assert.equal(s.phase, "idle");
  assert.equal(isCheckoutLocked(s), false);
});
test("going over budget starts a 10-minute countdown and locks checkout", () => {
  const s = tickTimer(initialTimer(), { overBudget: true, now: T0 });
  assert.equal(s.phase, "cooling");
  assert.equal(remainingMs(s, T0), 600_000);
  assert.equal(isCheckoutLocked(s), true);
  assert.equal(showOverBudgetMessage(s), true);
});
test("demo speed shortens the countdown to 10 seconds", () => {
  const s = tickTimer(initialTimer(), { overBudget: true, now: T0, demoSpeed: true });
  assert.equal(remainingMs(s, T0), 10_000);
});
test("countdown does not restart on later ticks", () => {
  let s = tickTimer(initialTimer(), { overBudget: true, now: T0 });
  s = tickTimer(s, { overBudget: true, now: T0 + 5000 });
  assert.equal(s.endsAt, T0 + 600_000);
  assert.equal(remainingMs(s, T0 + 5000), 595_000);
});
test("still locked one millisecond before the end", () => {
  let s = tickTimer(initialTimer(), { overBudget: true, now: T0, demoSpeed: true });
  s = tickTimer(s, { overBudget: true, now: T0 + 9_999 });
  assert.equal(isCheckoutLocked(s), true);
});
test("when the timer ends, checkout unlocks and the over-budget message goes away", () => {
  let s = tickTimer(initialTimer(), { overBudget: true, now: T0, demoSpeed: true });
  s = tickTimer(s, { overBudget: true, now: T0 + 10_000 });
  assert.equal(s.phase, "done");
  assert.equal(isCheckoutLocked(s), false);
  assert.equal(showOverBudgetMessage(s), false);
  assert.equal(remainingMs(s, T0 + 10_000), 0);
});
test("done stays done while still over budget (no second lock)", () => {
  let s = { phase: "done", endsAt: null };
  s = tickTimer(s, { overBudget: true, now: T0 + 99_999 });
  assert.equal(s.phase, "done");
});
test("dropping back under budget resets, and going over again starts a fresh countdown", () => {
  let s = tickTimer(initialTimer(), { overBudget: true, now: T0 });
  s = tickTimer(s, { overBudget: false, now: T0 + 1000 });
  assert.equal(s.phase, "idle");
  s = tickTimer(s, { overBudget: true, now: T0 + 2000 });
  assert.equal(s.endsAt, T0 + 2000 + 600_000);
});
test("a countdown restored after a page refresh keeps its original end time", () => {
  const saved = JSON.parse(JSON.stringify(tickTimer(initialTimer(), { overBudget: true, now: T0 })));
  const s = tickTimer(saved, { overBudget: true, now: T0 + 60_000 });
  assert.equal(remainingMs(s, T0 + 60_000), 540_000);
});
test("handles missing state", () => {
  assert.equal(tickTimer(undefined, { overBudget: true, now: T0 }).phase, "cooling");
  assert.equal(isCheckoutLocked(null), false);
});
test("formatClock", () => {
  assert.equal(formatClock(600_000), "10:00");
  assert.equal(formatClock(9_001), "00:10");
  assert.equal(formatClock(61_000), "01:01");
  assert.equal(formatClock(0), "00:00");
  assert.equal(formatClock(-5), "00:00");
});
