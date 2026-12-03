const BookingModel = require('../models/bookingModel');
const RoomModel = require('../models/roomModel');
const { createRazorpayOrder, verifyPaymentSignature, keyId } = require('../config/razorpay');
const {
  MAX_STAY_DAYS,
  getTodayDateString,
  parseDateOnlyToUtcMs,
  calculateStayDays,
  summarizeBookings
} = require('../utils/dateUtils');

/**
 * Booking Controller
 * Manages reservation life cycle, date overlap checks, and Razorpay transactions
 */
const bookingController = {
  /**
   * Initialize a booking & create Razorpay order
   * POST /api/bookings
   */
  async createBookingOrder(req, res, next) {
    try {
      const customerId = req.user.id;
      const customerRole = req.user.role;
      const { room_id, check_in, check_out } = req.body;

      // 1. Validations
      if (!room_id || !check_in || !check_out) {
        return res.status(400).json({
          success: false,
          message: 'Room ID, check-in date, and check-out date are required.'
        });
      }

      const checkInMs = parseDateOnlyToUtcMs(check_in);
      const checkOutMs = parseDateOnlyToUtcMs(check_out);

      if (checkInMs === null || checkOutMs === null) {
        return res.status(400).json({
          success: false,
          message: 'Invalid check-in or check-out date format. Please use YYYY-MM-DD.'
        });
      }

      // Check dates logic (check-in cannot be in past, check-out > check-in)
      const todayStr = getTodayDateString();
      if (check_in < todayStr) {
        return res.status(400).json({
          success: false,
          message: 'Check-in date cannot be in the past.'
        });
      }

      const nights = calculateStayDays(check_in, check_out);

      if (nights <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Check-out date must be at least 1 day after check-in date.'
        });
      }

      if (nights > MAX_STAY_DAYS) {
        return res.status(400).json({
          success: false,
          message: `StayNight is tailored for short stays. Maximum reservation length is ${MAX_STAY_DAYS} days.`
        });
      }

      // 2. Room verification
      const room = await RoomModel.findById(room_id);
      if (!room) {
        return res.status(404).json({
          success: false,
          message: 'The requested room does not exist.'
        });
      }

      if (!room.is_available) {
        return res.status(400).json({
          success: false,
          message: 'This room is currently marked as unavailable by the host.'
        });
      }

      // Prevent owner from booking their own room
      if (room.owner_id === customerId) {
        return res.status(400).json({
          success: false,
          message: 'You cannot book your own room listing.'
        });
      }

      // Gender compatibility check if room has specific gender policy
      if (room.gender_allowed !== 'any' && req.user.gender) {
        if (room.gender_allowed !== req.user.gender) {
          return res.status(403).json({
            success: false,
            message: `This hostel room is strictly reserved for ${room.gender_allowed} students.`
          });
        }
      }

      // 3. Collision / Overlap check
      const availability = await BookingModel.checkAvailability(room_id, check_in, check_out);
      if (!availability.isAvailable) {
        return res.status(409).json({
          success: false,
          message: 'This room is already reserved for the selected dates. Please choose different dates.'
        });
      }

      // 4. Calculate total amount
      const pricePerNight = parseFloat(room.price_per_night);
      const totalAmount = pricePerNight * nights;

      // 5. Create initial pending booking in database
      const bookingId = await BookingModel.createBooking({
        room_id,
        customer_id: customerId,
        check_in,
        check_out,
        total_amount: totalAmount,
        status: 'pending'
      });

      // 6. Create Razorpay order
      const receiptId = `bk_${bookingId}_${Date.now().toString().slice(-4)}`;
      const razorpayOrder = await createRazorpayOrder({
        amount: totalAmount,
        currency: 'INR',
        receipt: receiptId,
        notes: {
          booking_id: bookingId,
          room_id: room.id,
          room_title: room.title,
          customer_id: customerId,
          nights
        }
      });

      return res.status(201).json({
        success: true,
        message: 'Booking initialized. Proceed to payment.',
        booking: {
          id: bookingId,
          room_id: room.id,
          room_title: room.title,
          room_city: room.city,
          check_in,
          check_out,
          nights,
          price_per_night: pricePerNight,
          total_amount: totalAmount,
          status: 'pending'
        },
        razorpayOrder,
        razorpayKeyId: keyId
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Verify Razorpay Payment Signature & Confirm Booking
   * POST /api/bookings/verify-payment
   */
  async verifyPayment(req, res, next) {
    try {
      const {
        booking_id,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      } = req.body;

      if (!booking_id || !razorpay_payment_id) {
        return res.status(400).json({
          success: false,
          message: 'Booking ID and payment ID are required for verification.'
        });
      }

      const booking = await BookingModel.findById(booking_id);
      if (!booking) {
        return res.status(404).json({
          success: false,
          message: 'Booking not found.'
        });
      }

      // Verify signature
      const isValid = verifyPaymentSignature({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      });

      if (!isValid) {
        return res.status(400).json({
          success: false,
          message: 'Payment verification failed: Invalid transaction signature.'
        });
      }

      // Mark booking as confirmed
      await BookingModel.updateStatus(booking_id, 'confirmed', razorpay_payment_id);

      const confirmedBooking = await BookingModel.findById(booking_id);

      return res.status(200).json({
        success: true,
        message: 'Payment verified and booking confirmed successfully!',
        booking: confirmedBooking
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get all bookings for current customer
   * GET /api/bookings/my-bookings
   */
  async getMyBookings(req, res, next) {
    try {
      const customerId = req.user.id;
      const bookings = await BookingModel.findByCustomerId(customerId);
      const upcoming_bookings = bookings.filter((b) => b.is_upcoming);
      const expired_bookings = bookings.filter((b) => b.is_expired);

      return res.status(200).json({
        success: true,
        current_date: getTodayDateString(),
        count: bookings.length,
        summary: summarizeBookings(bookings),
        upcoming_bookings,
        expired_bookings,
        bookings
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get all reservations for logged-in hostel owner
   * GET /api/bookings/owner-reservations
   */
  async getOwnerReservations(req, res, next) {
    try {
      const ownerId = req.user.id;
      const reservations = await BookingModel.findByOwnerId(ownerId);
      const stats = await BookingModel.getOwnerStats(ownerId);
      const upcoming_bookings = reservations.filter((b) => b.is_upcoming);
      const expired_bookings = reservations.filter((b) => b.is_expired);

      return res.status(200).json({
        success: true,
        current_date: getTodayDateString(),
        count: reservations.length,
        stats,
        summary: summarizeBookings(reservations),
        upcoming_bookings,
        expired_bookings,
        reservations
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get booking details / receipt by ID
   * GET /api/bookings/:id
   */
  async getBookingById(req, res, next) {
    try {
      const bookingId = Number(req.params.id);
      const userId = req.user.id;

      const booking = await BookingModel.findById(bookingId);
      if (!booking) {
        return res.status(404).json({
          success: false,
          message: 'Booking not found.'
        });
      }

      // Permission check: only customer who booked or room owner can view
      if (booking.customer_id !== userId && booking.owner_id !== userId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You do not have permission to view this reservation.'
        });
      }

      return res.status(200).json({
        success: true,
        booking
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Cancel booking
   * PATCH /api/bookings/:id/cancel
   */
  async cancelBooking(req, res, next) {
    try {
      const bookingId = Number(req.params.id);
      const userId = req.user.id;
      const userRole = req.user.role;

      const result = await BookingModel.cancelBooking(bookingId, userId, userRole);

      if (!result.success) {
        if (result.reason === 'not_found') {
          return res.status(404).json({ success: false, message: 'Booking not found.' });
        }
        if (result.reason === 'forbidden') {
          return res.status(403).json({ success: false, message: 'You do not have permission to cancel this booking.' });
        }
        if (result.reason === 'already_cancelled') {
          return res.status(400).json({ success: false, message: 'This booking is already cancelled.' });
        }
        if (result.reason === 'expired') {
          return res.status(400).json({ success: false, message: 'Expired bookings cannot be cancelled.' });
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Booking cancelled successfully.'
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = bookingController;
