// FarmBrief API client
//
// Thin wrapper around the D2 Express API contract (see 02 docs / D2_backend_api_db.md).
// Every call is timeout-guarded and never throws a raw network error to the UI —
// it resolves to a { ok, data } or { ok:false, error } shape so screens can always
// render *something* useful, mirroring the "never silence" rule used across the
// engine/API/automation layers.

const DEFAULT_TIMEOUT_MS = 6000;

// Base URL is configurable at build/deploy time (Render/Railway/local) and can be
// overridden at runtime from the in-app Settings screen (stored in localStorage)
// so a co-op admin can point the same install at a different backend without a rebuild.
function getBaseUrl() {
  const stored = typeof window !== 'undefined' ? window.localStorage.getItem('farmbrief:apiBaseUrl') : null;
  return stored || import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
}

export function setBaseUrl(url) {
  window.localStorage.setItem('farmbrief:apiBaseUrl', url);
}

export function getConfiguredBaseUrl() {
  return getBaseUrl();
}

async function request(path, { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getBaseUrl()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    let payload = null;
    try { payload = await res.json(); } catch { /* empty/non-JSON body */ }

    if (!res.ok) {
      return { ok: false, status: res.status, error: payload?.detail || payload?.error || `Request failed (${res.status})` };
    }
    return { ok: true, data: payload };
  } catch (err) {
    const timedOut = err.name === 'AbortError';
    return { ok: false, status: 0, error: timedOut ? 'Request timed out — check the backend URL in Settings.' : 'Network error — is the API reachable?' };
  } finally {
    clearTimeout(timer);
  }
}

// ---- Farmers ------------------------------------------------------------

// D04 changed contract: signup no longer takes telegram_chat_id — the
// account starts unlinked, and links later via the Telegram deep link
// flow (see pages/Join.jsx). Response includes `linking_code`, used to
// build that deep link.
export const createFarmer = (payload) =>
  request('/api/farmers', { method: 'POST', body: payload });

export const getFarmer = (id) =>
  request(`/api/farmers/${id}`);

// D04: now a real endpoint (was a documented gap in the original D2 README).
export const listFarmers = () =>
  request('/api/farmers');

// ---- Plots ----------------------------------------------------------------

export const createPlot = (payload) =>
  request('/api/plots', { method: 'POST', body: payload });

export const listPlotsForFarmer = (farmerId) =>
  request(`/api/plots?farmer_id=${farmerId}`);

// ---- Advisory ---------------------------------------------------------------

export const runAdvisoryBatch = () =>
  request('/api/advisory/run-all', { method: 'POST', timeoutMs: 15000 });

// Not yet in the D2 doc as a dedicated endpoint — the dashboard reads history via
// the run-all response for now. Recommended addition once a real history screen
// is needed: GET /api/plots/:id/history
export const getPlotHistory = (plotId) =>
  request(`/api/plots/${plotId}/history`);

// ---- Stats (D04) ------------------------------------------------------------

export const getStatsOverview = () =>
  request('/api/stats/overview');
