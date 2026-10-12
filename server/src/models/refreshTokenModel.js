const { pool } = require('../config/db');

/**
 * Refresh Token Model
 * Database operations for refresh_tokens table (Token rotation & revocation)
 */
const RefreshTokenModel = {
  /**
   * Save a newly issued refresh token
   */
  async saveToken(userId, token, expiresAt) {
    const [result] = await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
      [userId, token, expiresAt]
    );
    return result.insertId;
  },

  /**
   * Find a refresh token by its token string
   */
  async findToken(token) {
    const [rows] = await pool.query(
      `SELECT rt.id, rt.user_id, rt.token, rt.expires_at, rt.created_at,
              u.id as user_id, u.name, u.email, u.phone, u.gender, u.role
       FROM refresh_tokens rt
       JOIN users u ON rt.user_id = u.id
       WHERE rt.token = ? AND rt.expires_at > NOW()
       LIMIT 1`,
      [token]
    );
    return rows[0] || null;
  },

  /**
   * Delete a single refresh token (used during token rotation or logout)
   */
  async deleteToken(token) {
    const [result] = await pool.query(
      'DELETE FROM refresh_tokens WHERE token = ?',
      [token]
    );
    return result.affectedRows > 0;
  },

  /**
   * Delete all refresh tokens for a user (e.g. "Logout from all devices" or password change)
   */
  async deleteTokensForUser(userId) {
    const [result] = await pool.query(
      'DELETE FROM refresh_tokens WHERE user_id = ?',
      [userId]
    );
    return result.affectedRows;
  },

  /**
   * Clean up expired tokens
   */
  async cleanExpiredTokens() {
    const [result] = await pool.query(
      'DELETE FROM refresh_tokens WHERE expires_at <= NOW()'
    );
    return result.affectedRows;
  }
};

module.exports = RefreshTokenModel;
