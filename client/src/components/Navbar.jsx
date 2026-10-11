import React from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, ShieldCheck } from 'lucide-react';

export default function Navbar() {
  return (
    <header className="navbar">
      <div className="container navbar-content">
        <Link to="/" className="brand-logo">
          <BedDouble size={26} color="#2563eb" />
          <span>StayNight</span>
        </Link>

        <div className="nav-links">
          <span className="badge badge-primary">Phase 1: Setup</span>
          <Link to="/" className="btn btn-outline btn-sm">
            Docs & Status
          </Link>
        </div>
      </div>
    </header>
  );
}
