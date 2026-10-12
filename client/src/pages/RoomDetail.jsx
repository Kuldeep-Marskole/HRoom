import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { roomService } from '../services/api';
import { 
  MapPin, 
  IndianRupee, 
  Users, 
  Phone, 
  Mail, 
  ShieldCheck, 
  ArrowLeft, 
  Loader2, 
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  XCircle
} from 'lucide-react';

export default function RoomDetail() {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchRoom = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await roomService.getRoomById(id);
        setRoom(res.room);
      } catch (err) {
        setError(err.message || 'Room not found.');
      } finally {
        setLoading(false);
      }
    };

    fetchRoom();
  }, [id]);

  if (loading) {
    return (
      <div className="container" style={{ padding: '5rem 1rem', textAlign: 'center', color: '#64748b' }}>
        <Loader2 size={36} className="animate-spin" style={{ margin: '0 auto 1rem', color: '#2563eb' }} />
        <p>Loading room details...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="container" style={{ padding: '4rem 1rem', maxWidth: '500px', textAlign: 'center' }}>
        <div className="card" style={{ padding: '2rem' }}>
          <AlertCircle size={36} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Room Not Found</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            {error || 'The requested room could not be found or has been removed.'}
          </p>
          <Link to="/" className="btn btn-primary">Return to Home</Link>
        </div>
      </div>
    );
  }

  const images = room.images && room.images.length > 0
    ? room.images
    : ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80'];

  return (
    <div className="container" style={{ padding: '2rem 1rem 4rem' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/" className="btn btn-outline btn-sm" style={{ display: 'inline-flex', gap: '0.35rem' }}>
          <ArrowLeft size={16} /> Back to Listings
        </Link>
      </div>

      <div className="grid grid-3" style={{ gap: '2rem' }}>
        {/* Left Column: Photos & Details (2 columns wide) */}
        <div style={{ gridColumn: 'span 2' }}>
          {/* Main Photo */}
          <div style={{ borderRadius: '12px', overflow: 'hidden', height: '380px', backgroundColor: '#e2e8f0', marginBottom: '1rem', border: '1px solid #e2e8f0' }}>
            <img
              src={images[activeImage] || images[0]}
              alt={room.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={(e) => {
                e.target.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
              }}
            />
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  style={{
                    width: '80px',
                    height: '60px',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: activeImage === idx ? '2px solid #2563eb' : '1px solid #e2e8f0',
                    padding: 0,
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <img src={img} alt={`thumb-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}

          {/* Room Title & Location */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
              <span className={`badge ${room.is_available ? 'badge-success' : 'badge-accent'}`}>
                {room.is_available ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                {room.is_available ? 'Available Now' : 'Currently Occupied'}
              </span>
              <span className="badge badge-primary">
                <Users size={12} />
                {room.gender_allowed === 'any' ? 'All Genders Allowed' : `${room.gender_allowed.toUpperCase()} Only`}
              </span>
              <span className="badge badge-accent">
                {room.city}
              </span>
            </div>

            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              {room.title}
            </h1>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.95rem' }}>
              <MapPin size={18} color="#2563eb" style={{ flexShrink: 0 }} />
              <span>{room.address}, {room.city}</span>
            </div>
          </div>

          {/* Description */}
          <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>About this stay</h3>
            <p style={{ color: '#475569', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
              {room.description || 'Clean and peaceful basic room suitable for entrance exam aspirants and short-stay travelers.'}
            </p>
          </div>

          {/* Location & Coordinates */}
          <div className="card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>Location Details</h3>
            <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
              Coordinates: <strong>{room.latitude}, {room.longitude}</strong>
            </p>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              📍 In Phase 4, interactive Leaflet map and exact distance to nearby exam centers will be rendered here.
            </p>
          </div>
        </div>

        {/* Right Column: Pricing & Booking Box (1 column wide) */}
        <div>
          <div className="card" style={{ padding: '1.75rem', position: 'sticky', top: '5.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem', marginBottom: '1.25rem' }}>
              <span style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>
                ₹{room.price_per_night}
              </span>
              <span style={{ color: '#64748b', fontSize: '0.9rem' }}>/ night</span>
            </div>

            <div style={{ borderTop: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9', padding: '1rem 0', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.875rem' }}>
                <span style={{ color: '#64748b' }}>Stay Type</span>
                <span style={{ fontWeight: 600 }}>1–2 Night Budget Stay</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.875rem' }}>
                <span style={{ color: '#64748b' }}>Gender Policy</span>
                <span style={{ fontWeight: 600 }}>{room.gender_allowed.toUpperCase()}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span style={{ color: '#64748b' }}>Verified Hostel</span>
                <span style={{ color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <ShieldCheck size={14} /> Yes
                </span>
              </div>
            </div>

            {/* Host Info */}
            <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', border: '1px solid #e2e8f0' }}>
              <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.4rem' }}>
                HOST / MANAGER CONTACT
              </p>
              <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>{room.owner_name}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#475569', fontSize: '0.85rem', marginTop: '0.35rem' }}>
                <Phone size={14} />
                <span>{room.owner_phone}</span>
              </div>
              {room.owner_email && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                  <Mail size={13} />
                  <span>{room.owner_email}</span>
                </div>
              )}
            </div>

            <button
              disabled={!room.is_available}
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginBottom: '0.75rem' }}
              onClick={() => alert('Booking & Razorpay checkout is scheduled for Phase 5!')}
            >
              <CalendarCheck size={18} />
              {room.is_available ? 'Book Now (Phase 5)' : 'Currently Unavailable'}
            </button>

            <p style={{ fontSize: '0.75rem', color: '#94a3b8', textAlign: 'center' }}>
              Instant confirmation &bull; No advance deposit needed
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
