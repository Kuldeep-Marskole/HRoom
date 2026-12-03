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

const PRESCHOOL_REGEX =
  /\b(play\s*school|pre\s*-?\s*school|kindergarten|nursery|montessori|creche|day\s*care|anganwadi|toddlers?|eurokids|kidzee|bachpan)\b/i;
const EXAM_HUB_REGEX =
  /\b(ion|digital zone|exam|testing|test cent(?:re|er)|coaching|allen|resonance|fiitjee|aakash|vidyapeeth|nta|tcs)\b/i;

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function estimateTravel(distanceKm) {
  const walkMinutes = Math.round((distanceKm / 4.5) * 60);
  const driveMinutes = Math.max(2, Math.round((distanceKm / 22) * 60));
  return {
    walkTime: walkMinutes > 60 ? `${Math.floor(walkMinutes / 60)} hr ${walkMinutes % 60} min walk` : `${walkMinutes} min walk`,
    driveTime: driveMinutes > 60 ? `${Math.floor(driveMinutes / 60)} hr ${driveMinutes % 60} min drive` : `${driveMinutes} min auto / cab`,
    walkMinutes,
    driveMinutes
  };
}

/**
 * Browser-side fallback search for nearby colleges, schools & stations via Nominatim viewbox
 * if backend live discovery returned no educational/exam venues.
 */
export async function searchNearbyPlacesFallback(lat, lng, radiusKm = 15, { signal } = {}) {
  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) return [];

  const clampedKm = Math.max(3, Math.min(25, Number(radiusKm) || 15));
  const dLat = clampedKm / 111.32;
  const dLng = clampedKm / (111.32 * Math.max(0.2, Math.cos((latNum * Math.PI) / 180)));
  const viewbox = `${(lngNum - dLng).toFixed(5)},${(latNum + dLat).toFixed(5)},${(lngNum + dLng).toFixed(5)},${(latNum - dLat).toFixed(5)}`;

  const searches = [
    { q: 'college', defaultType: 'college' },
    { q: 'school', defaultType: 'college' },
    { q: 'university', defaultType: 'college' },
    { q: 'railway station', defaultType: 'railway' }
  ];

  const settled = await Promise.allSettled(
    searches.map(async ({ q, defaultType }) => {
      const params = new URLSearchParams({
        q,
        format: 'jsonv2',
        addressdetails: '1',
        bounded: '1',
        viewbox,
        countrycodes: 'in',
        limit: '8'
      });

      const res = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
        method: 'GET',
        signal,
        headers: { 'Accept-Language': 'en' }
      });
      if (!res.ok) return [];
      const data = await res.json();
      if (!Array.isArray(data)) return [];

      return data
        .map((item) => {
          const pLat = parseFloat(item.lat);
          const pLng = parseFloat(item.lon);
          const rawName = item.name || (item.display_name ? item.display_name.split(',')[0] : '');
          const name = String(rawName || '').trim();
          if (!name || Number.isNaN(pLat) || Number.isNaN(pLng) || PRESCHOOL_REGEX.test(name)) {
            return null;
          }
          const distance_km = haversineKm(latNum, lngNum, pLat, pLng);
          if (distance_km > clampedKm) return null;

          let type = defaultType;
          if (EXAM_HUB_REGEX.test(name)) type = 'exam_center';
          else if (item.class === 'railway') type = 'railway';

          return {
            id: `nom-${item.place_id || `${pLat}-${pLng}`}`,
            name,
            type,
            city: item.address?.city || item.address?.town || item.address?.county || '',
            latitude: pLat,
            longitude: pLng,
            distance_km,
            travel_estimates: estimateTravel(distance_km)
          };
        })
        .filter(Boolean);
    })
  );

  const seen = new Set();
  const merged = [];
  for (const r of settled) {
    if (r.status !== 'fulfilled') continue;
    for (const p of r.value) {
      const key = `${p.name.toLowerCase()}|${p.latitude.toFixed(3)}|${p.longitude.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(p);
    }
  }

  return merged.sort((a, b) => a.distance_km - b.distance_km);
}
