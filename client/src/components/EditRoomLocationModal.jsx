import React, { useState, useEffect, useRef, useCallback } from 'react';
import { roomService } from '../services/api';
import { searchAddresses, searchCities, reverseGeocode } from '../services/geocoding';
import LocationPickerMap from './LocationPickerMap';
import NearbyPlacesPreview from './NearbyPlacesPreview';
import {
  MapPin,
  LocateFixed,
  Loader2,
  AlertCircle,
  Search,
  X,
  Check
} from 'lucide-react';

/**
 * Modal for hostel owners to update an existing room's location & preview dynamically updated nearby places.
 */
export default function EditRoomLocationModal({ room, onClose, onSaved }) {
  const [form, setForm] = useState({
    address: room?.address || '',
    city: room?.city || '',
    state: room?.state || '',
    pincode: room?.pincode || '',
    landmark: room?.landmark || '',
    latitude: room?.latitude !== undefined && room?.latitude !== null ? String(room.latitude) : '',
    longitude: room?.longitude !== undefined && room?.longitude !== null ? String(room.longitude) : ''
  });

  const [mapZoomState, setMapZoomState] = useState({ zoom: 14, key: 1 });
  const [nearbyPlaces, setNearbyPlaces] = useState([]);

  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);

  const [citySuggestions, setCitySuggestions] = useState([]);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);

  const [reverseSuggestion, setReverseSuggestion] = useState(null);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const addressTimerRef = useRef(null);
  const addressAbortRef = useRef(null);
  const skipAddressRef = useRef(true);
  const cityTimerRef = useRef(null);
  const cityAbortRef = useRef(null);
  const skipCityRef = useRef(true);
  const reverseAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (addressTimerRef.current) clearTimeout(addressTimerRef.current);
      if (addressAbortRef.current) addressAbortRef.current.abort();
      if (cityTimerRef.current) clearTimeout(cityTimerRef.current);
      if (cityAbortRef.current) cityAbortRef.current.abort();
      if (reverseAbortRef.current) reverseAbortRef.current.abort();
    };
  }, []);

  // Address autocomplete
  useEffect(() => {
    if (skipAddressRef.current) {
      skipAddressRef.current = false;
      return;
    }
    if (addressTimerRef.current) clearTimeout(addressTimerRef.current);

    const query = form.address.trim();
    if (query.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    addressTimerRef.current = setTimeout(async () => {
      if (addressAbortRef.current) addressAbortRef.current.abort();
      const controller = new AbortController();
      addressAbortRef.current = controller;
      setIsSearchingAddress(true);
      try {
        const results = await searchAddresses(query, { signal: controller.signal, limit: 5 });
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setShowSuggestions(results.length > 0);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } finally {
        if (!controller.signal.aborted) setIsSearchingAddress(false);
      }
    }, 400);
  }, [form.address]);

  // City autocomplete
  useEffect(() => {
    if (skipCityRef.current) {
      skipCityRef.current = false;
      return;
    }
    if (cityTimerRef.current) clearTimeout(cityTimerRef.current);

    const query = form.city.trim();
    if (query.length < 2) {
      setCitySuggestions([]);
      setShowCitySuggestions(false);
      return;
    }

    cityTimerRef.current = setTimeout(async () => {
      if (cityAbortRef.current) cityAbortRef.current.abort();
      const controller = new AbortController();
      cityAbortRef.current = controller;
      try {
        const results = await searchCities(query, { signal: controller.signal, limit: 5 });
        if (!controller.signal.aborted) {
          setCitySuggestions(results);
          setShowCitySuggestions(results.length > 0);
        }
      } catch {
        if (!controller.signal.aborted) {
          setCitySuggestions([]);
          setShowCitySuggestions(false);
        }
      }
    }, 350);
  }, [form.city]);

  const handlePinMove = useCallback(async (lat, lng) => {
    setForm((prev) => ({
      ...prev,
      latitude: Number(lat).toFixed(6),
      longitude: Number(lng).toFixed(6)
    }));

    if (reverseAbortRef.current) reverseAbortRef.current.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setIsReverseGeocoding(true);
    try {
      const suggestion = await reverseGeocode(lat, lng, { signal: controller.signal });
      if (!controller.signal.aborted) {
        setReverseSuggestion(suggestion || null);
      }
    } catch {
      if (!controller.signal.aborted) setReverseSuggestion(null);
    } finally {
      if (!controller.signal.aborted) setIsReverseGeocoding(false);
    }
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setError(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setMapZoomState((prev) => ({ zoom: 16, key: prev.key + 1 }));
        handlePinMove(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setIsLocating(false);
        setError('Could not access current location. Please drag the pin or search address.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.address.trim() || !form.city.trim()) {
      setError('Address and city are required.');
      return;
    }
    if (form.landmark.trim().length > 100) {
      setError('Landmark must be 100 characters or fewer.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await roomService.updateRoom(room.id, {
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        landmark: form.landmark.trim(),
        latitude: form.latitude,
        longitude: form.longitude
      });
      if (onSaved) onSaved(res.room);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update room location.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Room Location"
      onClick={() => !saving && onClose()}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          maxWidth: '760px',
          width: '100%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
        }}
      >
        <div
          style={{
            padding: '1rem 1.35rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem'
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <MapPin size={18} color="#2563eb" /> Update Room Location
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {room?.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close location modal"
            style={{
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#334155',
              flexShrink: 0
            }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
          <div style={{ padding: '1.2rem 1.35rem', overflowY: 'auto' }}>
            {error && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.65rem 0.9rem',
                  color: '#991b1b',
                  fontSize: '0.82rem',
                  marginBottom: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Move the pin or search an address to automatically refresh nearby places.
              </span>
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={isLocating}
                className="btn btn-outline btn-sm"
                style={{ fontSize: '0.76rem' }}
              >
                {isLocating ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} color="#2563eb" />}
                {isLocating ? 'Locating...' : 'Use my location'}
              </button>
            </div>

            {/* Address Search */}
            <div style={{ position: 'relative', marginBottom: '0.85rem' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem', color: '#334155' }}>
                Address *
              </label>
              <div style={{ position: 'relative' }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => {
                    skipAddressRef.current = false;
                    setForm((prev) => ({ ...prev, address: e.target.value }));
                  }}
                  style={{
                    width: '100%',
                    padding: '0.55rem 2rem 0.55rem 2rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.86rem'
                  }}
                />
                {isSearchingAddress && (
                  <Loader2 size={14} className="animate-spin" color="#2563eb" style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                )}
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    right: 0,
                    zIndex: 30,
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px -5px rgba(15,23,42,0.15)',
                    maxHeight: '190px',
                    overflowY: 'auto'
                  }}
                >
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        skipAddressRef.current = true;
                        skipCityRef.current = true;
                        setForm((prev) => ({
                          ...prev,
                          address: item.address || item.displayName,
                          city: item.city || prev.city,
                          state: item.state || prev.state,
                          pincode: item.pincode || prev.pincode,
                          latitude: item.lat.toFixed(6),
                          longitude: item.lng.toFixed(6)
                        }));
                        setShowSuggestions(false);
                        setReverseSuggestion(null);
                        setMapZoomState((prev) => ({ zoom: 16, key: prev.key + 1 }));
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.55rem 0.8rem',
                        border: 'none',
                        borderBottom: '1px solid #f1f5f9',
                        backgroundColor: '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0f172a' }}>{item.address || item.displayName}</div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {[item.city, item.state, item.pincode].filter(Boolean).join(', ')}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* City / State / Pincode */}
            <div className="grid grid-3" style={{ gap: '0.75rem', marginBottom: '0.85rem' }}>
              <div style={{ position: 'relative' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem', color: '#334155' }}>
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => {
                    skipCityRef.current = false;
                    setForm((prev) => ({ ...prev, city: e.target.value }));
                  }}
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
                />
                {showCitySuggestions && citySuggestions.length > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 4px)',
                      left: 0,
                      right: 0,
                      zIndex: 25,
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      boxShadow: '0 10px 25px -5px rgba(15,23,42,0.15)',
                      maxHeight: '160px',
                      overflowY: 'auto'
                    }}
                  >
                    {citySuggestions.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          skipCityRef.current = true;
                          setForm((prev) => ({
                            ...prev,
                            city: c.city,
                            state: c.state || prev.state,
                            latitude: c.lat.toFixed(6),
                            longitude: c.lng.toFixed(6)
                          }));
                          setShowCitySuggestions(false);
                          setMapZoomState((prev) => ({ zoom: 12, key: prev.key + 1 }));
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '0.5rem 0.75rem',
                          border: 'none',
                          borderBottom: '1px solid #f1f5f9',
                          backgroundColor: '#ffffff',
                          cursor: 'pointer',
                          fontSize: '0.82rem'
                        }}
                      >
                        <strong>{c.city}</strong> {c.state ? <span style={{ color: '#64748b' }}>({c.state})</span> : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem', color: '#334155' }}>
                  State
                </label>
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem', color: '#334155' }}>
                  Pincode
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={form.pincode}
                  onChange={(e) => setForm((prev) => ({ ...prev, pincode: e.target.value }))}
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '0.85rem' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem', color: '#334155' }}>
                Landmark (Optional)
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.landmark}
                onChange={(e) => setForm((prev) => ({ ...prev, landmark: e.target.value.slice(0, 100) }))}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              />
            </div>

            {/* Interactive Map */}
            <LocationPickerMap
              latitude={form.latitude}
              longitude={form.longitude}
              targetZoom={mapZoomState.zoom}
              zoomKey={mapZoomState.key}
              nearbyPlaces={nearbyPlaces}
              onPinMove={handlePinMove}
            />

            {/* Reverse Geocode Suggestion */}
            {(isReverseGeocoding || reverseSuggestion) && (
              <div
                style={{
                  marginTop: '0.75rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #bfdbfe',
                  backgroundColor: '#eff6ff',
                  fontSize: '0.8rem',
                  color: '#1e3a8a'
                }}
              >
                {isReverseGeocoding ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Loader2 size={14} className="animate-spin" /> Looking up pinned address...
                  </span>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div>
                      <strong>Suggested address:</strong> {reverseSuggestion.address || reverseSuggestion.displayName}
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          skipAddressRef.current = true;
                          skipCityRef.current = true;
                          setForm((prev) => ({
                            ...prev,
                            address: reverseSuggestion.address || reverseSuggestion.displayName || prev.address,
                            city: reverseSuggestion.city || prev.city,
                            state: reverseSuggestion.state || prev.state,
                            pincode: reverseSuggestion.pincode || prev.pincode
                          }));
                          setReverseSuggestion(null);
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.72rem' }}
                      >
                        <Check size={12} /> Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => setReverseSuggestion(null)}
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: '0.72rem', backgroundColor: '#ffffff' }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Dynamic Live Nearby Places Preview */}
            <NearbyPlacesPreview
              latitude={form.latitude}
              longitude={form.longitude}
              city={form.city}
              onPlacesLoaded={setNearbyPlaces}
              compact
            />
          </div>

          <div
            style={{
              padding: '0.9rem 1.35rem',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.6rem'
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn btn-outline btn-sm"
              style={{ backgroundColor: '#ffffff' }}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Saving Location...
                </>
              ) : (
                <>
                  <Check size={14} /> Save Location
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
