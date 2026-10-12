const cloudinary = require('cloudinary').v2;
const fs = require('fs');

const isConfigured =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_CLOUD_NAME !== 'your_cloudinary_cloud_name' &&
  process.env.CLOUDINARY_CLOUD_NAME !== 'demo_cloud' &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_KEY !== 'your_cloudinary_api_key' &&
  process.env.CLOUDINARY_API_KEY !== 'demo_key';

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

/**
 * Upload local file to Cloudinary
 * Returns secure_url on success, or null if Cloudinary is not configured or fails
 */
async function uploadToCloudinary(filePath, folder = 'staynight_rooms') {
  if (!isConfigured) {
    return null;
  }

  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: 'image'
    });
    // Remove local file after successful upload to free up disk
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return result.secure_url;
  } catch (err) {
    console.warn(`[Cloudinary Warning] Upload failed: ${err.message}. Falling back to local storage.`);
    return null;
  }
}

module.exports = {
  cloudinary,
  isConfigured,
  uploadToCloudinary
};
