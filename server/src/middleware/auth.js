const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');

const JWT_SECRET = process.env.JWT_SECRET || 'staynight_super_secret_jwt_key_2026';

/**
 * Authentication Middleware
 * Verifies JWT token from Authorization header (Bearer <token>)
 */
async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Malformed token.'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET);

    // Verify user still exists in DB
    const user = await UserModel.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid session. User no longer exists.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.'
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid or forged authorization token.'
    });
  }
}

/**
 * Role-Based Access Control (RBAC) Middleware
 * Restricts access to specific user roles (e.g., 'owner', 'customer')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. This action requires role: ${roles.join(' or ')}.`
      });
    }

    next();
  };
}

const requireOwner = requireRole('owner');
const requireCustomer = requireRole('customer');

module.exports = {
  verifyToken,
  requireRole,
  requireOwner,
  requireCustomer
};
