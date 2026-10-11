const dotenv = require('dotenv');
dotenv.config();

const app = require('./src/app');
const { testConnection } = require('./src/config/db');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  console.log('====================================================');
  console.log(' Starting StayNight Server...');
  console.log('====================================================');

  // Test MySQL connection at startup
  await testConnection();

  app.listen(PORT, () => {
    console.log(` StayNight API Server is running on: http://localhost:${PORT}`);
    console.log(` Health Check endpoint: http://localhost:${PORT}/api/health`);
    console.log(' Ready for Phase 1 testing and Phase 2 development.');
    console.log('====================================================');
  });
}

startServer();
