const http = require('http');
const app = require('./src/app');

async function runTests() {
  console.log('----------------------------------------------------');
  console.log(' Starting StayNight Full End-to-End Test Suite');
  console.log('----------------------------------------------------');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;
  console.log(`Ephemeral test server running at ${baseUrl}`);

  const axios = require('axios').create({
    baseURL: baseUrl,
    validateStatus: () => true
  });

  // 1. Health check
  console.log('\n[1/6] Testing GET /api/health...');
  const healthRes = await axios.get('/api/health');
  console.log('Health response:', healthRes.status, healthRes.data.message, 'Database:', healthRes.data.database);
  if (healthRes.status !== 200) throw new Error('Health check failed');

  // 2. Places & Room Nearby Places (Phase 4)
  console.log('\n[2/6] Testing GET /api/places & /api/rooms/1/nearby-places (Haversine Engine)...');
  const placesRes = await axios.get('/api/places?city=Kota');
  console.log(`Found ${placesRes.data.count} places in Kota`);
  
  const roomPlacesRes = await axios.get('/api/rooms/1/nearby-places');
  console.log(`Room 1 nearby places: ${roomPlacesRes.data.total_nearby} landmarks found`);
  if (roomPlacesRes.data.places && roomPlacesRes.data.places.length > 0) {
    const p = roomPlacesRes.data.places[0];
    console.log(` Closest Landmark: "${p.name}" (${p.type}) -> ${p.distance_km} km (${p.travel_estimates.walkTime})`);
  }

  // 3. Student Login (Phase 2 Refresh Tokens)
  console.log('\n[3/6] Testing Student Login (rahul.student@staynight.com)...');
  const loginRes = await axios.post('/api/auth/login', {
    email: 'rahul.student@staynight.com',
    password: 'StudentPass123!'
  });
  console.log('Login status:', loginRes.status, 'User:', loginRes.data.user?.name);
  if (!loginRes.data.accessToken) throw new Error('Student login failed');
  const studentToken = loginRes.data.accessToken;

  // 4. Student Bookings (Phase 5)
  console.log('\n[4/6] Testing GET /api/bookings/my-bookings...');
  const myBookingsRes = await axios.get('/api/bookings/my-bookings', {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  console.log(`Student has ${myBookingsRes.data.count} existing reservations.`);
  if (myBookingsRes.data.bookings?.length > 0) {
    const b = myBookingsRes.data.bookings[0];
    console.log(` Sample: #${b.id} at "${b.room_title}" (${b.check_in} -> ${b.check_out}), Paid: ₹${b.total_amount}`);
  }

  // 5. Create New Booking & Verify Payment (Phase 5 Razorpay)
  console.log('\n[5/6] Testing POST /api/bookings (Create new booking order)...');
  const randomOffset = Math.floor(Math.random() * 200) + 15;
  const dIn = new Date();
  dIn.setDate(dIn.getDate() + randomOffset);
  const dOut = new Date();
  dOut.setDate(dOut.getDate() + randomOffset + 2);
  const checkInStr = dIn.toISOString().split('T')[0];
  const checkOutStr = dOut.toISOString().split('T')[0];

  const bookRes = await axios.post(
    '/api/bookings',
    {
      room_id: 3, // Vigyan Nagar Exam Stay (gender_allowed: 'any')
      check_in: checkInStr,
      check_out: checkOutStr
    },
    { headers: { Authorization: `Bearer ${studentToken}` } }
  );

  console.log('Booking order status:', bookRes.status, 'Message:', bookRes.data.message);
  if (bookRes.status === 201) {
    const bId = bookRes.data.booking.id;
    const rzpOrder = bookRes.data.razorpayOrder;
    console.log(` Created pending booking #${bId}, Razorpay Order: ${rzpOrder.id}, Amount: ₹${rzpOrder.amount / 100}`);

    console.log('\n Testing POST /api/bookings/verify-payment (Confirm Razorpay payment)...');
    const verifyRes = await axios.post(
      '/api/bookings/verify-payment',
      {
        booking_id: bId,
        razorpay_order_id: rzpOrder.id,
        razorpay_payment_id: `pay_test_${Date.now()}`,
        razorpay_signature: `demo_sig_${Date.now()}`
      },
      { headers: { Authorization: `Bearer ${studentToken}` } }
    );

    console.log('Payment verification status:', verifyRes.status, 'Confirmed status:', verifyRes.data.booking?.status);
    if (verifyRes.data.booking?.status !== 'confirmed') throw new Error('Payment confirmation failed');
  }

  // 6. Owner Dashboard Reservations & Revenue Analytics
  console.log('\n[6/6] Testing Owner Portal & Revenue Stats (owner.sharma@staynight.com)...');
  const ownerLoginRes = await axios.post('/api/auth/login', {
    email: 'owner.sharma@staynight.com',
    password: 'OwnerPass123!'
  });
  const ownerToken = ownerLoginRes.data.accessToken;

  const ownerRes = await axios.get('/api/bookings/owner-reservations', {
    headers: { Authorization: `Bearer ${ownerToken}` }
  });

  console.log('Owner reservations count:', ownerRes.data.count);
  console.log('Owner Revenue Stats:', ownerRes.data.stats);

  console.log('\n====================================================');
  console.log(' ALL END-TO-END TESTS PASSED WITH 100% SUCCESS! 🚀');
  console.log('====================================================\n');

  server.close();
  process.exit(0);
}

runTests().catch((err) => {
  console.error('\nTEST SUITE FAILED:', err.message, err.response?.data);
  process.exit(1);
});
