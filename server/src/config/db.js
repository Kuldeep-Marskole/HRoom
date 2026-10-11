const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// For check of .env variable are available 
if (!process.env.DB_PASSWORD) {
  throw new Error("DB_PASSWORD is not defined in environment variable");
}
if (!process.env.DB_PORT) {
  throw new Error("DB_PORT is not defined in environment variable");
}

/**
 * MySQL Connection Pool
 * Using connection pool is best practice for Node.js + Express:
 * - Automatically manages reusable connections
 * - Handles concurrent requests efficiently
 * - Reconnects automatically if a connection drops
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'staynight_db',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true // Return DA`TE and DATETIME fields as strings to prevent timezone shifts
});

/**
 * Test DB Connection on server start
 * Returns true if connected, false with friendly error message otherwise
 */
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log(`[Database] Successfully connected to MySQL database: ${process.env.DB_NAME || 'staynight_db'}`);
    connection.release();
    return true;
  } catch (error) {
    console.error('[Database Error] Could not connect to MySQL server.');
    console.error(`  Details: ${error.message}`);
    console.error('  Tip: Check DB_USER, DB_PASSWORD, DB_PORT in server/.env, and ensure MySQL service is running.');
    return false;
  }
}

module.exports = {
  pool,
  testConnection
};
