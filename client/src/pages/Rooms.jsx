import React, { useState, useEffect, useCallback , useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { roomService } from '../services/api';
import { PREDEFINED_AMENITIES, getAmenityMeta } from '../constants/amenities';
import { MAX_STAY_DAYS, getTodayDateString, addDaysToDateString, calculateStayDays } from '../utils/dateUtils';
import {
  Search,
  MapPin,
  Users,
  IndianRupee,
  SlidersHorizontal,
  X,
  RotateCcw,
  BedDouble,
  ShieldCheck,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Wifi,
  Sparkles,
  Loader2,
  AlertCircle
} from 'lucide-react';

const PRICE_PRESETS = [
  { label: 'All Budgets', min: '', max: '' },
  { label: 'Under ₹500', min: '', max: '500' },
  { label: '₹500 - ₹800', min: '500', max: '800' },
  { label: '₹800+', min: '800', max: '' }
];

export default function Rooms() {
  const [searchParams, setSearchParams] = useSearchParams();

  // State initialized from URL query params
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [selectedCity, setSelectedCity] = useState(searchParams.get('city') || 'All');
  const [genderFilter, setGenderFilter] = useState(searchParams.get('gender_allowed') || 'any');
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');
  const [selectedAmenities, setSelectedAmenities] = useState(() => {
    const raw = searchParams.get('amenities') || '';
    return raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  });
  const [checkInFilter, setCheckInFilter] = useState(searchParams.get('check_in') || '');
  const [checkOutFilter, setCheckOutFilter] = useState(searchParams.get('check_out') || '');
  const [availableTodayOnly, setAvailableTodayOnly] = useState(searchParams.get('available_today') === 'true');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');
  const [currentPage, setCurrentPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  // Data states
  const [rooms, setRooms] = useState([]);
  const [citiesList, setCitiesList] = useState([]);
  const [totalRooms, setTotalRooms] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Fetch available cities for dynamic dropdown
  useEffect(() => {
    const fetchCities = async () => {
      try {
        const res = await roomService.getCities();
        if (res.cities && res.cities.length > 0) {
          setCitiesList(res.cities);
        }
      } catch {
        // Fallback gracefully
      }
    };
    fetchCities();
  }, []);

  // Update URL search parameters
  const updateUrlParams = useCallback((paramsObj) => {
    const newParams = new URLSearchParams();
    Object.entries(paramsObj).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined && !(k === 'city' && v === 'All') && !(k === 'gender_allowed' && v === 'any') && !(k === 'sort' && v === 'newest') && !(k === 'page' && v === 1)) {
        newParams.set(k, v);
      }
    });
    setSearchParams(newParams, { replace: true });
  }, [setSearchParams]);

  // Main room fetcher
  const fetchRooms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {
        page: currentPage,
        limit: 9,
        sort: sortBy
      };

      if (searchTerm.trim()) query.search = searchTerm.trim();
      if (selectedCity && selectedCity !== 'All') query.city = selectedCity;
      if (genderFilter && genderFilter !== 'any') query.gender_allowed = genderFilter;
      if (minPrice) query.min_price = minPrice;
      if (maxPrice) query.max_price = maxPrice;
      if (selectedAmenities.length > 0) query.amenities = selectedAmenities.join(',');
      if (checkInFilter && checkOutFilter && calculateStayDays(checkInFilter, checkOutFilter) >= 1) {
        query.check_in = checkInFilter;
        query.check_out = checkOutFilter;
      } else if (availableTodayOnly) {
        query.available_today = 'true';
      }

      const res = await roomService.getAllRooms(query);
      setRooms(res.rooms || []);
      setTotalRooms(res.total || res.count || 0);
      setTotalPages(res.totalPages || 1);

      // Sync URL
      updateUrlParams({
        search: searchTerm.trim(),
        city: selectedCity,
        gender_allowed: genderFilter,
        min_price: minPrice,
        max_price: maxPrice,
        amenities: selectedAmenities.join(','),
        check_in: checkInFilter,
        check_out: checkOutFilter,
        available_today: availableTodayOnly ? 'true' : '',
        sort: sortBy,
        page: currentPage
      });
    } catch (err) {
      setError(err.message || 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedCity, genderFilter, minPrice, maxPrice, selectedAmenities, checkInFilter, checkOutFilter, availableTodayOnly, sortBy, currentPage, updateUrlParams]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  // 1. Create a reference to the search input element
  const searchInputRef = useRef(null);
  
  useEffect(() => {
    // 2. Define the event handler function
    const handleKeyDown = (event) => {
      if (event.key === '/') {
          
        // 3. Check if the user is already focused on an input/textarea
        const activeTag = document.activeElement.tagName.toLowerCase();
        if (activeTag === 'input' || activeTag === 'textarea') {
          return; // Do nothing if they are already typing
        }
  
        // 4. Prevent the '/' from being typed into the search bar
        event.preventDefault();
  
        // 5. Focus the input using the React ref
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      }
    };
  
    // 6. Attach the event listener when the component mounts
    document.addEventListener('keydown', handleKeyDown);
    // 7. Cleanup the event listener when the component unmounts
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []); // The empty array ensures this effect only runs once on mount
  // Handlers
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchRooms();
  };

  const handleCitySelect = (city) => {
    setSelectedCity(city);
    setCurrentPage(1);
  };

  const handleGenderChange = (gender) => {
    setGenderFilter(gender);
    setCurrentPage(1);
  };

  const handlePricePreset = (preset) => {
    setMinPrice(preset.min);
    setMaxPrice(preset.max);
    setCurrentPage(1);
  };

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedCity('All');
    setGenderFilter('any');
    setMinPrice('');
    setMaxPrice('');
    setSelectedAmenities([]);
    setCheckInFilter('');
    setCheckOutFilter('');
    setAvailableTodayOnly(false);
    setSortBy('newest');
    setCurrentPage(1);
  };

  const toggleAmenityFilter = (label) => {
    setSelectedAmenities((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
    setCurrentPage(1);
  };

  const todayStr = getTodayDateString();
  const hasActiveFilters = searchTerm !== '' || selectedCity !== 'All' || genderFilter !== 'any' || minPrice !== '' || maxPrice !== '' || selectedAmenities.length > 0 || checkInFilter !== '' || checkOutFilter !== '' || availableTodayOnly || sortBy !== 'newest';

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: 'calc(100vh - 4rem)', paddingBottom: '4rem' }}>
      {/* Search Header Banner */}
      <section style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '2rem 1rem' }}>
        <div className="container">
          <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
            <h1 style={{ fontSize: '1.875rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              Explore Budget Exam &amp; Short-Stay Rooms
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
              Filter by city, budget, and gender policy to find clean verified rooms near your exam center or station.
            </p>

            {/* Keyword Search Input Bar */}
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', maxWidth: '600px', margin: '0 auto 1.25rem' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  ref={searchInputRef} 
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by college, exam center, area, or room title..."
                  style={{
                    width: '100%',
                    padding: '0.75rem 2.25rem 0.75rem 2.5rem',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                  }}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
                Search
              </button>
            </form>

            {/* Dynamic City Filter Pills */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>Cities:</span>
              {['All', ...citiesList.map((c) => c.city)].map((city) => {
                const isActive = selectedCity.toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => handleCitySelect(city)}
                    style={{
                      padding: '0.3rem 0.75rem',
                      borderRadius: '9999px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      border: '1px solid',
                      borderColor: isActive ? '#2563eb' : '#e2e8f0',
                      backgroundColor: isActive ? '#eff6ff' : '#ffffff',
                      color: isActive ? '#2563eb' : '#475569',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Filter & Results Container */}
      <div className="container" style={{ marginTop: '2rem' }}>
        {/* Mobile Filter Toggle */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              {selectedCity !== 'All' ? `Stays in ${selectedCity}` : 'All Available Stays'}
            </h2>
            <span className="badge badge-accent" style={{ fontSize: '0.75rem' }}>
              {totalRooms} {totalRooms === 1 ? 'room' : 'rooms'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {/* Sorting Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', color: '#475569' }}>
              <ArrowUpDown size={15} />
              <select
                value={sortBy}
                onChange={handleSortChange}
                style={{
                  padding: '0.45rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  fontSize: '0.825rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <option value="newest">Newest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>

            {/* Mobile Filter Button */}
            <button
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="btn btn-outline btn-sm mobile-filter-btn"
            >
              <SlidersHorizontal size={14} />
              Filters {hasActiveFilters && '•'}
            </button>
          </div>
        </div>

        {/* Active Filter Badges */}
        {hasActiveFilters && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.5rem', padding: '0.75rem 1rem', backgroundColor: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>Active Filters:</span>

            {selectedCity !== 'All' && (
              <span className="badge badge-primary" style={{ gap: '0.3rem' }}>
                City: {selectedCity}
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => setSelectedCity('All')} />
              </span>
            )}

            {genderFilter !== 'any' && (
              <span className="badge badge-accent" style={{ gap: '0.3rem' }}>
                Gender: {genderFilter.toUpperCase()}
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => setGenderFilter('any')} />
              </span>
            )}

            {(minPrice || maxPrice) && (
              <span className="badge badge-primary" style={{ gap: '0.3rem' }}>
                Price: {minPrice ? `₹${minPrice}` : '₹0'} - {maxPrice ? `₹${maxPrice}` : 'Any'}
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => { setMinPrice(''); setMaxPrice(''); }} />
              </span>
            )}

            {searchTerm && (
              <span className="badge badge-outline" style={{ gap: '0.3rem', backgroundColor: '#f1f5f9' }}>
                "{searchTerm}"
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => setSearchTerm('')} />
              </span>
            )}

            {selectedAmenities.map((amenity) => (
              <span key={amenity} className="badge badge-primary" style={{ gap: '0.3rem' }}>
                {amenity}
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => toggleAmenityFilter(amenity)} />
              </span>
            ))}

            {availableTodayOnly && (
              <span className="badge badge-success" style={{ gap: '0.3rem' }}>
                Available Today
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => setAvailableTodayOnly(false)} />
              </span>
            )}

            {checkInFilter && checkOutFilter && (
              <span className="badge badge-primary" style={{ gap: '0.3rem' }}>
                Dates: {checkInFilter} &rarr; {checkOutFilter}
                <X size={13} style={{ cursor: 'pointer' }} onClick={() => { setCheckInFilter(''); setCheckOutFilter(''); }} />
              </span>
            )}

            <button
              onClick={handleResetFilters}
              style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', marginLeft: 'auto' }}
            >
              <RotateCcw size={12} /> Clear all
            </button>
          </div>
        )}

        {/* Layout Grid: Left Sidebar Filters + Right Room Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
          {/* Filter Sidebar (Desktop or Toggled Mobile) */}
          <aside
            style={{
              gridColumn: 'span 12',
              display: showMobileFilters ? 'block' : 'none'
            }}
            className="filter-sidebar-wrapper"
          >
            <div className="utility-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <SlidersHorizontal size={16} color="#2563eb" /> Filter Stays
                </h3>
                {hasActiveFilters && (
                  <button onClick={handleResetFilters} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>
                    Reset
                  </button>
                )}
              </div>

              {/* Dynamic City Selection */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>
                    City / Location
                  </label>
                  {selectedCity !== 'All' && (
                    <button
                      type="button"
                      onClick={() => handleCitySelect('All')}
                      style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      All Cities
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  list="rooms-dynamic-cities"
                  value={selectedCity === 'All' ? '' : selectedCity}
                  onChange={(e) => handleCitySelect(e.target.value || 'All')}
                  placeholder="Type or choose any city..."
                  style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
                <datalist id="rooms-dynamic-cities">
                  {citiesList.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.state ? `${c.city}, ${c.state}` : c.city} ({c.room_count} {c.room_count === 1 ? 'room' : 'rooms'})
                    </option>
                  ))}
                </datalist>
              </div>

              {/* Gender Policy Tabs */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>
                  Gender Allowed
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem' }}>
                  {[
                    { id: 'any', label: 'Any' },
                    { id: 'male', label: 'Male' },
                    { id: 'female', label: 'Female' }
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleGenderChange(g.id)}
                      style={{
                        padding: '0.4rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        borderRadius: '6px',
                        border: '1px solid',
                        borderColor: genderFilter === g.id ? '#2563eb' : '#cbd5e1',
                        backgroundColor: genderFilter === g.id ? '#2563eb' : '#ffffff',
                        color: genderFilter === g.id ? '#ffffff' : '#475569',
                        cursor: 'pointer'
                      }}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range Presets */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>
                  Budget per Night
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '0.75rem' }}>
                  {PRICE_PRESETS.map((p, idx) => {
                    const isSelected = minPrice === p.min && maxPrice === p.max;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handlePricePreset(p)}
                        style={{
                          textAlign: 'left',
                          padding: '0.35rem 0.6rem',
                          borderRadius: '6px',
                          border: '1px solid',
                          borderColor: isSelected ? '#2563eb' : '#e2e8f0',
                          backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                          color: isSelected ? '#2563eb' : '#334155',
                          fontSize: '0.8rem',
                          fontWeight: isSelected ? 700 : 500,
                          cursor: 'pointer'
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Min / Max Inputs */}
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <input
                    type="number"
                    placeholder="Min ₹"
                    value={minPrice}
                    onChange={(e) => { setMinPrice(e.target.value); setCurrentPage(1); }}
                    style={{ width: '50%', padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                  />
                  <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>-</span>
                  <input
                    type="number"
                    placeholder="Max ₹"
                    value={maxPrice}
                    onChange={(e) => { setMaxPrice(e.target.value); setCurrentPage(1); }}
                    style={{ width: '50%', padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                  />
                </div>
              </div>

              {/* Availability & Stay Dates Filter */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.45rem' }}>
                  Availability &amp; Stay Dates (Max {MAX_STAY_DAYS}d)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', color: '#334155', marginBottom: '0.6rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={availableTodayOnly}
                    onChange={(e) => {
                      setAvailableTodayOnly(e.target.checked);
                      setCurrentPage(1);
                    }}
                  />
                  <span>Available Today Only</span>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'block', marginBottom: '2px' }}>Check-in</span>
                    <input
                      type="date"
                      value={checkInFilter}
                      min={todayStr}
                      onChange={(e) => {
                        const newIn = e.target.value;
                        setCheckInFilter(newIn);
                        if (!newIn) {
                          setCheckOutFilter('');
                        } else if (!checkOutFilter || calculateStayDays(newIn, checkOutFilter) < 1) {
                          setCheckOutFilter(addDaysToDateString(newIn, 1));
                        } else if (calculateStayDays(newIn, checkOutFilter) > MAX_STAY_DAYS) {
                          setCheckOutFilter(addDaysToDateString(newIn, MAX_STAY_DAYS));
                        }
                        setCurrentPage(1);
                      }}
                      style={{ width: '100%', padding: '0.35rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.75rem' }}
                    />
                  </div>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'block', marginBottom: '2px' }}>Check-out</span>
                    <input
                      type="date"
                      value={checkOutFilter}
                      min={checkInFilter ? addDaysToDateString(checkInFilter, 1) : addDaysToDateString(todayStr, 1)}
                      max={checkInFilter ? addDaysToDateString(checkInFilter, MAX_STAY_DAYS) : undefined}
                      disabled={!checkInFilter}
                      onChange={(e) => {
                        setCheckOutFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      style={{ width: '100%', padding: '0.35rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.75rem' }}
                    />
                  </div>
                </div>
              </div>

              {/* Amenities Filter */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.45rem' }}>
                  Amenities
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {PREDEFINED_AMENITIES.slice(0, 8).map((item) => {
                    const isSelected = selectedAmenities.includes(item.label);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAmenityFilter(item.label)}
                        style={{
                          padding: '0.3rem 0.55rem',
                          borderRadius: '6px',
                          border: '1px solid',
                          borderColor: isSelected ? '#2563eb' : '#cbd5e1',
                          backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                          color: isSelected ? '#2563eb' : '#475569',
                          fontSize: '0.73rem',
                          fontWeight: isSelected ? 700 : 500,
                          cursor: 'pointer'
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setShowMobileFilters(false); fetchRooms(); }}
                className="btn btn-primary"
                style={{ width: '100%', fontSize: '0.825rem' }}
              >
                Apply Filters
              </button>
            </div>
          </aside>

          {/* Room Listings Section */}
          <main style={{ gridColumn: 'span 12' }} className="room-listings-main">
            {loading ? (
              <div style={{ padding: '5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                <Loader2 size={36} className="animate-spin" style={{ margin: '0 auto 1rem', color: '#2563eb' }} />
                <p style={{ fontWeight: 600 }}>Searching verified rooms...</p>
              </div>
            ) : error ? (
              <div className="card" style={{ padding: '2rem', textAlign: 'center', backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}>
                <AlertCircle size={32} style={{ margin: '0 auto 0.75rem' }} />
                <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Unable to load rooms</h3>
                <p style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>{error}</p>
                <button onClick={fetchRooms} className="btn btn-sm btn-outline">
                  Try Again
                </button>
              </div>
            ) : rooms.length === 0 ? (
              <div className="utility-card" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
                <BedDouble size={48} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                  No Rooms Found
                </h3>
                <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '460px', margin: '0 auto 1.5rem' }}>
                  We couldn't find any rooms matching your criteria in <strong>{selectedCity}</strong>. Try broadening your budget or clearing filters.
                </p>
                <button onClick={handleResetFilters} className="btn btn-primary">
                  <RotateCcw size={15} /> Reset All Filters
                </button>
              </div>
            ) : (
              <>
                {/* Rooms Grid */}
                <div className="grid grid-3" style={{ gap: '1.25rem' }}>
                  {rooms.map((room) => {
                    const roomImg = room.images?.[0] || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                    const photoCount = room.images?.length || 1;

                    return (
                      <Link
                        key={room.id}
                        to={`/rooms/${room.id}`}
                        className="card"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          textDecoration: 'none',
                          color: 'inherit',
                          transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                        }}
                      >
                        {/* Image Preview Container */}
                        <div style={{ position: 'relative', height: '190px', backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                          <img
                            src={roomImg}
                            alt={room.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            onError={(e) => {
                              e.target.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                            }}
                          />

                          {/* Price Tag Badge */}
                          <div style={{ position: 'absolute', bottom: '10px', left: '10px' }}>
                            <span
                              className="badge"
                              style={{
                                backgroundColor: 'rgba(15, 23, 42, 0.88)',
                                color: '#ffffff',
                                backdropFilter: 'blur(4px)',
                                fontSize: '0.85rem',
                                padding: '0.35rem 0.65rem',
                                fontWeight: 800
                              }}
                            >
                              ₹{room.price_per_night} <span style={{ fontWeight: 400, fontSize: '0.75rem', opacity: 0.8 }}>/ night</span>
                            </span>
                          </div>

                          {/* Live Availability & Photo Count Pills */}
                          <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', flexDirection: 'column', gap: '0.3rem', alignItems: 'flex-end' }}>
                            <span
                              className="badge"
                              style={{
                                backgroundColor: room.is_occupied_today ? 'rgba(245, 158, 11, 0.92)' : 'rgba(16, 185, 129, 0.92)',
                                color: '#ffffff',
                                fontSize: '0.68rem',
                                fontWeight: 700
                              }}
                            >
                              {room.is_occupied_today ? `Booked until ${room.occupied_until}` : 'Available Today'}
                            </span>
                            {photoCount > 1 && (
                              <span
                                className="badge"
                                style={{
                                  backgroundColor: 'rgba(0,0,0,0.6)',
                                  color: 'white',
                                  fontSize: '0.7rem'
                                }}
                              >
                                📷 {photoCount} photos
                              </span>
                            )}
                          </div>

                          {/* Gender Policy Badge */}
                          <div style={{ position: 'absolute', top: '10px', left: '10px' }}>
                            <span
                              className={`badge ${
                                room.gender_allowed === 'male'
                                  ? 'badge-primary'
                                  : room.gender_allowed === 'female'
                                  ? 'badge-accent'
                                  : 'badge-success'
                              }`}
                              style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700 }}
                            >
                              <Users size={11} /> {room.gender_allowed}
                            </span>
                          </div>
                        </div>

                        {/* Room Card Body */}
                        <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.8rem', marginBottom: '0.35rem' }}>
                            <MapPin size={13} color="#2563eb" style={{ flexShrink: 0 }} />
                            <span style={{ fontWeight: 600 }}>{room.city}</span>
                            <span>&bull;</span>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{room.address}</span>
                          </div>

                          <h3
                            style={{
                              fontSize: '1.05rem',
                              fontWeight: 700,
                              color: '#0f172a',
                              marginBottom: '0.5rem',
                              lineHeight: 1.35
                            }}
                          >
                            {room.title}
                          </h3>

                          <p
                            style={{
                              color: '#64748b',
                              fontSize: '0.825rem',
                              lineHeight: 1.45,
                              marginBottom: '1rem',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}
                          >
                            {room.description || 'Clean basic room suitable for entrance exam aspirants and solo budget travelers.'}
                          </p>

                          {/* Key Amenities */}
                          {Array.isArray(room.amenities) && room.amenities.length > 0 && (
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                              {room.amenities.slice(0, 3).map((amenity) => {
                                const { Icon } = getAmenityMeta(amenity);
                                return (
                                  <span key={amenity} className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569', fontSize: '0.7rem' }}>
                                    <Icon size={10} /> {amenity}
                                  </span>
                                );
                              })}
                              {room.amenities.length > 3 && (
                                <span className="badge" style={{ backgroundColor: '#eff6ff', color: '#2563eb', fontSize: '0.7rem' }}>
                                  +{room.amenities.length - 3} more
                                </span>
                              )}
                            </div>
                          )}

                          {/* Footer with Host Info & Action */}
                          <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: '#64748b' }}>
                              <ShieldCheck size={14} color="#10b981" />
                              <span>Host: {room.owner_name?.split(' ')[0]}</span>
                            </div>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#2563eb' }}>
                              View Details &rarr;
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '3rem' }}>
                    <button
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="btn btn-outline btn-sm"
                      style={{ opacity: currentPage === 1 ? 0.5 : 1 }}
                    >
                      <ChevronLeft size={16} /> Prev
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          border: '1px solid',
                          borderColor: currentPage === page ? '#2563eb' : '#cbd5e1',
                          backgroundColor: currentPage === page ? '#2563eb' : '#ffffff',
                          color: currentPage === page ? '#ffffff' : '#334155',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer'
                        }}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="btn btn-outline btn-sm"
                      style={{ opacity: currentPage === totalPages ? 0.5 : 1 }}
                    >
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
