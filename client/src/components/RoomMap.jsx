import React, { useEffect, useRef } from 'react';
import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { getPlaceTypeMeta } from '../constants/placeTypes';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Interactive Leaflet Map for Room & Nearby Exam Centers / Transit Hubs (Phase 4)
 * Updates room & nearby place markers dynamically without recreating the map instance.
 */
export default function RoomMap({ room, nearbyPlaces = [], selectedPlaceId = null }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const roomMarkerRef = useRef(null);
  const placesLayerRef = useRef(null);
  const placeMarkersByIdRef = useRef(new Map());

  const lat = parseFloat(room?.latitude);
  const lng = parseFloat(room?.longitude);
  const hasValidCoords = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;

  // Initialize Leaflet map once when coordinates become valid
  useEffect(() => {
    if (!window.L || !mapContainerRef.current || !hasValidCoords) return;
    if (mapInstanceRef.current) return;

    try {
      const L = window.L;
      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 14,
        zoomControl: true,
        scrollWheelZoom: false
      });
      mapInstanceRef.current = map;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      placesLayerRef.current = L.layerGroup().addTo(map);

      const roomIcon = L.divIcon({
        className: 'custom-room-pin',
        html: `
          <div style="
            background: #2563eb;
            color: white;
            border-radius: 50%;
            width: 36px;
            height: 36px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 10px rgba(37,99,235,0.5);
            border: 3px solid white;
            font-size: 16px;
          ">
            🏨
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20]
      });

      const roomMarker = L.marker([lat, lng], { icon: roomIcon, zIndexOffset: 500 }).addTo(map);
      roomMarkerRef.current = roomMarker;
    } catch (err) {
      console.warn('Leaflet map init error:', err);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        roomMarkerRef.current = null;
        placesLayerRef.current = null;
        placeMarkersByIdRef.current.clear();
      }
    };
    // Initialize map instance once when valid coordinates appear
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasValidCoords]);

  // Update room marker & nearby place markers dynamically whenever coordinates or places change
  useEffect(() => {
    const L = window.L;
    const map = mapInstanceRef.current;
    const roomMarker = roomMarkerRef.current;
    const placesLayer = placesLayerRef.current;
    if (!L || !map || !roomMarker || !placesLayer || !hasValidCoords) return;

    roomMarker.setLatLng([lat, lng]);
    roomMarker.bindPopup(`
      <div style="font-family: inherit; font-size: 13px; padding: 4px;">
        <strong style="color: #2563eb;">${escapeHtml(room.title)}</strong><br/>
        <span style="color: #64748b; font-size: 11px;">${escapeHtml(room.address)}, ${escapeHtml(room.city)}</span><br/>
        <strong style="color: #0f172a; margin-top: 4px; display: inline-block;">₹${escapeHtml(room.price_per_night)} / night</strong>
      </div>
    `);

    placesLayer.clearLayers();
    placeMarkersByIdRef.current.clear();

    const bounds = [[lat, lng]];

    nearbyPlaces.forEach((place) => {
      const pLat = parseFloat(place.latitude);
      const pLng = parseFloat(place.longitude);
      if (isNaN(pLat) || isNaN(pLng)) return;

      bounds.push([pLat, pLng]);

      const meta = getPlaceTypeMeta(place.type);
      const placeIcon = L.divIcon({
        className: 'custom-place-pin',
        html: `
          <div style="
            background: ${meta.pinColor};
            color: white;
            border-radius: 50%;
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 3px 8px rgba(0,0,0,0.3);
            border: 2px solid white;
            font-size: 13px;
          ">
            ${meta.emoji}
          </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -16]
      });

      const walkTime = place.travel_estimates?.walkTime || '';
      const driveTime = place.travel_estimates?.driveTime || '';

      const marker = L.marker([pLat, pLng], { icon: placeIcon })
        .addTo(placesLayer)
        .bindPopup(`
          <div style="font-family: inherit; font-size: 12px; padding: 2px; min-width: 165px;">
            <span style="background: ${meta.pinColor}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700;">
              ${escapeHtml(meta.label)}
            </span>
            <p style="font-weight: 700; color: #0f172a; margin: 4px 0 2px;">${escapeHtml(place.name)}</p>
            <div style="color: #475569; font-size: 11px;">
              📏 <strong>${escapeHtml(place.distance_km)} km</strong> from hostel
            </div>
            ${walkTime ? `<div style="color: #64748b; font-size: 11px;">🚶 ${escapeHtml(walkTime)}</div>` : ''}
            ${driveTime ? `<div style="color: #64748b; font-size: 11px;">🛺 ${escapeHtml(driveTime)}</div>` : ''}
          </div>
        `);

      if (place.id !== undefined && place.id !== null) {
        placeMarkersByIdRef.current.set(String(place.id), marker);
      }
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: true });
    } else {
      map.setView([lat, lng], 14, { animate: true });
      roomMarker.openPopup();
    }
  }, [lat, lng, nearbyPlaces, hasValidCoords, room?.title, room?.address, room?.city, room?.price_per_night]);

  // Focus & open popup when a user clicks a place card in the list
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedPlaceId) return;
    const marker = placeMarkersByIdRef.current.get(String(selectedPlaceId));
    if (marker) {
      map.panTo(marker.getLatLng(), { animate: true });
      marker.openPopup();
    }
  }, [selectedPlaceId]);

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  if (!hasValidCoords) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', backgroundColor: '#f8fafc', color: '#64748b' }}>
        <MapPin size={32} style={{ margin: '0 auto 0.5rem', color: '#94a3b8' }} />
        <p style={{ fontWeight: 600 }}>Map coordinates not provided for this listing.</p>
        <p style={{ fontSize: '0.85rem' }}>{room?.address}, {room?.city}</p>
      </div>
    );
  }

  return (
    <div className="card" style={{ overflow: 'hidden', padding: 0, border: '1px solid #e2e8f0', borderRadius: '12px' }}>
      {/* Map Header with Legend */}
      <div style={{
        padding: '0.85rem 1.25rem',
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Navigation size={18} color="#2563eb" />
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
            Location &amp; Commute Map
          </span>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.75rem', color: '#475569', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
            Hostel
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
            Exam Center
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#8b5cf6' }} />
            College / School
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
            Transit
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#06b6d4' }} />
            Airport
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981' }} />
            Landmark
          </span>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-sm"
            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', gap: '0.25rem' }}
          >
            Google Maps <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Map Canvas Container */}
      <div
        ref={mapContainerRef}
        style={{
          width: '100%',
          height: '340px',
          backgroundColor: '#e2e8f0',
          position: 'relative',
          zIndex: 1
        }}
      />
    </div>
  );
}
