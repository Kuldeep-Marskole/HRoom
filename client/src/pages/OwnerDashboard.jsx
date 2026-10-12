import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roomService } from '../services/api';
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
  RefreshCw
} from 'lucide-react';

export default function OwnerDashboard() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);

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

  useEffect(() => {
    fetchRooms();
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
  const avgPrice = totalRooms > 0
    ? Math.round(rooms.reduce((acc, r) => acc + Number(r.price_per_night), 0) / totalRooms)
    : 0;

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
            Manage your budget room listings and availability for student travelers
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={fetchRooms} className="btn btn-outline btn-sm" disabled={loading}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <Link to="/owner/add-room" className="btn btn-primary">
            <PlusCircle size={18} />
            List New Room
          </Link>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-3" style={{ marginBottom: '2.5rem' }}>
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>TOTAL LISTINGS</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>{totalRooms}</h2>
            </div>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
              <BedDouble size={22} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>AVAILABLE FOR BOOKING</p>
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
              <p style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>AVG. PRICE / NIGHT</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                ₹{avgPrice}
              </h2>
            </div>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b45309' }}>
              <IndianRupee size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Room Listing Section */}
      <div>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>Your Listed Rooms</span>
          <span className="badge badge-primary">{totalRooms}</span>
        </h2>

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
                        {room.address}, {room.city}
                      </span>
                    </div>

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
    </div>
  );
}
