import React, { useState } from 'react';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import { PREDEFINED_AMENITIES } from '../constants/amenities';

/**
 * Reusable selector for room amenities:
 * - Quick-toggle chips for standard student/hostel amenities
 * - Custom amenity input for property-specific perks
 */
export default function AmenitySelector({
  selected = [],
  onChange,
  disabled = false,
  compact = false
}) {
  const [customInput, setCustomInput] = useState('');
  const [customError, setCustomError] = useState(null);

  const normalizedSet = new Set(selected.map((item) => item.trim().toLowerCase()));
  const predefinedLabelsLower = new Set(
    PREDEFINED_AMENITIES.map((item) => item.label.toLowerCase())
  );
  const customAmenities = selected.filter(
    (item) => !predefinedLabelsLower.has(item.trim().toLowerCase())
  );

  const toggleAmenity = (label) => {
    if (disabled) return;
    const lower = label.toLowerCase();
    const exists = normalizedSet.has(lower);
    const next = exists
      ? selected.filter((item) => item.trim().toLowerCase() !== lower)
      : [...selected, label];
    onChange(next);
  };

  const handleAddCustom = () => {
    if (disabled) return;
    setCustomError(null);
    const clean = customInput.trim().slice(0, 60);
    if (!clean) return;

    if (selected.length >= 30) {
      setCustomError('You can add up to 30 amenities per room.');
      return;
    }

    if (normalizedSet.has(clean.toLowerCase())) {
      setCustomError(`"${clean}" is already selected.`);
      return;
    }

    onChange([...selected, clean]);
    setCustomInput('');
  };

  const handleSelectEssentials = () => {
    if (disabled) return;
    const essentials = PREDEFINED_AMENITIES.filter((a) => a.essential).map((a) => a.label);
    const merged = [...selected];
    const seen = new Set(selected.map((s) => s.trim().toLowerCase()));
    essentials.forEach((label) => {
      if (!seen.has(label.toLowerCase())) {
        seen.add(label.toLowerCase());
        merged.push(label);
      }
    });
    onChange(merged);
  };

  const handleClearAll = () => {
    if (disabled) return;
    onChange([]);
    setCustomError(null);
  };

  return (
    <div>
      {/* Header actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.75rem'
        }}
      >
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
          {selected.length} {selected.length === 1 ? 'amenity' : 'amenities'} selected
        </span>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={disabled}
            onClick={handleSelectEssentials}
            className="btn btn-outline btn-sm"
            style={{ fontSize: '0.73rem', backgroundColor: '#ffffff' }}
          >
            <Sparkles size={12} color="#2563eb" />
            Add Exam Essentials
          </button>
          {selected.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleClearAll}
              className="btn btn-outline btn-sm"
              style={{
                fontSize: '0.73rem',
                color: '#dc2626',
                borderColor: '#fecaca',
                backgroundColor: '#ffffff'
              }}
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Predefined Amenity Chips Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact
            ? 'repeat(auto-fill, minmax(160px, 1fr))'
            : 'repeat(auto-fill, minmax(185px, 1fr))',
          gap: '0.55rem',
          marginBottom: '1rem'
        }}
      >
        {PREDEFINED_AMENITIES.map((item) => {
          const Icon = item.icon;
          const isSelected = normalizedSet.has(item.label.toLowerCase());
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => toggleAmenity(item.label)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                padding: '0.55rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: isSelected ? '#2563eb' : '#cbd5e1',
                backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                color: isSelected ? '#1e40af' : '#334155',
                fontSize: '0.8rem',
                fontWeight: isSelected ? 700 : 500,
                cursor: disabled ? 'not-allowed' : 'pointer',
                textAlign: 'left',
                transition: 'all 0.12s ease'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                <Icon
                  size={15}
                  color={isSelected ? '#2563eb' : '#64748b'}
                  style={{ flexShrink: 0 }}
                />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.label}
                </span>
              </span>
              {isSelected && <Check size={14} color="#2563eb" style={{ flexShrink: 0 }} />}
            </button>
          );
        })}
      </div>

      {/* Custom Amenity Input */}
      <div>
        <label
          style={{
            display: 'block',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: '#475569',
            marginBottom: '0.35rem'
          }}
        >
          Add Custom Amenity (Optional)
        </label>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="text"
            disabled={disabled}
            maxLength={60}
            value={customInput}
            onChange={(e) => {
              setCustomInput(e.target.value);
              if (customError) setCustomError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="e.g. Morning Tea, Study Lamp, Cooler, Refrigerator"
            style={{
              flex: 1,
              padding: '0.5rem 0.75rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '0.84rem',
              backgroundColor: '#ffffff'
            }}
          />
          <button
            type="button"
            disabled={disabled || !customInput.trim()}
            onClick={handleAddCustom}
            className="btn btn-outline btn-sm"
            style={{ backgroundColor: '#ffffff', whiteSpace: 'nowrap' }}
          >
            <Plus size={14} /> Add
          </button>
        </div>

        {customError && (
          <p style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: '0.3rem' }}>
            {customError}
          </p>
        )}

        {/* Custom Amenity Removable Pills */}
        {customAmenities.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.65rem' }}>
            {customAmenities.map((label) => (
              <span
                key={label}
                className="badge badge-primary"
                style={{ fontSize: '0.76rem', gap: '0.35rem', padding: '0.3rem 0.6rem' }}
              >
                {label}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleAmenity(label)}
                  aria-label={`Remove ${label}`}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    padding: 0
                  }}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
