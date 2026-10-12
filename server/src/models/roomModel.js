const { pool } = require('../config/db');

/**
 * Room Model
 * Database operations for rooms & room_images tables
 */
const RoomModel = {
  /**
   * Create a new room listing
   */
  async createRoom({
    owner_id,
    title,
    description,
    price_per_night,
    address,
    city,
    latitude,
    longitude,
    gender_allowed = 'any'
  }) {
    const [result] = await pool.query(
      `INSERT INTO rooms 
        (owner_id, title, description, price_per_night, address, city, latitude, longitude, gender_allowed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        owner_id,
        title,
        description || '',
        price_per_night,
        address,
        city,
        latitude,
        longitude,
        gender_allowed
      ]
    );

    return result.insertId;
  },

  /**
   * Associate image URLs with a room
   */
  async addRoomImages(roomId, imageUrls) {
    if (!imageUrls || imageUrls.length === 0) return [];

    const values = imageUrls.map((url) => [roomId, url]);
    await pool.query(
      'INSERT INTO room_images (room_id, image_url) VALUES ?',
      [values]
    );

    return imageUrls;
  },

  /**
   * Get image URLs for a room
   */
  async getRoomImages(roomId) {
    const [rows] = await pool.query(
      'SELECT id, image_url, created_at FROM room_images WHERE room_id = ? ORDER BY id ASC',
      [roomId]
    );
    return rows;
  },

  /**
   * Find room by ID with attached owner details and images
   */
  async findById(id) {
    const [rooms] = await pool.query(
      `SELECT 
        r.*,
        u.name AS owner_name,
        u.phone AS owner_phone,
        u.email AS owner_email
       FROM rooms r
       JOIN users u ON r.owner_id = u.id
       WHERE r.id = ?
       LIMIT 1`,
      [id]
    );

    if (rooms.length === 0) return null;

    const room = rooms[0];
    const images = await this.getRoomImages(id);
    room.images = images.map((img) => img.image_url);

    return room;
  },

  /**
   * Find all rooms listed by a specific owner
   */
  async findByOwnerId(ownerId) {
    const [rooms] = await pool.query(
      `SELECT 
        r.*,
        (
          SELECT JSON_ARRAYAGG(ri.image_url) 
          FROM room_images ri 
          WHERE ri.room_id = r.id
        ) AS images_json
       FROM rooms r
       WHERE r.owner_id = ?
       ORDER BY r.created_at DESC`,
      [ownerId]
    );

    return rooms.map((r) => {
      let images = [];
      if (r.images_json) {
        images = typeof r.images_json === 'string' ? JSON.parse(r.images_json) : r.images_json; // parsing the URL from JSON 
      }
      const { images_json, ...rest } = r; // in the rest(object) we are storing everything except "images_json" exact name of hte key name. 
      return { ...rest, images: images.filter(Boolean) };
    });
  },

  /**
   * Update room details
   */
  async updateRoom(id, ownerId, updateData) {
    const allowedFields = [
      'title',
      'description',
      'price_per_night',
      'address',
      'city',
      'latitude',
      'longitude',
      'is_available',
      'gender_allowed'
    ];

    const updates = [];
    const values = [];

    for (const [key, val] of Object.entries(updateData)) { // Object.entries() makes the array of objects [key , value]. 
      if (allowedFields.includes(key) && val !== undefined) {
        updates.push(`${key} = ?`);
        values.push(val);
      }
    }

    if (updates.length === 0) return false;

    values.push(id, ownerId);
    const [result] = await pool.query(
      `UPDATE rooms SET ${updates.join(', ')} WHERE id = ? AND owner_id = ?`, // .join() makes the string present in the array one long final string e.g ["A" , "BC"] -> "ABC"
      values // array of values to be updated
    );

    return result.affectedRows > 0;
  },

  /**
   * Delete a room by ID (only if owned by ownerId)
   */
  async deleteRoom(id, ownerId) {
    const [result] = await pool.query(
      'DELETE FROM rooms WHERE id = ? AND owner_id = ?',
      [id, ownerId]
    );
    return result.affectedRows > 0;
  },

  /**
   * Find all available rooms (public listing query helper)
   */
  async findAllAvailable({ city, gender_allowed, min_price, max_price, limit = 20 } = {}) {
    let query = `
      SELECT 
        r.*,
        u.name AS owner_name,
        u.phone AS owner_phone,
        (
          SELECT JSON_ARRAYAGG(ri.image_url) 
          FROM room_images ri 
          WHERE ri.room_id = r.id
        ) AS images_json
      FROM rooms r
      JOIN users u ON r.owner_id = u.id
      WHERE r.is_available = TRUE
    `;
    const params = [];

    if (city) {
      query += ' AND r.city LIKE ?';
      params.push(`%${city}%`);
    }

    if (gender_allowed && gender_allowed !== 'any') {
      query += ' AND (r.gender_allowed = ? OR r.gender_allowed = "any")';
      params.push(gender_allowed);
    }

    if (min_price) {
      query += ' AND r.price_per_night >= ?';
      params.push(Number(min_price));
    }

    if (max_price) {
      query += ' AND r.price_per_night <= ?';
      params.push(Number(max_price));
    }

    query += ' ORDER BY r.created_at DESC LIMIT ?';
    params.push(Number(limit));

    const [rows] = await pool.query(query, params);

    return rows.map((r) => {
      let images = [];
      if (r.images_json) {
        images = typeof r.images_json === 'string' ? JSON.parse(r.images_json) : r.images_json;
      }
      const { images_json, ...rest } = r;
      return { ...rest, images: images.filter(Boolean) };
    });
  }
};

module.exports = RoomModel;
