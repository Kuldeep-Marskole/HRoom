const {
  PlaceModel,
  VALID_PLACE_TYPES,
  calculateHaversineDistance,
  estimateTravelTimes,
  categorizePlaces
} = require('../models/placeModel');

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

// In-memory TTL cache for dynamic syncs (key -> { timestamp })
const syncCache = new Map();
const inFlightSyncs = new Map();
const SYNC_TTL_MS = 10 * 60 * 1000; // 10 minutes

const PRESCHOOL_KEYWORDS_REGEX =
  /\b(play\s*school|pre\s*-?\s*school|kindergarten|nursery|montessori|creche|day\s*care|anganwadi|toddlers?|eurokids|kidzee|bachpan|little\s*millennium)\b/i;

const EXAM_KEYWORDS_REGEX =
  /\b(ion|digital zone|exam|testing|test cent(?:re|er)|coaching|allen|resonance|fiitjee|aakash|vidyapeeth|nta|tcs)\b/i;

function isRelevantSchoolOrCollege(name) {
  return Boolean(name) && !PRESCHOOL_KEYWORDS_REGEX.test(name);
}

/**
 * Classify an OpenStreetMap Overpass element into StayNight's place categories.
 * Returns null if the element does not match a relevant landmark or has no name.
 */
function classifyOsmElement(el, cityHint = '') {
  if (!el || !el.tags) return null;

  const tags = el.tags;
  const rawName = tags['name:en'] || tags.name || tags.short_name || '';
  const name = typeof rawName === 'string' ? rawName.trim().slice(0, 255) : '';
  if (!name) return null;

  const lat = parseFloat(el.lat !== undefined ? el.lat : el.center?.lat);
  const lng = parseFloat(el.lon !== undefined ? el.lon : el.center?.lon);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

  let type = null;
  if (tags.aeroway === 'aerodrome') {
    type = 'airport';
  } else if (
    tags.railway === 'station' ||
    tags.railway === 'halt' ||
    tags.station === 'subway' ||
    tags.amenity === 'bus_station' ||
    tags.public_transport === 'station'
  ) {
    type = 'railway';
  } else if (
    tags.amenity === 'prep_school' ||
    tags.amenity === 'training' ||
    EXAM_KEYWORDS_REGEX.test(name)
  ) {
    type = 'exam_center';
  } else if (
    tags.amenity === 'university' ||
    tags.amenity === 'college' ||
    tags.amenity === 'school' ||
    tags.building === 'university' ||
    tags.building === 'college' ||
    tags.building === 'school'
  ) {
    if (!isRelevantSchoolOrCollege(name)) return null;
    type = 'college';
  } else if (tags.tourism || tags.historic) {
    type = 'attraction';
  } else if (
    (tags.amenity === 'conference_centre' || tags.amenity === 'community_centre') &&
    /\b(cent(?:re|er)|hall|auditorium|bhavan)\b/i.test(name)
  ) {
    type = 'exam_center';
  }

  if (!type) return null;

  const city = (
    tags['addr:city'] ||
    tags['is_in:city'] ||
    cityHint ||
    'Local'
  )
    .toString()
    .trim()
    .slice(0, 100);

  return {
    name,
    type,
    city,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6))
  };
}

/**
 * Build an Overpass QL query for nearby colleges, schools, exam hubs, transit stations, airports & attractions.
 */
function buildOverpassQuery(lat, lng, radiusMeters) {
  return `
[out:json][timeout:8];
(
  nwr["amenity"~"^(university|college|school|prep_school|training|bus_station|conference_centre)$"](around:${radiusMeters},${lat},${lng});
  nwr["building"~"^(university|college|school)$"](around:${radiusMeters},${lat},${lng});
  nwr["railway"~"^(station|halt)$"](around:${radiusMeters},${lat},${lng});
  nwr["station"="subway"](around:${radiusMeters},${lat},${lng});
  nwr["aeroway"="aerodrome"](around:${radiusMeters},${lat},${lng});
  nwr["tourism"~"^(attraction|museum|monument|viewpoint)$"](around:${radiusMeters},${lat},${lng});
);
out center 150;
  `.trim();
}

/**
 * Prioritize closest places while keeping good representation across categories.
 */
function selectBalancedNearbyPlaces(places, centerLat, centerLng) {
  const withDistance = places
    .map((p) => ({
      ...p,
      _dist: calculateHaversineDistance(centerLat, centerLng, p.latitude, p.longitude)
    }))
    .sort((a, b) => a._dist - b._dist);

  const limitsByType = {
    exam_center: 8,
    college: 12,
    railway: 6,
    airport: 2,
    attraction: 4
  };
  const counts = {};
  const selected = [];

  for (const p of withDistance) {
    const cap = limitsByType[p.type] || 5;
    counts[p.type] = counts[p.type] || 0;
    if (counts[p.type] >= cap) continue;
    counts[p.type] += 1;
    const { _dist, ...clean } = p;
    selected.push(clean);
  }

  return selected;
}

/**
 * Query OpenStreetMap Overpass API for real POIs near (lat, lng).
 */
async function fetchOverpassPlaces(lat, lng, radiusKm = 10, { cityHint = '', timeoutMs = 5500 } = {}) {
  const clampedKm = Math.max(2, Math.min(12, Number(radiusKm) || 10));
  const radiusMeters = Math.round(clampedKm * 1000);
  const query = buildOverpassQuery(lat, lng, radiusMeters);

  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'StayNight-App/1.0'
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (!response.ok) {
        lastError = new Error(`Overpass responded with HTTP ${response.status}`);
        continue;
      }

      const data = await response.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];
      const seen = new Set();
      const results = [];

      for (const el of elements) {
        const classified = classifyOsmElement(el, cityHint);
        if (!classified) continue;

        const key = `${classified.name.toLowerCase()}|${classified.type}|${classified.latitude.toFixed(3)}|${classified.longitude.toFixed(3)}`;
        if (seen.has(key)) continue;
        seen.add(key);

        results.push(classified);
      }

      return selectBalancedNearbyPlaces(results, lat, lng);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Overpass API unavailable');
}

/**
 * Nominatim bounded viewbox fallback when Overpass is unavailable or sparse.
 */
async function fetchNominatimNearbyPlaces(lat, lng, radiusKm = 15, { cityHint = '', timeoutMs = 5000 } = {}) {
  const clampedKm = Math.max(3, Math.min(25, Number(radiusKm) || 15));
  const dLat = clampedKm / 111.32;
  const dLng = clampedKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const viewbox = `${(lng - dLng).toFixed(5)},${(lat + dLat).toFixed(5)},${(lng + dLng).toFixed(5)},${(lat - dLat).toFixed(5)}`;

  const queries = [
    { q: 'college', defaultType: 'college' },
    { q: 'school', defaultType: 'college' },
    { q: 'university', defaultType: 'college' },
    { q: 'railway station', defaultType: 'railway' }
  ];

  const settled = await Promise.allSettled(
    queries.map(async ({ q, defaultType }) => {
      const params = new URLSearchParams({
        q,
        format: 'jsonv2',
        addressdetails: '1',
        bounded: '1',
        viewbox,
        countrycodes: 'in',
        limit: '10'
      });

      const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Accept-Language': 'en',
          'User-Agent': 'StayNight-App/1.0'
        },
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (!response.ok) return [];
      const items = await response.json();
      if (!Array.isArray(items)) return [];

      return items
        .map((item) => {
          const itemLat = parseFloat(item.lat);
          const itemLng = parseFloat(item.lon);
          const rawName = item.name || (item.display_name ? item.display_name.split(',')[0] : '');
          const name = String(rawName || '').trim().slice(0, 255);
          if (!name || Number.isNaN(itemLat) || Number.isNaN(itemLng)) return null;
          if (!isRelevantSchoolOrCollege(name)) return null;

          let type = defaultType;
          if (EXAM_KEYWORDS_REGEX.test(name)) {
            type = 'exam_center';
          } else if (item.class === 'railway' || item.type === 'station' || item.type === 'halt') {
            type = 'railway';
          } else if (item.class === 'aeroway') {
            type = 'airport';
          }

          const addr = item.address || {};
          const city = (
            addr.city ||
            addr.town ||
            addr.municipality ||
            addr.county ||
            cityHint ||
            'Local'
          )
            .toString()
            .trim()
            .slice(0, 100);

          return {
            name,
            type,
            city,
            latitude: Number(itemLat.toFixed(6)),
            longitude: Number(itemLng.toFixed(6))
          };
        })
        .filter(Boolean);
    })
  );

  const seen = new Set();
  const combined = [];
  for (const res of settled) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
    for (const p of res.value) {
      const dist = calculateHaversineDistance(lat, lng, p.latitude, p.longitude);
      if (dist > clampedKm) continue;
      const key = `${p.name.toLowerCase()}|${p.type}|${p.latitude.toFixed(3)}|${p.longitude.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(p);
    }
  }

  return selectBalancedNearbyPlaces(combined, lat, lng);
}

function getCacheKey(lat, lng, radiusKm) {
  const searchKm = Math.round(Math.max(5, Math.min(25, radiusKm)));
  return `${lat.toFixed(2)}:${lng.toFixed(2)}:${searchKm}`;
}

/**
 * Synchronize nearby places from OpenStreetMap (Overpass + Nominatim fallback) into MySQL `places` table.
 * Coalesces concurrent requests for the same coordinate bucket.
 */
async function syncAreaPlaces(lat, lng, radiusKm = 12, { cityHint = '', force = false, timeoutMs = 5500 } = {}) {
  const key = getCacheKey(lat, lng, radiusKm);
  const cachedEntry = syncCache.get(key);

  if (!force && cachedEntry && Date.now() - cachedEntry.timestamp < SYNC_TTL_MS) {
    return {
      source: 'cache',
      newly_added: 0,
      discovered: [],
      updated_at: new Date(cachedEntry.timestamp).toISOString()
    };
  }

  if (!force && inFlightSyncs.has(key)) {
    return inFlightSyncs.get(key);
  }

  const syncPromise = (async () => {
    try {
      let osmPlaces = [];
      let overpassErr = null;

      try {
        osmPlaces = await fetchOverpassPlaces(lat, lng, Math.min(radiusKm, 10), {
          cityHint,
          timeoutMs
        });
      } catch (err) {
        overpassErr = err;
      }

      // If Overpass failed or returned fewer than 2 colleges/schools/exam centers, query Nominatim bounded search
      const eduCount = osmPlaces.filter((p) => p.type === 'college' || p.type === 'exam_center').length;
      if (eduCount < 2) {
        try {
          const nomPlaces = await fetchNominatimNearbyPlaces(lat, lng, Math.max(radiusKm, 12), {
            cityHint,
            timeoutMs: Math.min(timeoutMs, 5000)
          });
          const seen = new Set(
            osmPlaces.map((p) => `${p.name.toLowerCase()}|${p.latitude.toFixed(3)}|${p.longitude.toFixed(3)}`)
          );
          for (const p of nomPlaces) {
            const k = `${p.name.toLowerCase()}|${p.latitude.toFixed(3)}|${p.longitude.toFixed(3)}`;
            if (!seen.has(k)) {
              seen.add(k);
              osmPlaces.push(p);
            }
          }
          osmPlaces = selectBalancedNearbyPlaces(osmPlaces, lat, lng);
        } catch (nomErr) {
          if (overpassErr && osmPlaces.length === 0) {
            throw overpassErr;
          }
        }
      }

      let newlyAdded = 0;
      if (osmPlaces.length > 0) {
        try {
          newlyAdded = await PlaceModel.upsertDiscoveredPlaces(osmPlaces);
        } catch (dbErr) {
          console.warn('Could not persist discovered places to MySQL:', dbErr.message);
        }
        // Only cache when discovery actually yielded results
        const now = Date.now();
        syncCache.set(key, { timestamp: now });

        return {
          source: 'live_osm',
          newly_added: newlyAdded,
          discovered: osmPlaces,
          updated_at: new Date(now).toISOString()
        };
      }

      if (overpassErr) {
        throw overpassErr;
      }

      return {
        source: 'database',
        newly_added: 0,
        discovered: [],
        updated_at: new Date().toISOString()
      };
    } finally {
      inFlightSyncs.delete(key);
    }
  })();

  inFlightSyncs.set(key, syncPromise);
  return syncPromise;
}

/**
 * Merge in-memory OSM places with DB places when DB persistence was skipped or incomplete.
 */
function mergeWithFallbackOsmPlaces(dbPlaces, osmPlaces, lat, lng, radiusKm) {
  if (!Array.isArray(osmPlaces) || osmPlaces.length === 0) return dbPlaces;

  const merged = [...dbPlaces];
  for (let i = 0; i < osmPlaces.length; i++) {
    const p = osmPlaces[i];
    const dist = calculateHaversineDistance(lat, lng, p.latitude, p.longitude);
    if (dist > radiusKm) continue;

    const alreadyPresent = merged.some(
      (existing) =>
        (existing.name.toLowerCase() === p.name.toLowerCase() &&
          Math.abs(parseFloat(existing.latitude) - p.latitude) < 0.005 &&
          Math.abs(parseFloat(existing.longitude) - p.longitude) < 0.005) ||
        (existing.type === p.type &&
          Math.abs(parseFloat(existing.latitude) - p.latitude) < 0.0012 &&
          Math.abs(parseFloat(existing.longitude) - p.longitude) < 0.0012)
    );

    if (!alreadyPresent) {
      merged.push({
        id: `live-${i}-${Math.round(p.latitude * 10000)}-${Math.round(p.longitude * 10000)}`,
        name: p.name,
        type: p.type,
        city: p.city,
        latitude: p.latitude,
        longitude: p.longitude,
        distance_km: dist,
        travel_estimates: estimateTravelTimes(dist)
      });
    }
  }

  merged.sort((a, b) => a.distance_km - b.distance_km);
  return merged;
}

/**
 * Dynamically fetch & update places near any coordinate pair.
 */
async function getDynamicNearbyPlaces({
  lat,
  lng,
  radiusKm = 40,
  limit = 12,
  type = 'all',
  cityHint = '',
  refresh = false
}) {
  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);
  const radius = Math.max(1, Math.min(100, parseFloat(radiusKm) || 40));
  const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 12));
  const normalizedType =
    type && type !== 'all' && VALID_PLACE_TYPES.includes(String(type).trim())
      ? String(type).trim()
      : 'all';

  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
    return {
      places: [],
      categorized: categorizePlaces([]),
      total_nearby: 0,
      total_all_types: 0,
      radius_km: radius,
      sync_info: {
        source: 'database',
        newly_added: 0,
        updated_at: new Date().toISOString()
      }
    };
  }

  let dbPlaces = await PlaceModel.findNearby(latNum, lngNum, radius, 50, null);
  const closePlaces = dbPlaces.filter((p) => p.distance_km <= Math.min(radius, 12));
  const closeEduOrExamCount = closePlaces.filter(
    (p) => p.type === 'college' || p.type === 'exam_center'
  ).length;

  const cacheEntry = syncCache.get(getCacheKey(latNum, lngNum, Math.min(radius, 12)));
  const isCacheFresh = cacheEntry && Date.now() - cacheEntry.timestamp < SYNC_TTL_MS;

  let syncSource = isCacheFresh ? 'cache' : 'database';
  let newlyAdded = 0;
  let updatedAt = cacheEntry ? new Date(cacheEntry.timestamp).toISOString() : new Date().toISOString();
  let syncWarning = null;
  let discoveredFallback = [];

  // Trigger live discovery when forced, or when local colleges/schools/exam coverage is sparse
  if (refresh || (!isCacheFresh && (closePlaces.length < 6 || closeEduOrExamCount < 2))) {
    try {
      const syncResult = await syncAreaPlaces(latNum, lngNum, Math.min(radius, 12), {
        cityHint,
        force: refresh
      });
      syncSource = syncResult.source;
      newlyAdded = syncResult.newly_added;
      updatedAt = syncResult.updated_at;
      discoveredFallback = syncResult.discovered || [];

      if (newlyAdded > 0 || refresh) {
        dbPlaces = await PlaceModel.findNearby(latNum, lngNum, radius, 50, null);
      }
    } catch (err) {
      syncWarning = err.message;
    }
  }

  const allPlaces = mergeWithFallbackOsmPlaces(dbPlaces, discoveredFallback, latNum, lngNum, radius);
  const categorized = categorizePlaces(allPlaces);
  const filtered =
    normalizedType !== 'all'
      ? allPlaces.filter((p) => p.type === normalizedType)
      : allPlaces;

  return {
    places: filtered.slice(0, limitNum),
    categorized,
    total_nearby: filtered.length,
    total_all_types: allPlaces.length,
    radius_km: radius,
    sync_info: {
      source: syncSource,
      newly_added: newlyAdded,
      updated_at: updatedAt,
      ...(syncWarning ? { warning: syncWarning } : {})
    }
  };
}

/**
 * Trigger a fast non-blocking sync when a room is created or relocated.
 */
async function syncPlacesForRoomLocation({ lat, lng, city = '' }) {
  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum) || (latNum === 0 && lngNum === 0)) {
    return null;
  }

  try {
    return await syncAreaPlaces(latNum, lngNum, 12, {
      cityHint: city,
      force: true,
      timeoutMs: 4500
    });
  } catch (err) {
    console.warn(`Background nearby places sync skipped for (${latNum}, ${lngNum}):`, err.message);
    return null;
  }
}

module.exports = {
  classifyOsmElement,
  buildOverpassQuery,
  fetchOverpassPlaces,
  fetchNominatimNearbyPlaces,
  syncAreaPlaces,
  getDynamicNearbyPlaces,
  syncPlacesForRoomLocation,
  _clearSyncCacheForTests: () => {
    syncCache.clear();
    inFlightSyncs.clear();
  }
};
