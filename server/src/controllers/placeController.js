const { pool } = require('../config/db');
const { PlaceModel } = require('../models/placeModel');
const { getDynamicNearbyPlaces } = require('../services/nearbyPlacesService');

/**
 * Places Controller
 * Provides endpoints to discover exam centers, colleges, transit hubs, and dynamic distance calculations
 */
const placeController = {
  /**
   * Get all places with optional filtering by city and type
   * GET /api/places
   */
  async getPlaces(req, res, next) {
    try {
      const { city, type } = req.query;
      const places = await PlaceModel.findAll({ city, type });

      return res.status(200).json({
        success: true,
        count: places.length,
        places
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get places near given latitude and longitude coordinates (with dynamic live discovery)
   * GET /api/places/nearby?latitude=28.628&longitude=77.367&radius=15&type=all&refresh=false
   */
  async getNearbyPlaces(req, res, next) {
    try {
      const { latitude, longitude, radius = 40, limit = 12, type = 'all', city = '', refresh } = req.query;

      if (latitude === undefined || longitude === undefined || latitude === '' || longitude === '') {
        return res.status(400).json({
          success: false,
          message: 'Both latitude and longitude parameters are required.'
        });
      }

      const latNum = parseFloat(latitude);
      const lngNum = parseFloat(longitude);
      if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
        return res.status(400).json({
          success: false,
          message: 'Valid numeric latitude and longitude parameters are required.'
        });
      }

      const data = await getDynamicNearbyPlaces({
        lat: latNum,
        lng: lngNum,
        radiusKm: parseFloat(radius) || 40,
        limit: parseInt(limit, 10) || 12,
        type,
        cityHint: city,
        refresh: refresh === 'true' || refresh === '1'
      });

      return res.status(200).json({
        success: true,
        count: data.places.length,
        ...data
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get places nearest to a specific room by room ID (with dynamic live discovery)
   * GET /api/places/room/:id or /api/rooms/:id/nearby-places
   */
  async getRoomNearbyPlaces(req, res, next) {
    try {
      const roomId = Number(req.params.id);
      if (isNaN(roomId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid room ID provided.'
        });
      }

      const [rooms] = await pool.query(
        'SELECT id, city, latitude, longitude FROM rooms WHERE id = ? LIMIT 1',
        [roomId]
      );

      if (rooms.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Room not found.'
        });
      }

      const room = rooms[0];
      const lat = parseFloat(room.latitude);
      const lng = parseFloat(room.longitude);

      const radius = parseFloat(req.query.radius) || 40;
      const limit = parseInt(req.query.limit, 10) || 12;
      const type = req.query.type || 'all';
      const refresh = req.query.refresh === 'true' || req.query.refresh === '1';

      const data = await getDynamicNearbyPlaces({
        lat,
        lng,
        radiusKm: radius,
        limit,
        type,
        cityHint: room.city,
        refresh
      });

      return res.status(200).json({
        success: true,
        room_id: room.id,
        room_city: room.city,
        latitude: lat,
        longitude: lng,
        ...data
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = placeController;
