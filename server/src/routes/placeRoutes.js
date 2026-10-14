const express = require('express');
const router = express.Router();
const placeController = require('../controllers/placeController');

// 1. List places with optional ?city= & ?type=
router.get('/', placeController.getPlaces);

// 2. Find places near coordinates ?latitude=..&longitude=..
router.get('/nearby', placeController.getNearbyPlaces);

// 3. Find places and calculate distance to a specific room
router.get('/room/:id', placeController.getRoomNearbyPlaces);

module.exports = router;
