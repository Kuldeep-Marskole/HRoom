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
  const [heroCity, setHeroCity] = useState('');
  const [heroGender, setHeroGender] = useState('any');
  const [availableCities, setAvailableCities] = useState([]);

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

  const fetchCities = async () => {
    try {
      const res = await roomService.getCities();
      setAvailableCities(res.cities || []);
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    fetchHealth();
    fetchRecentRooms();
    fetchCities();
  }, []);

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroSearch.trim()) params.set('search', heroSearch.trim());
    if (heroCity.trim() && heroCity.trim().toLowerCase() !== 'all') {
      params.set('city', heroCity.trim());
    }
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
                  CITY (CHOOSE OR TYPE)
                </label>
                <input
                  type="text"
                  list="home-dynamic-cities"
                  value={heroCity}
                  onChange={(e) => setHeroCity(e.target.value)}
                  placeholder="All Cities (or type any city)"
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    backgroundColor: '#ffffff'
                  }}
                />
                <datalist id="home-dynamic-cities">
                  {availableCities.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.state ? `${c.city}, ${c.state}` : c.city} ({c.room_count} {c.room_count === 1 ? 'room' : 'rooms'})
                    </option>
                  ))}
                </datalist>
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
              <Search size={18} /> Browse All Rooms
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
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="container" style={{ marginTop: '2.5rem' }}>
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
            {(availableCities.length > 0
              ? availableCities.slice(0, 8).map((c, idx) => ({
                  name: c.city,
                  tag: c.state || 'Verified Student & Exam Stays',
                  count: `${c.room_count} ${c.room_count === 1 ? 'Room' : 'Rooms'}`,
                  img: QUICK_CITIES[idx % QUICK_CITIES.length].img
                }))
              : QUICK_CITIES
            ).map((c) => (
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
      </main>
    </div>
  );
}
