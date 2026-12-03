const dotenv = require('dotenv');
dotenv.config();

const app = require('./src/app');
const { testConnection } = require('./src/config/db');
const RoomModel = require('./src/models/roomModel');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  console.log('====================================================');
  console.log(' Starting StayNight Server...');
  console.log('====================================================');

  // Test MySQL connection at startup
  await testConnection();

  try {
    await RoomModel.ensureLocationColumns();
    await RoomModel.ensureAmenitiesColumn();
  } catch (err) {
    console.warn('Could not verify room columns at startup:', err.message);
  }

  app.listen(PORT, () => {
    console.log(` StayNight API Server is running on: http://localhost:${PORT}`);
    console.log(` Health Check endpoint: http://localhost:${PORT}/api/health`);
    console.log(' Ready for Phase 1 testing and Phase 2 development.');
    console.log('====================================================');
  });
}

startServer();
