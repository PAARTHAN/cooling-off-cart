// Thin localStorage wrapper. Works (as a no-op) when storage is unavailable.
const KEY = "cooling-off-cart:v1";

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
