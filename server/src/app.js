const express = require('express');
const cors = require('cors'); // for backend and frontend connection 
const { pool } = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// 1. CORS Configuration
const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173'; 
app.use(cors({
  origin: [allowedOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true
}));

// 2. Request body parsers
app.use(express.json()); // to read .json 
app.use(express.urlencoded({ extended: true })); // 

// 3. Simple logger middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  next();
});

const path = require('path');
const apiRoutes = require('./routes');

// Serve uploaded room images statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 4. API Health Check Route
app.get('/api/health', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    const [rows] = await pool.query('SELECT 1 + 1 AS solution');
    if (rows.length > 0 && rows[0].solution === 2) {
      dbStatus = 'connected';
    }
  } catch (error) {
    dbStatus = `error: ${error.message}`;
  }

  res.status(200).json({
    success: true,
    message: 'StayNight Backend API is running smoothly',
    version: '1.0.0',
    phase: 'Full Suite - Phases 1 to 6 (Auth, Rooms, Places & Distance Engine, Razorpay Bookings & Owner Portal)',
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus,
    timestamp: new Date().toISOString()
  });
});

// Root welcome route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to StayNight API - Budget short-stay room finder for India',
    healthCheck: '/api/health',
    endpoints: {
      auth: '/api/auth (register, login, refresh, logout, me)',
      rooms: '/api/rooms (list, search, filter, cities, details, similar, nearby-places, my-rooms, create, update, delete)',
      places: '/api/places (list, nearby, room/:id)',
      bookings: '/api/bookings (create order, verify payment, my-bookings, owner-reservations, cancel, receipt)'
    }
  });
});

// 5. Mount API Routes
app.use('/api', apiRoutes);

// 6. Centralized Error Handler
app.use(errorHandler);

module.exports = app;
