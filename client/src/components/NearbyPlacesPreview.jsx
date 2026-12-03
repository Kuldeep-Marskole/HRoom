import React, { useState, useEffect, useRef, useCallback } from 'react';
import { placeService } from '../services/api';
import { searchNearbyPlacesFallback } from '../services/geocoding';
import { getPlaceTypeMeta } from '../constants/placeTypes';
import { Navigation, RefreshCw, Loader2, MapPin } from 'lucide-react';

/**
 * Dynamically fetches and displays nearby exam centers, colleges, transit hubs,
 * airports, and landmarks whenever the room's coordinates change.
 */
export default function NearbyPlacesPreview({
  latitude,
  longitude,
  city = '',
  radius = 15,
  limit = 12,
  onPlacesLoaded,
  compact = false
}) {
  const [places, setPlaces] = useState([]);
  const [syncInfo, setSyncInfo] = useState(null);
  const [activeRadius, setActiveRadius] = useState(radius);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const debounceRef = useRef(null);
  const abortRef = useRef(null);
  const reqIdRef = useRef(0);
  const onPlacesLoadedRef = useRef(onPlacesLoaded);

  useEffect(() => {
    onPlacesLoadedRef.current = onPlacesLoaded;
  }, [onPlacesLoaded]);

  const latNum = parseFloat(latitude);
  const lngNum = parseFloat(longitude);
  const hasValidCoords =
    !Number.isNaN(latNum) &&
    !Number.isNaN(lngNum) &&
    !(latNum === 0 && lngNum === 0) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180;

  const fetchNearby = useCallback(
    async ({ forceRefresh = false, radiusOverride = null } = {}) => {
      if (!hasValidCoords) {
        setPlaces([]);
        setSyncInfo(null);
        setError(null);
        if (onPlacesLoadedRef.current) onPlacesLoadedRef.current([]);
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++reqIdRef.current;

      const effectiveRadius = radiusOverride ?? activeRadius;
      setLoading(true);
      setError(null);

      try {
        const res = await placeService.getNearbyPlaces(
          {
            latitude: latNum,
            longitude: lngNum,
            radius: effectiveRadius,
            limit,
            city: city || '',
            ...(forceRefresh ? { refresh: 'true' } : {})
          },
          { signal: controller.signal }
        );

        if (reqId !== reqIdRef.current || controller.signal.aborted) return;

        let nextPlaces = res.places || [];
        const hasSchoolsOrColleges = nextPlaces.some(
          (p) => p.type === 'college' || p.type === 'exam_center'
        );
        if (!hasSchoolsOrColleges) {
          try {
            const fallback = await searchNearbyPlacesFallback(latNum, lngNum, effectiveRadius, {
              signal: controller.signal
            });
            if (!controller.signal.aborted && fallback.length > 0) {
              const seenNames = new Set(nextPlaces.map((p) => p.name.toLowerCase()));
              nextPlaces = [
                ...nextPlaces,
                ...fallback.filter((p) => !seenNames.has(p.name.toLowerCase()))
              ]
                .sort((a, b) => a.distance_km - b.distance_km)
                .slice(0, limit);
            }
          } catch {
            // Non-blocking fallback
          }
        }

        if (reqId !== reqIdRef.current || controller.signal.aborted) return;

        setPlaces(nextPlaces);
        setSyncInfo(res.sync_info || null);
        if (onPlacesLoadedRef.current) {
          onPlacesLoadedRef.current(nextPlaces);
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        if (reqId === reqIdRef.current) {
          setError(err.message || 'Could not update nearby places right now.');
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [hasValidCoords, latNum, lngNum, activeRadius, limit, city]
  );

  // Debounce automatic updates when coordinates or radius change
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    if (!hasValidCoords) {
      setPlaces([]);
      setSyncInfo(null);
      if (onPlacesLoadedRef.current) onPlacesLoadedRef.current([]);
      return;
    }

    debounceRef.current = setTimeout(() => {
      fetchNearby({ forceRefresh: false });
    }, 450);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [hasValidCoords, latNum, lngNum, activeRadius, fetchNearby]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  return (
    <div
      style={{
        marginTop: '0.9rem',
        padding: compact ? '0.85rem' : '1rem',
        borderRadius: '10px',
        border: '1px solid #dbeafe',
        backgroundColor: '#ffffff'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginBottom: '0.65rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Navigation size={15} color="#2563eb" />
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a' }}>
            Places Near Room Location
          </span>
          {hasValidCoords && (
            <span
              className="badge"
              style={{
                backgroundColor: loading ? '#eff6ff' : '#ecfdf5',
                color: loading ? '#1d4ed8' : '#047857',
                fontSize: '0.7rem'
              }}
            >
              {loading ? 'Updating...' : `${places.length} within ${activeRadius} km`}
            </span>
          )}
          {syncInfo?.source === 'live_osm' && !loading && (
            <span
              className="badge"
              style={{ backgroundColor: '#eff6ff', color: '#2563eb', fontSize: '0.68rem' }}
            >
              Live Map Sync
            </span>
          )}
        </div>

        {hasValidCoords && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <select
              aria-label="Nearby preview radius"
              value={activeRadius}
              onChange={(e) => setActiveRadius(Number(e.target.value))}
              style={{
                padding: '0.25rem 0.45rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.74rem',
                backgroundColor: '#f8fafc',
                color: '#334155',
                fontWeight: 600
              }}
            >
              <option value={5}>5 km</option>
              <option value={15}>15 km</option>
              <option value={30}>30 km</option>
              <option value={50}>50 km</option>
            </select>

            <button
              type="button"
              onClick={() => fetchNearby({ forceRefresh: true })}
              disabled={loading}
              className="btn btn-outline btn-sm"
              style={{ padding: '0.25rem 0.55rem', fontSize: '0.74rem', gap: '0.3rem' }}
              title="Refresh nearby places for pinned location"
            >
              {loading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
              Refresh
            </button>
          </div>
        )}
      </div>

      {!hasValidCoords ? (
        <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <MapPin size={14} color="#94a3b8" />
          Select a city, pick an address, or drop the pin on the map to dynamically preview nearby exam centers, colleges, and stations.
        </p>
      ) : error ? (
        <p style={{ fontSize: '0.78rem', color: '#b45309', margin: 0 }}>{error}</p>
      ) : loading && places.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: '#64748b', padding: '0.35rem 0' }}>
          <Loader2 size={14} className="animate-spin" color="#2563eb" />
          <span>Discovering nearby exam centers, colleges &amp; transit hubs around ({latNum.toFixed(4)}, {lngNum.toFixed(4)})...</span>
        </div>
      ) : places.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
          <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0 }}>
            No landmarks found within {activeRadius} km yet.
          </p>
          {activeRadius < 50 && (
            <button
              type="button"
              onClick={() => setActiveRadius(50)}
              className="btn btn-outline btn-sm"
              style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
            >
              Expand to 50 km
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: compact ? 'repeat(auto-fit, minmax(200px, 1fr))' : 'repeat(auto-fit, minmax(225px, 1fr))',
            gap: '0.55rem'
          }}
        >
          {places.map((place) => {
            const meta = getPlaceTypeMeta(place.type);
            return (
              <div
                key={place.id || `${place.name}-${place.latitude}`}
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '0.55rem 0.7rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', marginBottom: '0.2rem' }}>
                  <span
                    style={{
                      backgroundColor: meta.badgeBg,
                      color: meta.badgeColor,
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontSize: '0.66rem',
                      fontWeight: 700
                    }}
                  >
                    {meta.label}
                  </span>
                  <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#2563eb' }}>
                    {place.distance_km} km
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '0.79rem',
                    fontWeight: 700,
                    color: '#0f172a',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                  title={place.name}
                >
                  {place.name}
                </div>
                {place.travel_estimates && (
                  <div style={{ fontSize: '0.69rem', color: '#64748b', marginTop: '0.2rem' }}>
                    🚶 {place.travel_estimates.walkTime} &bull; 🛺 {place.travel_estimates.driveTime}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
