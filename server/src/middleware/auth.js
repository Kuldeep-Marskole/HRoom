const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'staynight_super_secret_access_jwt_key_2026';

/**
 * Authentication Middleware
 * Verifies JWT access token from Authorization header (Bearer <token>)
 */
async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        code: 'NO_TOKEN',
        message: 'Access denied. No authorization token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'MALFORMED_TOKEN',
        message: 'Access denied. Malformed authorization token.'
      });
    }

    // Verify access token
    const decoded = jwt.verify(token, ACCESS_SECRET);

    // Verify user still exists in DB
    const user = await UserModel.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'Invalid session. User no longer exists.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Access token expired. Please refresh your token.'
      });
    }
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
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

/**
 * Optional Authentication Middleware
 * Attaches req.user when a valid Bearer token is present, without blocking anonymous requests.
 */
async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      req.user = null;
      return next();
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, ACCESS_SECRET);
    const user = await UserModel.findById(decoded.id);
    req.user = user || null;
  } catch {
    req.user = null;
  }
  next();
}

module.exports = {
  verifyToken,
  optionalAuth,
  requireRole,
  requireOwner,
  requireCustomer
};
