// Thin localStorage wrapper. Works (as a no-op) when storage is unavailable.
// The demo film (demo.html) loads the shop with ?demo=1 and gets its own storage, so it never touches a real cart.
const DEMO = typeof location !== "undefined" && /[?&]demo=1/.test(location.search);
const KEY = DEMO ? "cooling-off-cart:demo" : "cooling-off-cart:v1";

export function loadState() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode or quota: carry on without persistence */
  }
}
