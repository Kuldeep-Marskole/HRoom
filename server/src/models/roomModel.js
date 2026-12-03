const { pool } = require('../config/db');

/**
 * Safely parse a MySQL JSON/TEXT column or JSON_ARRAYAGG value into an array
 */
function parseJsonArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Normalize a room row from MySQL into API response shape
 */
function formatRoomRow(row) {
  const { images_json, amenities, ...rest } = row;
  const parsedImages = images_json !== undefined ? parseJsonArray(images_json) : undefined;
  const formatted = {
    ...rest,
    amenities: parseJsonArray(amenities)
  };
  if (parsedImages !== undefined) {
    formatted.images = parsedImages;
  }
  return formatted;
}

/**
 * Room Model
 * Database operations for rooms & room_images tables
 */
const RoomModel = {
  /**
   * Ensure missing columns exist on pre-existing rooms tables
   */
  async _ensureColumns(columns) {
    for (const col of columns) {
      const [rows] = await pool.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rooms' AND COLUMN_NAME = ?`,
        [col.name]
      );
      if (rows.length === 0) {
        await pool.query(`ALTER TABLE rooms ADD COLUMN ${col.name} ${col.ddl}`);
      }
    }
  },

  /**
   * Ensure optional location columns (state, pincode, landmark) exist on rooms table
   */
  async ensureLocationColumns() {
    await this._ensureColumns([
      { name: 'state', ddl: 'VARCHAR(100) DEFAULT NULL AFTER city' },
      { name: 'pincode', ddl: 'VARCHAR(20) DEFAULT NULL AFTER state' },
      { name: 'landmark', ddl: 'VARCHAR(100) DEFAULT NULL AFTER pincode' }
    ]);
  },

  /**
   * Ensure amenities JSON column exists on rooms table
   */
  async ensureAmenitiesColumn() {
    await this._ensureColumns([
      { name: 'amenities', ddl: 'JSON DEFAULT NULL AFTER gender_allowed' }
    ]);
  },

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
    state = null,
    pincode = null,
    landmark = null,
    latitude,
    longitude,
    gender_allowed = 'any',
    amenities = []
  }) {
    const normalizedAmenities = Array.isArray(amenities) ? amenities : [];
    const [result] = await pool.query(
      `INSERT INTO rooms 
        (owner_id, title, description, price_per_night, address, city, state, pincode, landmark, latitude, longitude, gender_allowed, amenities)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        owner_id,
        title,
        description || '',
        price_per_night,
        address,
        city,
        state || null,
        pincode || null,
        landmark || null,
        latitude,
        longitude,
        gender_allowed,
        JSON.stringify(normalizedAmenities)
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

    const room = formatRoomRow(rooms[0]);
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

    return rooms.map(formatRoomRow);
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
      'state',
      'pincode',
      'landmark',
      'latitude',
      'longitude',
      'is_available',
      'gender_allowed',
      'amenities'
    ];

    const updates = [];
    const values = [];

    for (const [key, val] of Object.entries(updateData)) { // Object.entries() makes the array of objects [key , value]. 
      if (allowedFields.includes(key) && val !== undefined) {
        updates.push(`${key} = ?`);
        values.push(key === 'amenities' ? JSON.stringify(Array.isArray(val) ? val : []) : val);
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
   * Find all available rooms with advanced filters, search, sorting & pagination (Phase 3)
   */
  async findAllAvailable({
    search,
    city,
    gender_allowed,
    min_price,
    max_price,
    amenities,
    sort = 'newest',
    page = 1,
    limit = 12
  } = {}) {
    let whereClause = 'WHERE r.is_available = TRUE';
    const params = [];

    if (search && search.trim()) {
      whereClause += ' AND (r.title LIKE ? OR r.description LIKE ? OR r.address LIKE ? OR r.city LIKE ? OR r.state LIKE ? OR r.pincode LIKE ? OR r.landmark LIKE ?)';
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s, s, s, s);
    }

    if (city && city.trim() && city.toLowerCase() !== 'all') {
      whereClause += ' AND LOWER(r.city) LIKE LOWER(?)';
      params.push(`%${city.trim()}%`);
    }

    if (gender_allowed && ['male', 'female'].includes(gender_allowed.toLowerCase())) {
      whereClause += ' AND (r.gender_allowed = ? OR r.gender_allowed = "any")';
      params.push(gender_allowed.toLowerCase());
    }

    if (min_price && !isNaN(Number(min_price))) {
      whereClause += ' AND r.price_per_night >= ?';
      params.push(Number(min_price));
    }

    if (max_price && !isNaN(Number(max_price))) {
      whereClause += ' AND r.price_per_night <= ?';
      params.push(Number(max_price));
    }

    const amenityFilters = Array.isArray(amenities)
      ? amenities
      : typeof amenities === 'string' && amenities.trim()
      ? amenities.split(',').map((a) => a.trim()).filter(Boolean)
      : [];

    for (const amenity of amenityFilters) {
      whereClause += ' AND JSON_CONTAINS(r.amenities, ?)';
      params.push(JSON.stringify(amenity));
    }

    // 1. Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM rooms r
      ${whereClause}
    `;
    const [countRows] = await pool.query(countQuery, params);
    const total = countRows[0]?.total || 0;

    // 2. Sorting
    let orderBy = 'ORDER BY r.created_at DESC';
    if (sort === 'price_asc') {
      orderBy = 'ORDER BY r.price_per_night ASC, r.id ASC';
    } else if (sort === 'price_desc') {
      orderBy = 'ORDER BY r.price_per_night DESC, r.id DESC';
    } else if (sort === 'oldest') {
      orderBy = 'ORDER BY r.created_at ASC, r.id ASC';
    } else {
      orderBy = 'ORDER BY r.created_at DESC, r.id DESC';
    }

    // 3. Pagination
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 12));
    const offset = (pageNum - 1) * limitNum;

    const query = `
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
      ${whereClause}
      ${orderBy}
      LIMIT ? OFFSET ?
    `;

    const queryParams = [...params, limitNum, offset];
    const [rows] = await pool.query(query, queryParams);

    const rooms = rows.map(formatRoomRow);

    return {
      rooms,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1
    };
  },

  /**
   * Get distinct cities with available room counts
   */
  async getDistinctCities() {
    const [rows] = await pool.query(`
      SELECT city, MAX(state) AS state, COUNT(*) as room_count
      FROM rooms
      WHERE is_available = TRUE
      GROUP BY city
      ORDER BY room_count DESC, city ASC
    `);
    return rows;
  },

  /**
   * Get similar or recommended rooms in the same city (excluding current room)
   */
  async findSimilarRooms(roomId, city, limit = 3) {
    let [rows] = await pool.query(
      `SELECT 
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
      WHERE r.is_available = TRUE AND r.id != ? AND LOWER(r.city) LIKE LOWER(?)
      ORDER BY r.created_at DESC
      LIMIT ?`,
      [Number(roomId), `%${city}%`, Number(limit)]
    );

    // If fewer than limit rooms in the same city, backfill with other available rooms
    if (rows.length < limit) {
      const needed = limit - rows.length;
      const excludeIds = [Number(roomId), ...rows.map((r) => r.id)];
      const [fallbackRows] = await pool.query(
        `SELECT 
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
        WHERE r.is_available = TRUE AND r.id NOT IN (?)
        ORDER BY r.created_at DESC
        LIMIT ?`,
        [excludeIds, Number(needed)]
      );
      rows = [...rows, ...fallbackRows];
    }

    return rows.map(formatRoomRow);
  }
};

module.exports = RoomModel;
