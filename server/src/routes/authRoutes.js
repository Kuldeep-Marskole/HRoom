const express = require('express');
const router = express.Router();
const { authController } = require('../controllers');
const { verifyToken } = require('../middleware/auth');

// Public authentication routes
router.post('/register', authController.register);
router.post('/login', authController.login);

// Refresh Token route (issue new access token & rotate refresh token)
router.post('/refresh', authController.refresh);

// Logout route (revokes refresh token)
router.post('/logout', authController.logout);

// Protected session & profile routes
router.get('/me', verifyToken, authController.getMe);
router.put('/profile', verifyToken, authController.updateProfile);
router.put('/password', verifyToken, authController.changePassword);

module.exports = router;
