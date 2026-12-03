const express = require('express');
const router = express.Router();
const { roomController, placeController } = require('../controllers');
const { verifyToken, optionalAuth, requireOwner } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

// Public room browsing routes
router.get('/', roomController.getRooms);
router.get('/cities', roomController.getCities);

// Owner-only room management routes (Must be before /:id so /my-rooms isn't captured by :id)
router.get('/my-rooms', verifyToken, requireOwner, roomController.getMyRooms);

// Create new room listing (Owner only, supports up to 5 image uploads)
router.post(
  '/',
  verifyToken,
  requireOwner,
  upload.array('images', 5),
  roomController.createRoom
);

// Room recommendations & details (Public)
router.get('/:id/similar', roomController.getSimilarRooms);
router.get('/:id/nearby-places', placeController.getRoomNearbyPlaces);
router.get('/:id', optionalAuth, roomController.getRoomById);

// Update room details (Owner only)
router.put(
  '/:id',
  verifyToken,
  requireOwner,
  upload.array('images', 5),
  roomController.updateRoom
);

// Delete room listing (Owner only)
router.delete('/:id', verifyToken, requireOwner, roomController.deleteRoom);

module.exports = router;
