import React, { useEffect, useState } from 'react';
import { checkServerHealth } from '../services/api';
import { Database, Server, CheckCircle2, AlertCircle, RefreshCw, Layers } from 'lucide-react';

export default function Home() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await checkServerHealth();
      setHealth(data);
    } catch (err) {
      setError(err.message || 'Could not connect to Express server on port 5000');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const phases = [
    { num: 'Phase 1', title: 'Project Setup & DB Schema', status: 'Active / Completed', desc: 'MySQL tables, migration runner, Express API & Vite React setup' },
    { num: 'Phase 2', title: 'Authentication & Owner Room Listing', status: 'Next', desc: 'Customer/Owner JWT auth & room creation with Cloudinary' },
    { num: 'Phase 3', title: 'Search, Filter & Room Detail Page', status: 'Upcoming', desc: 'Browse rooms by city, price sorting & photo gallery' },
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
              🎓 College Assignment Project &bull; 5-Day Build
            </span>
          </div>
          <h1>
            Affordable 1–2 Night Stays for Students &amp; Travelers
          </h1>
          <p>
            Connecting exam candidates and solo travelers in India with vacant, budget-friendly hostel rooms near test centers, railway stations, and colleges.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={fetchHealth} className="btn btn-primary" disabled={loading}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Checking System...' : 'Test Backend & DB Connection'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="container" style={{ marginTop: '2.5rem' }}>
        {/* Phase 1 Verification Card */}
        <div className="card" style={{ padding: '1.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Server size={22} color="#2563eb" />
              Phase 1 System Health Check
            </h2>
            <span className="badge badge-primary">Vite ➔ Express ➔ MySQL</span>
          </div>

          {loading ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b' }}>
              <p>Pinging backend at <code>http://localhost:5000/api/health</code>...</p>
            </div>
          ) : error ? (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '1rem', borderRadius: '8px', color: '#991b1b' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                <AlertCircle size={18} />
                Backend Unreachable
              </div>
              <p style={{ fontSize: '0.875rem' }}>{error}</p>
              <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', color: '#7f1d1d' }}>
                💡 Tip: Start the backend server by running <code>npm run dev</code> inside the <code>server</code> folder.
              </p>
            </div>
          ) : (
            <div className="grid grid-2">
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Server size={16} /> Express REST API
                  </span>
                  <span className="badge badge-success">Online (Port 5000)</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#334155' }}>{health.message}</p>
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Version: {health.version} &bull; Env: {health.environment}</p>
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
          {phases.map((p, idx) => (
            <div key={idx} className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem', color: idx === 0 ? '#2563eb' : '#64748b' }}>
                  {p.num}
                </span>
                <span className={`badge ${idx === 0 ? 'badge-success' : 'badge-primary'}`}>
                  {p.status}
                </span>
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.35rem' }}>{p.title}</h3>
              <p style={{ fontSize: '0.825rem', color: '#64748b' }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
