import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roomService, bookingService } from '../services/api';
import { 
  PlusCircle, 
  BedDouble, 
  CheckCircle2, 
  XCircle, 
  Trash2, 
  ExternalLink, 
  MapPin, 
  IndianRupee, 
  Users, 
  Loader2, 
  AlertCircle,
  RefreshCw,
  CalendarCheck,
  Phone,
  MessageCircle,
  Clock,
  TrendingUp,
  Receipt
} from 'lucide-react';

export default function OwnerDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('listings'); // 'listings' | 'reservations'

  // Listings state
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);

  // Reservations state
  const [reservations, setReservations] = useState([]);
  const [ownerStats, setOwnerStats] = useState(null);
  const [loadingReservations, setLoadingReservations] = useState(false);

  const fetchRooms = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await roomService.getMyRooms();
      setRooms(res.rooms || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch rooms.');
    } finally {
      setLoading(false);
    }
  };

  const fetchReservations = async () => {
    setLoadingReservations(true);
    try {
      const res = await bookingService.getOwnerReservations();
      setReservations(res.reservations || []);
      setOwnerStats(res.stats || null);
    } catch (err) {
      console.warn('Could not fetch reservations:', err.message);
    } finally {
      setLoadingReservations(false);
    }
  };

  useEffect(() => {
    fetchRooms();
    fetchReservations();
  }, []);

  const handleToggleAvailability = async (room) => {
    setActionLoading(room.id);
    try {
      await roomService.updateRoom(room.id, {
        is_available: !room.is_available
      });
      setRooms((prev) =>
        prev.map((r) =>
          r.id === room.id ? { ...r, is_available: !r.is_available } : r
        )
      );
    } catch (err) {
      alert(`Could not update availability: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteRoom = async (roomId) => {
    if (!window.confirm('Are you sure you want to delete this room listing? This action cannot be undone.')) {
      return;
    }

    setActionLoading(roomId);
    try {
      await roomService.deleteRoom(roomId);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
    } catch (err) {
      alert(`Could not delete room: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Metric computations
  const totalRooms = rooms.length;
  const availableRooms = rooms.filter((r) => r.is_available).length;
  const totalEarnings = ownerStats?.total_earnings ? parseFloat(ownerStats.total_earnings) : 0;
  const confirmedReservationsCount = ownerStats?.confirmed_bookings ? parseInt(ownerStats.confirmed_bookings, 10) : reservations.filter(r => r.status === 'confirmed').length;

  return (
    <div className="container" style={{ padding: '2.5rem 1rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <span className="badge badge-accent">Hostel Owner Portal</span>
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Welcome back, {user?.name || 'Owner'}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Manage room listings, track student exam reservations, and monitor revenue
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button 
            onClick={() => { fetchRooms(); fetchReservations(); }} 
            className="btn btn-outline btn-sm" 
            disabled={loading || loadingReservations}
          >
            <RefreshCw size={15} className={loading || loadingReservations ? 'animate-spin' : ''} />
            Refresh
          </button>
          <Link to="/owner/add-room" className="btn btn-primary">
            <PlusCircle size={18} />
            List New Room
          </Link>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-4" style={{ marginBottom: '2.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Total Listings</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem', color: '#0f172a' }}>{totalRooms}</h2>
            </div>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
              <BedDouble size={22} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Available Tonight</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#10b981', marginTop: '0.25rem' }}>{availableRooms}</h2>
            </div>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
              <CheckCircle2 size={22} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Confirmed Bookings</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#6366f1', marginTop: '0.25rem' }}>
                {confirmedReservationsCount}
              </h2>
            </div>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1' }}>
              <CalendarCheck size={22} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Total Revenue Earned</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#059669', marginTop: '0.25rem' }}>
                ₹{totalEarnings}
              </h2>
            </div>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669' }}>
              <TrendingUp size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '2rem' }}>
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          style={{
            padding: '0.75rem 1.25rem',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'listings' ? '3px solid #2563eb' : '3px solid transparent',
            color: activeTab === 'listings' ? '#2563eb' : '#64748b',
            fontWeight: activeTab === 'listings' ? 800 : 600,
            fontSize: '0.95rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <BedDouble size={18} />
          <span>My Room Listings</span>
          <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>{totalRooms}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reservations')}
          style={{
            padding: '0.75rem 1.25rem',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'reservations' ? '3px solid #2563eb' : '3px solid transparent',
            color: activeTab === 'reservations' ? '#2563eb' : '#64748b',
            fontWeight: activeTab === 'reservations' ? 800 : 600,
            fontSize: '0.95rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <CalendarCheck size={18} />
          <span>Guest Reservations</span>
          <span className="badge badge-accent" style={{ fontSize: '0.75rem' }}>{reservations.length}</span>
        </button>
      </div>

      {/* ================= TAB 1: ROOM LISTINGS ================= */}
      {activeTab === 'listings' && (
        <div>
          {loading ? (
            <div className="card" style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748b' }}>
              <Loader2 size={32} className="animate-spin" style={{ margin: '0 auto 1rem', color: '#2563eb' }} />
              <p>Loading your room listings...</p>
            </div>
          ) : error ? (
            <div
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                padding: '1.5rem',
                color: '#991b1b',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem'
              }}
            >
              <AlertCircle size={22} />
              <div>
                <strong>Failed to load rooms</strong>
                <p style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>{error}</p>
              </div>
            </div>
          ) : rooms.length === 0 ? (
            <div className="utility-card" style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#eff6ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem',
                  color: '#2563eb'
                }}
              >
                <BedDouble size={32} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.5rem' }}>No rooms listed yet</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
                You haven't listed any rooms yet. Add your vacant rooms near exam centers, colleges, or railway stations.
              </p>
              <Link to="/owner/add-room" className="btn btn-primary">
                <PlusCircle size={18} /> List Your First Room
              </Link>
            </div>
          ) : (
            <div className="grid grid-2" style={{ gap: '1.5rem' }}>
              {rooms.map((room) => {
                const displayImg = room.images?.[0] || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80';
                return (
                  <div key={room.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                    {/* Image & Quick Badges */}
                    <div style={{ position: 'relative', height: '180px', backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                      <img
                        src={displayImg}
                        alt={room.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.target.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80';
                        }}
                      />
                      <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                        <span className={`badge ${room.is_available ? 'badge-success' : 'badge-accent'}`}>
                          {room.is_available ? 'Available' : 'Occupied / Inactive'}
                        </span>
                      </div>
                      <div style={{ position: 'absolute', bottom: '10px', left: '10px' }}>
                        <span className="badge" style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)', color: 'white' }}>
                          ₹{room.price_per_night} / night
                        </span>
                      </div>
                    </div>

                    {/* Body Content */}
                    <div style={{ padding: '1.25rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem', color: '#0f172a' }}>
                        {room.title}
                      </h3>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                        <MapPin size={15} style={{ flexShrink: 0 }} />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {[room.address, room.city, room.state, room.pincode].filter(Boolean).join(', ')}
                        </span>
                      </div>
                      {room.landmark && (
                        <p style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '0.5rem' }}>
                          Landmark: {room.landmark}
                        </p>
                      )}

                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                        <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                          <Users size={12} />
                          {room.gender_allowed === 'any' ? 'All Genders Allowed' : `${room.gender_allowed.toUpperCase()} only`}
                        </span>
                        <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                          {room.images?.length || 1} Photo{room.images?.length > 1 ? 's' : ''}
                        </span>
                      </div>

                      {room.description && (
                        <p style={{ fontSize: '0.825rem', color: '#475569', marginBottom: '1.25rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {room.description}
                        </p>
                      )}

                      {/* Footer Actions */}
                      <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <button
                          onClick={() => handleToggleAvailability(room)}
                          disabled={actionLoading === room.id}
                          className={`btn btn-sm ${room.is_available ? 'btn-outline' : 'btn-primary'}`}
                          style={{ fontSize: '0.75rem' }}
                        >
                          {actionLoading === room.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : room.is_available ? (
                            <>
                              <XCircle size={13} color="#ef4444" /> Mark as Occupied
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={13} /> Mark Available
                            </>
                          )}
                        </button>

                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <Link
                            to={`/rooms/${room.id}`}
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.35rem 0.5rem' }}
                            title="View Room Page"
                          >
                            <ExternalLink size={14} />
                          </Link>
                          <button
                            onClick={() => handleDeleteRoom(room.id)}
                            disabled={actionLoading === room.id}
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.35rem 0.5rem', color: '#ef4444', borderColor: '#fecaca' }}
                            title="Delete Room"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: GUEST RESERVATIONS ================= */}
      {activeTab === 'reservations' && (
        <div>
          {loadingReservations ? (
            <div className="card" style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748b' }}>
              <Loader2 size={32} className="animate-spin" style={{ margin: '0 auto 1rem', color: '#2563eb' }} />
              <p>Loading guest reservations...</p>
            </div>
          ) : reservations.length === 0 ? (
            <div className="card" style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#eff6ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem',
                  color: '#2563eb'
                }}
              >
                <CalendarCheck size={32} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.5rem' }}>No Guest Bookings Yet</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto' }}>
                When entrance exam candidates book your rooms, their reservations, stay dates, and contact details will appear here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {reservations.map((res) => {
                const cleanPhone = res.customer_phone ? res.customer_phone.replace(/\D/g, '') : '';
                const whatsappUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                  `Hello ${res.customer_name}, this is your host from StayNight regarding your upcoming stay at "${res.room_title}" from ${res.check_in} to ${res.check_out}.`
                )}`;

                return (
                  <div
                    key={res.id}
                    className="card"
                    style={{
                      padding: '1.25rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '1rem',
                      borderLeft: res.status === 'confirmed' ? '4px solid #10b981' : '4px solid #f59e0b'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#2563eb' }}>
                          RESERVATION #{res.id}
                        </span>
                        <span className={`badge ${res.status === 'confirmed' ? 'badge-success' : 'badge-accent'}`}>
                          {res.status.toUpperCase()}
                        </span>
                      </div>
                      <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        {res.customer_name} &bull; <span style={{ color: '#64748b', fontWeight: 500 }}>{res.room_title}</span>
                      </h4>
                      <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        Stay Dates: <strong>{res.check_in}</strong> to <strong>{res.check_out}</strong> ({res.total_nights || 1} nights)
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#059669' }}>
                          ₹{res.total_amount}
                        </div>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          Payment: {res.payment_id ? 'Razorpay Verified' : 'Pending'}
                        </span>
                      </div>

                      {/* Contact Shortcuts */}
                      {cleanPhone && (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <a
                            href={`tel:${cleanPhone}`}
                            className="btn btn-outline btn-sm"
                            style={{ display: 'inline-flex', gap: '0.3rem', fontSize: '0.8rem', padding: '0.35rem 0.65rem' }}
                          >
                            <Phone size={13} /> Call
                          </a>
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm"
                            style={{ display: 'inline-flex', gap: '0.3rem', fontSize: '0.8rem', padding: '0.35rem 0.65rem', color: '#16a34a', borderColor: '#bbf7d0' }}
                          >
                            <MessageCircle size={13} /> WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
