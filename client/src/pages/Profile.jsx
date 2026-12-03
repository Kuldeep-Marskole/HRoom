import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  Lock,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Calendar,
  BedDouble,
  GraduationCap,
  KeyRound
} from 'lucide-react';

export default function Profile() {
  const { user, isOwner, updateProfile, changePassword } = useAuth();

  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    gender: ''
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [profileError, setProfileError] = useState(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(null);
  const [passwordError, setPasswordError] = useState(null);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        gender: user.gender || ''
      });
    }
  }, [user]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
    if (profileSuccess) setProfileSuccess(null);
    if (profileError) setProfileError(null);
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    if (passwordSuccess) setPasswordSuccess(null);
    if (passwordError) setPasswordError(null);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!profileForm.name.trim() || !profileForm.email.trim() || !profileForm.phone.trim()) {
      setProfileError('Name, email, and phone number are required.');
      return;
    }

    setProfileSaving(true);
    try {
      const res = await updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
        gender: profileForm.gender || null
      });
      setProfileSuccess(res.message || 'Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message || 'Could not update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      setPasswordSuccess(res.message || 'Password updated successfully.');
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      setPasswordError(err.message || 'Could not update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    : null;

  const isProfileUnchanged =
    user &&
    profileForm.name.trim() === (user.name || '') &&
    profileForm.email.trim().toLowerCase() === (user.email || '').toLowerCase() &&
    profileForm.phone.trim() === (user.phone || '') &&
    (profileForm.gender || '') === (user.gender || '');

  const inputStyle = {
    width: '100%',
    padding: '0.625rem 0.875rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    backgroundColor: '#ffffff',
    color: '#0f172a'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    marginBottom: '0.35rem',
    color: '#334155'
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '80vh', padding: '2.5rem 0 4rem' }}>
      <div className="container" style={{ maxWidth: '820px' }}>
        {/* Back link */}
        <div style={{ marginBottom: '1.25rem' }}>
          <Link
            to={isOwner ? '/owner/dashboard' : '/my-bookings'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#475569'
            }}
          >
            <ArrowLeft size={16} />
            <span>{isOwner ? 'Back to Owner Portal' : 'Back to My Bookings'}</span>
          </Link>
        </div>

        {/* Profile Header Card */}
        <div
          className="utility-card"
          style={{
            padding: '1.75rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                backgroundColor: isOwner ? '#fef3c7' : '#eff6ff',
                color: isOwner ? '#b45309' : '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                fontWeight: 800,
                flexShrink: 0,
                border: isOwner ? '2px solid #fde68a' : '2px solid #bfdbfe'
              }}
            >
              {initials}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {user?.name || 'User Profile'}
                </h1>
                <span className={`badge ${isOwner ? 'badge-accent' : 'badge-primary'}`}>
                  {isOwner ? <BedDouble size={12} /> : <GraduationCap size={12} />}
                  {isOwner ? 'Hostel Owner' : 'Student / Traveler'}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0 }}>
                {user?.email}
                {memberSince ? ` · Member since ${memberSince}` : ''}
              </p>
            </div>
          </div>

          {memberSince && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.8rem',
                color: '#475569',
                backgroundColor: '#f8fafc',
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid #e2e8f0'
              }}
            >
              <Calendar size={14} color="#64748b" />
              <span>Joined {memberSince}</span>
            </div>
          )}
        </div>

        <div className="grid" style={{ gap: '1.5rem' }}>
          {/* Personal / Account Information Form */}
          <div className="utility-card" style={{ padding: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
              <User size={20} color="#2563eb" />
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                {isOwner ? 'Owner Information' : 'Personal Information'}
              </h2>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1.25rem' }}>
              {isOwner
                ? 'Update your contact details. Your name and phone number are shared with students who book your rooms.'
                : 'Keep your contact details up to date so hostel owners can reach you about your bookings.'}
            </p>

            {profileError && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#991b1b',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{profileError}</span>
              </div>
            )}

            {profileSuccess && (
              <div
                style={{
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#065f46',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                <span>{profileSuccess}</span>
              </div>
            )}

            <form onSubmit={handleProfileSubmit}>
              <div className="grid grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label htmlFor="profile-name" style={labelStyle}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <User size={14} color="#64748b" /> Full Name
                    </span>
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    name="name"
                    required
                    maxLength={100}
                    value={profileForm.name}
                    onChange={handleProfileChange}
                    placeholder="Your full name"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="profile-email" style={labelStyle}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Mail size={14} color="#64748b" /> Email Address
                    </span>
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    name="email"
                    required
                    value={profileForm.email}
                    onChange={handleProfileChange}
                    placeholder="you@example.com"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label htmlFor="profile-phone" style={labelStyle}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Phone size={14} color="#64748b" /> Phone Number
                    </span>
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    name="phone"
                    required
                    maxLength={20}
                    value={profileForm.phone}
                    onChange={handleProfileChange}
                    placeholder="9876543210"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="profile-gender" style={labelStyle}>
                    Gender
                  </label>
                  <select
                    id="profile-gender"
                    name="gender"
                    value={profileForm.gender}
                    onChange={handleProfileChange}
                    style={inputStyle}
                  >
                    <option value="">Not specified</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={labelStyle}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ShieldCheck size={14} color="#64748b" /> Account Role
                  </span>
                </label>
                <div
                  style={{
                    ...inputStyle,
                    backgroundColor: '#f8fafc',
                    color: '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span>{isOwner ? 'Hostel Owner' : 'Student / Traveler'}</span>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Fixed for this account</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={profileSaving || isProfileUnchanged}
                  style={{
                    opacity: profileSaving || isProfileUnchanged ? 0.65 : 1,
                    cursor: profileSaving || isProfileUnchanged ? 'not-allowed' : 'pointer'
                  }}
                >
                  {profileSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Saving Changes...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Save Profile Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Change Password Form */}
          <div className="utility-card" style={{ padding: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
              <KeyRound size={20} color="#2563eb" />
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                Change Password
              </h2>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1.25rem' }}>
              Update your account password. Use at least 6 characters.
            </p>

            {passwordError && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#991b1b',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div
                style={{
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#065f46',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="current-password" style={labelStyle}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Lock size={14} color="#64748b" /> Current Password
                  </span>
                </label>
                <input
                  id="current-password"
                  type="password"
                  name="currentPassword"
                  required
                  value={passwordForm.currentPassword}
                  onChange={handlePasswordChange}
                  placeholder="Enter current password"
                  style={inputStyle}
                />
              </div>

              <div className="grid grid-2" style={{ gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                  <label htmlFor="new-password" style={labelStyle}>
                    New Password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    name="newPassword"
                    required
                    minLength={6}
                    value={passwordForm.newPassword}
                    onChange={handlePasswordChange}
                    placeholder="At least 6 characters"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="confirm-password" style={labelStyle}>
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    name="confirmPassword"
                    required
                    minLength={6}
                    value={passwordForm.confirmPassword}
                    onChange={handlePasswordChange}
                    placeholder="Re-enter new password"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="btn btn-outline"
                  disabled={passwordSaving}
                  style={{
                    borderColor: '#2563eb',
                    color: '#2563eb'
                  }}
                >
                  {passwordSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Updating Password...
                    </>
                  ) : (
                    <>
                      <Lock size={16} />
                      Update Password
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
