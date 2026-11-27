// Cooling-off timer as a pure state machine. Time is always passed in (ms),
// so the logic is testable without real clocks.
//
// State: { phase: "idle" | "cooling" | "done", endsAt: number|null }
//   idle     cart is within budget, checkout open
//   cooling  cart went over budget, countdown running, checkout locked
//   done     countdown finished, checkout open even though still over budget

export const FULL_SECONDS = 600; // 10 minutes
export const DEMO_SECONDS = 10;

export const durationMs = (demoSpeed) => (demoSpeed ? DEMO_SECONDS : FULL_SECONDS) * 1000;

export const initialTimer = () => ({ phase: "idle", endsAt: null });

/** Advance the state given the current facts. Returns a new state object. */
export function tickTimer(state, { overBudget, now, demoSpeed = false }) {
  const s = state && state.phase ? state : initialTimer();
  if (!overBudget) return initialTimer(); // back under budget resets everything
  if (s.phase === "idle") return { phase: "cooling", endsAt: now + durationMs(demoSpeed) };
  if (s.phase === "cooling" && now >= s.endsAt) return { phase: "done", endsAt: null };
  return s;
}

export function remainingMs(state, now) {
  if (!state || state.phase !== "cooling") return 0;
  return Math.max(0, state.endsAt - now);
}

export const isCheckoutLocked = (state) => !!state && state.phase === "cooling";

/** The "over budget" warning is shown only while cooling, not after the timer has finished. */
export const showOverBudgetMessage = (state) => !!state && state.phase === "cooling";

export function formatClock(ms) {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

// ---- "Think again" lock after an impulse add ----
// A separate, simpler lock: 5 minutes from the moment an impulse item goes into the cart.
export const IMPULSE_SECONDS = 300;
export const impulseLockMs = (demoSpeed) => (demoSpeed ? DEMO_SECONDS : IMPULSE_SECONDS) * 1000;

/** New end time for the impulse lock. A later impulse add never shortens a lock that is already running. */
export function startImpulseLock(currentEndsAt, now, demoSpeed = false) {
  return Math.max(currentEndsAt || 0, now + impulseLockMs(demoSpeed));
}

export function impulseRemainingMs(endsAt, now) {
  return endsAt ? Math.max(0, endsAt - now) : 0;
}

/** Checkout stays locked until both the over-budget countdown and the impulse lock have run out. */
export function totalLockMs(state, impulseEndsAt, now) {
  return Math.max(remainingMs(state, now), impulseRemainingMs(impulseEndsAt, now));
}
