const RoomModel = require('../models/roomModel');
const { processUploadedImages } = require('../middleware/upload');
const { getTodayDateString } = require('../utils/dateUtils');
const { syncPlacesForRoomLocation } = require('../services/nearbyPlacesService');

// City coordinate defaults for Indian hubs
const CITY_COORDINATES = {
  'New Delhi': { lat: 28.6139, lng: 77.2090 },
  'Delhi': { lat: 28.6139, lng: 77.2090 },
  'Kota': { lat: 25.1800, lng: 75.8300 },
  'Bengaluru': { lat: 12.9716, lng: 77.5946 },
  'Bangalore': { lat: 12.9716, lng: 77.5946 },
  'Mumbai': { lat: 19.0760, lng: 72.8777 },
  'Pune': { lat: 18.5204, lng: 73.8567 },
  'Hyderabad': { lat: 17.3850, lng: 78.4867 },
  'Chennai': { lat: 13.0827, lng: 80.2707 },
  'Kolkata': { lat: 22.5726, lng: 88.3639 },
  'Jaipur': { lat: 26.9124, lng: 75.7873 },
  'Patna': { lat: 25.5941, lng: 85.1376 },
  'Indore': { lat: 22.7196, lng: 75.8577 },
  'Bhopal': { lat: 23.2599, lng: 77.4126 }
};

const DEFAULT_ROOM_IMAGES = [
  'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80'
];

/**
 * Normalize amenities from JSON array, JSON string (FormData), or comma-separated string
 */
function parseAmenitiesInput(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return [];

  let items = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      items = Array.isArray(parsed) ? parsed : trimmed.split(',');
    } catch {
      items = trimmed.split(',');
    }
  }

  if (!Array.isArray(items)) return [];

  const seen = new Set();
  const normalized = [];
  for (const entry of items) {
    if (typeof entry !== 'string') continue;
    const clean = entry.trim().slice(0, 60);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(clean);
    if (normalized.length >= 30) break;
  }

  return normalized;
}

/**
 * Room Management Controller
 * Handles creating, retrieving, updating, and deleting rooms
 */
const roomController = {
  /**
   * Create a new room listing (Owner only)
   * POST /api/rooms
   */
  async createRoom(req, res, next) {
    try {
      const ownerId = req.user.id;
      const {
        title,
        description,
        price_per_night,
        address,
        city,
        state,
        pincode,
        landmark,
        latitude,
        longitude,
        gender_allowed = 'any',
        amenities
      } = req.body;

      // 1. Validation
      if (!title || !price_per_night || !address || !city) {
        return res.status(400).json({
          success: false,
          message: 'Title, price per night, address, and city are required.'
        });
      }

      const trimmedLandmark = typeof landmark === 'string' ? landmark.trim() : '';
      if (trimmedLandmark.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Landmark must be 100 characters or fewer.'
        });
      }

      const parsedPrice = parseFloat(price_per_night);
      if (isNaN(parsedPrice) || parsedPrice <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Price per night must be a positive number.'
        });
      }

      // 2. Resolve latitude and longitude (fallback to city defaults if not provided)
      let lat = parseFloat(latitude);
      let lng = parseFloat(longitude);

      if (
        isNaN(lat) ||
        isNaN(lng) ||
        (lat === 0 && lng === 0) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        const cityLookup = Object.keys(CITY_COORDINATES).find(
          (c) => c.toLowerCase() === city.trim().toLowerCase()
        );
        if (cityLookup) {
          lat = CITY_COORDINATES[cityLookup].lat;
          lng = CITY_COORDINATES[cityLookup].lng;
        } else {
          lat = 28.6139; // Default fallback to Delhi
          lng = 77.2090;
        }
      }

      // 3. Process uploaded files + extra URLs
      let imageUrls = [];

      // Process multer uploaded files
      if (req.files && req.files.length > 0) {
        const uploadedUrls = await processUploadedImages(req.files);
        imageUrls.push(...uploadedUrls);
      }

      // Process direct imageUrls from request body
      if (req.body.imageUrls) {
        let directUrls = req.body.imageUrls;
        if (typeof directUrls === 'string') {
          try {
            directUrls = JSON.parse(directUrls);
          } catch {
            directUrls = directUrls.split(',').map((u) => u.trim());
          }
        }
        if (Array.isArray(directUrls)) {
          imageUrls.push(...directUrls.filter((u) => typeof u === 'string' && u.startsWith('http')));
        }
      }

      // Fallback placeholder image if no images provided
      if (imageUrls.length === 0) {
        imageUrls.push(DEFAULT_ROOM_IMAGES[Math.floor(Math.random() * DEFAULT_ROOM_IMAGES.length)]);
      }

      const parsedAmenities = parseAmenitiesInput(amenities) || [];

      // 4. Insert room into database
      const roomId = await RoomModel.createRoom({
        owner_id: ownerId,
        title: title.trim(),
        description: (description || '').trim(),
        price_per_night: parsedPrice,
        address: address.trim(),
        city: city.trim(),
        state: typeof state === 'string' && state.trim() ? state.trim() : null,
        pincode: typeof pincode === 'string' && pincode.trim() ? pincode.trim() : null,
        landmark: trimmedLandmark || null,
        latitude: lat,
        longitude: lng,
        gender_allowed: ['male', 'female', 'any'].includes(gender_allowed) ? gender_allowed : 'any',
        amenities: parsedAmenities
      });

      // 5. Save room images
      await RoomModel.addRoomImages(roomId, imageUrls);

      // 6. Warm nearby places cache/DB in background for the new room location
      void syncPlacesForRoomLocation({ lat, lng, city: city.trim() });

      // 7. Return created room
      const createdRoom = await RoomModel.findById(roomId);

      return res.status(201).json({
        success: true,
        message: 'Room listed successfully.',
        room: createdRoom
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get all rooms owned by the logged-in owner
   * GET /api/rooms/my-rooms
   */
  async getMyRooms(req, res, next) {
    try {
      const ownerId = req.user.id;
      const rooms = await RoomModel.findByOwnerId(ownerId);

      return res.status(200).json({
        success: true,
        count: rooms.length,
        rooms
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get room by ID (public endpoint)
   * GET /api/rooms/:id
   */
  async getRoomById(req, res, next) {
    try {
      const roomId = Number(req.params.id);
      if (isNaN(roomId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid room ID.'
        });
      }

      const room = await RoomModel.findById(roomId, req.user?.id || null);
      if (!room) {
        return res.status(404).json({
          success: false,
          message: 'Room not found.'
        });
      }

      return res.status(200).json({
        success: true,
        room
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Update room details (Owner only)
   * PUT /api/rooms/:id
   */
  async updateRoom(req, res, next) {
    try {
      const roomId = Number(req.params.id);
      const ownerId = req.user.id;

      const room = await RoomModel.findById(roomId, req.user?.id || null);
      if (!room) {
        return res.status(404).json({
          success: false,
          message: 'Room not found.'
        });
      }

      if (room.owner_id !== ownerId) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You do not own this room listing.'
        });
      }

      const {
        title,
        description,
        price_per_night,
        address,
        city,
        state,
        pincode,
        landmark,
        latitude,
        longitude,
        is_available,
        gender_allowed,
        amenities
      } = req.body;

      if (landmark !== undefined && typeof landmark === 'string' && landmark.trim().length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Landmark must be 100 characters or fewer.'
        });
      }

      const updateData = {};
      if (title !== undefined) updateData.title = title.trim();
      if (description !== undefined) updateData.description = description.trim();
      if (price_per_night !== undefined) updateData.price_per_night = parseFloat(price_per_night);
      if (address !== undefined) updateData.address = address.trim();
      if (city !== undefined) updateData.city = city.trim();
      if (state !== undefined) updateData.state = typeof state === 'string' && state.trim() ? state.trim() : null;
      if (pincode !== undefined) updateData.pincode = typeof pincode === 'string' && pincode.trim() ? pincode.trim() : null;
      if (landmark !== undefined) updateData.landmark = typeof landmark === 'string' && landmark.trim() ? landmark.trim() : null;
      if (latitude !== undefined && latitude !== '') {
        const parsedLat = parseFloat(latitude);
        if (!Number.isNaN(parsedLat) && parsedLat >= -90 && parsedLat <= 90) {
          updateData.latitude = parsedLat;
        }
      }
      if (longitude !== undefined && longitude !== '') {
        const parsedLng = parseFloat(longitude);
        if (!Number.isNaN(parsedLng) && parsedLng >= -180 && parsedLng <= 180) {
          updateData.longitude = parsedLng;
        }
      }
      if (is_available !== undefined) updateData.is_available = Boolean(is_available);
      if (gender_allowed !== undefined && ['male', 'female', 'any'].includes(gender_allowed)) {
        updateData.gender_allowed = gender_allowed;
      }
      if (amenities !== undefined) {
        updateData.amenities = parseAmenitiesInput(amenities) || [];
      }

      await RoomModel.updateRoom(roomId, ownerId, updateData);

      // Handle new image uploads if any
      if (req.files && req.files.length > 0) {
        const newUrls = await processUploadedImages(req.files);
        await RoomModel.addRoomImages(roomId, newUrls);
      }

      const updated = await RoomModel.findById(roomId);

      // Re-sync nearby places if room coordinates or city were updated
      const locationChanged =
        (updateData.latitude !== undefined && !Number.isNaN(updateData.latitude) && Math.abs(updateData.latitude - parseFloat(room.latitude)) > 0.0001) ||
        (updateData.longitude !== undefined && !Number.isNaN(updateData.longitude) && Math.abs(updateData.longitude - parseFloat(room.longitude)) > 0.0001) ||
        (updateData.city !== undefined && updateData.city !== room.city);

      if (locationChanged && updated) {
        void syncPlacesForRoomLocation({
          lat: updated.latitude,
          lng: updated.longitude,
          city: updated.city
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Room updated successfully.',
        room: updated
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Delete room listing (Owner only)
   * DELETE /api/rooms/:id
   */
  async deleteRoom(req, res, next) {
    try {
      const roomId = Number(req.params.id);
      const ownerId = req.user.id;

      const deleted = await RoomModel.deleteRoom(roomId, ownerId);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Room not found or you do not have permission to delete it.'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Room listing deleted successfully.'
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * List available rooms with search, filters, sorting & pagination (Phase 3)
   * GET /api/rooms
   */
  async getRooms(req, res, next) {
    try {
      const {
        search,
        city,
        gender_allowed,
        min_price,
        max_price,
        amenities,
        check_in,
        check_out,
        available_today,
        sort,
        page = 1,
        limit = 12
      } = req.query;

      const result = await RoomModel.findAllAvailable({
        search,
        city,
        gender_allowed,
        min_price,
        max_price,
        amenities,
        check_in,
        check_out,
        available_today,
        sort,
        page,
        limit
      });

      return res.status(200).json({
        success: true,
        current_date: getTodayDateString(),
        count: result.rooms.length,
        total: result.total,
        page: result.page,
        totalPages: result.totalPages,
        limit: result.limit,
        rooms: result.rooms
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get distinct cities with available rooms (Phase 3)
   * GET /api/rooms/cities
   */
  async getCities(req, res, next) {
    try {
      const cities = await RoomModel.getDistinctCities();
      return res.status(200).json({
        success: true,
        cities
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get similar rooms in the same city (Phase 3)
   * GET /api/rooms/:id/similar
   */
  async getSimilarRooms(req, res, next) {
    try {
      const roomId = Number(req.params.id);
      const room = await RoomModel.findById(roomId, req.user?.id || null);

      if (!room) {
        return res.status(404).json({
          success: false,
          message: 'Room not found.'
        });
      }

      const similarRooms = await RoomModel.findSimilarRooms(roomId, room.city, 3);
      return res.status(200).json({
        success: true,
        rooms: similarRooms
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = roomController;
