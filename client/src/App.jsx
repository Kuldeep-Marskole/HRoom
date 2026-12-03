import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import OwnerDashboard from './pages/OwnerDashboard';
import AddRoom from './pages/AddRoom';
import RoomDetail from './pages/RoomDetail';
import Rooms from './pages/Rooms';
import MyBookings from './pages/MyBookings';
import Profile from './pages/Profile';

export default function App() {
  return (
    <AuthProvider>
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/rooms" element={<Rooms />} />
            <Route path="/rooms/:id" element={<RoomDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Authenticated User / Owner Profile Route */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />

            {/* Student / Customer Protected Routes */}
            <Route
              path="/my-bookings"
              element={
                <ProtectedRoute roleRequired="customer">
                  <MyBookings />
                </ProtectedRoute>
              }
            />

            {/* Owner Protected Routes */}
            <Route
              path="/owner/dashboard"
              element={
                <ProtectedRoute roleRequired="owner">
                  <OwnerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/add-room"
              element={
                <ProtectedRoute roleRequired="owner">
                  <AddRoom />
                </ProtectedRoute>
              }
            />
          </Routes>
        </div>
        <Footer />
      </div>
    </AuthProvider>
  );
}
