import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bookingService } from '../services/api';
import { getTodayDateString, classifyBooking } from '../utils/dateUtils';
import {
  Calendar,
  IndianRupee,
  MapPin,
  Phone,
  MessageCircle,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Printer,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  ExternalLink,
  ShieldCheck,
  BedDouble,
  User
} from 'lucide-react';

export default function MyBookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [currentDate, setCurrentDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'upcoming', 'expired', 'cancelled'
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const fetchBookings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await bookingService.getMyBookings();
      setBookings(res.bookings || []);
      setCurrentDate(res.current_date || getTodayDateString());
    } catch (err) {
      setError(err.message || 'Failed to fetch bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking reservation?')) {
      return;
    }

    setCancellingId(bookingId);
    try {
      await bookingService.cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
      );
    } catch (err) {
      alert(`Could not cancel booking: ${err.message}`);
    } finally {
      setCancellingId(null);
    }
  };

  const todayStr = currentDate || getTodayDateString();
  const classifiedBookings = bookings.map((b) => ({
    ...b,
    _meta: classifyBooking(b, todayStr)
  }));

  const upcomingBookings = classifiedBookings.filter((b) => b._meta.isUpcoming);
  const expiredBookings = classifiedBookings.filter((b) => b._meta.isExpired);
  const cancelledBookings = classifiedBookings.filter((b) => b._meta.phase === 'cancelled');

  // Filtering
  const filteredBookings =
    activeTab === 'upcoming'
      ? upcomingBookings
      : activeTab === 'expired'
      ? expiredBookings
      : activeTab === 'cancelled'
      ? cancelledBookings
      : classifiedBookings;

  const upcomingCount = upcomingBookings.length;
  const expiredCount = expiredBookings.length;
  const cancelledCount = cancelledBookings.length;

  const renderBookingCard = (b) => {
    const cleanPhone = b.owner_phone ? b.owner_phone.replace(/\D/g, '') : '';
    const whatsappUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
      `Hello ${b.owner_name}, I have a StayNight booking (#STAY-${b.id}) at "${b.room_title}" for check-in on ${b.check_in}.`
    )}`;

    let statusBadge = (
      <span className="badge badge-success" style={{ display: 'inline-flex', gap: '0.25rem' }}>
        <CheckCircle2 size={12} /> Confirmed
      </span>
    );
    if (b.status === 'pending') {
      statusBadge = (
        <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>
          <Clock size={12} /> Pending Payment
        </span>
      );
    } else if (b.status === 'cancelled') {
      statusBadge = (
        <span className="badge" style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}>
          <XCircle size={12} /> Cancelled
        </span>
      );
    }

    let phaseBadge = null;
    if (b._meta.phase === 'active') {
      phaseBadge = (
        <span className="badge" style={{ backgroundColor: '#dbeafe', color: '#1d4ed8' }}>
          Active Stay
        </span>
      );
    } else if (b._meta.phase === 'checking_out_today') {
      phaseBadge = (
        <span className="badge" style={{ backgroundColor: '#e0f2fe', color: '#0369a1' }}>
          Checking Out Today
        </span>
      );
    } else if (b._meta.phase === 'upcoming') {
      phaseBadge = (
        <span className="badge" style={{ backgroundColor: '#eef2ff', color: '#4338ca' }}>
          Upcoming
        </span>
      );
    } else if (b._meta.phase === 'expired') {
      phaseBadge = (
        <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
          Expired
        </span>
      );
    }

    return (
      <div
        key={b.id}
        className="card"
        style={{
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          opacity: b._meta.isExpired || b.status === 'cancelled' ? 0.9 : 1
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          {/* Room Thumbnail Image */}
          <div
            style={{
              width: '100%',
              maxWidth: '240px',
              minHeight: '200px',
              position: 'relative',
              backgroundColor: '#e2e8f0',
              flexShrink: 0
            }}
          >
            <img
              src={b.room_image || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'}
              alt={b.room_title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <div style={{ position: 'absolute', top: '12px', left: '12px', display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
              {statusBadge}
              {phaseBadge}
            </div>
          </div>

          {/* Booking Details */}
          <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#2563eb' }}>
                    BOOKING #STAY-{b.id}
                  </span>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', marginTop: '0.15rem' }}>
                    <Link to={`/rooms/${b.room_id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      {b.room_title}
                    </Link>
                  </h3>
                  <p style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.85rem' }}>
                    <MapPin size={14} color="#2563eb" /> {b.room_address}, {b.room_city}
                  </p>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                    ₹{b.total_amount}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    for {b.total_nights || 1} night{b.total_nights > 1 ? 's' : ''} ({b.status === 'confirmed' ? 'Paid' : b.status})
                  </span>
                </div>
              </div>

              {/* Date Range Chips */}
              <div
                style={{
                  display: 'flex',
                  gap: '1rem',
                  backgroundColor: '#f8fafc',
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  margin: '1rem 0',
                  flexWrap: 'wrap'
                }}
              >
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                    Check-In
                  </span>
                  <p style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', margin: 0 }}>
                    {b.check_in}
                  </p>
                </div>
                <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: '1rem' }}>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                    Check-Out
                  </span>
                  <p style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', margin: 0 }}>
                    {b.check_out}
                  </p>
                </div>
                {b.payment_id && (
                  <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: '1rem' }}>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                      Razorpay Transaction
                    </span>
                    <p style={{ fontFamily: 'monospace', color: '#475569', fontSize: '0.8rem', margin: 0 }}>
                      {b.payment_id}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Host Contact & Action Toolbar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid #f1f5f9'
              }}
            >
              {/* Host Contact Info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                  Host: <strong>{b.owner_name}</strong>
                </span>
                {cleanPhone && (
                  <>
                    <a
                      href={`tel:${cleanPhone}`}
                      className="btn btn-outline btn-sm"
                      style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', gap: '0.3rem' }}
                    >
                      <Phone size={13} /> Call
                    </a>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', gap: '0.3rem', color: '#16a34a', borderColor: '#bbf7d0' }}
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  </>
                )}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(b)}
                  className="btn btn-outline btn-sm"
                  style={{ display: 'inline-flex', gap: '0.35rem' }}
                >
                  <Printer size={14} /> Receipt
                </button>

                {b.status === 'confirmed' && !b._meta.isExpired && (
                  <button
                    type="button"
                    disabled={cancellingId === b.id}
                    onClick={() => handleCancelBooking(b.id)}
                    className="btn btn-outline btn-sm"
                    style={{ color: '#ef4444', borderColor: '#fecaca' }}
                  >
                    {cancellingId === b.id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      'Cancel Stay'
                    )}
                  </button>
                )}

                <Link
                  to={`/rooms/${b.room_id}`}
                  className="btn btn-primary btn-sm"
                  style={{ display: 'inline-flex', gap: '0.25rem' }}
                >
                  View Room <ChevronRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '80vh', padding: '2.5rem 0 5rem' }}>
      <div className="container">
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '2rem',
            flexWrap: 'wrap',
            gap: '1rem'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <span className="badge badge-primary">Student Portal</span>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Current date: <strong>{todayStr}</strong>
              </span>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
              My Room Bookings
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
              Manage your upcoming and expired entrance exam stays, view receipts, and connect with hostel hosts
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/profile" className="btn btn-outline btn-sm">
              <User size={15} /> Edit Profile
            </Link>
            <button
              onClick={fetchBookings}
              className="btn btn-outline btn-sm"
              disabled={loading}
              style={{ display: 'inline-flex', gap: '0.35rem' }}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <Link to="/rooms" className="btn btn-primary btn-sm">
              <Search size={15} /> Find More Rooms
            </Link>
          </div>
        </div>

        {/* Tab Filters */}
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            borderBottom: '1px solid #e2e8f0',
            marginBottom: '2rem',
            overflowX: 'auto',
            paddingBottom: '0.25rem'
          }}
        >
          {[
            { id: 'all', label: 'All Bookings', count: bookings.length },
            { id: 'upcoming', label: 'Upcoming Bookings', count: upcomingCount },
            { id: 'expired', label: 'Expired Bookings', count: expiredCount },
            { id: 'cancelled', label: 'Cancelled', count: cancelledCount }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '0.6rem 1rem',
                border: 'none',
                background: 'none',
                borderBottom: activeTab === tab.id ? '2px solid #2563eb' : '2px solid transparent',
                color: activeTab === tab.id ? '#2563eb' : '#64748b',
                fontWeight: activeTab === tab.id ? 700 : 500,
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                whiteSpace: 'nowrap'
              }}
            >
              <span>{tab.label}</span>
              <span
                style={{
                  backgroundColor: activeTab === tab.id ? '#eff6ff' : '#f1f5f9',
                  color: activeTab === tab.id ? '#2563eb' : '#64748b',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: '12px'
                }}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Loading & Error States */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '5rem 0', color: '#64748b' }}>
            <Loader2 size={36} className="animate-spin" style={{ margin: '0 auto 1rem', color: '#2563eb' }} />
            <p style={{ fontWeight: 600 }}>Loading your reservations...</p>
          </div>
        ) : error ? (
          <div className="utility-card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '500px', margin: '0 auto' }}>
            <AlertCircle size={40} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem' }}>Failed to Load Bookings</h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{error}</p>
            <button onClick={fetchBookings} className="btn btn-primary">Try Again</button>
          </div>
        ) : filteredBookings.length === 0 ? (
          /* Empty State */
          <div
            className="utility-card"
            style={{
              padding: '4rem 1.5rem',
              textAlign: 'center',
              maxWidth: '520px',
              margin: '0 auto',
              backgroundColor: '#ffffff'
            }}
          >
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.25rem'
              }}
            >
              <BedDouble size={30} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              No Bookings Found
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              {activeTab === 'all'
                ? "You haven't reserved any hostel rooms yet. Browse verified rooms close to your entrance exam center!"
                : `You don't have any ${activeTab} bookings right now.`}
            </p>
            <Link to="/rooms" className="btn btn-primary" style={{ display: 'inline-flex' }}>
              Browse Available Rooms &rarr;
            </Link>
          </div>
        ) : activeTab === 'all' ? (
          /* Grouped Sections: Upcoming & Expired (+ Cancelled) */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Calendar size={19} color="#2563eb" /> Upcoming Bookings
                  <span className="badge badge-primary">{upcomingCount}</span>
                </h2>
              </div>
              {upcomingBookings.length === 0 ? (
                <div className="card" style={{ padding: '1.5rem', color: '#64748b', fontSize: '0.9rem' }}>
                  No upcoming bookings scheduled from {todayStr}.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {upcomingBookings.map(renderBookingCard)}
                </div>
              )}
            </section>

            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={19} color="#64748b" /> Expired Bookings
                  <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>{expiredCount}</span>
                </h2>
              </div>
              {expiredBookings.length === 0 ? (
                <div className="card" style={{ padding: '1.5rem', color: '#64748b', fontSize: '0.9rem' }}>
                  No expired bookings yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {expiredBookings.map(renderBookingCard)}
                </div>
              )}
            </section>

            {cancelledBookings.length > 0 && (
              <section>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <XCircle size={19} color="#ef4444" /> Cancelled Bookings
                    <span className="badge" style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}>{cancelledCount}</span>
                  </h2>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {cancelledBookings.map(renderBookingCard)}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* Filtered Single Tab List */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {filteredBookings.map(renderBookingCard)}
          </div>
        )}

        {/* Printable Receipt Modal */}
        {selectedReceipt && (
          <div
            onClick={() => setSelectedReceipt(null)}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.75)',
              zIndex: 1100,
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
                maxWidth: '480px',
                padding: '2rem',
                backgroundColor: 'white',
                borderRadius: '16px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                    StayNight Booking Receipt
                  </h3>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Official Entrance Exam Stay Voucher
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-outline btn-sm"
                  style={{ display: 'inline-flex', gap: '0.3rem' }}
                >
                  <Printer size={14} /> Print
                </button>
              </div>

              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#64748b' }}>Receipt #:</span>
                  <span style={{ fontWeight: 700, color: '#2563eb' }}>SN-RCPT-{selectedReceipt.id}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#64748b' }}>Guest Name:</span>
                  <span style={{ fontWeight: 600 }}>{user?.name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#64748b' }}>Hostel Stay:</span>
                  <span style={{ fontWeight: 600 }}>{selectedReceipt.room_title}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#64748b' }}>Location:</span>
                  <span>{selectedReceipt.room_city}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#64748b' }}>Check-in &rarr; Check-out:</span>
                  <span style={{ fontWeight: 700 }}>{selectedReceipt.check_in} to {selectedReceipt.check_out}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#64748b' }}>Host Contact:</span>
                  <span>{selectedReceipt.owner_name} ({selectedReceipt.owner_phone})</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.65rem', borderTop: '1px dashed #cbd5e1', fontWeight: 800, fontSize: '1rem' }}>
                  <span>Total Paid (INR):</span>
                  <span style={{ color: '#10b981' }}>₹{selectedReceipt.total_amount}</span>
                </div>
                {selectedReceipt.payment_id && (
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.5rem' }}>
                    Payment ID: {selectedReceipt.payment_id} &bull; Verified via Razorpay
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  className="btn btn-outline"
                  style={{ width: '100%' }}
                >
                  Close Receipt
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
