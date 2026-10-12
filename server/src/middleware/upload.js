const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { uploadToCloudinary } = require('../config/cloudinary');

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer disk storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `room-${uniqueSuffix}${ext}`);
  }
});

// File filter: only images
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, and WebP images are allowed.'));
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB max per file
  },
  fileFilter
});

/**
 * Helper to process an array of uploaded multer files:
 * Uploads each to Cloudinary if configured, otherwise returns local file path URL
 */
async function processUploadedImages(files = []) {
  if (!files || files.length === 0) return [];

  const urls = [];
  for (const file of files) {
    const cloudUrl = await uploadToCloudinary(file.path);
    if (cloudUrl) {
      urls.push(cloudUrl);
    } else {
      // Local fallback URL served statically by Express at /uploads/<filename>
      urls.push(`/uploads/${file.filename}`);
    }
  }

  return urls;
}

module.exports = {
  upload,
  processUploadedImages
};
