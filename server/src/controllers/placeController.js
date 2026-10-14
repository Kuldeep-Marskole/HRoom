const { PlaceModel } = require('../models/placeModel');

/**
 * Places Controller
 * Provides endpoints to discover exam centers, colleges, transit hubs, and distance calculations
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
   * Get places near given latitude and longitude coordinates
   * GET /api/places/nearby?latitude=28.628&longitude=77.367&radius=30
   */
  async getNearbyPlaces(req, res, next) {
    try {
      const { latitude, longitude, radius = 50, limit = 10 } = req.query;

      if (!latitude || !longitude) {
        return res.status(400).json({
          success: false,
          message: 'Both latitude and longitude parameters are required.'
        });
      }

      const places = await PlaceModel.findNearby(
        parseFloat(latitude),
        parseFloat(longitude),
        parseFloat(radius),
        parseInt(limit, 10)
      );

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
   * Get places nearest to a specific room by room ID
   * GET /api/places/room/:id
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

      const limit = parseInt(req.query.limit, 10) || 8;
      const data = await PlaceModel.findPlacesForRoom(roomId, limit);

      if (!data) {
        return res.status(404).json({
          success: false,
          message: 'Room not found.'
        });
      }

      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = placeController;
