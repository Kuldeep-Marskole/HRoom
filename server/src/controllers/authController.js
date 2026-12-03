const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');
const RefreshTokenModel = require('../models/refreshTokenModel');

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'staynight_super_secret_access_jwt_key_2026';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'staynight_super_secret_refresh_jwt_key_2026';
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

/**
 * Generate Access Token (Short-lived, e.g. 15m)
 */
function generateAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name
    },
    ACCESS_SECRET,
    { expiresIn: ACCESS_EXPIRES_IN }
  );
}

/**
 * Generate Refresh Token (Long-lived, e.g. 7d)
 */
function generateRefreshToken(user) {
  return jwt.sign(
    {
      id: user.id
    },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN }
  );
}

/**
 * Helper to issue both tokens and persist refresh token in database
 */
async function issueTokens(user) {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // 7 days expiration timestamp for MySQL
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await RefreshTokenModel.saveToken(user.id, refreshToken, expiresAt);

  return {
    accessToken,
    refreshToken,
    token: accessToken // for compatibility with without refresh token implemnetation code token is define as accessToken. 
  };
}

/**
 * Register a new User (Customer or Owner)
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const { name, email, password, phone, gender, role } = req.body;

    // 1. Validation
    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and phone are required.'
      });
    }

    const emailTrimmed = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrimmed)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    const userRole = role === 'owner' ? 'owner' : 'customer';
    const validGenders = ['male', 'female', 'other'];
    const userGender = validGenders.includes(gender) ? gender : null;

    // 2. Check existing user
    const existingUser = await UserModel.findByEmail(emailTrimmed);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists. Please log in.'
      });
    }

    // 3. Hash password
    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    // 4. Save to DB
    const newUser = await UserModel.createUser({
      name: name.trim(),
      email: emailTrimmed,
      password_hash,
      phone: phone.trim(),
      gender: userGender,
      role: userRole
    });

    // 5. Generate Dual Tokens (Access + Refresh Token)
    const tokens = await issueTokens(newUser);

    return res.status(201).json({
      success: true,
      message: `${userRole === 'owner' ? 'Hostel owner' : 'Customer'} account created successfully.`,
      ...tokens,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        gender: newUser.gender,
        role: newUser.role
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Log in an existing user
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const emailTrimmed = email.trim().toLowerCase();
    const user = await UserModel.findByEmail(emailTrimmed);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Issue fresh Access + Refresh Tokens
    const tokens = await issueTokens(user);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Refresh Access Token using valid Refresh Token
 * POST /api/auth/refresh
 */
async function refresh(req, res, next) {
  try {
    const refreshToken = req.body.refreshToken || req.headers['x-refresh-token'];

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        code: 'NO_REFRESH_TOKEN',
        message: 'Refresh token is required.'
      });
    }

    // 1. Verify Refresh Token JWT signature & expiration
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid or expired refresh token. Please sign in again.'
      });
    }

    // 2. Look up token in database (check revocation & DB expiration)
    const tokenRecord = await RefreshTokenModel.findToken(refreshToken);
    if (!tokenRecord) {
      return res.status(401).json({
        success: false,
        code: 'REFRESH_TOKEN_REVOKED',
        message: 'Refresh token has been revoked or expired. Please sign in again.'
      });
    }

    // 3. Token Rotation: Delete old refresh token to prevent reuse attacks
    await RefreshTokenModel.deleteToken(refreshToken);

    // 4. Fetch latest user details
    const user = await UserModel.findById(tokenRecord.user_id);
    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'User belonging to this token no longer exists.'
      });
    }

    // 5. Issue new Access and Refresh tokens
    const tokens = await issueTokens(user);

    return res.status(200).json({
      success: true,
      message: 'Token rotated and refreshed successfully.',
      ...tokens,
      user
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Logout User and revoke Refresh Token
 * POST /api/auth/logout
 */
async function logout(req, res, next) {
  try {
    const refreshToken = req.body.refreshToken || req.headers['x-refresh-token'];
    if (refreshToken) {
      await RefreshTokenModel.deleteToken(refreshToken);
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully. Refresh token revoked.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get current authenticated user profile
 * GET /api/auth/me
 */
async function getMe(req, res, next) {
  try {
    return res.status(200).json({
      success: true,
      user: req.user
    });
  } catch (error) {
    next(error);
  } 
}

/**
 * Update current authenticated user profile
 * PUT /api/auth/profile
 */
async function updateProfile(req, res, next) {
  try {
    const userId = req.user.id;
    const { name, email, phone, gender } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !phone || !phone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and phone number are required.'
      });
    }

    const nameTrimmed = name.trim();
    if (nameTrimmed.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Name must be 100 characters or fewer.'
      });
    }

    const emailTrimmed = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrimmed) || emailTrimmed.length > 191) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    const phoneTrimmed = phone.trim();
    if (phoneTrimmed.length < 7 || phoneTrimmed.length > 20) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid phone number.'
      });
    }

    const validGenders = ['male', 'female', 'other'];
    let userGender = null;
    if (gender !== undefined && gender !== null && gender !== '') {
      if (!validGenders.includes(gender)) {
        return res.status(400).json({
          success: false,
          message: 'Gender must be male, female, or other.'
        });
      }
      userGender = gender;
    }

    if (emailTrimmed !== req.user.email.toLowerCase()) {
      const existingUser = await UserModel.findByEmail(emailTrimmed);
      if (existingUser && existingUser.id !== userId) {
        return res.status(409).json({
          success: false,
          message: 'Another account with this email address already exists.'
        });
      }
    }

    const updatedUser = await UserModel.updateProfile(userId, {
      name: nameTrimmed,
      email: emailTrimmed,
      phone: phoneTrimmed,
      gender: userGender
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: updatedUser
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Change password for current authenticated user
 * PUT /api/auth/password
 */
async function changePassword(req, res, next) {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    const user = await UserModel.findByIdWithPassword(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.'
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    const password_hash = await bcrypt.hash(newPassword, 10);
    await UserModel.updatePassword(userId, password_hash);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getMe,
  updateProfile,
  changePassword
};
