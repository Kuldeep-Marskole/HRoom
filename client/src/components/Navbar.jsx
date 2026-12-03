import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BedDouble, LogOut, PlusCircle, LayoutDashboard, User, Search, CalendarCheck } from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, isOwner, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isExploreActive = location.pathname === '/rooms';
  const isBookingsActive = location.pathname === '/my-bookings';
  const isProfileActive = location.pathname === '/profile';

  return (
    <header className="navbar">
      <div className="container navbar-content">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <Link to="/" className="brand-logo">
            <BedDouble size={26} color="#2563eb" />
            <span>StayNight</span>
          </Link>

          <Link
            to="/rooms"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: isExploreActive ? '#2563eb' : '#475569',
              padding: '0.35rem 0.75rem',
              borderRadius: '8px',
              backgroundColor: isExploreActive ? '#eff6ff' : 'transparent',
              transition: 'all 0.15s ease'
            }}
          >
            <Search size={15} color={isExploreActive ? '#2563eb' : '#64748b'} />
            <span>Find Rooms</span>
          </Link>
        </div>

        <div className="nav-links">
          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              {isOwner ? (
                <>
                  <Link to="/owner/dashboard" className="btn btn-outline btn-sm">
                    <LayoutDashboard size={15} />
                    <span>Owner Portal</span>
                  </Link>
                  <Link to="/owner/add-room" className="btn btn-primary btn-sm">
                    <PlusCircle size={15} />
                    <span>List Room</span>
                  </Link>
                  <Link
                    to="/profile"
                    className="badge badge-accent"
                    title="View & Edit Profile"
                    style={{
                      fontSize: '0.75rem',
                      border: isProfileActive ? '1.5px solid #b45309' : '1.5px solid transparent',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <User size={12} />
                    <span>Owner: {user?.name?.split(' ')[0]}</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/my-bookings"
                    className="btn btn-outline btn-sm"
                    style={{
                      borderColor: isBookingsActive ? '#2563eb' : '#cbd5e1',
                      backgroundColor: isBookingsActive ? '#eff6ff' : 'transparent',
                      color: isBookingsActive ? '#2563eb' : '#334155'
                    }}
                  >
                    <CalendarCheck size={15} color={isBookingsActive ? '#2563eb' : '#475569'} />
                    <span>My Bookings</span>
                  </Link>
                  <Link
                    to="/profile"
                    className="badge badge-primary"
                    title="View & Edit Profile"
                    style={{
                      fontSize: '0.75rem',
                      border: isProfileActive ? '1.5px solid #2563eb' : '1.5px solid transparent',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <User size={12} />
                    <span>Student: {user?.name?.split(' ')[0]}</span>
                  </Link>
                </>
              )}

              <button
                onClick={handleLogout}
                className="btn btn-outline btn-sm"
                style={{ color: '#ef4444', borderColor: '#fecaca', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                title="Log out"
              >
                <LogOut size={14} />
                <span style={{ fontSize: '0.8rem' }}>Logout</span>
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Link to="/login" className="btn btn-outline btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
