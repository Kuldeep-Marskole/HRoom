const { pool } = require('../config/db');

/**
 * User Model
 * Database operations for users table
 */
const UserModel = {
  /**
   * Find a user by email (including password_hash for authentication)
   */
  async findByEmail(email) {
    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash, phone, gender, role, created_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    return rows[0] || null;
  },

  /**
   * Find a user by ID (excluding password_hash for safety)
   */
  async findById(id) {
    const [rows] = await pool.query(
      'SELECT id, name, email, phone, gender, role, created_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  /**
   * Find a user by ID including password_hash (for password verification)
   */
  async findByIdWithPassword(id) {
    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash, phone, gender, role, created_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  /**
   * Update user profile details
   */
  async updateProfile(id, { name, email, phone, gender }) {
    await pool.query(
      'UPDATE users SET name = ?, email = ?, phone = ?, gender = ? WHERE id = ?',
      [name, email, phone, gender, id]
    );
    return this.findById(id);
  },

  /**
   * Update user password hash
   */
  async updatePassword(id, passwordHash) {
    await pool.query(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, id]
    );
  },

  /**
   * Create a new user (Customer or Owner)
   */
  async createUser({ name, email, password_hash, phone, gender = null, role = 'customer' }) {
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash, phone, gender, role) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, password_hash, phone, gender, role]
    );

    return {
      id: result.insertId,
      name,
      email,
      phone,
      gender,
      role
    };
  },

  /**
   * Get all users (admin or debug view)
   */
  async findAll() {
    const [rows] = await pool.query(
      'SELECT id, name, email, phone, gender, role, created_at FROM users ORDER BY created_at DESC'
    );
    return rows;
  }
};

module.exports = UserModel;
