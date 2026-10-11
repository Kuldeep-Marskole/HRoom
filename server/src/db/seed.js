const mysql = require('mysql2/promise');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

/**
 * Seed dataset: Real places in Indian hubs popular for exams, college visits & budget travel
 * Lat/Long coordinates are real geographic points for accurate Haversine distance calculations.
 */
const seedPlaces = [
  // --- New Delhi & NCR ---
  {
    name: 'iON Digital Zone (TCS Gitanjali / Noida Sector 62)',
    type: 'exam_center',
    city: 'New Delhi',
    latitude: 28.628454,
    longitude: 77.367821
  },
  {
    name: 'Delhi University (North Campus)',
    type: 'college',
    city: 'New Delhi',
    latitude: 28.689253,
    longitude: 77.210411
  },
  {
    name: 'IIT Delhi (Hauz Khas)',
    type: 'college',
    city: 'New Delhi',
    latitude: 28.544976,
    longitude: 77.192627
  },
  {
    name: 'New Delhi Railway Station (NDLS)',
    type: 'railway',
    city: 'New Delhi',
    latitude: 28.642953,
    longitude: 77.219505
  },
  {
    name: 'Indira Gandhi International Airport (DEL)',
    type: 'airport',
    city: 'New Delhi',
    latitude: 28.556160,
    longitude: 77.100000
  },
  {
    name: 'India Gate & Central Vista',
    type: 'attraction',
    city: 'New Delhi',
    latitude: 28.612912,
    longitude: 77.229510
  },

  // --- Kota (Major Coaching & Exam Hub) ---
  {
    name: 'Allen Career Institute (Sankalp Campus, Indraprastha)',
    type: 'college',
    city: 'Kota',
    latitude: 25.138800,
    longitude: 75.842300
  },
  {
    name: 'iON Digital Zone Kota (Jhalawar Road)',
    type: 'exam_center',
    city: 'Kota',
    latitude: 25.143200,
    longitude: 75.849600
  },
  {
    name: 'Kota Junction Railway Station',
    type: 'railway',
    city: 'Kota',
    latitude: 25.218400,
    longitude: 75.864800
  },
  {
    name: 'Seven Wonders Park Kota',
    type: 'attraction',
    city: 'Kota',
    latitude: 25.176200,
    longitude: 75.845800
  },

  // --- Bengaluru ---
  {
    name: 'iON Digital Zone Powai / Whitefield Bangalore',
    type: 'exam_center',
    city: 'Bengaluru',
    latitude: 12.978100,
    longitude: 77.728900
  },
  {
    name: 'IISc Bangalore (Malleswaram)',
    type: 'college',
    city: 'Bengaluru',
    latitude: 13.021900,
    longitude: 77.567100
  },
  {
    name: 'KSR Bengaluru City Railway Station (SBC)',
    type: 'railway',
    city: 'Bengaluru',
    latitude: 12.978125,
    longitude: 77.569473
  },
  {
    name: 'Kempegowda International Airport (BLR)',
    type: 'airport',
    city: 'Bengaluru',
    latitude: 13.198600,
    longitude: 77.706600
  },

  // --- Mumbai ---
  {
    name: 'IIT Bombay (Powai)',
    type: 'college',
    city: 'Mumbai',
    latitude: 19.133400,
    longitude: 72.913300
  },
  {
    name: 'Chhatrapati Shivaji Maharaj Terminus (CSMT)',
    type: 'railway',
    city: 'Mumbai',
    latitude: 18.940100,
    longitude: 72.835400
  },
  {
    name: 'Chhatrapati Shivaji Maharaj International Airport (BOM)',
    type: 'airport',
    city: 'Mumbai',
    latitude: 19.089600,
    longitude: 72.865600
  },
  {
    name: 'Marine Drive & Gateway of India',
    type: 'attraction',
    city: 'Mumbai',
    latitude: 18.922000,
    longitude: 72.834700
  }
];

async function runSeed() {
  console.log('----------------------------------------------------');
  console.log(' StayNight - Initial Data Seeding Script');
  console.log('----------------------------------------------------');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'staynight_db',
    port: Number(process.env.DB_PORT) || 3306
  });

  try {
    console.log('[1/2] Seeding `places` table with exam centers, colleges, stations, airports...');

    let insertedCount = 0;
    for (const place of seedPlaces) {
      // Check if place already exists in this city to prevent duplicate rows on re-seed
      const [existing] = await connection.query(
        'SELECT id FROM places WHERE name = ? AND city = ? LIMIT 1',
        [place.name, place.city]
      );

      if (existing.length === 0) {
        await connection.query(
          'INSERT INTO places (name, type, city, latitude, longitude) VALUES (?, ?, ?, ?, ?)',
          [place.name, place.type, place.city, place.latitude, place.longitude]
        );
        insertedCount++;
      }
    }

    const [totalRows] = await connection.query('SELECT COUNT(*) as count FROM places');
    console.log(`      Added ${insertedCount} new places. Total places in database: ${totalRows[0].count}`);

    console.log('[2/2] Verification sample of seeded places:');
    const [sample] = await connection.query('SELECT id, name, type, city, latitude, longitude FROM places LIMIT 5');
    console.table(sample);

    console.log('\nSeeding completed successfully!');
    console.log('----------------------------------------------------');
  } catch (error) {
    console.error('\nSeeding failed with error:');
    console.error(`  ${error.message}`);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

// Run directly from CLI
if (require.main === module) {
  runSeed();
}

module.exports = runSeed;
