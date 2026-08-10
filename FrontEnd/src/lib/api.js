const DEFAULT_BASE_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'http://localhost:5000';

export const BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');

function buildUrl(path) {
  return `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

async function readErrorMessage(resp, fallbackMessage) {
  try {
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await resp.json();
      return data?.error || data?.message || fallbackMessage;
    }

    const text = await resp.text();
    if (!text) return fallbackMessage;

    try {
      const parsed = JSON.parse(text);
      return parsed?.error || parsed?.message || fallbackMessage;
    } catch {
      return text;
    }
  } catch {
    return fallbackMessage;
  }
}

// ============================
// Place search API
// ============================
export async function searchLocation(address, lat = null, lon = null) {
  const resp = await fetch(buildUrl('/search'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, lat, lon }),
  });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, 'Search failed'));
  }
  return resp.json();
}

// ============================
// Bus route API
// Backend expects GET /busroute?start_lat=...&start_lng=...&end_lat=...&end_lng=...&max_walk=...
// ============================
export async function calculateBusRoute(start, end, maxWalk = 400) {
  const params = new URLSearchParams({
    start_lat: start.lat,
    start_lng: start.lon,
    end_lat: end.lat,
    end_lng: end.lon,
    max_walk: maxWalk,
  });

  const resp = await fetch(buildUrl(`/busroute?${params.toString()}`), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, 'Bus route calculation failed'));
  }
  return resp.json();
}

// Kept for parity with the original project (camera/congestion helpers).
export async function calculateRoute(start, end, travelMode = 'car', routeType = 'fastest') {
  const resp = await fetch(buildUrl('/route'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, end, travelMode, routeType }),
  });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, 'Route calculation failed'));
  }
  return resp.json();
}
