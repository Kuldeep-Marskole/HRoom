import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { roomService } from '../services/api';
import { 
  Building2, 
  MapPin, 
  IndianRupee, 
  Users, 
  Upload, 
  Image as ImageIcon, 
  AlertCircle, 
  Loader2, 
  ArrowLeft, 
  Sparkles,
  Check,
  X,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const POPULAR_CITIES = [
  { name: 'Kota', lat: 25.1800, lng: 75.8300, info: 'Major NEET & JEE Coaching Hub' },
  { name: 'New Delhi', lat: 28.6139, lng: 77.2090, info: 'UPSC, SSC & Delhi University Exam Hub' },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946, info: 'COMEDK, GATE & Tech Hub' },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777, info: 'Financial & National Entrance Exam Hub' },
  { name: 'Pune', lat: 18.5204, lng: 73.8567, info: 'Oxford of the East & University Hub' },
  { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, info: 'EAMCET, GATE & University Hub' },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873, info: 'State Exams & Coaching Hub' }
];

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
    city: 'Kota',
    address: '',
    price_per_night: '',
    gender_allowed: 'any',
    latitude: '25.1800',
    longitude: '75.8300',
    imageUrls: ''
  });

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
    };
  }, []);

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

  const handleCityChange = (cityName) => {
    const matched = POPULAR_CITIES.find((c) => c.name === cityName);
    setFormData((prev) => ({
      ...prev,
      city: cityName,
      ...(matched ? { latitude: String(matched.lat), longitude: String(matched.lng) } : {})
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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
    setLoading(true);

    try {
      // Create FormData if files are attached
      if (uploadedPhotos.length > 0) {
        const data = new FormData();
        data.append('title', formData.title);
        data.append('description', formData.description);
        data.append('city', formData.city);
        data.append('address', formData.address);
        data.append('price_per_night', formData.price_per_night);
        data.append('gender_allowed', formData.gender_allowed);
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
        await roomService.createRoom(formData);
      }

      navigate('/owner/dashboard');
    } catch (err) {
      setError(err.message || 'Failed to list room. Please verify your inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ padding: '2.5rem 1rem', maxWidth: '720px' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/owner/dashboard" className="btn btn-outline btn-sm" style={{ display: 'inline-flex', gap: '0.35rem' }}>
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
      </div>

      <div className="utility-card" style={{ padding: '2rem' }}>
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

          {/* City & Price Grid */}
          <div className="grid grid-2" style={{ gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                City *
              </label>
              <select
                value={formData.city}
                onChange={(e) => handleCityChange(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.625rem 0.875rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                  backgroundColor: 'white'
                }}
              >
                {POPULAR_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.info})
                  </option>
                ))}
              </select>
            </div>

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
          </div>

          {/* Address & Landmark */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
              Full Address & Landmark *
            </label>
            <input
              type="text"
              name="address"
              required
              value={formData.address}
              onChange={handleChange}
              placeholder="e.g. Building 12, Near Allen Career Institute, Indraprastha Road, Kota"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem'
              }}
            />
          </div>

          {/* Gender Allowed & Location Coordinates */}
          <div className="grid grid-3" style={{ gap: '1rem', marginBottom: '1.5rem' }}>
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

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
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
                  padding: '0.625rem 0.875rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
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
                  padding: '0.625rem 0.875rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem'
                }}
              />
            </div>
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
