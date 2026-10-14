import React, { useEffect, useRef } from 'react';
import { MapPin, Navigation, ExternalLink, School, Train, Building2 } from 'lucide-react';

/**
 * Interactive Leaflet Map for Room & Nearby Exam Centers / Transit Hubs (Phase 4)
 */
export default function RoomMap({ room, nearbyPlaces = [] }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const lat = parseFloat(room?.latitude);
  const lng = parseFloat(room?.longitude);
  const hasValidCoords = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;

  useEffect(() => {
    // Check if Leaflet window.L is available and container exists
    if (!window.L || !mapContainerRef.current || !hasValidCoords) return;

    // If map already exists, remove it before reinitializing
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    try {
      const L = window.L;

      // 1. Initialize Map
      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 14,
        zoomControl: true,
        scrollWheelZoom: false
      });
      mapInstanceRef.current = map;

      // 2. OpenStreetMap Tile Layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      // 3. Custom Room Marker (Blue Pin)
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

      const roomMarker = L.marker([lat, lng], { icon: roomIcon }).addTo(map);
      roomMarker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; padding: 4px;">
          <strong style="color: #2563eb;">${room.title}</strong><br/>
          <span style="color: #64748b; font-size: 11px;">${room.address}, ${room.city}</span><br/>
          <strong style="color: #0f172a; margin-top: 4px; display: inline-block;">₹${room.price_per_night} / night</strong>
        </div>
      `).openPopup();

      // 4. Plot Nearby Places (Exam Centers, Stations, Colleges)
      const bounds = [[lat, lng]];

      nearbyPlaces.forEach((place) => {
        const pLat = parseFloat(place.latitude);
        const pLng = parseFloat(place.longitude);
        if (isNaN(pLat) || isNaN(pLng)) return;

        bounds.push([pLat, pLng]);

        // Distinct colors & icons by place type
        let bgColor = '#10b981'; // default green
        let emoji = '📍';
        let typeBadge = 'Landmark';

        if (place.type === 'exam_center') {
          bgColor = '#ef4444'; // Red for Exam Centers
          emoji = '🎯';
          typeBadge = 'Exam Center';
        } else if (place.type === 'college') {
          bgColor = '#8b5cf6'; // Purple for Colleges
          emoji = '🎓';
          typeBadge = 'College';
        } else if (place.type === 'railway') {
          bgColor = '#f59e0b'; // Amber for Transit
          emoji = '🚆';
          typeBadge = 'Railway Station';
        } else if (place.type === 'airport') {
          bgColor = '#06b6d4'; // Cyan for Airport
          emoji = '✈️';
          typeBadge = 'Airport';
        }

        const placeIcon = L.divIcon({
          className: 'custom-place-pin',
          html: `
            <div style="
              background: ${bgColor};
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
              ${emoji}
            </div>
          `,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          popupAnchor: [0, -16]
        });

        const walkTime = place.travel_estimates?.walkTime || '';
        const driveTime = place.travel_estimates?.driveTime || '';

        L.marker([pLat, pLng], { icon: placeIcon })
          .addTo(map)
          .bindPopup(`
            <div style="font-family: inherit; font-size: 12px; padding: 2px; min-width: 160px;">
              <span style="background: ${bgColor}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700;">
                ${typeBadge}
              </span>
              <p style="font-weight: 700; color: #0f172a; margin: 4px 0 2px;">${place.name}</p>
              <div style="color: #475569; font-size: 11px;">
                📏 <strong>${place.distance_km} km</strong> from hostel
              </div>
              ${walkTime ? `<div style="color: #64748b; font-size: 11px;">🚶 ${walkTime}</div>` : ''}
              ${driveTime ? `<div style="color: #64748b; font-size: 11px;">🛺 ${driveTime}</div>` : ''}
            </div>
          `);
      });

      // Fit bounds if multiple points exist to show exam center relationship
      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      }
    } catch (err) {
      console.warn('Leaflet map error:', err);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [lat, lng, nearbyPlaces, hasValidCoords, room]);

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  if (!hasValidCoords) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', backgroundColor: '#f8fafc', color: '#64748b' }}>
        <MapPin size={32} style={{ margin: '0 auto 0.5rem', color: '#94a3b8' }} />
        <p style={{ fontWeight: 600 }}>Map coordinates not provided for this listing.</p>
        <p style={{ fontSize: '0.85rem' }}>{room.address}, {room.city}</p>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.75rem', color: '#475569', flexWrap: 'wrap' }}>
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
            College
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
            Railway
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
