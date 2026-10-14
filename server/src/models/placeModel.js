const { pool } = require('../config/db');

/**
 * Haversine formula in pure JavaScript for fallback distance calculation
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

    if (type && type.toLowerCase() !== 'all') {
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
  async findNearby(lat, lng, maxDistanceKm = 50, limit = 10) {
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);

    if (isNaN(latNum) || isNaN(lngNum)) {
      return [];
    }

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
      HAVING distance_km <= ?
      ORDER BY distance_km ASC
      LIMIT ?
    `;

    const [rows] = await pool.query(query, [latNum, lngNum, latNum, maxDistanceKm, limit]);
    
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
   * Find all places near a specific room by its room ID
   */
  async findPlacesForRoom(roomId, limit = 8) {
    const [rooms] = await pool.query('SELECT id, city, latitude, longitude FROM rooms WHERE id = ?', [roomId]);
    if (rooms.length === 0) return null;

    const room = rooms[0];
    const lat = parseFloat(room.latitude);
    const lng = parseFloat(room.longitude);

    // Query places in same city or within 40km radius
    const nearby = await this.findNearby(lat, lng, 40, limit);

    // Group by place type for clean display (exam centers, colleges, stations, airports, attractions)
    const categorized = {
      exam_centers: nearby.filter((p) => p.type === 'exam_center'),
      colleges: nearby.filter((p) => p.type === 'college'),
      railway: nearby.filter((p) => p.type === 'railway'),
      airports: nearby.filter((p) => p.type === 'airport'),
      attractions: nearby.filter((p) => p.type === 'attraction')
    };

    return {
      room_id: room.id,
      room_city: room.city,
      total_nearby: nearby.length,
      places: nearby,
      categorized
    };
  }
};

module.exports = {
  PlaceModel,
  calculateHaversineDistance,
  estimateTravelTimes
};
