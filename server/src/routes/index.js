const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const roomRoutes = require('./roomRoutes');

// Mount Phase 2 modules
router.use('/auth', authRoutes);
router.use('/rooms', roomRoutes);

module.exports = router;
