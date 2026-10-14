const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { verifyToken, requireOwner, requireCustomer } = require('../middleware/auth');

// All booking operations require an authenticated user
router.use(verifyToken);

// 1. Initialize booking order (Customer only or any authenticated student)
router.post('/', requireCustomer, bookingController.createBookingOrder);

// 2. Verify Razorpay payment and confirm reservation
router.post('/verify-payment', requireCustomer, bookingController.verifyPayment);

// 3. Get customer's booking history
router.get('/my-bookings', requireCustomer, bookingController.getMyBookings);

// 4. Get owner's incoming reservations and revenue stats
router.get('/owner-reservations', requireOwner, bookingController.getOwnerReservations);

// 5. Get specific booking receipt / details
router.get('/:id', bookingController.getBookingById);

// 6. Cancel a booking
router.patch('/:id/cancel', bookingController.cancelBooking);

module.exports = router;
