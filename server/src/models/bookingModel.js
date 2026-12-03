const { pool } = require('../config/db');
const { getTodayDateString, classifyBooking } = require('../utils/dateUtils');

/**
 * Booking Model
 * Database operations for bookings table
 */
const BookingModel = {
  /**
   * Check if a room is available for the given date range (detect overlapping bookings)
   * Formula: check_in < requested_check_out AND check_out > requested_check_in
   */
  async checkAvailability(roomId, checkIn, checkOut, excludeBookingId = null) {
    const todayStr = getTodayDateString();
    let query = `
      SELECT id, check_in, check_out, status 
      FROM bookings 
      WHERE room_id = ? 
        AND (status = 'confirmed' OR (status = 'pending' AND check_in >= ?))
        AND check_in < ? 
        AND check_out > ?
    `;
    const params = [roomId, todayStr, checkOut, checkIn];

    if (excludeBookingId) {
      query += ' AND id != ?';
      params.push(excludeBookingId);
    }

    const [rows] = await pool.query(query, params);
    return {
      isAvailable: rows.length === 0,
      conflicts: rows
    };
  },

  /**
   * Create a new booking
   */
  async createBooking({
    room_id,
    customer_id,
    check_in,
    check_out,
    total_amount,
    status = 'pending',
    payment_id = null
  }) {
    const [result] = await pool.query(
      `INSERT INTO bookings 
        (room_id, customer_id, check_in, check_out, total_amount, status, payment_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [room_id, customer_id, check_in, check_out, total_amount, status, payment_id]
    );

    return result.insertId;
  },

  /**
   * Find booking by ID with full room, customer, and owner details
   */
  async findById(id) {
    const [rows] = await pool.query(
      `SELECT 
        b.id,
        b.room_id,
        b.customer_id,
        b.check_in,
        b.check_out,
        b.total_amount,
        b.status,
        b.payment_id,
        b.created_at,
        r.title AS room_title,
        r.address AS room_address,
        r.city AS room_city,
        r.price_per_night,
        r.latitude,
        r.longitude,
        r.owner_id,
        u_cust.name AS customer_name,
        u_cust.email AS customer_email,
        u_cust.phone AS customer_phone,
        u_own.name AS owner_name,
        u_own.email AS owner_email,
        u_own.phone AS owner_phone,
        (
          SELECT JSON_ARRAYAGG(ri.image_url)
          FROM room_images ri
          WHERE ri.room_id = r.id
        ) AS images_json
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      JOIN users u_cust ON b.customer_id = u_cust.id
      JOIN users u_own ON r.owner_id = u_own.id
      WHERE b.id = ?
      LIMIT 1`,
      [id]
    );

    if (rows.length === 0) return null;

    const row = rows[0];
    let images = [];
    if (row.images_json) {
      images = typeof row.images_json === 'string' ? JSON.parse(row.images_json) : row.images_json;
    }

    const { images_json, ...booking } = row;
    booking.images = images.filter(Boolean);
    return {
      ...booking,
      ...classifyBooking(booking)
    };
  },

  /**
   * Find all bookings made by a specific customer
   */
  async findByCustomerId(customerId) {
    const [rows] = await pool.query(
      `SELECT 
        b.id,
        b.room_id,
        b.check_in,
        b.check_out,
        b.total_amount,
        b.status,
        b.payment_id,
        b.created_at,
        DATEDIFF(b.check_out, b.check_in) AS total_nights,
        r.title AS room_title,
        r.address AS room_address,
        r.city AS room_city,
        r.price_per_night,
        u_own.name AS owner_name,
        u_own.phone AS owner_phone,
        (
          SELECT ri.image_url 
          FROM room_images ri 
          WHERE ri.room_id = r.id 
          ORDER BY ri.id ASC 
          LIMIT 1
        ) AS room_image
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      JOIN users u_own ON r.owner_id = u_own.id
      WHERE b.customer_id = ?
      ORDER BY b.created_at DESC`,
      [customerId]
    );

    const todayStr = getTodayDateString();
    return rows.map((row) => ({
      ...row,
      ...classifyBooking(row, todayStr)
    }));
  },

  /**
   * Find all bookings for rooms owned by a specific owner
   */
  async findByOwnerId(ownerId) {
    const [rows] = await pool.query(
      `SELECT 
        b.id,
        b.room_id,
        b.check_in,
        b.check_out,
        b.total_amount,
        b.status,
        b.payment_id,
        b.created_at,
        DATEDIFF(b.check_out, b.check_in) AS total_nights,
        r.title AS room_title,
        r.city AS room_city,
        u_cust.name AS customer_name,
        u_cust.email AS customer_email,
        u_cust.phone AS customer_phone,
        (
          SELECT ri.image_url 
          FROM room_images ri 
          WHERE ri.room_id = r.id 
          ORDER BY ri.id ASC 
          LIMIT 1
        ) AS room_image
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      JOIN users u_cust ON b.customer_id = u_cust.id
      WHERE r.owner_id = ?
      ORDER BY b.created_at DESC`,
      [ownerId]
    );

    const todayStr = getTodayDateString();
    return rows.map((row) => ({
      ...row,
      ...classifyBooking(row, todayStr)
    }));
  },

  /**
   * Update status of a booking
   */
  async updateStatus(id, status, paymentId = null) {
    const updates = ['status = ?'];
    const values = [status];

    if (paymentId !== null) {
      updates.push('payment_id = ?');
      values.push(paymentId);
    }

    values.push(id);
    const [result] = await pool.query(
      `UPDATE bookings SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    return result.affectedRows > 0;
  },

  /**
   * Cancel booking (Checks user authorization: customer who placed it or room owner)
   */
  async cancelBooking(id, userId, userRole) {
    let query = `
      SELECT b.id, b.status, b.check_in, b.check_out, b.customer_id, r.owner_id
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      WHERE b.id = ?
      LIMIT 1
    `;
    const [rows] = await pool.query(query, [id]);
    if (rows.length === 0) return { success: false, reason: 'not_found' };

    const booking = rows[0];
    const isCustomer = booking.customer_id === userId;
    const isOwner = booking.owner_id === userId;

    if (!isCustomer && !isOwner) {
      return { success: false, reason: 'forbidden' };
    }

    if (booking.status === 'cancelled') {
      return { success: false, reason: 'already_cancelled' };
    }

    if (classifyBooking(booking).is_expired) {
      return { success: false, reason: 'expired' };
    }

    await pool.query('UPDATE bookings SET status = "cancelled" WHERE id = ?', [id]);
    return { success: true, booking };
  },

  /**
   * Get owner revenue and reservation statistics
   */
  async getOwnerStats(ownerId) {
    const todayStr = getTodayDateString();
    const [stats] = await pool.query(
      `SELECT 
        COUNT(b.id) AS total_bookings,
        SUM(CASE WHEN b.status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_bookings,
        SUM(CASE WHEN b.status = 'pending' THEN 1 ELSE 0 END) AS pending_bookings,
        SUM(CASE WHEN b.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_bookings,
        SUM(CASE WHEN b.status != 'cancelled' AND (b.check_out < ? OR (b.status = 'pending' AND b.check_in < ?)) THEN 1 ELSE 0 END) AS expired_bookings,
        SUM(CASE WHEN b.status != 'cancelled' AND NOT (b.check_out < ? OR (b.status = 'pending' AND b.check_in < ?)) THEN 1 ELSE 0 END) AS upcoming_bookings,
        SUM(CASE WHEN b.status = 'confirmed' AND b.check_in <= ? AND b.check_out > ? THEN 1 ELSE 0 END) AS active_bookings,
        COALESCE(SUM(CASE WHEN b.status = 'confirmed' THEN b.total_amount ELSE 0 END), 0) AS total_earnings
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      WHERE r.owner_id = ?`,
      [todayStr, todayStr, todayStr, todayStr, todayStr, todayStr, ownerId]
    );

    return stats[0] || {
      total_bookings: 0,
      confirmed_bookings: 0,
      pending_bookings: 0,
      cancelled_bookings: 0,
      expired_bookings: 0,
      upcoming_bookings: 0,
      active_bookings: 0,
      total_earnings: 0
    };
  }
};

module.exports = BookingModel;
