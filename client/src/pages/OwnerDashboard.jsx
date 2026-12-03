import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roomService, bookingService } from '../services/api';
import AmenitySelector from '../components/AmenitySelector';
import EditRoomLocationModal from '../components/EditRoomLocationModal';
import { getAmenityMeta } from '../constants/amenities';
import { getTodayDateString, classifyBooking } from '../utils/dateUtils';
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
  User,
  Loader2, 
  AlertCircle,
  RefreshCw,
  CalendarCheck,
  Phone,
  MessageCircle,
  Clock,
  TrendingUp,
  Receipt,
  Sparkles,
  X,
  Check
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
  const [currentDate, setCurrentDate] = useState(getTodayDateString());
  const [reservationFilter, setReservationFilter] = useState('all'); // 'all' | 'upcoming' | 'expired' | 'cancelled'
  const [loadingReservations, setLoadingReservations] = useState(false);

  // Edit amenities modal state
  const [editingRoom, setEditingRoom] = useState(null);
  const [draftAmenities, setDraftAmenities] = useState([]);
  const [savingAmenities, setSavingAmenities] = useState(false);
  const [amenitiesError, setAmenitiesError] = useState(null);

  // Edit location modal state
  const [editingLocationRoom, setEditingLocationRoom] = useState(null);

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
      setCurrentDate(res.current_date || getTodayDateString());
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
      const nextAvailable = !room.is_available;
      await roomService.updateRoom(room.id, {
        is_available: nextAvailable
      });
      setRooms((prev) =>
        prev.map((r) =>
          r.id === room.id
            ? {
                ...r,
                is_available: nextAvailable,
                is_available_today: nextAvailable && !r.is_occupied_today
              }
            : r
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

  const openAmenitiesModal = (room) => {
    setEditingRoom(room);
    setDraftAmenities(Array.isArray(room.amenities) ? [...room.amenities] : []);
    setAmenitiesError(null);
  };

  const closeAmenitiesModal = () => {
    if (savingAmenities) return;
    setEditingRoom(null);
    setDraftAmenities([]);
    setAmenitiesError(null);
  };

  const handleSaveAmenities = async () => {
    if (!editingRoom) return;
    setSavingAmenities(true);
    setAmenitiesError(null);
    try {
      const res = await roomService.updateRoom(editingRoom.id, {
        amenities: draftAmenities
      });
      const updatedAmenities = res?.room?.amenities ?? draftAmenities;
      setRooms((prev) =>
        prev.map((r) =>
          r.id === editingRoom.id ? { ...r, amenities: updatedAmenities } : r
        )
      );
      setEditingRoom(null);
    } catch (err) {
      setAmenitiesError(err.message || 'Could not update amenities.');
    } finally {
      setSavingAmenities(false);
    }
  };

  // Metric & booking classification computations
  const todayStr = currentDate || getTodayDateString();
  const totalRooms = rooms.length;
  const availableRooms = rooms.filter((r) =>
    r.is_available_today !== undefined ? r.is_available_today : r.is_available
  ).length;
  const totalEarnings = ownerStats?.total_earnings ? parseFloat(ownerStats.total_earnings) : 0;
  const confirmedReservationsCount = ownerStats?.confirmed_bookings ? parseInt(ownerStats.confirmed_bookings, 10) : reservations.filter(r => r.status === 'confirmed').length;

  const classifiedReservations = reservations.map((r) => ({
    ...r,
    _meta: classifyBooking(r, todayStr)
  }));
  const upcomingReservations = classifiedReservations.filter((r) => r._meta.isUpcoming);
  const expiredReservations = classifiedReservations.filter((r) => r._meta.isExpired);
  const cancelledReservations = classifiedReservations.filter((r) => r._meta.phase === 'cancelled');

  const filteredReservations =
    reservationFilter === 'upcoming'
      ? upcomingReservations
      : reservationFilter === 'expired'
      ? expiredReservations
      : reservationFilter === 'cancelled'
      ? cancelledReservations
      : classifiedReservations;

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

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/profile" className="btn btn-outline btn-sm">
            <User size={15} />
            Edit Profile
          </Link>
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
                      <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-end' }}>
                        {!room.is_available ? (
                          <span className="badge badge-accent">
                            Inactive / Occupied (Host)
                          </span>
                        ) : room.is_occupied_today ? (
                          <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>
                            Booked until {room.occupied_until}
                          </span>
                        ) : (
                          <span className="badge badge-success">
                            Available Tonight
                          </span>
                        )}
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
                        {room.upcoming_bookings_count > 0 && (
                          <span className="badge" style={{ backgroundColor: '#eef2ff', color: '#4338ca', fontSize: '0.75rem' }}>
                            <CalendarCheck size={12} />
                            {room.upcoming_bookings_count} Upcoming{room.next_booking_check_in ? ` (Next: ${room.next_booking_check_in})` : ''}
                          </span>
                        )}
                      </div>

                      {room.description && (
                        <p style={{ fontSize: '0.825rem', color: '#475569', marginBottom: '0.85rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {room.description}
                        </p>
                      )}

                      {/* Room Amenities Summary */}
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '1.1rem' }}>
                        {Array.isArray(room.amenities) && room.amenities.length > 0 ? (
                          <>
                            {room.amenities.slice(0, 4).map((amenity) => {
                              const { Icon } = getAmenityMeta(amenity);
                              return (
                                <span
                                  key={amenity}
                                  className="badge"
                                  style={{ backgroundColor: '#f1f5f9', color: '#334155', fontSize: '0.72rem' }}
                                >
                                  <Icon size={11} color="#2563eb" />
                                  {amenity}
                                </span>
                              );
                            })}
                            {room.amenities.length > 4 && (
                              <span
                                className="badge"
                                style={{ backgroundColor: '#eff6ff', color: '#2563eb', fontSize: '0.72rem' }}
                              >
                                +{room.amenities.length - 4} more
                              </span>
                            )}
                          </>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>
                            No amenities listed yet
                          </span>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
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
                          <button
                            type="button"
                            onClick={() => setEditingLocationRoom(room)}
                            className="btn btn-outline btn-sm"
                            style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            title="Update Room Location & Nearby Places"
                          >
                            <MapPin size={13} color="#2563eb" />
                            Location
                          </button>
                          <button
                            type="button"
                            onClick={() => openAmenitiesModal(room)}
                            className="btn btn-outline btn-sm"
                            style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            title="Add or Edit Amenities"
                          >
                            <Sparkles size={13} color="#2563eb" />
                            Amenities
                          </button>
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
            (() => {
              const renderReservationCard = (res) => {
                const cleanPhone = res.customer_phone ? res.customer_phone.replace(/\D/g, '') : '';
                const whatsappUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                  `Hello ${res.customer_name}, this is your host from StayNight regarding your stay at "${res.room_title}" from ${res.check_in} to ${res.check_out}.`
                )}`;

                let phaseBadge = null;
                if (res._meta.phase === 'active') {
                  phaseBadge = (
                    <span className="badge" style={{ backgroundColor: '#dbeafe', color: '#1d4ed8' }}>
                      Active Stay
                    </span>
                  );
                } else if (res._meta.phase === 'checking_out_today') {
                  phaseBadge = (
                    <span className="badge" style={{ backgroundColor: '#e0f2fe', color: '#0369a1' }}>
                      Checking Out Today
                    </span>
                  );
                } else if (res._meta.phase === 'upcoming') {
                  phaseBadge = (
                    <span className="badge" style={{ backgroundColor: '#eef2ff', color: '#4338ca' }}>
                      Upcoming
                    </span>
                  );
                } else if (res._meta.phase === 'expired') {
                  phaseBadge = (
                    <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                      Expired
                    </span>
                  );
                }

                const borderColor =
                  res.status === 'cancelled'
                    ? '#ef4444'
                    : res._meta.isExpired
                    ? '#94a3b8'
                    : res.status === 'confirmed'
                    ? '#10b981'
                    : '#f59e0b';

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
                      borderLeft: `4px solid ${borderColor}`,
                      opacity: res._meta.isExpired || res.status === 'cancelled' ? 0.88 : 1
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#2563eb' }}>
                          RESERVATION #{res.id}
                        </span>
                        <span
                          className={`badge ${res.status === 'confirmed' ? 'badge-success' : 'badge-accent'}`}
                          style={res.status === 'cancelled' ? { backgroundColor: '#fee2e2', color: '#991b1b' } : undefined}
                        >
                          {res.status.toUpperCase()}
                        </span>
                        {phaseBadge}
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
              };

              return (
                <div>
                  {/* Sub-filter Tabs & Current Date */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      marginBottom: '1.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {[
                        { id: 'all', label: 'All Reservations', count: classifiedReservations.length },
                        { id: 'upcoming', label: 'Upcoming Bookings', count: upcomingReservations.length },
                        { id: 'expired', label: 'Expired Bookings', count: expiredReservations.length },
                        { id: 'cancelled', label: 'Cancelled', count: cancelledReservations.length }
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setReservationFilter(tab.id)}
                          className={`btn btn-sm ${reservationFilter === tab.id ? 'btn-primary' : 'btn-outline'}`}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                        >
                          <span>{tab.label}</span>
                          <span
                            style={{
                              backgroundColor: reservationFilter === tab.id ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
                              color: reservationFilter === tab.id ? '#ffffff' : '#475569',
                              padding: '1px 7px',
                              borderRadius: '10px',
                              fontSize: '0.72rem',
                              fontWeight: 700
                            }}
                          >
                            {tab.count}
                          </span>
                        </button>
                      ))}
                    </div>

                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      Updated for date: <strong>{todayStr}</strong>
                    </span>
                  </div>

                  {reservationFilter === 'all' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                      <section>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <CalendarCheck size={18} color="#2563eb" /> Upcoming Bookings
                          <span className="badge badge-primary">{upcomingReservations.length}</span>
                        </h3>
                        {upcomingReservations.length === 0 ? (
                          <div className="card" style={{ padding: '1.25rem', color: '#64748b', fontSize: '0.88rem' }}>
                            No upcoming guest bookings scheduled from {todayStr}.
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {upcomingReservations.map(renderReservationCard)}
                          </div>
                        )}
                      </section>

                      <section>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <Clock size={18} color="#64748b" /> Expired Bookings
                          <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>{expiredReservations.length}</span>
                        </h3>
                        {expiredReservations.length === 0 ? (
                          <div className="card" style={{ padding: '1.25rem', color: '#64748b', fontSize: '0.88rem' }}>
                            No expired guest bookings yet.
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {expiredReservations.map(renderReservationCard)}
                          </div>
                        )}
                      </section>

                      {cancelledReservations.length > 0 && (
                        <section>
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <XCircle size={18} color="#ef4444" /> Cancelled Bookings
                            <span className="badge" style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}>{cancelledReservations.length}</span>
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {cancelledReservations.map(renderReservationCard)}
                          </div>
                        </section>
                      )}
                    </div>
                  ) : filteredReservations.length === 0 ? (
                    <div className="card" style={{ padding: '2.5rem 1.5rem', textAlign: 'center', color: '#64748b' }}>
                      No {reservationFilter} bookings found.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {filteredReservations.map(renderReservationCard)}
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* ================= EDIT AMENITIES MODAL ================= */}
      {editingRoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage Room Amenities"
          onClick={closeAmenitiesModal}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
            }}
          >
            <div
              style={{
                padding: '1.1rem 1.35rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem'
              }}
            >
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Sparkles size={18} color="#2563eb" /> Manage Room Amenities
                </h3>
                <p style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {editingRoom.title}
                </p>
              </div>
              <button
                type="button"
                onClick={closeAmenitiesModal}
                disabled={savingAmenities}
                aria-label="Close amenities modal"
                style={{
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#334155',
                  flexShrink: 0
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.25rem 1.35rem', overflowY: 'auto' }}>
              {amenitiesError && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '8px',
                    padding: '0.65rem 0.9rem',
                    color: '#991b1b',
                    fontSize: '0.82rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{amenitiesError}</span>
                </div>
              )}

              <AmenitySelector
                selected={draftAmenities}
                onChange={setDraftAmenities}
                disabled={savingAmenities}
                compact
              />
            </div>

            <div
              style={{
                padding: '0.95rem 1.35rem',
                borderTop: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.6rem'
              }}
            >
              <button
                type="button"
                onClick={closeAmenitiesModal}
                disabled={savingAmenities}
                className="btn btn-outline btn-sm"
                style={{ backgroundColor: '#ffffff' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAmenities}
                disabled={savingAmenities}
                className="btn btn-primary btn-sm"
              >
                {savingAmenities ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Check size={14} /> Save Amenities
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= EDIT LOCATION MODAL ================= */}
      {editingLocationRoom && (
        <EditRoomLocationModal
          room={editingLocationRoom}
          onClose={() => setEditingLocationRoom(null)}
          onSaved={(updatedRoom) => {
            if (!updatedRoom) return;
            setRooms((prev) =>
              prev.map((r) => (r.id === updatedRoom.id ? { ...r, ...updatedRoom } : r))
            );
          }}
        />
      )}
    </div>
  );
}
