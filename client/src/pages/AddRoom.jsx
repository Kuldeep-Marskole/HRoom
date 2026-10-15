import React, { useState } from 'react';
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
  Check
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

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [usingPresetPhotos, setUsingPresetPhotos] = useState(false);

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
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 5) {
      alert('You can upload a maximum of 5 images.');
      return;
    }
    setSelectedFiles(files);

    // Create object URLs for immediate preview
    const previews = files.map((file) => URL.createObjectURL(file));
    setFilePreviews(previews);
  };

  const applyPresetPhotos = () => {
    setFormData((prev) => ({
      ...prev,
      imageUrls: SAMPLE_PHOTO_PRESETS.join(', ')
    }));
    setUsingPresetPhotos(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // Create FormData if files are attached
      if (selectedFiles.length > 0) {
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

        selectedFiles.forEach((file) => {
          data.append('images', file);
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

            {/* File Upload Input */}
            <div style={{ marginBottom: '1rem' }}>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileChange}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  borderRadius: '8px',
                  border: '1px dashed #94a3b8',
                  backgroundColor: 'white',
                  fontSize: '0.85rem'
                }}
              />
              <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem' }}>
                Upload up to 5 photos from your device (JPG, PNG, WebP &bull; Max 5MB each)
              </p>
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

            {/* File Previews */}
            {filePreviews.length > 0 && (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                {filePreviews.map((src, i) => (
                  <div key={i} style={{ width: '80px', height: '60px', borderRadius: '6px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                    <img src={src} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ))}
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
    </div>
  );
}
