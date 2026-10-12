import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { checkServerHealth, roomService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Database, 
  Server, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Layers, 
  PlusCircle, 
  ShieldCheck, 
  BedDouble, 
  MapPin, 
  Users, 
  Key, 
  ArrowRight,
  Sparkles
} from 'lucide-react';

export default function Home() {
  const { isAuthenticated, isOwner, user } = useAuth();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recentRooms, setRecentRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await checkServerHealth();
      setHealth(data);
    } catch (err) {
      setError(err.message || 'Could not connect to Express server');
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await roomService.getAllRooms({ limit: 4 });
      setRecentRooms(res.rooms || []);
    } catch {
      // Non-blocking
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    fetchRecentRooms();
  }, []);

  const phases = [
    { num: 'Phase 1', title: 'Project Setup & DB Schema', status: 'Completed', desc: 'MySQL tables, migration runner, Express API & Vite React setup' },
    { num: 'Phase 2', title: 'Authentication & Owner Room Listing', status: 'Active / Live', desc: 'JWT auth (Customer & Owner roles), Room CRUD, Cloudinary & local photo upload' },
    { num: 'Phase 3', title: 'Search, Filter & Room Detail Page', status: 'Next Up', desc: 'Browse rooms by city, price sorting, gender filters & photo gallery' },
    { num: 'Phase 4', title: 'Places Seeding & Distance Map', status: 'Upcoming', desc: 'Haversine formula, Leaflet map & exam center distance calculation' },
    { num: 'Phase 5', title: 'Booking & Razorpay Checkout', status: 'Upcoming', desc: 'Overlapping date lock, Razorpay test payment & My Bookings' },
    { num: 'Phase 6', title: 'UI Polish & Demo Seed Data', status: 'Upcoming', desc: '5 demo owners, 20 rooms & final college project README' }
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div style={{ marginBottom: '1rem' }}>
            <span className="badge badge-accent">
              🎓 College Assignment Project &bull; 5-Day Guided Build
            </span>
          </div>
          <h1>
            Affordable 1–2 Night Stays for Students &amp; Travelers
          </h1>
          <p>
            Connecting entrance exam candidates (NEET, JEE, GATE, UPSC) and budget travelers with verified vacant hostel rooms near exam centers, colleges, and stations.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {isAuthenticated ? (
              isOwner ? (
                <>
                  <Link to="/owner/dashboard" className="btn btn-primary btn-lg">
                    <BedDouble size={18} /> Owner Dashboard
                  </Link>
                  <Link to="/owner/add-room" className="btn btn-outline btn-lg">
                    <PlusCircle size={18} /> List Another Room
                  </Link>
                </>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ecfdf5', padding: '0.75rem 1.25rem', borderRadius: '10px', color: '#065f46', fontWeight: 600 }}>
                  <CheckCircle2 size={18} /> Logged in as Student: {user?.name}
                </div>
              )
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  <PlusCircle size={18} /> List Hostel Room (Owner)
                </Link>
                <Link to="/login" className="btn btn-outline btn-lg">
                  <Key size={18} /> Sign In
                </Link>
              </>
            )}
            <button onClick={fetchHealth} className="btn btn-outline btn-lg" disabled={loading}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Testing...' : 'Health Check'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="container" style={{ marginTop: '2.5rem' }}>
        {/* Phase 2 Feature Showcase / Test Bar */}
        <div className="card" style={{ padding: '1.5rem', marginBottom: '2.5rem', backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: '#10b981', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#065f46' }}>
                  Phase 2 is Live: Authentication &amp; Room Listings
                </h3>
                <p style={{ fontSize: '0.85rem', color: '#166534' }}>
                  Role-based JWT Authentication (Customer &amp; Owner) &bull; Room Creation with Image Support &bull; Owner Dashboard
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to="/register" className="btn btn-sm btn-primary">
                Test Register
              </Link>
              <Link to="/login" className="btn btn-sm btn-outline">
                Test Login
              </Link>
            </div>
          </div>
        </div>

        {/* Recently Listed Rooms (if any in DB) */}
        {recentRooms.length > 0 && (
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                  Recently Listed Rooms
                </h2>
                <p style={{ fontSize: '0.825rem', color: '#64748b' }}>
                  Rooms uploaded by verified hostel owners
                </p>
              </div>
            </div>

            <div className="grid grid-2" style={{ gap: '1.25rem' }}>
              {recentRooms.map((room) => (
                <Link key={room.id} to={`/rooms/${room.id}`} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ position: 'relative', height: '170px', backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                    <img
                      src={room.images?.[0] || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'}
                      alt={room.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div style={{ position: 'absolute', bottom: '8px', left: '8px' }}>
                      <span className="badge" style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)', color: 'white' }}>
                        ₹{room.price_per_night} / night
                      </span>
                    </div>
                  </div>
                  <div style={{ padding: '1rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.35rem', color: '#0f172a' }}>
                      {room.title}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.825rem', marginBottom: '0.5rem' }}>
                      <MapPin size={14} />
                      <span>{room.address}, {room.city}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>
                        <Users size={11} /> {room.gender_allowed.toUpperCase()}
                      </span>
                      <span className="badge badge-accent" style={{ fontSize: '0.7rem' }}>
                        Host: {room.owner_name}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Phase Health Check Card */}
        <div className="card" style={{ padding: '1.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Server size={22} color="#2563eb" />
              API &amp; Database Health Status
            </h2>
            <span className="badge badge-primary">Express &bull; MySQL &bull; JWT</span>
          </div>

          {loading ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b' }}>
              <p>Pinging backend at <code>/api/health</code>...</p>
            </div>
          ) : error ? (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '1rem', borderRadius: '8px', color: '#991b1b' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                <AlertCircle size={18} />
                Backend Unreachable
              </div>
              <p style={{ fontSize: '0.875rem' }}>{error}</p>
              <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', color: '#7f1d1d' }}>
                💡 Tip: Start the backend server by running <code>npm run dev --prefix server</code>.
              </p>
            </div>
          ) : (
            <div className="grid grid-2">
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Server size={16} /> Express REST API
                  </span>
                  <span className="badge badge-success">Online (Phase 2 Active)</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#334155' }}>{health.message}</p>
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
                  Version: {health.version} &bull; Phase: {health.phase}
                </p>
              </div>

              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Database size={16} /> MySQL Database
                  </span>
                  {health.database === 'connected' ? (
                    <span className="badge badge-success">Connected</span>
                  ) : (
                    <span className="badge badge-accent">{health.database}</span>
                  )}
                </div>
                <p style={{ fontSize: '0.85rem', color: '#334155' }}>
                  Database status: <strong>{health.database}</strong>
                </p>
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
                  Schema: <code>staynight_db</code> (users, rooms, room_images, places, bookings)
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Roadmap Cards */}
        <div style={{ marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Layers size={22} color="#2563eb" />
            Project Build Roadmap (5-Day Plan)
          </h2>
        </div>

        <div className="grid grid-3">
          {phases.map((p, idx) => {
            const isCompleted = p.status.includes('Completed');
            const isActive = p.status.includes('Active');
            return (
              <div key={idx} className="card" style={{ padding: '1.25rem', borderLeft: isActive ? '4px solid #2563eb' : isCompleted ? '4px solid #10b981' : '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.85rem', color: isActive ? '#2563eb' : isCompleted ? '#10b981' : '#64748b' }}>
                    {p.num}
                  </span>
                  <span className={`badge ${isCompleted ? 'badge-success' : isActive ? 'badge-primary' : 'badge-outline'}`}>
                    {p.status}
                  </span>
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.35rem' }}>{p.title}</h3>
                <p style={{ fontSize: '0.825rem', color: '#64748b' }}>{p.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
