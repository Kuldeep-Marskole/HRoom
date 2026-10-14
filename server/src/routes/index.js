const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const roomRoutes = require('./roomRoutes');
const placeRoutes = require('./placeRoutes');
const bookingRoutes = require('./bookingRoutes');

// Mount Modules
router.use('/auth', authRoutes);
router.use('/rooms', roomRoutes);
router.use('/places', placeRoutes);
router.use('/bookings', bookingRoutes);

module.exports = router;
