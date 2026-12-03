import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Move } from 'lucide-react';
import { getPlaceTypeMeta } from '../constants/placeTypes';

const DEFAULT_LAT = 22.5937;
const DEFAULT_LNG = 78.9629;
const DEFAULT_UNSET_ZOOM = 5;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Interactive Leaflet Map with a draggable pin for owner room location selection.
 * Also displays dynamically discovered nearby places around the pin.
 */
export default function LocationPickerMap({
  latitude,
  longitude,
  targetZoom = null,
  zoomKey = 0,
  nearbyPlaces = [],
  onPinMove
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const placesLayerRef = useRef(null);
  const onPinMoveRef = useRef(onPinMove);
  const [leafletMissing, setLeafletMissing] = useState(false);

  useEffect(() => {
    onPinMoveRef.current = onPinMove;
  }, [onPinMove]);

  const parsedLat = parseFloat(latitude);
  const parsedLng = parseFloat(longitude);
  const hasCoords =
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;
  const validLat = hasCoords ? parsedLat : DEFAULT_LAT;
  const validLng = hasCoords ? parsedLng : DEFAULT_LNG;

  // Initialize Leaflet map and draggable pin once on mount
  useEffect(() => {
    const L = window.L;
    if (!L || !containerRef.current) {
      if (!L) setLeafletMissing(true);
      return;
    }

    setLeafletMissing(false);

    const map = L.map(containerRef.current, {
      center: [validLat, validLng],
      zoom: hasCoords ? targetZoom || 14 : DEFAULT_UNSET_ZOOM,
      zoomControl: true,
      scrollWheelZoom: true
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    placesLayerRef.current = L.layerGroup().addTo(map);

    const pinIcon = L.divIcon({
      className: 'owner-location-pin',
      html: `
        <div style="position: relative; width: 36px; height: 44px; cursor: grab;">
          <svg viewBox="0 0 36 44" width="36" height="44" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 6px rgba(15,23,42,0.35));">
            <path d="M18 2C9.716 2 3 8.716 3 17c0 10.5 15 25 15 25s15-14.5 15-25C33 8.716 26.284 2 18 2z" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>
            <circle cx="18" cy="17" r="6" fill="#ffffff"/>
          </svg>
        </div>
      `,
      iconSize: [36, 44],
      iconAnchor: [18, 44],
      popupAnchor: [0, -40]
    });

    const marker = L.marker([validLat, validLng], {
      draggable: true,
      autoPan: true,
      zIndexOffset: 500,
      icon: pinIcon
    }).addTo(map);
    markerRef.current = marker;

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      if (onPinMoveRef.current) {
        onPinMoveRef.current(pos.lat, pos.lng, { source: 'drag' });
      }
    });

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      if (onPinMoveRef.current) {
        onPinMoveRef.current(e.latlng.lat, e.latlng.lng, { source: 'click' });
      }
    });

    // Ensure tiles size correctly after container renders
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      placesLayerRef.current = null;
    };
    // Intentionally initialize once per mount; coordinate updates are synced below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external coordinate / zoom changes to marker and map view without recreating map
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const current = marker.getLatLng();
    const moved =
      Math.abs(current.lat - validLat) > 0.000001 ||
      Math.abs(current.lng - validLng) > 0.000001;

    if (moved) {
      marker.setLatLng([validLat, validLng]);
      const nextZoom = targetZoom || map.getZoom();
      map.setView([validLat, validLng], nextZoom, { animate: true });
    } else if (targetZoom && zoomKey > 0) {
      map.setView([validLat, validLng], targetZoom, { animate: true });
    }
  }, [validLat, validLng, targetZoom, zoomKey]);

  // Render dynamically discovered nearby places around the pinned room location
  useEffect(() => {
    const L = window.L;
    const placesLayer = placesLayerRef.current;
    if (!L || !placesLayer) return;

    placesLayer.clearLayers();

    nearbyPlaces.forEach((place) => {
      const pLat = parseFloat(place.latitude);
      const pLng = parseFloat(place.longitude);
      if (Number.isNaN(pLat) || Number.isNaN(pLng)) return;

      const meta = getPlaceTypeMeta(place.type);
      const placeIcon = L.divIcon({
        className: 'picker-nearby-place-pin',
        html: `
          <div style="
            background: ${meta.pinColor};
            color: white;
            border-radius: 50%;
            width: 24px;
            height: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 2px 6px rgba(15,23,42,0.3);
            border: 2px solid white;
            font-size: 11px;
          ">
            ${meta.emoji}
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -14]
      });

      L.marker([pLat, pLng], { icon: placeIcon, zIndexOffset: -50 })
        .addTo(placesLayer)
        .bindPopup(`
          <div style="font-family: inherit; font-size: 12px; min-width: 140px;">
            <span style="background: ${meta.pinColor}; color: white; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 700;">
              ${escapeHtml(meta.label)}
            </span>
            <p style="font-weight: 700; color: #0f172a; margin: 4px 0 2px;">${escapeHtml(place.name)}</p>
            <div style="color: #475569; font-size: 11px;">${escapeHtml(place.distance_km)} km away</div>
          </div>
        `);
    });
  }, [nearbyPlaces]);

  if (leafletMissing) {
    return (
      <div
        style={{
          padding: '2rem 1rem',
          textAlign: 'center',
          backgroundColor: '#f8fafc',
          borderRadius: '10px',
          border: '1px dashed #cbd5e1',
          color: '#64748b'
        }}
      >
        <MapPin size={28} style={{ margin: '0 auto 0.5rem', color: '#94a3b8' }} />
        <p style={{ fontWeight: 600, fontSize: '0.875rem', color: '#334155' }}>
          Interactive map is unavailable right now
        </p>
        <p style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
          You can still enter the address and coordinates manually below.
        </p>
      </div>
    );
  }

  return (
    <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
      <div
        style={{
          padding: '0.55rem 0.85rem',
          backgroundColor: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          flexWrap: 'wrap',
          fontSize: '0.76rem',
          color: '#475569'
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
          <Move size={14} color="#2563eb" />
          Drag the blue pin or click on the map to position your room accurately
        </span>
        <span style={{ fontFamily: 'monospace', fontSize: '0.73rem', color: '#334155', fontWeight: 600 }}>
          {hasCoords ? `${validLat.toFixed(5)}, ${validLng.toFixed(5)}` : 'Select city or drop pin'}
        </span>
      </div>
      <div
        ref={containerRef}
        aria-label="Room location map picker"
        style={{
          width: '100%',
          height: '310px',
          backgroundColor: '#e2e8f0',
          position: 'relative',
          zIndex: 1
        }}
      />
    </div>
  );
}
