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

/**
 * Seed dataset: Demo Hostel Owners and Students for testing
 */
const bcrypt = require('bcryptjs');

const seedUsers = [
  {
    name: 'Ramesh Sharma',
    email: 'owner.sharma@staynight.com',
    password: 'OwnerPass123!',
    phone: '9876543210',
    gender: 'male',
    role: 'owner'
  },
  {
    name: 'Sunita Gupta',
    email: 'owner.gupta@staynight.com',
    password: 'OwnerPass123!',
    phone: '9876543211',
    gender: 'female',
    role: 'owner'
  },
  {
    name: 'Anand Patel',
    email: 'owner.patel@staynight.com',
    password: 'OwnerPass123!',
    phone: '9876543212',
    gender: 'male',
    role: 'owner'
  },
  {
    name: 'Rahul Verma',
    email: 'rahul.student@staynight.com',
    password: 'StudentPass123!',
    phone: '9123456780',
    gender: 'male',
    role: 'customer'
  },
  {
    name: 'Priya Sen',
    email: 'priya.student@staynight.com',
    password: 'StudentPass123!',
    phone: '9123456781',
    gender: 'female',
    role: 'customer'
  }
];

/**
 * Seed dataset: Realistic demo rooms across Indian student & exam hubs
 */
const seedRooms = [
  {
    owner_email: 'owner.sharma@staynight.com',
    title: 'Allen Sankalp Boys Hostel - AC Study Room',
    description: 'Specially designed for JEE and NEET aspirants with quiet study desk, ergonomic chair, high-speed Wi-Fi, and 24/7 power backup. Only 500m from Allen Sankalp campus.',
    price_per_night: 450,
    address: 'Plot 42, Indraprastha Industrial Area, Road No. 1',
    city: 'Kota',
    latitude: 25.138800,
    longitude: 75.842300,
    gender_allowed: 'male',
    amenities: ['High-Speed Wi-Fi', 'Study Desk & Chair', '24/7 Power Backup', 'Air Conditioning (AC)', 'RO Drinking Water'],
    images: [
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.gupta@staynight.com',
    title: 'Sarvottam Girls Residency - Near Landmark City',
    description: 'Safe, gated hostel with biometric entry, RO drinking water, and clean attached bathroom. Walking distance to major coaching institutes in Kunadi.',
    price_per_night: 600,
    address: 'B-12, Landmark City, Kunadi',
    city: 'Kota',
    latitude: 25.195000,
    longitude: 75.820000,
    gender_allowed: 'female',
    amenities: ['CCTV & Security', 'RO Drinking Water', 'Attached Bathroom', 'High-Speed Wi-Fi', 'Hot Water Geyser'],
    images: [
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.sharma@staynight.com',
    title: 'Vigyan Nagar Exam Stay (5 Min to iON Digital)',
    description: 'Affordable single/twin bed room equipped with charging ports, hot water geyser, and quiet night hours so entrance exam students can sleep peacefully.',
    price_per_night: 350,
    address: 'Sector B, Vigyan Nagar',
    city: 'Kota',
    latitude: 25.143200,
    longitude: 75.849600,
    gender_allowed: 'any',
    amenities: ['Hot Water Geyser', 'High-Speed Wi-Fi', 'Study Desk & Chair', '24/7 Power Backup'],
    images: [
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1540518614846-7ede433c4ef3?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.patel@staynight.com',
    title: 'North Campus DU Student Dorm & Private Room',
    description: 'Centrally located near Vishwavidyalaya Metro Station and Delhi University North Campus colleges. High-speed fiber internet and complimentary morning tea.',
    price_per_night: 550,
    address: 'House 88, Old Gupta Colony, Vijay Nagar',
    city: 'New Delhi',
    latitude: 28.692000,
    longitude: 77.208000,
    gender_allowed: 'any',
    amenities: ['High-Speed Wi-Fi', 'RO Drinking Water', 'Study Desk & Chair', 'Wardrobe / Locker'],
    images: [
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.sharma@staynight.com',
    title: 'Hauz Khas IIT Hostel Annex - Quiet Study Stay',
    description: 'Ideal for GATE and research candidates visiting IIT Delhi. 10 minutes walking from Hauz Khas Metro. Clean linen, AC, and reading lamp included.',
    price_per_night: 750,
    address: 'Jia Sarai, Near IIT Gate 1',
    city: 'New Delhi',
    latitude: 28.546000,
    longitude: 77.194000,
    gender_allowed: 'male',
    amenities: ['High-Speed Wi-Fi', 'Study Desk & Chair', '24/7 Power Backup', 'Air Conditioning (AC)', 'RO Drinking Water'],
    images: [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.gupta@staynight.com',
    title: 'Rohini Sector 16 Girls PG & Short-Stay',
    description: 'Gated society room with dedicated warden, pure vegetarian mess facility option, and very close to major CBSE / Entrance exam centers.',
    price_per_night: 500,
    address: 'Pocket 3, Sector 16, Rohini',
    city: 'New Delhi',
    latitude: 28.729000,
    longitude: 77.125000,
    gender_allowed: 'female',
    amenities: ['CCTV & Security', 'RO Drinking Water', 'Attached Bathroom', 'High-Speed Wi-Fi', 'Hot Water Geyser'],
    images: [
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.patel@staynight.com',
    title: 'Whitefield iON Exam Stay - AC Room with Wi-Fi',
    description: 'Strategically located 1.2km from iON Digital Zone Whitefield. Avoid Bengaluru morning traffic and walk comfortably to your exam center on exam day.',
    price_per_night: 650,
    address: 'EPIP Zone, Near ITPL Main Road, Whitefield',
    city: 'Bengaluru',
    latitude: 12.982000,
    longitude: 77.725000,
    gender_allowed: 'any',
    amenities: ['Air Conditioning (AC)', 'High-Speed Wi-Fi', '24/7 Power Backup', 'Study Desk & Chair', 'Attached Bathroom'],
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.patel@staynight.com',
    title: 'IISc Gate Residency - Malleswaram Budget Room',
    description: 'Convenient and peaceful stay for students visiting IISc Bangalore or appearing for entrance tests near Yeshwanthpur/Malleswaram.',
    price_per_night: 700,
    address: '15th Cross, Malleswaram West',
    city: 'Bengaluru',
    latitude: 13.018000,
    longitude: 77.568000,
    gender_allowed: 'any',
    amenities: ['High-Speed Wi-Fi', 'Study Desk & Chair', 'RO Drinking Water', 'Hot Water Geyser', 'Two-Wheeler Parking'],
    images: [
      'https://images.unsplash.com/photo-1540518614846-7ede433c4ef3?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.sharma@staynight.com',
    title: 'Powai Lake View Room near IIT Bombay',
    description: 'Well-maintained studio-style room just 5 minutes from IIT Bombay Main Gate. Ideal for visiting scholars, GATE aspirants, and parents.',
    price_per_night: 800,
    address: 'Opposite IIT Main Gate, Powai',
    city: 'Mumbai',
    latitude: 19.129000,
    longitude: 72.915000,
    gender_allowed: 'any',
    amenities: ['Air Conditioning (AC)', 'High-Speed Wi-Fi', 'Attached Bathroom', '24/7 Power Backup', 'Wardrobe / Locker'],
    images: [
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.gupta@staynight.com',
    title: 'Shivajinagar Student Hostel - Near COEP & Station',
    description: 'Clean budget dormitory and twin rooms situated in Pune educational hub, close to COEP Tech University and Pune Junction.',
    price_per_night: 450,
    address: 'JM Road, Shivajinagar',
    city: 'Pune',
    latitude: 18.528000,
    longitude: 73.848000,
    gender_allowed: 'any',
    amenities: ['High-Speed Wi-Fi', 'RO Drinking Water', 'Study Desk & Chair', 'Laundry Facility'],
    images: [
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'
    ]
  },
  {
    owner_email: 'owner.sharma@staynight.com',
    title: 'Malviya Nagar MNIT Jaipur Student Stay',
    description: 'Peaceful residential neighborhood room, 500m from MNIT Jaipur campus. Complete with study table, cooler, and fast Wi-Fi.',
    price_per_night: 400,
    address: 'Sector 3, Malviya Nagar',
    city: 'Jaipur',
    latitude: 26.862000,
    longitude: 75.815000,
    gender_allowed: 'any',
    amenities: ['Study Desk & Chair', 'High-Speed Wi-Fi', 'RO Drinking Water', '24/7 Power Backup'],
    images: [
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80'
    ]
  }
];

async function runSeed() {
  console.log('----------------------------------------------------');
  console.log(' StayNight - Initial Data Seeding Script (Phase 3)');
  console.log('----------------------------------------------------');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'staynight_db',
    port: Number(process.env.DB_PORT) || 3306
  });

  try {
    // 1. Seed Places
    console.log('[1/3] Seeding `places` table with exam centers, colleges, stations, airports...');
    let insertedPlaces = 0;
    for (const place of seedPlaces) {
      const [existing] = await connection.query(
        'SELECT id FROM places WHERE name = ? AND city = ? LIMIT 1',
        [place.name, place.city]
      );

      if (existing.length === 0) {
        await connection.query(
          'INSERT INTO places (name, type, city, latitude, longitude) VALUES (?, ?, ?, ?, ?)',
          [place.name, place.type, place.city, place.latitude, place.longitude]
        );
        insertedPlaces++;
      }
    }
    const [totalPlaces] = await connection.query('SELECT COUNT(*) as count FROM places');
    console.log(`      Added ${insertedPlaces} new places. Total places in database: ${totalPlaces[0].count}`);

    // 2. Seed Users
    console.log('[2/3] Seeding `users` table with demo owners and students...');
    const userMap = {}; // email -> id
    for (const u of seedUsers) {
      const [existing] = await connection.query(
        'SELECT id, email FROM users WHERE email = ? LIMIT 1',
        [u.email]
      );

      if (existing.length === 0) {
        const hash = await bcrypt.hash(u.password, 10);
        const [res] = await connection.query(
          'INSERT INTO users (name, email, password_hash, phone, gender, role) VALUES (?, ?, ?, ?, ?, ?)',
          [u.name, u.email, hash, u.phone, u.gender, u.role]
        );
        userMap[u.email] = res.insertId;
        console.log(`      Created ${u.role}: ${u.name} (${u.email})`);
      } else {
        userMap[u.email] = existing[0].id;
      }
    }

    // 3. Seed Rooms & Room Images
    console.log('[3/3] Seeding `rooms` and `room_images` with diverse demo listings...');
    let insertedRooms = 0;
    for (const room of seedRooms) {
      const ownerId = userMap[room.owner_email];
      if (!ownerId) continue;

      const [existing] = await connection.query(
        'SELECT id FROM rooms WHERE title = ? AND city = ? LIMIT 1',
        [room.title, room.city]
      );

      if (existing.length === 0) {
        const [res] = await connection.query(
          `INSERT INTO rooms 
            (owner_id, title, description, price_per_night, address, city, latitude, longitude, is_available, gender_allowed, amenities)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?)`,
          [
            ownerId,
            room.title,
            room.description,
            room.price_per_night,
            room.address,
            room.city,
            room.latitude,
            room.longitude,
            room.gender_allowed,
            JSON.stringify(room.amenities || [])
          ]
        );
        const roomId = res.insertId;

        // Insert images
        if (room.images && room.images.length > 0) {
          const imgValues = room.images.map((url) => [roomId, url]);
          await connection.query(
            'INSERT INTO room_images (room_id, image_url) VALUES ?',
            [imgValues]
          );
        }
        insertedRooms++;
      }
    }
    const [totalRooms] = await connection.query('SELECT COUNT(*) as count FROM rooms');
    console.log(`      Added ${insertedRooms} new rooms. Total rooms in database: ${totalRooms[0].count}`);

    // 4. Seed Sample Bookings (Phase 5)
    console.log('[4/4] Seeding `bookings` table with demo reservations for students & hosts...');
    const rahulId = userMap['rahul.student@staynight.com'];
    const priyaId = userMap['priya.student@staynight.com'];

    const [allRooms] = await connection.query('SELECT id, title, price_per_night, city FROM rooms');
    const allenRoom = allRooms.find((r) => r.title.includes('Allen Sankalp')) || allRooms[0];
    const sarvottamRoom = allRooms.find((r) => r.title.includes('Sarvottam Girls')) || allRooms[1];

    if (rahulId && allenRoom) {
      const [existingBooking] = await connection.query(
        'SELECT id FROM bookings WHERE customer_id = ? AND room_id = ? LIMIT 1',
        [rahulId, allenRoom.id]
      );

      if (existingBooking.length === 0) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dayAfter = new Date();
        dayAfter.setDate(dayAfter.getDate() + 3);

        const checkIn = tomorrow.toISOString().split('T')[0];
        const checkOut = dayAfter.toISOString().split('T')[0];
        const totalAmount = parseFloat(allenRoom.price_per_night) * 2;

        await connection.query(
          `INSERT INTO bookings 
            (room_id, customer_id, check_in, check_out, total_amount, status, payment_id)
           VALUES (?, ?, ?, ?, ?, 'confirmed', 'pay_demo_rzp_990184')`,
          [allenRoom.id, rahulId, checkIn, checkOut, totalAmount]
        );
        console.log(`      Created confirmed booking for Rahul at "${allenRoom.title}"`);
      }
    }

    if (priyaId && sarvottamRoom) {
      const [existingBooking] = await connection.query(
        'SELECT id FROM bookings WHERE customer_id = ? AND room_id = ? LIMIT 1',
        [priyaId, sarvottamRoom.id]
      );

      if (existingBooking.length === 0) {
        const checkInDate = new Date();
        checkInDate.setDate(checkInDate.getDate() + 4);
        const checkOutDate = new Date();
        checkOutDate.setDate(checkOutDate.getDate() + 6);

        const checkIn = checkInDate.toISOString().split('T')[0];
        const checkOut = checkOutDate.toISOString().split('T')[0];
        const totalAmount = parseFloat(sarvottamRoom.price_per_night) * 2;

        await connection.query(
          `INSERT INTO bookings 
            (room_id, customer_id, check_in, check_out, total_amount, status, payment_id)
           VALUES (?, ?, ?, ?, ?, 'confirmed', 'pay_demo_rzp_774321')`,
          [sarvottamRoom.id, priyaId, checkIn, checkOut, totalAmount]
        );
        console.log(`      Created confirmed booking for Priya at "${sarvottamRoom.title}"`);
      }
    }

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
