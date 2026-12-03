import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { roomService, placeService } from '../services/api';
import { searchNearbyPlacesFallback } from '../services/geocoding';
import { useAuth } from '../context/AuthContext';
import { getAmenityMeta } from '../constants/amenities';
import { PLACE_FILTER_TABS, getPlaceTypeMeta } from '../constants/placeTypes';
import { calculateStayDays } from '../utils/dateUtils';
import RoomMap from '../components/RoomMap';
import RoomAvailabilityCalendar from '../components/RoomAvailabilityCalendar';
import BookingModal from '../components/BookingModal';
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
  XCircle,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Share2,
  Check,
  Wifi,
  BookOpen,
  Droplets,
  Zap,
  Bath,
  Clock,
  Sparkles,
  MessageCircle,
  Navigation,
  RefreshCw,
  School,
  Train,
  Building
} from 'lucide-react';

export default function RoomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [room, setRoom] = useState(null);
  const [similarRooms, setSimilarRooms] = useState([]);
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [categorizedPlaces, setCategorizedPlaces] = useState(null);
  const [nearbyRadius, setNearbyRadius] = useState(30);
  const [placeTypeFilter, setPlaceTypeFilter] = useState('all');
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbySyncInfo, setNearbySyncInfo] = useState(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);
  const [showAllNearby, setShowAllNearby] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedDates, setSelectedDates] = useState({ checkIn: '', checkOut: '' });
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const nearbyAbortRef = useRef(null);
  const lastSyncRef = useRef(0);

  const fetchNearbyPlaces = useCallback(
    async ({ radius = nearbyRadius, refresh = false } = {}) => {
      if (nearbyAbortRef.current) {
        nearbyAbortRef.current.abort();
      }
      const controller = new AbortController();
      nearbyAbortRef.current = controller;

      setNearbyLoading(true);
      try {
        const placeRes = await placeService.getRoomNearbyPlaces(
          id,
          {
            radius,
            limit: 24,
            ...(refresh ? { refresh: 'true' } : {})
          },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;

        let nextPlaces = placeRes.places || [];
        let nextCategorized = placeRes.categorized || null;

        const hasEduOrExam = nextPlaces.some(
          (p) => p.type === 'college' || p.type === 'exam_center'
        );
        if (!hasEduOrExam && placeRes.latitude && placeRes.longitude) {
          try {
            const fallback = await searchNearbyPlacesFallback(
              placeRes.latitude,
              placeRes.longitude,
              radius,
              { signal: controller.signal }
            );
            if (!controller.signal.aborted && fallback.length > 0) {
              const seenNames = new Set(nextPlaces.map((p) => p.name.toLowerCase()));
              nextPlaces = [
                ...nextPlaces,
                ...fallback.filter((p) => !seenNames.has(p.name.toLowerCase()))
              ].sort((a, b) => a.distance_km - b.distance_km);

              nextCategorized = {
                exam_centers: nextPlaces.filter((p) => p.type === 'exam_center'),
                colleges: nextPlaces.filter((p) => p.type === 'college'),
                railway: nextPlaces.filter((p) => p.type === 'railway'),
                airports: nextPlaces.filter((p) => p.type === 'airport'),
                attractions: nextPlaces.filter((p) => p.type === 'attraction')
              };
            }
          } catch {
            // Non-blocking fallback
          }
        }

        if (controller.signal.aborted) return;

        setNearbyPlaces(nextPlaces);
        setCategorizedPlaces(nextCategorized);
        setNearbySyncInfo(placeRes.sync_info || null);
        lastSyncRef.current = Date.now();
      } catch (err) {
        if (err.name === 'CanceledError' || err.name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        // Non-blocking
      } finally {
        if (!controller.signal.aborted) {
          setNearbyLoading(false);
        }
      }
    },
    [id, nearbyRadius]
  );

  const fetchRoomAndData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await roomService.getRoomById(id);
      setRoom(res.room);
      setActiveImage(0);

      // Fetch nearby places with dynamic discovery & distance calculations
      await fetchNearbyPlaces({ radius: nearbyRadius, refresh: false });

      // Fetch similar rooms in the same city
      try {
        const simRes = await roomService.getSimilarRooms(id);
        setSimilarRooms(simRes.rooms || []);
      } catch {
        // Non-blocking
      }
    } catch (err) {
      setError(err.message || 'Room not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedDates({ checkIn: '', checkOut: '' });
    setPlaceTypeFilter('all');
    setSelectedPlaceId(null);
    setShowAllNearby(false);
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    if (!authLoading) {
      fetchRoomAndData();
    }
    return () => {
      if (nearbyAbortRef.current) nearbyAbortRef.current.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id, authLoading]);

  // Dynamically refresh room location & nearby places when returning to tab if stale (>30s)
  useEffect(() => {
    const handleFocusRefresh = async () => {
      if (!room || Date.now() - lastSyncRef.current < 30000) return;
      try {
        const res = await roomService.getRoomById(id);
        if (res?.room) {
          const moved =
            Math.abs(parseFloat(res.room.latitude) - parseFloat(room.latitude)) > 0.0001 ||
            Math.abs(parseFloat(res.room.longitude) - parseFloat(room.longitude)) > 0.0001;
          setRoom(res.room);
          if (moved) {
            fetchNearbyPlaces({ radius: nearbyRadius, refresh: true });
          }
        }
      } catch {
        // Non-blocking
      }
    };

    window.addEventListener('focus', handleFocusRefresh);
    return () => window.removeEventListener('focus', handleFocusRefresh);
  }, [id, room, nearbyRadius, fetchNearbyPlaces]);

  const displayedNearbyPlaces = useMemo(() => {
    if (placeTypeFilter === 'all') return nearbyPlaces;
    return nearbyPlaces.filter((p) => p.type === placeTypeFilter);
  }, [nearbyPlaces, placeTypeFilter]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!lightboxOpen) return;
      const imagesCount = room?.images?.length || 1;
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') setActiveImage((prev) => (prev + 1) % imagesCount);
      if (e.key === 'ArrowLeft') setActiveImage((prev) => (prev - 1 + imagesCount) % imagesCount);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, room]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '6rem 1rem', textAlign: 'center', color: '#64748b' }}>
        <Loader2 size={38} className="animate-spin" style={{ margin: '0 auto 1rem', color: '#2563eb' }} />
        <p style={{ fontWeight: 600, fontSize: '1rem' }}>Loading room gallery &amp; details...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="container" style={{ padding: '5rem 1rem', maxWidth: '500px', textAlign: 'center' }}>
        <div className="card" style={{ padding: '2.5rem' }}>
          <AlertCircle size={40} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.5rem' }}>Room Not Found</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            {error || 'The requested room listing does not exist or has been removed.'}
          </p>
          <Link to="/rooms" className="btn btn-primary">
            Explore All Rooms
          </Link>
        </div>
      </div>
    );
  }

  const images = room.images && room.images.length > 0
    ? room.images
    : ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80'];

  const nextImage = (e) => {
    e?.stopPropagation();
    setActiveImage((prev) => (prev + 1) % images.length);
  };

  const prevImage = (e) => {
    e?.stopPropagation();
    setActiveImage((prev) => (prev - 1 + images.length) % images.length);
  };

  const cleanPhone = room.owner_phone ? room.owner_phone.replace(/\D/g, '') : '';
  const whatsappUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
    `Hello ${room.owner_name}, I saw your listing for "${room.title}" in ${room.city} on StayNight. Is it available for an entrance exam stay?`
  )}`;

  return (
    <div style={{ backgroundColor: '#f8fafc', padding: '2rem 0 5rem' }}>
      <div className="container">
        {/* Navigation Breadcrumb Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <Link to="/rooms" className="btn btn-outline btn-sm" style={{ display: 'inline-flex', gap: '0.35rem' }}>
            <ArrowLeft size={16} /> Back to Search
          </Link>

          <button
            type="button"
            onClick={handleCopyLink}
            className="btn btn-outline btn-sm"
            style={{ display: 'inline-flex', gap: '0.4rem', color: copiedLink ? '#10b981' : '#475569' }}
          >
            {copiedLink ? <Check size={14} color="#10b981" /> : <Share2 size={14} />}
            <span>{copiedLink ? 'Link Copied!' : 'Share Listing'}</span>
          </button>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-3" style={{ gap: '2rem', alignItems: 'start' }}>
          {/* Left Column (2 Columns Wide): Gallery, Details, Amenities */}
          <div style={{ gridColumn: 'span 2' }}>
            {/* Interactive Photo Viewer */}
            <div
              style={{
                position: 'relative',
                borderRadius: '14px',
                overflow: 'hidden',
                height: '420px',
                backgroundColor: '#0f172a',
                marginBottom: '1rem',
                border: '1px solid #e2e8f0',
                cursor: 'pointer'
              }}
              onClick={() => setLightboxOpen(true)}
            >
              <img
                src={images[activeImage] || images[0]}
                alt={`${room.title} - photo ${activeImage + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  e.target.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                }}
              />

              {/* Prev / Next Carousel Buttons */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      backgroundColor: 'rgba(15, 23, 42, 0.75)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '50%',
                      width: '38px',
                      height: '38px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                    title="Previous Photo"
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <button
                    type="button"
                    onClick={nextImage}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      backgroundColor: 'rgba(15, 23, 42, 0.75)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '50%',
                      width: '38px',
                      height: '38px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                    title="Next Photo"
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}

              {/* Photo Counter Pill */}
              <div style={{ position: 'absolute', bottom: '12px', right: '12px', display: 'flex', gap: '0.5rem' }}>
                <span className="badge" style={{ backgroundColor: 'rgba(0,0,0,0.7)', color: 'white', fontSize: '0.75rem' }}>
                  Photo {activeImage + 1} of {images.length}
                </span>
                <span className="badge" style={{ backgroundColor: 'rgba(0,0,0,0.7)', color: 'white', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                  <Maximize2 size={12} /> Click to Enlarge
                </span>
              </div>
            </div>

            {/* Thumbnail Strip */}
            {images.length > 1 && (
              <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.75rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    style={{
                      width: '90px',
                      height: '65px',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: activeImage === idx ? '3px solid #2563eb' : '2px solid transparent',
                      padding: 0,
                      cursor: 'pointer',
                      flexShrink: 0,
                      opacity: activeImage === idx ? 1 : 0.65,
                      transition: 'opacity 0.15s ease'
                    }}
                  >
                    <img src={img} alt={`thumb-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
            )}

            {/* Title & Key Badges */}
            <div style={{ marginBottom: '1.75rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                {!room.is_available ? (
                  <span className="badge badge-accent">
                    <XCircle size={12} /> Currently Unavailable
                  </span>
                ) : room.is_occupied_today ? (
                  <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>
                    <Clock size={12} /> Booked Today (Free from {room.occupied_until})
                  </span>
                ) : (
                  <span className="badge badge-success">
                    <CheckCircle2 size={12} /> Available Now
                  </span>
                )}
                <span className="badge badge-primary">
                  <Users size={12} />
                  {room.gender_allowed === 'any' ? 'All Genders Allowed' : `${room.gender_allowed.toUpperCase()} Only`}
                </span>
                <span className="badge badge-accent">
                  <MapPin size={12} /> {room.city}
                </span>
                <span className="badge" style={{ backgroundColor: '#ecfdf5', color: '#065f46' }}>
                  <ShieldCheck size={12} /> Verified Hostel Partner
                </span>
              </div>

              <h1 style={{ fontSize: '1.875rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem', lineHeight: 1.25 }}>
                {room.title}
              </h1>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.95rem' }}>
                <MapPin size={18} color="#2563eb" style={{ flexShrink: 0 }} />
                <span>{[room.address, room.city, room.state, room.pincode].filter(Boolean).join(', ')}</span>
              </div>
              {room.landmark && (
                <div style={{ color: '#475569', fontSize: '0.85rem', marginTop: '0.35rem', paddingLeft: '1.6rem' }}>
                  <strong>Landmark:</strong> {room.landmark}
                </div>
              )}
            </div>

            {/* Room Amenities Grid */}
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles size={18} color="#2563eb" /> Room Amenities &amp; Facilities
              </h3>

              {Array.isArray(room.amenities) && room.amenities.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                  {room.amenities.map((amenity) => {
                    const { Icon, label } = getAmenityMeta(amenity);
                    return (
                      <div key={amenity} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#334155', fontSize: '0.875rem' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', flexShrink: 0 }}>
                          <Icon size={16} />
                        </div>
                        <span>{label}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
                  No specific amenities listed by the host yet. Contact the host directly to confirm included facilities.
                </p>
              )}
            </div>

            {/* Description */}
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>About this stay</h3>
              <p style={{ color: '#475569', lineHeight: 1.6, whiteSpace: 'pre-line', fontSize: '0.925rem' }}>
                {room.description || 'Clean, peaceful, and secure basic accommodation designed specifically for students taking exams and solo budget travelers needing 1–2 nights of stay.'}
              </p>
            </div>

            {/* House Rules & Important Guidelines */}
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={18} color="#2563eb" /> Check-in &amp; Guidelines
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
                <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>CHECK-IN TIME</span>
                  <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>11:00 AM onwards</p>
                </div>
                <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>CHECK-OUT TIME</span>
                  <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>10:00 AM</p>
                </div>
              </div>
              <ul style={{ paddingLeft: '1.25rem', color: '#64748b', fontSize: '0.85rem', lineHeight: 1.6 }}>
                <li>A valid Student ID or Government ID (Aadhaar / Voter ID / Passport) is required at check-in.</li>
                <li>Strict quiet study hours observed between 10:00 PM and 6:00 AM.</li>
                <li>Smoking, alcohol, and disruptive conduct are strictly prohibited.</li>
              </ul>
            </div>

            {/* Phase 4: Dynamic Nearby Exam Hubs & Distance Calculations */}
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                    <Navigation size={18} color="#2563eb" />
                    Nearby Exam Centers &amp; Transit Hubs
                  </h3>
                  {nearbySyncInfo?.source === 'live_osm' && (
                    <span className="badge" style={{ backgroundColor: '#ecfdf5', color: '#047857', fontSize: '0.7rem' }}>
                      Live Map Sync
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <select
                    aria-label="Search radius"
                    value={nearbyRadius}
                    onChange={(e) => {
                      const nextRadius = Number(e.target.value);
                      setNearbyRadius(nextRadius);
                      setShowAllNearby(false);
                      fetchNearbyPlaces({ radius: nextRadius, refresh: false });
                    }}
                    disabled={nearbyLoading}
                    style={{
                      padding: '0.32rem 0.6rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: '#334155',
                      backgroundColor: '#f8fafc'
                    }}
                  >
                    <option value={5}>Within 5 km</option>
                    <option value={15}>Within 15 km</option>
                    <option value={30}>Within 30 km</option>
                    <option value={50}>Within 50 km</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => fetchNearbyPlaces({ radius: nearbyRadius, refresh: true })}
                    disabled={nearbyLoading}
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: '0.78rem', gap: '0.3rem' }}
                    title="Refresh nearby places from live map data"
                  >
                    {nearbyLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                    {nearbyLoading ? 'Updating...' : 'Refresh'}
                  </button>
                </div>
              </div>

              <p style={{ color: '#64748b', fontSize: '0.84rem', marginBottom: '0.9rem' }}>
                Calculated straight-line &amp; commute travel times from this hostel
                {nearbySyncInfo?.updated_at && (
                  <span style={{ color: '#94a3b8' }}>
                    {' '}&bull; Updated {new Date(nearbySyncInfo.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </p>

              {/* Category Filter Pills */}
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                {PLACE_FILTER_TABS.map((tab) => {
                  const count =
                    tab.id === 'all'
                      ? nearbyPlaces.length
                      : categorizedPlaces?.[tab.categoryKey]?.length ??
                        nearbyPlaces.filter((p) => p.type === tab.id).length;
                  const isActive = placeTypeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setPlaceTypeFilter(tab.id);
                        setShowAllNearby(false);
                      }}
                      className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}`}
                      style={{ fontSize: '0.75rem', padding: '0.28rem 0.65rem', gap: '0.35rem' }}
                    >
                      <span>{tab.label}</span>
                      <span
                        style={{
                          backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : '#f1f5f9',
                          color: isActive ? '#ffffff' : '#475569',
                          padding: '0 6px',
                          borderRadius: '10px',
                          fontSize: '0.68rem',
                          fontWeight: 700
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {nearbyLoading && nearbyPlaces.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b', fontSize: '0.86rem', padding: '1rem 0' }}>
                  <Loader2 size={16} className="animate-spin" color="#2563eb" />
                  <span>Discovering nearby exam centers, colleges &amp; transit hubs...</span>
                </div>
              ) : displayedNearbyPlaces.length === 0 ? (
                <div style={{ backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '8px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <span style={{ color: '#64748b', fontSize: '0.84rem' }}>
                    No {placeTypeFilter === 'all' ? 'places' : PLACE_FILTER_TABS.find((t) => t.id === placeTypeFilter)?.label.toLowerCase()} found within {nearbyRadius} km.
                  </span>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {placeTypeFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setPlaceTypeFilter('all')}
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: '0.75rem', backgroundColor: '#ffffff' }}
                      >
                        Show All Types
                      </button>
                    )}
                    {nearbyRadius < 50 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNearbyRadius(50);
                          fetchNearbyPlaces({ radius: 50, refresh: false });
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.75rem' }}
                      >
                        Expand to 50 km
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem' }}>
                    {(showAllNearby ? displayedNearbyPlaces : displayedNearbyPlaces.slice(0, 9)).map((place) => {
                      const meta = getPlaceTypeMeta(place.type);
                      const isSelected = String(selectedPlaceId) === String(place.id);
                      return (
                        <button
                          key={place.id || `${place.name}-${place.latitude}`}
                          type="button"
                          onClick={() => setSelectedPlaceId(place.id)}
                          style={{
                            textAlign: 'left',
                            backgroundColor: isSelected ? '#eff6ff' : '#f8fafc',
                            border: isSelected ? '1px solid #3b82f6' : '1px solid #e2e8f0',
                            borderRadius: '8px',
                            padding: '0.85rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            transition: 'border-color 0.15s ease, background-color 0.15s ease'
                          }}
                        >
                          <div style={{ width: '100%' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                              <span
                                style={{
                                  backgroundColor: meta.badgeBg,
                                  color: meta.badgeColor,
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700
                                }}
                              >
                                {meta.label}
                              </span>
                              <span style={{ fontWeight: 800, color: '#2563eb', fontSize: '0.9rem' }}>
                                {place.distance_km} km
                              </span>
                            </div>
                            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a', margin: '0 0 0.25rem' }}>
                              {place.name}
                            </h4>
                          </div>

                          {place.travel_estimates && (
                            <div style={{ width: '100%', display: 'flex', gap: '0.75rem', fontSize: '0.75rem', color: '#64748b', marginTop: '0.5rem', paddingTop: '0.4rem', borderTop: '1px dashed #e2e8f0' }}>
                              <span>🚶 {place.travel_estimates.walkTime}</span>
                              <span>&bull;</span>
                              <span>🛺 {place.travel_estimates.driveTime}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {displayedNearbyPlaces.length > 9 && (
                    <div style={{ marginTop: '0.9rem', textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setShowAllNearby((prev) => !prev)}
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: '0.78rem' }}
                      >
                        {showAllNearby
                          ? 'Show Top 9 Places'
                          : `View All ${displayedNearbyPlaces.length} Nearby Places`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Interactive Leaflet Location Map */}
            <div style={{ marginBottom: '1.5rem' }}>
              <RoomMap room={room} nearbyPlaces={displayedNearbyPlaces} selectedPlaceId={selectedPlaceId} />
            </div>
          </div>

          {/* Right Column (1 Column Wide): Pricing, Availability Calendar & Booking Box */}
          <div>
            <div className="utility-card" style={{ padding: '1.35rem', position: 'sticky', top: '5rem' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem', marginBottom: '1rem' }}>
                <span style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>
                  ₹{room.price_per_night}
                </span>
                <span style={{ color: '#64748b', fontSize: '0.9rem' }}>/ night</span>
              </div>

              <div style={{ borderTop: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9', padding: '0.75rem 0', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.84rem' }}>
                  <span style={{ color: '#64748b' }}>Stay Duration</span>
                  <span style={{ fontWeight: 600 }}>1–15 Days Max Stay</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.84rem' }}>
                  <span style={{ color: '#64748b' }}>Gender Allowed</span>
                  <span style={{ fontWeight: 600 }}>{room.gender_allowed.toUpperCase()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                  <span style={{ color: '#64748b' }}>Host Verification</span>
                  <span style={{ color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ShieldCheck size={14} /> Verified Partner
                  </span>
                </div>
              </div>

              {/* Host Contact Box */}
              <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid #e2e8f0' }}>
                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', marginBottom: '0.3rem' }}>
                  HOST / MANAGER DETAILS
                </p>
                <p style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>{room.owner_name}</p>

                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
                  <a
                    href={`tel:${room.owner_phone}`}
                    className="btn btn-outline btn-sm"
                    style={{ flex: 1, fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
                  >
                    <Phone size={13} /> Call Host
                  </a>
                  {room.owner_phone && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1, fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', color: '#16a34a', borderColor: '#bbf7d0' }}
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  )}
                </div>
              </div>

              {/* Compact Availability & Reservations Calendar */}
              <div id="availability-calendar" style={{ marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>
                    Availability Calendar
                  </span>
                  {selectedDates.checkIn && selectedDates.checkOut && (
                    <button
                      type="button"
                      onClick={() => setSelectedDates({ checkIn: '', checkOut: '' })}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: '#64748b',
                        cursor: 'pointer'
                      }}
                    >
                      Clear dates
                    </button>
                  )}
                </div>

                <RoomAvailabilityCalendar
                  room={room}
                  selectedCheckIn={selectedDates.checkIn}
                  selectedCheckOut={selectedDates.checkOut}
                  onSelectRange={(checkIn, checkOut) => setSelectedDates({ checkIn, checkOut })}
                  compact
                />
              </div>

              {/* Booking CTA */}
              <button
                disabled={!room.is_available}
                className="btn btn-primary btn-lg"
                style={{ width: '100%', marginBottom: '0.75rem', gap: '0.5rem' }}
                onClick={() => setBookingModalOpen(true)}
              >
                <CalendarCheck size={18} />
                {!room.is_available
                  ? 'Currently Unavailable'
                  : selectedDates.checkIn && selectedDates.checkOut
                  ? `Book ${selectedDates.checkIn} → ${selectedDates.checkOut} (${calculateStayDays(selectedDates.checkIn, selectedDates.checkOut)}n)`
                  : room.is_occupied_today
                  ? `Book Free Dates (From ${room.occupied_until})`
                  : 'Book Exam Stay (Instant Confirm)'}
              </button>

              <p style={{ fontSize: '0.75rem', color: '#94a3b8', textAlign: 'center' }}>
                🔒 Safe booking &bull; Instant SMS confirmation &bull; No deposit
              </p>
            </div>
          </div>
        </div>

        {/* Similar Rooms in the Same City (Phase 3 Feature) */}
        {similarRooms.length > 0 && (
          <div style={{ marginTop: '4rem', paddingTop: '2.5rem', borderTop: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                  Other Available Stays in {room.city}
                </h2>
                <p style={{ color: '#64748b', fontSize: '0.85rem' }}>
                  Explore more budget-friendly verified student rooms in the same area
                </p>
              </div>
              <Link to={`/rooms?city=${encodeURIComponent(room.city)}`} className="btn btn-outline btn-sm">
                View All in {room.city} &rarr;
              </Link>
            </div>

            <div className="grid grid-3" style={{ gap: '1.25rem' }}>
              {similarRooms.map((simRoom) => (
                <Link
                  key={simRoom.id}
                  to={`/rooms/${simRoom.id}`}
                  className="card"
                  style={{ display: 'flex', flexDirection: 'column' }}
                >
                  <div style={{ height: '160px', position: 'relative', overflow: 'hidden', backgroundColor: '#e2e8f0' }}>
                    <img
                      src={simRoom.images?.[0] || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'}
                      alt={simRoom.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div style={{ position: 'absolute', bottom: '8px', left: '8px' }}>
                      <span className="badge" style={{ backgroundColor: 'rgba(0,0,0,0.8)', color: 'white', fontWeight: 700 }}>
                        ₹{simRoom.price_per_night} / night
                      </span>
                    </div>
                  </div>
                  <div style={{ padding: '1rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.3rem', color: '#0f172a' }}>
                      {simRoom.title}
                    </h4>
                    <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {simRoom.address}, {simRoom.city}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && (
        <div
          onClick={() => setLightboxOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              backgroundColor: 'rgba(255,255,255,0.2)',
              border: 'none',
              borderRadius: '50%',
              width: '44px',
              height: '44px',
              color: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={24} />
          </button>

          {/* Lightbox Main Image */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '90vw', maxHeight: '85vh', position: 'relative' }}
          >
            <img
              src={images[activeImage]}
              alt={`Full size ${activeImage + 1}`}
              style={{ maxWidth: '100%', maxHeight: '85vh', objectFit: 'contain', borderRadius: '8px' }}
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  style={{
                    position: 'absolute',
                    left: '-20px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    backgroundColor: 'rgba(255,255,255,0.9)',
                    border: 'none',
                    borderRadius: '50%',
                    width: '42px',
                    height: '42px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
                  }}
                >
                  <ChevronLeft size={24} color="#0f172a" />
                </button>

                <button
                  type="button"
                  onClick={nextImage}
                  style={{
                    position: 'absolute',
                    right: '-20px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    backgroundColor: 'rgba(255,255,255,0.9)',
                    border: 'none',
                    borderRadius: '50%',
                    width: '42px',
                    height: '42px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
                  }}
                >
                  <ChevronRight size={24} color="#0f172a" />
                </button>
              </>
            )}

            <div style={{ textAlign: 'center', color: 'white', marginTop: '0.75rem', fontSize: '0.85rem' }}>
              Photo {activeImage + 1} of {images.length} &bull; Use Left / Right arrow keys or Esc to close
            </div>
          </div>
        </div>
      )}

      {/* Instant Booking Modal with Razorpay Checkout (Phase 5) */}
      <BookingModal
        room={room}
        isOpen={bookingModalOpen}
        initialCheckIn={selectedDates.checkIn}
        initialCheckOut={selectedDates.checkOut}
        onClose={() => setBookingModalOpen(false)}
        onBookingConfirmed={async () => {
          setSelectedDates({ checkIn: '', checkOut: '' });
          try {
            const res = await roomService.getRoomById(id);
            if (res?.room) setRoom(res.room);
          } catch {
            // Non-blocking
          }
        }}
      />
    </div>
  );
}
