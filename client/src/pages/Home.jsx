import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  Sparkles,
  Search,
  Filter,
  Eye,
  SlidersHorizontal
} from 'lucide-react';

const QUICK_CITIES = [
  { name: 'Kota', tag: 'JEE / NEET Coaching Capital', count: '10+ Hostels', img: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' },
  { name: 'New Delhi', tag: 'DU, IIT & Central Exams', count: '8+ Hostels', img: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=400&q=80' },
  { name: 'Bengaluru', tag: 'GATE, IISc & Whitefield iON', count: '6+ Hostels', img: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=400&q=80' },
  { name: 'Mumbai', tag: 'IIT Powai & Suburban Centers', count: '5+ Hostels', img: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=400&q=80' }
];

export default function Home() {
  const { isAuthenticated, isOwner, user } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recentRooms, setRecentRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  // Hero Quick Search State
  const [heroSearch, setHeroSearch] = useState('');
  const [heroCity, setHeroCity] = useState('All');
  const [heroGender, setHeroGender] = useState('any');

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

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroSearch.trim()) params.set('search', heroSearch.trim());
    if (heroCity && heroCity !== 'All') params.set('city', heroCity);
    if (heroGender && heroGender !== 'any') params.set('gender_allowed', heroGender);
    navigate(`/rooms?${params.toString()}`);
  };

  const phases = [
    { num: 'Phase 1', title: 'Project Setup & DB Schema', status: 'Completed', desc: 'MySQL tables, migration runner, Express API & Vite React setup' },
    { num: 'Phase 2', title: 'Authentication & Refresh Tokens', status: 'Completed', desc: 'JWT dual tokens, silent refresh rotation, Owner & Customer RBAC' },
    { num: 'Phase 3', title: 'Search, Filter & Lightbox Details', status: 'Completed', desc: 'Multi-criteria city/budget/gender search, image gallery & similar stays' },
    { num: 'Phase 4', title: 'Haversine Engine & Leaflet Maps', status: 'Completed', desc: 'Real distance to exam centers (km), walking/cab commute times & interactive map' },
    { num: 'Phase 5', title: 'Bookings & Razorpay Payments', status: 'Completed', desc: 'Date collision lock, Razorpay checkout SDK & instant simulation mode' },
    { num: 'Phase 6', title: 'Student Portal & Host Dashboard', status: 'Completed', desc: 'My Bookings receipt generator, WhatsApp host chat & host reservation analytics' }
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

          {/* Interactive Hero Quick Search Form */}
          <div
            className="card"
            style={{
              maxWidth: '850px',
              margin: '0 auto 2rem',
              padding: '1.25rem',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.08)',
              backgroundColor: '#ffffff'
            }}
          >
            <form onSubmit={handleHeroSearchSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
              <div style={{ textAlign: 'left' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                  SEARCH KEYWORD / AREA
                </label>
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Exam center, area, or college..."
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.55rem 0.55rem 2rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem'
                    }}
                  />
                </div>
              </div>

              <div style={{ textAlign: 'left' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                  SELECT CITY
                </label>
                <select
                  value={heroCity}
                  onChange={(e) => setHeroCity(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    backgroundColor: '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  <option value="All">All Indian Cities</option>
                  <option value="Kota">Kota (Coaching Hub)</option>
                  <option value="New Delhi">New Delhi (DU / NCR)</option>
                  <option value="Bengaluru">Bengaluru (Whitefield / IISc)</option>
                  <option value="Mumbai">Mumbai (IIT Powai / Central)</option>
                  <option value="Pune">Pune (COEP / Shivajinagar)</option>
                  <option value="Jaipur">Jaipur (MNIT)</option>
                </select>
              </div>

              <div style={{ textAlign: 'left' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                  GENDER POLICY
                </label>
                <select
                  value={heroGender}
                  onChange={(e) => setHeroGender(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    backgroundColor: '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  <option value="any">Any Gender</option>
                  <option value="male">Boys Only</option>
                  <option value="female">Girls Only</option>
                </select>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ padding: '0.625rem 1rem', height: '38px', fontSize: '0.875rem' }}
              >
                <Search size={16} /> Find Stays
              </button>
            </form>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/rooms" className="btn btn-primary btn-lg">
              <Search size={18} /> Browse All Rooms (Phase 3)
            </Link>

            {isAuthenticated ? (
              isOwner ? (
                <>
                  <Link to="/owner/dashboard" className="btn btn-outline btn-lg">
                    <BedDouble size={18} /> Owner Dashboard
                  </Link>
                  <Link to="/owner/add-room" className="btn btn-outline btn-lg">
                    <PlusCircle size={18} /> List Room
                  </Link>
                </>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ecfdf5', padding: '0.75rem 1.25rem', borderRadius: '10px', color: '#065f46', fontWeight: 600 }}>
                  <CheckCircle2 size={18} /> Logged in as Student: {user?.name}
                </div>
              )
            ) : (
              <>
                <Link to="/register" className="btn btn-outline btn-lg">
                  <PlusCircle size={18} /> Host Room (Owner)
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
        {/* Phase 3 Feature Showcase Bar */}
        <div className="card" style={{ padding: '1.5rem', marginBottom: '2.5rem', backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '8px', backgroundColor: '#2563eb', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1e40af' }}>
                  Phase 3 is Live: Advanced Room Search, Filters &amp; Photo Gallery
                </h3>
                <p style={{ fontSize: '0.85rem', color: '#1d4ed8' }}>
                  City filtering, price sorting, gender policies, responsive room discovery, fullscreen image lightbox, and host contact tools.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to="/rooms" className="btn btn-sm btn-primary">
                Explore All Rooms
              </Link>
              <Link to="/rooms?city=Kota" className="btn btn-sm btn-outline">
                View Kota Stays
              </Link>
            </div>
          </div>
        </div>

        {/* Popular Exam Hubs Explorer */}
        <div style={{ marginBottom: '3rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                Popular Entrance Exam Hubs
              </h2>
              <p style={{ fontSize: '0.825rem', color: '#64748b' }}>
                Find verified budget rooms near major examination clusters
              </p>
            </div>
            <Link to="/rooms" style={{ fontSize: '0.85rem', fontWeight: 700, color: '#2563eb' }}>
              View all &rarr;
            </Link>
          </div>

          <div className="grid grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            {QUICK_CITIES.map((c) => (
              <Link
                key={c.name}
                to={`/rooms?city=${encodeURIComponent(c.name)}`}
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '1rem',
                  gap: '1rem',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                }}
              >
                <div style={{ width: '60px', height: '60px', borderRadius: '10px', overflow: 'hidden', flexShrink: 0, backgroundColor: '#e2e8f0' }}>
                  <img src={c.img} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.15rem' }}>
                    {c.name}
                  </h4>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.35rem' }}>
                    {c.tag}
                  </p>
                  <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>
                    {c.count}
                  </span>
                </div>
                <ArrowRight size={16} color="#94a3b8" />
              </Link>
            ))}
          </div>
        </div>

        {/* Recently Listed Rooms */}
        {recentRooms.length > 0 && (
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                  Recently Listed Rooms
                </h2>
                <p style={{ fontSize: '0.825rem', color: '#64748b' }}>
                  Verified accommodations uploaded by certified hostel owners
                </p>
              </div>
              <Link to="/rooms" style={{ fontSize: '0.85rem', fontWeight: 700, color: '#2563eb' }}>
                Browse All Rooms &rarr;
              </Link>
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
                  <span className="badge badge-success">Online (Phase 3 Active)</span>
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
