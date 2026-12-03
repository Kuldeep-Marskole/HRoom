import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bookingService } from '../services/api';
import {
  MAX_STAY_DAYS,
  getTodayDateString,
  addDaysToDateString,
  calculateStayDays,
  doDateRangesOverlap
} from '../utils/dateUtils';
import {
  Calendar,
  IndianRupee,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  CreditCard,
  Sparkles,
  Smartphone,
  ArrowRight,
  Clock,
  BedDouble
} from 'lucide-react';

export default function BookingModal({ room, isOpen, onClose, onBookingConfirmed }) {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const todayStr = getTodayDateString();
  const getInitialCheckIn = () => {
    const tomorrow = addDaysToDateString(todayStr, 1);
    if (room?.occupied_until && room.occupied_until > tomorrow) {
      return room.occupied_until;
    }
    return tomorrow;
  };

  const [checkIn, setCheckIn] = useState(getInitialCheckIn);
  const [checkOut, setCheckOut] = useState(() => addDaysToDateString(getInitialCheckIn(), 2));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [bookingConfirmed, setBookingConfirmed] = useState(null);

  useEffect(() => {
    if (isOpen) {
      const initialIn = getInitialCheckIn();
      setCheckIn(initialIn);
      setCheckOut(addDaysToDateString(initialIn, 2));
      setError(null);
      setBookingConfirmed(null);
    }
  }, [isOpen, room?.id]);

  if (!isOpen) return null;

  // Nights calculation
  const rawNights = calculateStayDays(checkIn, checkOut);
  const isInvalidRange = rawNights < 1;
  const exceedsMaxStay = rawNights > MAX_STAY_DAYS;
  const nights = Math.max(1, Math.min(MAX_STAY_DAYS, rawNights || 1));
  const pricePerNight = parseFloat(room.price_per_night) || 0;
  const subtotal = pricePerNight * nights;
  const platformFee = 0; // Free for entrance exam candidates
  const totalAmount = subtotal + platformFee;

  const minCheckOutStr = addDaysToDateString(checkIn, 1);
  const maxCheckOutStr = addDaysToDateString(checkIn, MAX_STAY_DAYS);

  const upcomingBookings = Array.isArray(room.upcoming_bookings) ? room.upcoming_bookings : [];
  const conflictingBooking = !isInvalidRange
    ? upcomingBookings.find((b) =>
        doDateRangesOverlap(
          checkIn,
          checkOut,
          String(b.check_in).slice(0, 10),
          String(b.check_out).slice(0, 10)
        )
      )
    : null;

  // Handle Check-in date change
  const handleCheckInChange = (e) => {
    const newIn = e.target.value;
    if (!newIn) return;
    setCheckIn(newIn);
    setError(null);
    const diff = calculateStayDays(newIn, checkOut);
    if (diff < 1) {
      setCheckOut(addDaysToDateString(newIn, 1));
    } else if (diff > MAX_STAY_DAYS) {
      setCheckOut(addDaysToDateString(newIn, MAX_STAY_DAYS));
    }
  };

  // Handle Check-out date change
  const handleCheckOutChange = (e) => {
    const newOut = e.target.value;
    if (!newOut) return;
    setCheckOut(newOut);
    setError(null);
  };

  // Launch Checkout (Razorpay or Demo Instant Pay)
  const handleProceedToPayment = async (isDemoInstant = false) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/rooms/${room.id}` } } });
      return;
    }

    if (user.role === 'owner') {
      setError('Hostel owners cannot place customer bookings. Please use a student account to test booking.');
      return;
    }

    if (checkIn < todayStr) {
      setError('Check-in date cannot be in the past.');
      return;
    }

    if (isInvalidRange) {
      setError('Check-out date must be at least 1 day after check-in date.');
      return;
    }

    if (exceedsMaxStay) {
      setError(`Maximum stay duration is ${MAX_STAY_DAYS} days.`);
      return;
    }

    if (conflictingBooking) {
      setError(`This room is already booked from ${conflictingBooking.check_in} to ${conflictingBooking.check_out}. Please choose different dates.`);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Create pending booking order on backend
      const orderRes = await bookingService.createBooking({
        room_id: room.id,
        check_in: checkIn,
        check_out: checkOut
      });

      const booking = orderRes.booking;
      const razorpayOrder = orderRes.razorpayOrder;
      const keyId = orderRes.razorpayKeyId;

      // 2. Demo Instant Checkout (for evaluation/testing) or if Razorpay SDK isn't present
      if (isDemoInstant || razorpayOrder.isDemo || !window.Razorpay) {
        // Complete payment with simulated demo signature
        const verifyRes = await bookingService.verifyPayment({
          booking_id: booking.id,
          razorpay_order_id: razorpayOrder.id,
          razorpay_payment_id: `pay_demo_${Date.now()}`,
          razorpay_signature: `demo_sig_${Date.now()}`
        });

        setBookingConfirmed(verifyRes.booking);
        onBookingConfirmed?.(verifyRes.booking);
        setLoading(false);
        return;
      }

      // 3. Live Razorpay SDK checkout flow
      const options = {
        key: keyId,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || 'INR',
        name: 'StayNight Exam Stays',
        description: `Booking for ${room.title} (${nights} night${nights > 1 ? 's' : ''})`,
        image: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=128&q=80',
        order_id: razorpayOrder.id,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || ''
        },
        theme: {
          color: '#2563eb'
        },
        handler: async function (response) {
          try {
            setLoading(true);
            const verifyRes = await bookingService.verifyPayment({
              booking_id: booking.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            setBookingConfirmed(verifyRes.booking);
            onBookingConfirmed?.(verifyRes.booking);
          } catch (verifyErr) {
            setError(verifyErr.message || 'Payment verification failed.');
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (failResp) {
        setError(failResp.error?.description || 'Payment was cancelled or failed.');
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err.message || 'Could not initialize booking. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        zIndex: 1050,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        backdropFilter: 'blur(3px)'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '2rem',
          position: 'relative',
          borderRadius: '16px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: '#f1f5f9',
            border: 'none',
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#64748b'
          }}
        >
          <X size={18} />
        </button>

        {/* ================= SUCCESS CONFIRMATION STATE ================= */}
        {bookingConfirmed ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: '#ecfdf5',
                color: '#10b981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.25rem'
              }}
            >
              <CheckCircle2 size={38} />
            </div>

            <span className="badge badge-success" style={{ marginBottom: '0.5rem' }}>
              Confirmed &bull; Payment Verified
            </span>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              Booking Confirmed!
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Your exam stay reservation is locked in. The hostel host has received your details.
            </p>

            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '1.25rem',
                textAlign: 'left',
                marginBottom: '1.5rem',
                fontSize: '0.875rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ color: '#64748b' }}>Booking ID:</span>
                <span style={{ fontWeight: 700, color: '#2563eb' }}>#STAY-{bookingConfirmed.id}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ color: '#64748b' }}>Hostel:</span>
                <span style={{ fontWeight: 600 }}>{room.title}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ color: '#64748b' }}>Dates:</span>
                <span style={{ fontWeight: 600 }}>{bookingConfirmed.check_in} &rarr; {bookingConfirmed.check_out}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ color: '#64748b' }}>Total Paid:</span>
                <span style={{ fontWeight: 700, color: '#10b981' }}>₹{bookingConfirmed.total_amount}</span>
              </div>
              {bookingConfirmed.payment_id && (
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px dashed #e2e8f0' }}>
                  <span style={{ color: '#64748b' }}>Payment ID:</span>
                  <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#475569' }}>
                    {bookingConfirmed.payment_id}
                  </span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/my-bookings');
                }}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                Go to My Bookings <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ) : (
          /* ================= BOOKING FORM STATE ================= */
          <div>
            <div style={{ marginBottom: '1.5rem' }}>
              <span className="badge badge-primary" style={{ marginBottom: '0.35rem' }}>
                Instant Reservation
              </span>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                Book Exam Stay
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.85rem' }}>
                {room.title} &bull; {room.city}
              </p>
            </div>

            {error && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#991b1b',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {!isAuthenticated ? (
              <div
                style={{
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '10px',
                  padding: '1.5rem',
                  textAlign: 'center',
                  marginBottom: '1.5rem'
                }}
              >
                <p style={{ fontWeight: 600, color: '#1e40af', marginBottom: '0.5rem' }}>
                  Please sign in to reserve this room
                </p>
                <p style={{ fontSize: '0.8rem', color: '#3b82f6', marginBottom: '1rem' }}>
                  Sign in as a student to book verified entrance exam stays with zero deposit.
                </p>
                <Link
                  to="/login"
                  state={{ from: { pathname: `/rooms/${room.id}` } }}
                  className="btn btn-primary btn-sm"
                  style={{ display: 'inline-flex' }}
                >
                  Sign In to Continue &rarr;
                </Link>
              </div>
            ) : (
              <>
                {/* Date Selection Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.65rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                      <Calendar size={13} style={{ display: 'inline', marginRight: '4px' }} />
                      Check-in Date
                    </label>
                    <input
                      type="date"
                      value={checkIn}
                      min={todayStr}
                      onChange={handleCheckInChange}
                      style={{
                        width: '100%',
                        padding: '0.55rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                      <Calendar size={13} style={{ display: 'inline', marginRight: '4px' }} />
                      Check-out Date
                    </label>
                    <input
                      type="date"
                      value={checkOut}
                      min={minCheckOutStr}
                      max={maxCheckOutStr}
                      onChange={handleCheckOutChange}
                      style={{
                        width: '100%',
                        padding: '0.55rem',
                        borderRadius: '8px',
                        border: exceedsMaxStay || isInvalidRange ? '1px solid #ef4444' : '1px solid #cbd5e1',
                        fontSize: '0.85rem'
                      }}
                    />
                  </div>
                </div>

                {/* Stay Duration & Booked Dates Info */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: '#64748b', marginBottom: '1rem' }}>
                  <span>
                    <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                    Maximum stay: <strong>{MAX_STAY_DAYS} days</strong>
                  </span>
                  {!isInvalidRange && (
                    <span style={{ fontWeight: 700, color: exceedsMaxStay ? '#dc2626' : '#2563eb' }}>
                      {rawNights} day{rawNights > 1 ? 's' : ''} selected
                    </span>
                  )}
                </div>

                {(exceedsMaxStay || isInvalidRange || conflictingBooking) && (
                  <div
                    style={{
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      padding: '0.65rem 0.85rem',
                      marginBottom: '1rem',
                      fontSize: '0.78rem',
                      color: '#991b1b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <AlertCircle size={15} style={{ flexShrink: 0 }} />
                    <span>
                      {isInvalidRange
                        ? 'Check-out date must be at least 1 day after check-in date.'
                        : exceedsMaxStay
                        ? `Maximum stay duration allowed is ${MAX_STAY_DAYS} days.`
                        : `Unavailable: already booked from ${conflictingBooking.check_in} to ${conflictingBooking.check_out}.`}
                    </span>
                  </div>
                )}

                {upcomingBookings.length > 0 && (
                  <div
                    style={{
                      backgroundColor: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '8px',
                      padding: '0.65rem 0.85rem',
                      marginBottom: '1rem',
                      fontSize: '0.76rem',
                      color: '#92400e'
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: '0.25rem' }}>Already Reserved Dates:</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {upcomingBookings.slice(0, 5).map((b, i) => (
                        <span
                          key={i}
                          style={{
                            backgroundColor: '#fef3c7',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            fontWeight: 600
                          }}
                        >
                          {String(b.check_in).slice(0, 10)} &rarr; {String(b.check_out).slice(0, 10)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Exam Hub Tip */}
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    marginBottom: '1.25rem',
                    fontSize: '0.78rem',
                    color: '#166534',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Sparkles size={16} color="#16a34a" style={{ flexShrink: 0 }} />
                  <span>
                    <strong>Student Exam Tip:</strong> We recommend arriving the evening before exam day to ensure quiet sleep!
                  </span>
                </div>

                {/* Price Calculation Box */}
                <div
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '1rem',
                    marginBottom: '1.5rem',
                    fontSize: '0.85rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span style={{ color: '#64748b' }}>
                      ₹{pricePerNight} &times; {nights} night{nights > 1 ? 's' : ''}
                    </span>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>₹{subtotal}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span style={{ color: '#64748b' }}>Student Platform Fee:</span>
                    <span style={{ color: '#10b981', fontWeight: 700 }}>FREE (₹0)</span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '0.65rem',
                      marginTop: '0.4rem',
                      borderTop: '1px solid #e2e8f0',
                      fontSize: '1.05rem',
                      fontWeight: 800,
                      color: '#0f172a'
                    }}
                  >
                    <span>Total Payable:</span>
                    <span style={{ color: '#2563eb' }}>₹{totalAmount}</span>
                  </div>
                </div>

                {/* Payment Buttons */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {/* Razorpay Main CTA */}
                  <button
                    type="button"
                    disabled={loading || isInvalidRange || exceedsMaxStay || Boolean(conflictingBooking)}
                    onClick={() => handleProceedToPayment(false)}
                    className="btn btn-primary btn-lg"
                    style={{ width: '100%', gap: '0.5rem' }}
                  >
                    {loading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <>
                        <CreditCard size={18} />
                        Pay ₹{totalAmount} with Razorpay
                      </>
                    )}
                  </button>

                  {/* Instant Demo Test Mode */}
                  <button
                    type="button"
                    disabled={loading || isInvalidRange || exceedsMaxStay || Boolean(conflictingBooking)}
                    onClick={() => handleProceedToPayment(true)}
                    className="btn btn-outline btn-sm"
                    style={{ width: '100%', color: '#059669', borderColor: '#a7f3d0', backgroundColor: '#f0fdf4' }}
                  >
                    ⚡ Instant Test Booking (Demo Simulation Mode)
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1rem', fontSize: '0.72rem', color: '#94a3b8' }}>
                  <span>🔒 256-bit SSL Secure</span>
                  <span>&bull;</span>
                  <span>UPI, GPay, Paytm &amp; Cards</span>
                  <span>&bull;</span>
                  <span>Free Cancellation</span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
