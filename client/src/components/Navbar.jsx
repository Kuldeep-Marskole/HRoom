import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BedDouble, LogOut, PlusCircle, LayoutDashboard, User } from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, isOwner, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-content">
        <Link to="/" className="brand-logo">
          <BedDouble size={26} color="#2563eb" />
          <span>StayNight</span>
        </Link>

        <div className="nav-links">
          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              {isOwner ? (
                <>
                  <Link to="/owner/dashboard" className="btn btn-outline btn-sm">
                    <LayoutDashboard size={15} />
                    <span>My Listings</span>
                  </Link>
                  <Link to="/owner/add-room" className="btn btn-primary btn-sm">
                    <PlusCircle size={15} />
                    <span>List Room</span>
                  </Link>
                  <span className="badge badge-accent" style={{ fontSize: '0.75rem' }}>
                    Owner: {user?.name?.split(' ')[0]}
                  </span>
                </>
              ) : (
                <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                  <User size={12} />
                  Student: {user?.name?.split(' ')[0]}
                </span>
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
