import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { roomService } from '../services/api';
import { searchAddresses, searchCities, reverseGeocode } from '../services/geocoding';
import LocationPickerMap from '../components/LocationPickerMap';
import NearbyPlacesPreview from '../components/NearbyPlacesPreview';
import AmenitySelector from '../components/AmenitySelector';
import {
  Building2,
  MapPin,
  IndianRupee,
  Users,
  Upload,
  Image as ImageIcon,
  AlertCircle,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Sparkles,
  Check,
  X,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  Search,
  Map as MapIcon
} from 'lucide-react';

const SAMPLE_PHOTO_PRESETS = [
  'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80'
];

export default function AddRoom() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    city: '',
    state: '',
    pincode: '',
    address: '',
    landmark: '',
    price_per_night: '',
    gender_allowed: 'any',
    amenities: [],
    latitude: '',
    longitude: '',
    imageUrls: ''
  });

  // Location picker, autocomplete, reverse-geocode, and geolocation state
  const [showMap, setShowMap] = useState(true);
  const [mapZoomState, setMapZoomState] = useState({ zoom: 5, key: 0 });
  const [previewNearbyPlaces, setPreviewNearbyPlaces] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [addressSearchError, setAddressSearchError] = useState(null);

  // Dynamic city search state
  const [citySuggestions, setCitySuggestions] = useState([]);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);
  const [activeCityIdx, setActiveCityIdx] = useState(-1);
  const [isSearchingCity, setIsSearchingCity] = useState(false);

  const [reverseSuggestion, setReverseSuggestion] = useState(null);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [reverseError, setReverseError] = useState(null);

  const [isLocating, setIsLocating] = useState(false);
  const [geoWarning, setGeoWarning] = useState(false);
  const [geoError, setGeoError] = useState(null);

  const autocompleteWrapperRef = useRef(null);
  const cityWrapperRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const searchAbortRef = useRef(null);
  const searchReqIdRef = useRef(0);
  const skipAutocompleteRef = useRef(false);
  const cityDebounceRef = useRef(null);
  const cityAbortRef = useRef(null);
  const cityReqIdRef = useRef(0);
  const skipCityAutocompleteRef = useRef(false);
  const reverseAbortRef = useRef(null);
  const reverseReqIdRef = useRef(0);

  const [uploadedPhotos, setUploadedPhotos] = useState([]);
  const uploadedPhotosRef = useRef([]);
  const [photoError, setPhotoError] = useState(null);
  const [previewIndex, setPreviewIndex] = useState(null);
  const [failedPreviewKeys, setFailedPreviewKeys] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [usingPresetPhotos, setUsingPresetPhotos] = useState(false);

  useEffect(() => {
    uploadedPhotosRef.current = uploadedPhotos;
  }, [uploadedPhotos]);

  useEffect(() => {
    return () => {
      uploadedPhotosRef.current.forEach((photo) => {
        URL.revokeObjectURL(photo.previewUrl);
      });
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (searchAbortRef.current) searchAbortRef.current.abort();
      if (cityDebounceRef.current) clearTimeout(cityDebounceRef.current);
      if (cityAbortRef.current) cityAbortRef.current.abort();
      if (reverseAbortRef.current) reverseAbortRef.current.abort();
    };
  }, []);

  // Close autocomplete dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (autocompleteWrapperRef.current && !autocompleteWrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
        setActiveSuggestionIdx(-1);
      }
      if (cityWrapperRef.current && !cityWrapperRef.current.contains(e.target)) {
        setShowCitySuggestions(false);
        setActiveCityIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Dynamic city search: starts at 2+ characters, 350ms debounce, cancels stale requests
  useEffect(() => {
    if (skipCityAutocompleteRef.current) {
      skipCityAutocompleteRef.current = false;
      return;
    }

    if (cityDebounceRef.current) {
      clearTimeout(cityDebounceRef.current);
      cityDebounceRef.current = null;
    }

    const query = formData.city.trim();
    if (query.length < 2) {
      if (cityAbortRef.current) {
        cityAbortRef.current.abort();
        cityAbortRef.current = null;
      }
      cityReqIdRef.current += 1;
      setCitySuggestions([]);
      setShowCitySuggestions(false);
      setIsSearchingCity(false);
      return;
    }

    cityDebounceRef.current = setTimeout(async () => {
      if (cityAbortRef.current) {
        cityAbortRef.current.abort();
      }
      const controller = new AbortController();
      cityAbortRef.current = controller;
      const reqId = ++cityReqIdRef.current;

      setIsSearchingCity(true);
      try {
        const results = await searchCities(query, { signal: controller.signal, limit: 6 });
        if (reqId !== cityReqIdRef.current || controller.signal.aborted) return;
        setCitySuggestions(results);
        setActiveCityIdx(-1);
        setShowCitySuggestions(results.length > 0);
      } catch (err) {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        if (reqId === cityReqIdRef.current) {
          setCitySuggestions([]);
          setShowCitySuggestions(false);
        }
      } finally {
        if (reqId === cityReqIdRef.current) {
          setIsSearchingCity(false);
        }
      }
    }, 350);

    return () => {
      if (cityDebounceRef.current) {
        clearTimeout(cityDebounceRef.current);
        cityDebounceRef.current = null;
      }
    };
  }, [formData.city]);

  // Debounced address autocomplete: starts at 3+ characters, 400ms debounce, cancels stale requests
  useEffect(() => {
    if (skipAutocompleteRef.current) {
      skipAutocompleteRef.current = false;
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const query = formData.address.trim();
    if (query.length < 3) {
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
        searchAbortRef.current = null;
      }
      searchReqIdRef.current += 1;
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearchingAddress(false);
      setAddressSearchError(null);
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
      const controller = new AbortController();
      searchAbortRef.current = controller;
      const reqId = ++searchReqIdRef.current;

      setIsSearchingAddress(true);
      setAddressSearchError(null);

      try {
        const results = await searchAddresses(query, { signal: controller.signal, limit: 5 });
        if (reqId !== searchReqIdRef.current || controller.signal.aborted) return;
        setSuggestions(results);
        setActiveSuggestionIdx(-1);
        setShowSuggestions(true);
      } catch (err) {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        if (reqId === searchReqIdRef.current) {
          setSuggestions([]);
          setShowSuggestions(false);
          setAddressSearchError('Could not fetch address suggestions. You can still type manually or pin on the map.');
        }
      } finally {
        if (reqId === searchReqIdRef.current) {
          setIsSearchingAddress(false);
        }
      }
    }, 400);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [formData.address]);

  const urlPhotos = useMemo(() => {
    return formData.imageUrls
      .split(',')
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u));
  }, [formData.imageUrls]);

  const allPreviews = useMemo(() => {
    const files = uploadedPhotos.map((photo, index) => ({
      key: photo.id,
      type: 'file',
      fileIndex: index,
      src: photo.previewUrl,
      label: photo.file.name,
      meta: `${(photo.file.size / 1024).toFixed(0)} KB`
    }));

    const urls = urlPhotos.map((url, index) => ({
      key: `url-${index}-${url}`,
      type: 'url',
      urlIndex: index,
      src: url,
      label: `Image URL #${index + 1}`,
      meta: SAMPLE_PHOTO_PRESETS.includes(url) ? 'Sample Preset' : 'External URL'
    }));

    return [...files, ...urls];
  }, [uploadedPhotos, urlPhotos]);

  useEffect(() => {
    if (previewIndex === null) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPreviewIndex(null);
      } else if (e.key === 'ArrowRight' && allPreviews.length > 1) {
        setPreviewIndex((prev) => (prev + 1) % allPreviews.length);
      } else if (e.key === 'ArrowLeft' && allPreviews.length > 1) {
        setPreviewIndex((prev) => (prev - 1 + allPreviews.length) % allPreviews.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewIndex, allPreviews.length]);

  const requestReverseGeocode = useCallback(async (lat, lng) => {
    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort();
    }
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    const reqId = ++reverseReqIdRef.current;

    setIsReverseGeocoding(true);
    setReverseError(null);

    try {
      const suggestion = await reverseGeocode(lat, lng, { signal: controller.signal });
      if (reqId !== reverseReqIdRef.current || controller.signal.aborted) return;

      if (suggestion) {
        setReverseSuggestion(suggestion);
      } else {
        setReverseSuggestion(null);
        setReverseError('No street address found at this pin, but coordinates were updated.');
      }
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) return;
      if (reqId === reverseReqIdRef.current) {
        setReverseSuggestion(null);
        setReverseError('Could not look up address for this pin, but coordinates were updated.');
      }
    } finally {
      if (reqId === reverseReqIdRef.current) {
        setIsReverseGeocoding(false);
      }
    }
  }, []);

  const handleSelectCitySuggestion = (cityItem) => {
    if (cityDebounceRef.current) {
      clearTimeout(cityDebounceRef.current);
      cityDebounceRef.current = null;
    }
    if (cityAbortRef.current) {
      cityAbortRef.current.abort();
      cityAbortRef.current = null;
    }

    skipCityAutocompleteRef.current = true;
    setFormData((prev) => ({
      ...prev,
      city: cityItem.city,
      state: cityItem.state || prev.state,
      latitude: cityItem.lat.toFixed(6),
      longitude: cityItem.lng.toFixed(6)
    }));
    setCitySuggestions([]);
    setShowCitySuggestions(false);
    setActiveCityIdx(-1);
    setShowMap(true);
    setMapZoomState((prev) => ({ zoom: 12, key: prev.key + 1 }));
    setReverseSuggestion(null);
    setReverseError(null);
    setGeoWarning(false);
  };

  const handleSelectSuggestion = (suggestion) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }
    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort();
      reverseAbortRef.current = null;
    }

    skipAutocompleteRef.current = true;
    skipCityAutocompleteRef.current = true;
    setFormData((prev) => ({
      ...prev,
      address: suggestion.address || suggestion.displayName,
      city: suggestion.city || prev.city,
      state: suggestion.state || prev.state,
      pincode: suggestion.pincode || prev.pincode,
      latitude: suggestion.lat.toFixed(6),
      longitude: suggestion.lng.toFixed(6)
    }));

    setSuggestions([]);
    setShowSuggestions(false);
    setActiveSuggestionIdx(-1);
    setShowCitySuggestions(false);
    setAddressSearchError(null);
    setReverseSuggestion(null);
    setReverseError(null);
    setGeoWarning(false);
    setShowMap(true);
    setMapZoomState((prev) => ({ zoom: 16, key: prev.key + 1 }));
  };

  const handlePinMove = useCallback(
    (lat, lng, meta = {}) => {
      const formattedLat = Number(lat).toFixed(6);
      const formattedLng = Number(lng).toFixed(6);

      setFormData((prev) => ({
        ...prev,
        latitude: formattedLat,
        longitude: formattedLng
      }));

      setGeoError(null);
      if (meta.source === 'drag' || meta.source === 'click') {
        setGeoWarning(false);
      }

      requestReverseGeocode(lat, lng);
    },
    [requestReverseGeocode]
  );

  const handleApplyReverseSuggestion = () => {
    if (!reverseSuggestion) return;

    skipAutocompleteRef.current = true;
    skipCityAutocompleteRef.current = true;
    setFormData((prev) => ({
      ...prev,
      address: reverseSuggestion.address || reverseSuggestion.displayName || prev.address,
      city: reverseSuggestion.city || prev.city,
      state: reverseSuggestion.state || prev.state,
      pincode: reverseSuggestion.pincode || prev.pincode
    }));
    setReverseSuggestion(null);
    setReverseError(null);
  };

  const handleDismissReverseSuggestion = () => {
    setReverseSuggestion(null);
    setReverseError(null);
  };

  const handleUseMyLocation = () => {
    setGeoError(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Browser geolocation is not supported on this device.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setIsLocating(false);
        setShowMap(true);
        setGeoWarning(true);
        setMapZoomState((prev) => ({ zoom: 16, key: prev.key + 1 }));
        handlePinMove(latitude, longitude, { source: 'geolocation' });
      },
      (geoErr) => {
        setIsLocating(false);
        if (geoErr.code === 1) {
          setGeoError('Location permission denied. Please allow access or drag the pin on the map.');
        } else if (geoErr.code === 2) {
          setGeoError('Unable to determine your current location. Please search or drag the pin.');
        } else if (geoErr.code === 3) {
          setGeoError('Location request timed out. Please try again or position the pin manually.');
        } else {
          setGeoError('Could not retrieve your location.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const handleAddressKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeSuggestionIdx >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeSuggestionIdx]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setActiveSuggestionIdx(-1);
    }
  };

  const handleCityKeyDown = (e) => {
    if (!showCitySuggestions || citySuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveCityIdx((prev) => (prev + 1) % citySuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveCityIdx((prev) => (prev <= 0 ? citySuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeCityIdx >= 0) {
      e.preventDefault();
      handleSelectCitySuggestion(citySuggestions[activeCityIdx]);
    } else if (e.key === 'Escape') {
      setShowCitySuggestions(false);
      setActiveCityIdx(-1);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextValue = name === 'landmark' ? value.slice(0, 100) : value;
    if (name === 'address') {
      skipAutocompleteRef.current = false;
    }
    if (name === 'city') {
      skipCityAutocompleteRef.current = false;
    }
    setFormData((prev) => ({ ...prev, [name]: nextValue }));
    if (name === 'imageUrls') {
      setUsingPresetPhotos(false);
    }
  };

  const handleFileChange = (e) => {
    const incomingFiles = Array.from(e.target.files || []);
    // Reset native input so the same file can be re-selected after removal
    e.target.value = '';

    if (incomingFiles.length === 0) return;

    setPhotoError(null);

    const maxSizeBytes = 5 * 1024 * 1024;
    const validFiles = incomingFiles.filter((file) => file.size <= maxSizeBytes);
    if (validFiles.length < incomingFiles.length) {
      setPhotoError('Some files were skipped because each photo must be 5MB or smaller.');
    }

    if (validFiles.length === 0) return;

    if (uploadedPhotos.length + validFiles.length > 5) {
      setPhotoError(`You can upload a maximum of 5 photos (${uploadedPhotos.length}/5 already selected).`);
      return;
    }

    const nextPhotos = validFiles.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file)
    }));

    setUploadedPhotos((prev) => [...prev, ...nextPhotos]);
  };

  const handleRemovePhoto = (item) => {
    const nextLength = allPreviews.length - 1;

    if (item.type === 'file') {
      URL.revokeObjectURL(item.src);
      setUploadedPhotos((prev) => prev.filter((p) => p.id !== item.key));
      setPhotoError(null);
    } else if (item.type === 'url') {
      const updatedUrls = urlPhotos.filter((_, idx) => idx !== item.urlIndex);
      setFormData((prev) => ({
        ...prev,
        imageUrls: updatedUrls.join(', ')
      }));
      setUsingPresetPhotos(false);
    }

    if (previewIndex !== null) {
      if (nextLength <= 0) {
        setPreviewIndex(null);
      } else {
        setPreviewIndex((prev) => Math.min(prev, nextLength - 1));
      }
    }
  };

  const handleClearAllPhotos = () => {
    uploadedPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    setUploadedPhotos([]);
    setFormData((prev) => ({ ...prev, imageUrls: '' }));
    setUsingPresetPhotos(false);
    setPhotoError(null);
    setPreviewIndex(null);
    setFailedPreviewKeys({});
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const applyPresetPhotos = () => {
    setFormData((prev) => ({
      ...prev,
      imageUrls: SAMPLE_PHOTO_PRESETS.join(', ')
    }));
    setUsingPresetPhotos(true);
    setPhotoError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (formData.landmark.trim().length > 100) {
      setError('Landmark must be 100 characters or fewer.');
      return;
    }

    setLoading(true);

    try {
      // Create FormData if files are attached
      if (uploadedPhotos.length > 0) {
        const data = new FormData();
        data.append('title', formData.title);
        data.append('description', formData.description);
        data.append('city', formData.city);
        data.append('state', formData.state);
        data.append('pincode', formData.pincode);
        data.append('address', formData.address);
        data.append('landmark', formData.landmark.trim());
        data.append('price_per_night', formData.price_per_night);
        data.append('gender_allowed', formData.gender_allowed);
        data.append('amenities', JSON.stringify(formData.amenities));
        data.append('latitude', formData.latitude);
        data.append('longitude', formData.longitude);

        if (formData.imageUrls) {
          data.append('imageUrls', formData.imageUrls);
        }

        uploadedPhotos.forEach((photo) => {
          data.append('images', photo.file);
        });

        await roomService.createRoom(data);
      } else {
        // Send as regular JSON
        await roomService.createRoom({
          ...formData,
          landmark: formData.landmark.trim()
        });
      }

      navigate('/owner/dashboard');
    } catch (err) {
      setError(err.message || 'Failed to list room. Please verify your inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ padding: '2.5rem 1rem', maxWidth: '780px' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/owner/dashboard" className="btn btn-outline btn-sm" style={{ display: 'inline-flex', gap: '0.35rem' }}>
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
      </div>

      <div className="utility-card" style={{ padding: '2rem', overflow: 'visible' }}>
        <div style={{ marginBottom: '2rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <span className="badge badge-accent">Hostel Room Onboarding</span>
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
            List a Vacant Hostel Room
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
            Provide room details, price, and location to welcome students and budget travelers
          </p>
        </div>

        {error && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              color: '#991b1b',
              fontSize: '0.85rem',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Room Title */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
              Room Title / Headline *
            </label>
            <input
              type="text"
              name="title"
              required
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Clean Double Bed Room near Allen Sankalp & iON Exam Center"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem'
              }}
            />
          </div>

          {/* Description */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
              Room Description & Amenities
            </label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe bed arrangement, WiFi, RO water, silent environment for exam revision, power backup, etc."
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Price & Gender Grid */}
          <div className="grid grid-2" style={{ gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                Price per Night (₹) *
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontWeight: 600 }}>
                  ₹
                </span>
                <input
                  type="number"
                  name="price_per_night"
                  required
                  min={100}
                  step={10}
                  value={formData.price_per_night}
                  onChange={handleChange}
                  placeholder="450"
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.875rem 0.625rem 2rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem'
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                Gender Allowed
              </label>
              <select
                name="gender_allowed"
                value={formData.gender_allowed}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '0.625rem 0.875rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                  backgroundColor: 'white'
                }}
              >
                <option value="any">Any (Co-ed / All)</option>
                <option value="male">Male Only (Boys Hostel)</option>
                <option value="female">Female Only (Girls Hostel)</option>
              </select>
            </div>
          </div>

          {/* Room Amenities Section */}
          <div
            style={{
              marginBottom: '1.75rem',
              padding: '1.25rem',
              backgroundColor: '#f8fafc',
              borderRadius: '12px',
              border: '1px solid #e2e8f0'
            }}
          >
            <div style={{ marginBottom: '0.85rem' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Sparkles size={18} color="#2563eb" /> Room Amenities &amp; Facilities
              </h2>
              <p style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.15rem' }}>
                Select what is included with this room or add custom amenities so students know what to expect
              </p>
            </div>

            <AmenitySelector
              selected={formData.amenities}
              onChange={(nextAmenities) =>
                setFormData((prev) => ({ ...prev, amenities: nextAmenities }))
              }
              disabled={loading}
            />
          </div>

          {/* Room Location & Interactive Map Pin Picker */}
          <div
            style={{
              marginBottom: '1.75rem',
              padding: '1.25rem',
              backgroundColor: '#f8fafc',
              borderRadius: '12px',
              border: '1px solid #e2e8f0'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
                marginBottom: '1rem'
              }}
            >
              <div>
                <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <MapPin size={18} color="#2563eb" /> Room Location &amp; Map Pin
                </h2>
                <p style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.15rem' }}>
                  Search your address or drop/drag the pin on the map to pinpoint your hostel
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={isLocating}
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: '0.78rem', backgroundColor: '#ffffff' }}
                >
                  {isLocating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Locating...
                    </>
                  ) : (
                    <>
                      <LocateFixed size={14} color="#2563eb" />
                      Use my location
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowMap((prev) => !prev)}
                  className={`btn btn-sm ${showMap ? 'btn-primary' : 'btn-outline'}`}
                  style={{ fontSize: '0.78rem' }}
                >
                  <MapIcon size={14} />
                  {showMap ? 'Hide Map' : 'Choose on Map'}
                </button>
              </div>
            </div>

            {/* Geolocation Warning / Error Banners */}
            {geoWarning && (
              <div
                role="status"
                style={{
                  backgroundColor: '#fffbeb',
                  border: '1px solid #fcd34d',
                  borderRadius: '8px',
                  padding: '0.65rem 0.85rem',
                  color: '#92400e',
                  fontSize: '0.8rem',
                  marginBottom: '1rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px', color: '#d97706' }} />
                  <span>
                    Pin moved to your current device location. <strong>If you aren&apos;t at the property right now</strong>, please drag the pin on the map to adjust it to the exact room location.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setGeoWarning(false)}
                  aria-label="Dismiss location warning"
                  style={{ border: 'none', background: 'transparent', color: '#92400e', cursor: 'pointer', padding: '0.1rem', display: 'flex' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {geoError && (
              <div
                role="alert"
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  color: '#991b1b',
                  fontSize: '0.8rem',
                  marginBottom: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  {geoError}
                </span>
                <button
                  type="button"
                  onClick={() => setGeoError(null)}
                  aria-label="Dismiss geolocation error"
                  style={{ border: 'none', background: 'transparent', color: '#991b1b', cursor: 'pointer', display: 'flex' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Address Input with Autocomplete */}
            <div ref={autocompleteWrapperRef} style={{ position: 'relative', marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                Street / Locality Address *
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  color="#64748b"
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                />
                <input
                  type="text"
                  name="address"
                  required
                  autoComplete="off"
                  value={formData.address}
                  onChange={handleChange}
                  onKeyDown={handleAddressKeyDown}
                  onFocus={() => {
                    if (suggestions.length > 0) setShowSuggestions(true);
                  }}
                  placeholder="Type at least 3 characters (e.g. Indraprastha Industrial Area, Kota)"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestions}
                  style={{
                    width: '100%',
                    padding: '0.625rem 2.25rem 0.625rem 2.25rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    backgroundColor: '#ffffff'
                  }}
                />
                {isSearchingAddress && (
                  <Loader2
                    size={16}
                    className="animate-spin"
                    color="#2563eb"
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                )}
              </div>

              {formData.address.trim().length > 0 && formData.address.trim().length < 3 && (
                <p style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '0.25rem' }}>
                  Type at least 3 characters to see address suggestions
                </p>
              )}

              {addressSearchError && (
                <p style={{ fontSize: '0.73rem', color: '#b45309', marginTop: '0.25rem' }}>
                  {addressSearchError}
                </p>
              )}

              {/* Autocomplete Suggestions Dropdown */}
              {showSuggestions && (
                <div
                  role="listbox"
                  aria-label="Address suggestions"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    right: 0,
                    zIndex: 30,
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)',
                    maxHeight: '240px',
                    overflowY: 'auto'
                  }}
                >
                  {suggestions.length === 0 ? (
                    <div style={{ padding: '0.75rem 1rem', fontSize: '0.82rem', color: '#64748b' }}>
                      No matching addresses found. Try refining your query or pick on the map.
                    </div>
                  ) : (
                    suggestions.map((item, idx) => {
                      const isActive = idx === activeSuggestionIdx;
                      const metaLine = [item.city, item.state, item.pincode].filter(Boolean).join(', ');
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSuggestion(item);
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '0.65rem 0.9rem',
                            border: 'none',
                            borderBottom: idx < suggestions.length - 1 ? '1px solid #f1f5f9' : 'none',
                            backgroundColor: isActive ? '#eff6ff' : '#ffffff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.55rem'
                          }}
                        >
                          <MapPin size={15} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0f172a' }}>
                              {item.address || item.displayName}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {metaLine || item.displayName}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Optional Landmark (Max 100 chars) */}
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                  Landmark <span style={{ color: '#64748b', fontWeight: 500 }}>(Optional)</span>
                </label>
                <span style={{ fontSize: '0.73rem', color: formData.landmark.length >= 95 ? '#d97706' : '#64748b' }}>
                  {formData.landmark.length}/100
                </span>
              </div>
              <input
                type="text"
                name="landmark"
                maxLength={100}
                value={formData.landmark}
                onChange={handleChange}
                placeholder="e.g. Opposite Allen Sankalp, Near SBI ATM"
                style={{
                  width: '100%',
                  padding: '0.625rem 0.875rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                  backgroundColor: '#ffffff'
                }}
              />
            </div>

            {/* City, State, Pincode */}
            <div className="grid grid-3" style={{ gap: '0.85rem', marginBottom: showMap ? '1rem' : '0.75rem' }}>
              <div ref={cityWrapperRef} style={{ position: 'relative' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                  City *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    name="city"
                    required
                    autoComplete="off"
                    value={formData.city}
                    onChange={handleChange}
                    onKeyDown={handleCityKeyDown}
                    onFocus={() => {
                      if (citySuggestions.length > 0) setShowCitySuggestions(true);
                    }}
                    placeholder="Type any city (e.g. Lucknow, Kota, Pune)"
                    aria-autocomplete="list"
                    aria-expanded={showCitySuggestions}
                    style={{
                      width: '100%',
                      padding: '0.625rem 2rem 0.625rem 0.875rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.9rem',
                      backgroundColor: '#ffffff'
                    }}
                  />
                  {isSearchingCity && (
                    <Loader2
                      size={15}
                      className="animate-spin"
                      color="#2563eb"
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)' }}
                    />
                  )}
                </div>

                {showCitySuggestions && citySuggestions.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="City suggestions"
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 4px)',
                      left: 0,
                      right: 0,
                      zIndex: 25,
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '10px',
                      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)',
                      maxHeight: '210px',
                      overflowY: 'auto'
                    }}
                  >
                    {citySuggestions.map((item, idx) => {
                      const isActive = idx === activeCityIdx;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCitySuggestion(item);
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '0.55rem 0.8rem',
                            border: 'none',
                            borderBottom: idx < citySuggestions.length - 1 ? '1px solid #f1f5f9' : 'none',
                            backgroundColor: isActive ? '#eff6ff' : '#ffffff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem'
                          }}
                        >
                          <MapPin size={14} color="#2563eb" style={{ flexShrink: 0 }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.83rem', fontWeight: 600, color: '#0f172a' }}>
                              {item.city}
                            </div>
                            {item.state && (
                              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                {item.state}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                  State
                </label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  placeholder="Enter or auto-fill state"
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.875rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    backgroundColor: '#ffffff'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                  Pincode
                </label>
                <input
                  type="text"
                  name="pincode"
                  maxLength={10}
                  value={formData.pincode}
                  onChange={handleChange}
                  placeholder="e.g. 324005"
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.875rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    backgroundColor: '#ffffff'
                  }}
                />
              </div>
            </div>

            {/* Interactive Map Pin Picker */}
            {showMap && (
              <div style={{ marginBottom: '0.85rem' }}>
                <LocationPickerMap
                  latitude={formData.latitude}
                  longitude={formData.longitude}
                  targetZoom={mapZoomState.zoom}
                  zoomKey={mapZoomState.key}
                  nearbyPlaces={previewNearbyPlaces}
                  onPinMove={handlePinMove}
                />
              </div>
            )}

            {/* Reverse-Geocoded Address Suggestion Banner (never silently overwrites edits) */}
            {(isReverseGeocoding || reverseSuggestion || reverseError) && (
              <div
                style={{
                  marginBottom: '0.85rem',
                  padding: '0.75rem 0.9rem',
                  borderRadius: '8px',
                  border: '1px solid #bfdbfe',
                  backgroundColor: '#eff6ff',
                  fontSize: '0.82rem',
                  color: '#1e3a8a'
                }}
              >
                {isReverseGeocoding ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Loader2 size={15} className="animate-spin" color="#2563eb" />
                    <span>Looking up address for the pinned location...</span>
                  </div>
                ) : reverseSuggestion ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.78rem', color: '#1d4ed8', marginBottom: '0.15rem' }}>
                        Suggested address for pinned location:
                      </strong>
                      <div style={{ color: '#0f172a', fontWeight: 600 }}>
                        {reverseSuggestion.address || reverseSuggestion.displayName}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                        {[reverseSuggestion.city, reverseSuggestion.state, reverseSuggestion.pincode].filter(Boolean).join(', ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleApplyReverseSuggestion}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.76rem' }}
                      >
                        <Check size={13} />
                        Use Suggested Address
                      </button>
                      <button
                        type="button"
                        onClick={handleDismissReverseSuggestion}
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: '0.76rem', backgroundColor: '#ffffff' }}
                      >
                        Keep My Edits
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span>{reverseError}</span>
                    <button
                      type="button"
                      onClick={handleDismissReverseSuggestion}
                      aria-label="Dismiss message"
                      style={{ border: 'none', background: 'transparent', color: '#1e3a8a', cursor: 'pointer', display: 'flex' }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Coordinates Display / Fine-Tune */}
            <div className="grid grid-2" style={{ gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.25rem', color: '#475569' }}>
                  Latitude
                </label>
                <input
                  type="text"
                  name="latitude"
                  value={formData.latitude}
                  onChange={handleChange}
                  placeholder="25.1800"
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    backgroundColor: '#ffffff'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.25rem', color: '#475569' }}>
                  Longitude
                </label>
                <input
                  type="text"
                  name="longitude"
                  value={formData.longitude}
                  onChange={handleChange}
                  placeholder="75.8300"
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    backgroundColor: '#ffffff'
                  }}
                />
              </div>
            </div>

            {/* Dynamic Live Preview of Places Near Pinned Location */}
            <NearbyPlacesPreview
              latitude={formData.latitude}
              longitude={formData.longitude}
              city={formData.city}
              onPlacesLoaded={setPreviewNearbyPlaces}
            />
          </div>

          {/* Room Photos Section */}
          <div style={{ marginBottom: '2rem', padding: '1.25rem', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <ImageIcon size={18} color="#2563eb" /> Room Photos
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {allPreviews.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllPhotos}
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: '0.75rem', color: '#dc2626', borderColor: '#fecaca', backgroundColor: '#fff' }}
                  >
                    <Trash2 size={13} />
                    Remove All ({allPreviews.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={applyPresetPhotos}
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: '0.75rem', backgroundColor: usingPresetPhotos ? '#ecfdf5' : 'white' }}
                >
                  {usingPresetPhotos ? <Check size={13} color="#10b981" /> : <Sparkles size={13} color="#f59e0b" />}
                  {usingPresetPhotos ? 'Presets Applied' : 'Use Sample Hostel Photos'}
                </button>
              </div>
            </div>

            {photoError && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.55rem 0.75rem',
                  color: '#991b1b',
                  fontSize: '0.8rem',
                  marginBottom: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  {photoError}
                </span>
                <button
                  type="button"
                  onClick={() => setPhotoError(null)}
                  aria-label="Dismiss photo error"
                  style={{ border: 'none', background: 'transparent', color: '#991b1b', cursor: 'pointer', display: 'flex', padding: '0.1rem' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* File Upload Input */}
            <div style={{ marginBottom: '1rem' }}>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*"
                disabled={uploadedPhotos.length >= 5}
                onChange={handleFileChange}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  borderRadius: '8px',
                  border: '1px dashed #94a3b8',
                  backgroundColor: uploadedPhotos.length >= 5 ? '#f1f5f9' : 'white',
                  fontSize: '0.85rem',
                  cursor: uploadedPhotos.length >= 5 ? 'not-allowed' : 'pointer'
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.35rem', flexWrap: 'wrap', gap: '0.25rem' }}>
                <p style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Upload up to 5 photos from your device (JPG, PNG, WebP &bull; Max 5MB each)
                </p>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: uploadedPhotos.length >= 5 ? '#d97706' : '#475569' }}>
                  {uploadedPhotos.length}/5 files selected
                </span>
              </div>
            </div>

            {/* Direct Image URLs */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem' }}>
                Or Image URLs (comma separated):
              </label>
              <input
                type="text"
                name="imageUrls"
                value={formData.imageUrls}
                onChange={handleChange}
                placeholder="https://images.unsplash.com/..., https://..."
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem'
                }}
              />
            </div>

            {/* Photo Previews Grid (Uploaded Files + Image URLs) */}
            {allPreviews.length > 0 && (
              <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                    Photo Previews ({allPreviews.length})
                  </span>
                  <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                    Click a photo to preview full size
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(124px, 1fr))', gap: '0.75rem' }}>
                  {allPreviews.map((item, idx) => {
                    const isFailed = Boolean(failedPreviewKeys[item.key]);
                    return (
                      <div
                        key={item.key}
                        style={{
                          position: 'relative',
                          backgroundColor: 'white',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          overflow: 'hidden',
                          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)'
                        }}
                      >
                        {/* Remove Button */}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(item)}
                          title="Remove photo"
                          aria-label={`Remove ${item.label}`}
                          style={{
                            position: 'absolute',
                            top: '6px',
                            right: '6px',
                            zIndex: 2,
                            width: '24px',
                            height: '24px',
                            borderRadius: '9999px',
                            border: 'none',
                            backgroundColor: 'rgba(15, 23, 42, 0.75)',
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer'
                          }}
                        >
                          <X size={14} />
                        </button>

                        {/* Clickable Thumbnail */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setPreviewIndex(idx)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setPreviewIndex(idx);
                            }
                          }}
                          title="Click to preview photo"
                          style={{
                            position: 'relative',
                            height: '88px',
                            backgroundColor: '#e2e8f0',
                            cursor: 'pointer',
                            overflow: 'hidden'
                          }}
                        >
                          {isFailed ? (
                            <div
                              style={{
                                width: '100%',
                                height: '100%',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#64748b',
                                fontSize: '0.7rem',
                                padding: '0.25rem',
                                textAlign: 'center'
                              }}
                            >
                              <ImageIcon size={18} style={{ marginBottom: '0.2rem' }} />
                              <span>Preview unavailable</span>
                            </div>
                          ) : (
                            <img
                              src={item.src}
                              alt={item.label}
                              onError={() =>
                                setFailedPreviewKeys((prev) => ({ ...prev, [item.key]: true }))
                              }
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            />
                          )}
                        </div>

                        {/* Caption + Preview Action */}
                        <div style={{ padding: '0.4rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                color: '#1e293b',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                              title={item.label}
                            >
                              {item.label}
                            </div>
                            <div style={{ fontSize: '0.66rem', color: '#64748b' }}>
                              {item.meta}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewIndex(idx)}
                            title="Preview photo"
                            aria-label={`Preview ${item.label}`}
                            style={{
                              border: '1px solid #e2e8f0',
                              backgroundColor: '#f8fafc',
                              color: '#2563eb',
                              borderRadius: '6px',
                              padding: '0.25rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            <Eye size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={loading}
            style={{ width: '100%' }}
          >
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Publishing Room Listing...
              </>
            ) : (
              'Publish Room Listing'
            )}
          </button>
        </form>
      </div>

      {/* Full-Size Photo Preview Modal */}
      {previewIndex !== null && allPreviews[previewIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          onClick={() => setPreviewIndex(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.8)',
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
              backgroundColor: 'white',
              borderRadius: '12px',
              maxWidth: '720px',
              width: '100%',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.85rem 1.15rem',
                borderBottom: '1px solid #e2e8f0'
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {allPreviews[previewIndex].label}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Photo {previewIndex + 1} of {allPreviews.length} &bull; {allPreviews[previewIndex].meta}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewIndex(null)}
                aria-label="Close preview"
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

            {/* Modal Image */}
            <div
              style={{
                position: 'relative',
                backgroundColor: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '280px',
                maxHeight: '65vh'
              }}
            >
              {failedPreviewKeys[allPreviews[previewIndex].key] ? (
                <div
                  style={{
                    color: '#cbd5e1',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '2rem',
                    textAlign: 'center'
                  }}
                >
                  <ImageIcon size={36} />
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Preview unavailable for this image</span>
                </div>
              ) : (
                <img
                  src={allPreviews[previewIndex].src}
                  alt={allPreviews[previewIndex].label}
                  onError={() => {
                    const key = allPreviews[previewIndex].key;
                    setFailedPreviewKeys((prev) => ({ ...prev, [key]: true }));
                  }}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '65vh',
                    objectFit: 'contain',
                    display: 'block'
                  }}
                />
              )}

              {allPreviews.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((prev) => (prev - 1 + allPreviews.length) % allPreviews.length)}
                    aria-label="Previous photo"
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '36px',
                      height: '36px',
                      borderRadius: '9999px',
                      border: 'none',
                      backgroundColor: 'rgba(15, 23, 42, 0.7)',
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((prev) => (prev + 1) % allPreviews.length)}
                    aria-label="Next photo"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '36px',
                      height: '36px',
                      borderRadius: '9999px',
                      border: 'none',
                      backgroundColor: 'rgba(15, 23, 42, 0.7)',
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.85rem 1.15rem',
                borderTop: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
                gap: '0.75rem',
                flexWrap: 'wrap'
              }}
            >
              <button
                type="button"
                onClick={() => handleRemovePhoto(allPreviews[previewIndex])}
                className="btn btn-outline btn-sm"
                style={{ color: '#dc2626', borderColor: '#fecaca', backgroundColor: 'white' }}
              >
                <Trash2 size={14} />
                Remove This Photo
              </button>
              <button
                type="button"
                onClick={() => setPreviewIndex(null)}
                className="btn btn-primary btn-sm"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
