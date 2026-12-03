const { pool } = require('../config/db');

const VALID_PLACE_TYPES = ['exam_center', 'college', 'railway', 'airport', 'attraction'];

/**
 * Haversine formula in pure JavaScript for distance calculation
 * @param {number} lat1
 * @param {number} lon1
 * @param {number} lat2
 * @param {number} lon2
 * @returns {number} distance in kilometers
 */
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // Round to 1 decimal place
}

/**
 * Estimate travel times based on distance in km
 * @param {number} distanceKm
 */
function estimateTravelTimes(distanceKm) {
  // Walking speed: ~4.5 km/h
  const walkMinutes = Math.round((distanceKm / 4.5) * 60);
  // Auto / cab speed in Indian city traffic: ~22 km/h
  const driveMinutes = Math.max(2, Math.round((distanceKm / 22) * 60));

  return {
    walkTime: walkMinutes > 60 ? `${Math.floor(walkMinutes / 60)} hr ${walkMinutes % 60} min walk` : `${walkMinutes} min walk`,
    driveTime: driveMinutes > 60 ? `${Math.floor(driveMinutes / 60)} hr ${driveMinutes % 60} min drive` : `${driveMinutes} min auto / cab`,
    walkMinutes,
    driveMinutes
  };
}

/**
 * Group nearby places by category for clean UI rendering
 */
function categorizePlaces(places = []) {
  return {
    exam_centers: places.filter((p) => p.type === 'exam_center'),
    colleges: places.filter((p) => p.type === 'college'),
    railway: places.filter((p) => p.type === 'railway'),
    airports: places.filter((p) => p.type === 'airport'),
    attractions: places.filter((p) => p.type === 'attraction')
  };
}

const PlaceModel = {
  /**
   * Find places with optional filtering by city and type
   */
  async findAll({ city, type } = {}) {
    let query = 'SELECT * FROM places WHERE 1=1';
    const params = [];

    if (city && city.toLowerCase() !== 'all') {
      query += ' AND LOWER(city) LIKE LOWER(?)';
      params.push(`%${city.trim()}%`);
    }

    if (type && type.toLowerCase() !== 'all' && VALID_PLACE_TYPES.includes(type.trim())) {
      query += ' AND type = ?';
      params.push(type.trim());
    }

    query += ' ORDER BY city ASC, name ASC';
    const [rows] = await pool.query(query, params);
    return rows;
  },

  /**
   * Find places near a given latitude/longitude ordered by distance
   */
  async findNearby(lat, lng, maxDistanceKm = 50, limit = 10, type = null) {
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    const radiusNum = Math.max(1, Math.min(200, parseFloat(maxDistanceKm) || 50));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));

    if (isNaN(latNum) || isNaN(lngNum)) {
      return [];
    }

    const filterByType =
      type && type !== 'all' && VALID_PLACE_TYPES.includes(String(type).trim())
        ? String(type).trim()
        : null;

    // MySQL Haversine query clamped to prevent floating-point acos domain errors
    const query = `
      SELECT 
        id, 
        name, 
        type, 
        city, 
        latitude, 
        longitude,
        ROUND(
          6371 * ACOS(
            LEAST(1.0, GREATEST(-1.0, 
              COS(RADIANS(?)) * COS(RADIANS(latitude)) * COS(RADIANS(longitude) - RADIANS(?)) + 
              SIN(RADIANS(?)) * SIN(RADIANS(latitude))
            ))
          ), 1
        ) AS distance_km
      FROM places
      ${filterByType ? 'WHERE type = ?' : ''}
      HAVING distance_km <= ?
      ORDER BY distance_km ASC
      LIMIT ?
    `;

    const queryParams = filterByType
      ? [latNum, lngNum, latNum, filterByType, radiusNum, limitNum]
      : [latNum, lngNum, latNum, radiusNum, limitNum];

    const [rows] = await pool.query(query, queryParams);

    return rows.map((p) => {
      const dist = parseFloat(p.distance_km);
      return {
        ...p,
        distance_km: dist,
        travel_estimates: estimateTravelTimes(dist)
      };
    });
  },

  /**
   * Persist newly discovered places into the `places` table without duplicating existing entries
   * @param {Array<{name: string, type: string, city: string, latitude: number, longitude: number}>} places
   * @returns {Promise<number>} count of newly inserted places
   */
  async upsertDiscoveredPlaces(places = []) {
    if (!Array.isArray(places) || places.length === 0) return 0;

    let inserted = 0;
    for (const raw of places) {
      const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 255) : '';
      const type = VALID_PLACE_TYPES.includes(raw.type) ? raw.type : null;
      const city = (typeof raw.city === 'string' && raw.city.trim() ? raw.city.trim() : 'Local').slice(0, 100);
      const lat = parseFloat(raw.latitude);
      const lng = parseFloat(raw.longitude);

      if (!name || !type || isNaN(lat) || isNaN(lng)) continue;

      // Deduplicate against places with same name or same type very close by (~200m)
      const [existing] = await pool.query(
        `SELECT id FROM places
         WHERE (LOWER(name) = LOWER(?) AND ABS(latitude - ?) < 0.005 AND ABS(longitude - ?) < 0.005)
            OR (type = ? AND ABS(latitude - ?) < 0.0012 AND ABS(longitude - ?) < 0.0012)
         LIMIT 1`,
        [name, lat, lng, type, lat, lng]
      );

      if (existing.length === 0) {
        await pool.query(
          'INSERT INTO places (name, type, city, latitude, longitude) VALUES (?, ?, ?, ?, ?)',
          [name, type, city, lat, lng]
        );
        inserted += 1;
      }
    }

    return inserted;
  },

  /**
   * Find all places near a specific room by its room ID
   */
  async findPlacesForRoom(roomId, optionsOrLimit = {}) {
    const options =
      typeof optionsOrLimit === 'number'
        ? { limit: optionsOrLimit }
        : optionsOrLimit || {};

    const radius = Math.max(1, Math.min(100, parseFloat(options.radius) || 40));
    const limit = Math.max(1, Math.min(50, parseInt(options.limit, 10) || 12));
    const type = options.type || 'all';

    const [rooms] = await pool.query('SELECT id, city, latitude, longitude FROM rooms WHERE id = ?', [roomId]);
    if (rooms.length === 0) return null;

    const room = rooms[0];
    const lat = parseFloat(room.latitude);
    const lng = parseFloat(room.longitude);

    // Fetch all types within radius so category counts remain accurate
    const allNearby = await this.findNearby(lat, lng, radius, 50, null);
    const categorized = categorizePlaces(allNearby);

    const filtered =
      type && type !== 'all' && VALID_PLACE_TYPES.includes(type)
        ? allNearby.filter((p) => p.type === type)
        : allNearby;

    const places = filtered.slice(0, limit);

    return {
      room_id: room.id,
      room_city: room.city,
      latitude: lat,
      longitude: lng,
      radius_km: radius,
      total_nearby: filtered.length,
      total_all_types: allNearby.length,
      places,
      categorized
    };
  }
};

module.exports = {
  PlaceModel,
  VALID_PLACE_TYPES,
  calculateHaversineDistance,
  estimateTravelTimes,
  categorizePlaces
};
