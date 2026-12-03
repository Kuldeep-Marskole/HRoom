/**
 * OpenStreetMap Nominatim Geocoding & Reverse-Geocoding Service
 * Supports AbortSignal for cancelling stale in-flight requests.
 */

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

function stripDistrictSuffix(name) {
  return typeof name === 'string' ? name.replace(/\s+District$/i, '').trim() : '';
}

function deduplicateParts(parts) {
  const seen = new Set();
  const result = [];
  for (const raw of parts) {
    const part = typeof raw === 'string' ? raw.trim() : '';
    if (!part) continue;
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(part);
    }
  }
  return result;
}

/**
 * Normalize a Nominatim place payload into structured address fields.
 */
export function parseNominatimResult(item) {
  if (!item) return null;

  const addr = item.address || {};
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.city_district ||
    stripDistrictSuffix(addr.state_district) ||
    addr.county ||
    '';

  const state = addr.state || '';
  const pincode = addr.postcode || '';

  const rawName = typeof item.name === 'string' ? item.name.trim() : '';
  const skipName =
    !rawName ||
    rawName.toLowerCase() === city.toLowerCase() ||
    rawName.toLowerCase() === state.toLowerCase();

  const houseAndRoad = [addr.house_number, addr.road || addr.pedestrian || addr.footway]
    .filter(Boolean)
    .join(' ')
    .trim();

  const locality = addr.neighbourhood || addr.quarter || addr.residential || '';
  const area = addr.suburb || addr.city_district || '';

  const streetParts = deduplicateParts([
    skipName ? '' : rawName,
    houseAndRoad,
    locality,
    area && area.toLowerCase() !== city.toLowerCase() ? area : ''
  ]);

  let formattedAddress = streetParts.join(', ');

  if (!formattedAddress && item.display_name) {
    const fallbackSegments = item.display_name
      .split(',')
      .map((s) => s.trim())
      .filter((seg) => {
        const lower = seg.toLowerCase();
        return (
          seg &&
          lower !== 'india' &&
          lower !== state.toLowerCase() &&
          lower !== pincode.toLowerCase()
        );
      });
    formattedAddress = fallbackSegments.slice(0, 3).join(', ');
  }

  return {
    id: String(item.place_id || `${item.lat}-${item.lon}`),
    displayName: item.display_name || formattedAddress,
    address: formattedAddress || item.display_name || '',
    city,
    state,
    pincode,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon)
  };
}

/**
 * Forward geocode / address autocomplete search.
 * Callers should pass an AbortController signal to cancel stale requests.
 */
export async function searchAddresses(query, { signal, limit = 5 } = {}) {
  const trimmed = (query || '').trim();
  if (trimmed.length < 3) {
    return [];
  }

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'in',
    limit: String(limit)
  });

  const response = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
    method: 'GET',
    signal,
    headers: {
      'Accept-Language': 'en'
    }
  });

  if (!response.ok) {
    throw new Error(`Address search failed (${response.status})`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) return [];

  return data
    .map(parseNominatimResult)
    .filter((item) => item && !Number.isNaN(item.lat) && !Number.isNaN(item.lng));
}

/**
 * Search cities & towns dynamically (India) using OpenStreetMap Nominatim.
 * Returns deduplicated { id, city, state, displayName, lat, lng } items.
 */
export async function searchCities(query, { signal, limit = 6 } = {}) {
  const trimmed = (query || '').trim();
  if (trimmed.length < 2) {
    return [];
  }

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'in',
    limit: String(Math.max(limit * 2, 8))
  });

  const response = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
    method: 'GET',
    signal,
    headers: {
      'Accept-Language': 'en'
    }
  });

  if (!response.ok) {
    throw new Error(`City search failed (${response.status})`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) return [];

  const seen = new Set();
  const cities = [];

  for (const item of data) {
    const parsed = parseNominatimResult(item);
    if (!parsed || Number.isNaN(parsed.lat) || Number.isNaN(parsed.lng)) continue;

    const cityName = (parsed.city || item.name || '').trim();
    if (!cityName) continue;

    const key = `${cityName.toLowerCase()}|${(parsed.state || '').toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    cities.push({
      id: parsed.id,
      city: cityName,
      state: parsed.state,
      displayName: parsed.state ? `${cityName}, ${parsed.state}` : cityName,
      lat: parsed.lat,
      lng: parsed.lng
    });

    if (cities.length >= limit) break;
  }

  return cities;
}

/**
 * Reverse geocode coordinates (lat, lng) into a structured address suggestion.
 */
export async function reverseGeocode(lat, lng, { signal } = {}) {
  const numLat = parseFloat(lat);
  const numLng = parseFloat(lng);

  if (Number.isNaN(numLat) || Number.isNaN(numLng)) {
    return null;
  }

  const params = new URLSearchParams({
    lat: String(numLat),
    lon: String(numLng),
    format: 'jsonv2',
    addressdetails: '1',
    zoom: '18'
  });

  const response = await fetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, {
    method: 'GET',
    signal,
    headers: {
      'Accept-Language': 'en'
    }
  });

  if (!response.ok) {
    throw new Error(`Reverse geocoding failed (${response.status})`);
  }

  const data = await response.json();
  if (!data || data.error) return null;

  return parseNominatimResult(data);
}
