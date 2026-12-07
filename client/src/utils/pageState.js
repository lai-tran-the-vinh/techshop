/**
 * Per-history-entry UI state trail (keyed by React Router `location.key`)
 * for transient client-only UI state (active filters, sort, selected variant,
 * selected checkboxes, account tab) that server-state libraries like
 * TanStack Query do not own.
 */

const MAX_PAGE_STATE_ENTRIES = 60;
const pageStateCache = new Map();
const recordedProductViews = new Set();

export function getPageState(stateKey) {
  if (!stateKey || !pageStateCache.has(stateKey)) return null;
  const value = pageStateCache.get(stateKey);
  pageStateCache.delete(stateKey);
  pageStateCache.set(stateKey, value);
  return value;
}

export function savePageState(stateKey, statePatch) {
  if (!stateKey) return;
  const next = { ...(pageStateCache.get(stateKey) || {}), ...statePatch };
  pageStateCache.delete(stateKey);
  pageStateCache.set(stateKey, next);
  while (pageStateCache.size > MAX_PAGE_STATE_ENTRIES) {
    const oldestKey = pageStateCache.keys().next().value;
    pageStateCache.delete(oldestKey);
  }
}

export function clearAllPageStates() {
  pageStateCache.clear();
}

export function hasRecordedProductView(productId) {
  return recordedProductViews.has(productId);
}

export function markProductViewRecorded(productId) {
  if (productId) {
    recordedProductViews.add(productId);
  }
}
