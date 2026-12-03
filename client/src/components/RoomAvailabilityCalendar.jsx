import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Crown,
  Info
} from 'lucide-react';
import {
  MAX_STAY_DAYS,
  getTodayDateString,
  addDaysToDateString,
  calculateStayDays,
  doDateRangesOverlap
} from '../utils/dateUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

function toMonthKey(year, monthIndex) {
  return year * 12 + monthIndex;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTH_NAMES[m - 1].slice(0, 3)} ${y}`;
}

/**
 * RoomAvailabilityCalendar
 * Displays room reservation availability in a monthly calendar grid:
 * - Green: Available for reservation
 * - Red: Reserved by other guests
 * - Golden: Reserved by the current logged-in user
 */
export default function RoomAvailabilityCalendar({
  room,
  selectedCheckIn = '',
  selectedCheckOut = '',
  onSelectRange,
  compact = false,
  showUserSummary = true
}) {
  const todayStr = getTodayDateString();
  const [todayYear, todayMonth] = todayStr.split('-').map(Number);
  const currentMonthIndex = todayMonth - 1;
  const minMonthKey = toMonthKey(todayYear, currentMonthIndex);
  const maxMonthKey = minMonthKey + 11;

  const initialAnchor = selectedCheckIn && selectedCheckIn >= todayStr ? selectedCheckIn : todayStr;
  const [initYear, initMonth] = initialAnchor.split('-').map(Number);

  const [viewYear, setViewYear] = useState(initYear);
  const [viewMonth, setViewMonth] = useState(initMonth - 1); // 0-indexed
  const [pickingCheckout, setPickingCheckout] = useState(false);
  const [inspectedDay, setInspectedDay] = useState(null);
  const [selectionHint, setSelectionHint] = useState(null);

  useEffect(() => {
    if (!selectedCheckIn || selectedCheckIn < todayStr) return;
    const [y, m] = selectedCheckIn.split('-').map(Number);
    if (!y || !m) return;
    const key = toMonthKey(y, m - 1);
    if (key >= minMonthKey && key <= maxMonthKey) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [selectedCheckIn, todayStr, minMonthKey, maxMonthKey]);

  const isRoomAvailable = room?.is_available !== false;

  const normalizedBookings = useMemo(() => {
    const raw = Array.isArray(room?.upcoming_bookings) ? room.upcoming_bookings : [];
    return raw.map((b) => ({
      checkIn: String(b.check_in).slice(0, 10),
      checkOut: String(b.check_out).slice(0, 10),
      status: b.status || 'confirmed',
      isCurrentUser: Boolean(b.is_current_user)
    }));
  }, [room?.upcoming_bookings]);

  const userBookings = useMemo(
    () => normalizedBookings.filter((b) => b.isCurrentUser),
    [normalizedBookings]
  );

  // Build day cells for current viewMonth
  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
      const isPast = dateStr < todayStr;
      const isToday = dateStr === todayStr;

      const matchingBookings = normalizedBookings.filter(
        (b) => dateStr >= b.checkIn && dateStr < b.checkOut
      );
      const userBooking = matchingBookings.find((b) => b.isCurrentUser) || null;
      const otherBooking = !userBooking ? matchingBookings[0] || null : null;

      let state = 'available';
      if (isPast) {
        state = 'past';
      } else if (userBooking) {
        state = 'mine';
      } else if (otherBooking) {
        state = 'reserved';
      } else if (!isRoomAvailable) {
        state = 'unavailable';
      }

      cells.push({
        day,
        dateStr,
        isPast,
        isToday,
        state,
        booking: userBooking || otherBooking
      });
    }

    return cells;
  }, [viewYear, viewMonth, todayStr, normalizedBookings, isRoomAvailable]);

  const currentViewKey = toMonthKey(viewYear, viewMonth);
  const canGoPrev = currentViewKey > minMonthKey;
  const canGoNext = currentViewKey < maxMonthKey;

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (!canGoNext) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    setViewYear(todayYear);
    setViewMonth(currentMonthIndex);
  };

  const hasOverlapWithBookings = (startStr, endStr) => {
    return normalizedBookings.some((b) =>
      doDateRangesOverlap(startStr, endStr, b.checkIn, b.checkOut)
    );
  };

  const handleDayClick = (cell) => {
    if (!cell) return;
    setInspectedDay(cell);

    if (cell.isPast) {
      setSelectionHint('Past dates cannot be reserved.');
      return;
    }

    if (cell.state === 'mine') {
      setSelectionHint(
        `Your reservation: ${formatReadableDate(cell.booking.checkIn)} → ${formatReadableDate(cell.booking.checkOut)} (${cell.booking.status})`
      );
      if (!pickingCheckout) return;
    }

    if (cell.state === 'reserved' && !pickingCheckout) {
      setSelectionHint(
        `Reserved by another guest (${formatReadableDate(cell.booking.checkIn)} → ${formatReadableDate(cell.booking.checkOut)}).`
      );
      return;
    }

    if (!isRoomAvailable) {
      setSelectionHint('Host has paused new bookings for this room.');
      return;
    }

    if (!onSelectRange) return;

    // Range selection logic: first click sets check-in, second click sets check-out
    if (!pickingCheckout || !selectedCheckIn || cell.dateStr <= selectedCheckIn) {
      if (cell.state !== 'available') return;

      const nextDay = addDaysToDateString(cell.dateStr, 1);
      if (hasOverlapWithBookings(cell.dateStr, nextDay)) {
        setSelectionHint('This date is already reserved.');
        return;
      }

      onSelectRange(cell.dateStr, nextDay);
      setPickingCheckout(true);
      setSelectionHint(`Check-in set to ${formatReadableDate(cell.dateStr)}. Click a check-out date.`);
      return;
    }

    // Second click: picking check-out date (can even be the check-in day of a later booking!)
    const nights = calculateStayDays(selectedCheckIn, cell.dateStr);
    if (nights > MAX_STAY_DAYS) {
      setSelectionHint(`Maximum stay is ${MAX_STAY_DAYS} nights. Check-out adjusted or pick an earlier date.`);
      if (cell.state === 'available') {
        const nextDay = addDaysToDateString(cell.dateStr, 1);
        onSelectRange(cell.dateStr, nextDay);
        setPickingCheckout(true);
        setSelectionHint(`New check-in set to ${formatReadableDate(cell.dateStr)}. Click a check-out date.`);
      }
      return;
    }

    if (hasOverlapWithBookings(selectedCheckIn, cell.dateStr)) {
      if (cell.state === 'available') {
        const nextDay = addDaysToDateString(cell.dateStr, 1);
        onSelectRange(cell.dateStr, nextDay);
        setPickingCheckout(true);
        setSelectionHint(
          `Range crossed a reserved stay, so check-in was updated to ${formatReadableDate(cell.dateStr)}.`
        );
      } else {
        setSelectionHint('Selected range overlaps an existing reservation.');
      }
      return;
    }

    onSelectRange(selectedCheckIn, cell.dateStr);
    setPickingCheckout(false);
    setSelectionHint(
      `Selected ${nights} night${nights > 1 ? 's' : ''}: ${formatReadableDate(selectedCheckIn)} → ${formatReadableDate(cell.dateStr)}`
    );
  };

  // Monthly counts for quick summary
  const monthStats = useMemo(() => {
    let available = 0;
    let reserved = 0;
    let mine = 0;
    for (const c of calendarDays) {
      if (!c) continue;
      if (c.state === 'available') available += 1;
      else if (c.state === 'reserved') reserved += 1;
      else if (c.state === 'mine') mine += 1;
    }
    return { available, reserved, mine };
  }, [calendarDays]);

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: compact ? '10px' : '12px',
        padding: compact ? '0.75rem' : '1.25rem'
      }}
    >
      {/* Header & Month Navigation */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          marginBottom: compact ? '0.65rem' : '0.9rem',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Calendar size={compact ? 16 : 18} color="#2563eb" />
          <span
            style={{
              fontWeight: 800,
              fontSize: compact ? '0.92rem' : '1.05rem',
              color: '#0f172a'
            }}
          >
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          {currentViewKey !== minMonthKey && (
            <button
              type="button"
              onClick={jumpToToday}
              style={{
                padding: '0.25rem 0.55rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                cursor: 'pointer'
              }}
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={goPrevMonth}
            disabled={!canGoPrev}
            aria-label="Previous month"
            style={{
              width: compact ? '28px' : '32px',
              height: compact ? '28px' : '32px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: canGoPrev ? '#ffffff' : '#f8fafc',
              color: canGoPrev ? '#0f172a' : '#cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canGoPrev ? 'pointer' : 'not-allowed'
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            disabled={!canGoNext}
            aria-label="Next month"
            style={{
              width: compact ? '28px' : '32px',
              height: compact ? '28px' : '32px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: canGoNext ? '#ffffff' : '#f8fafc',
              color: canGoNext ? '#0f172a' : '#cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canGoNext ? 'pointer' : 'not-allowed'
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Color Legend */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: compact ? '0.6rem' : '1rem',
          alignItems: 'center',
          padding: compact ? '0.45rem 0.65rem' : '0.55rem 0.85rem',
          backgroundColor: '#f8fafc',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          marginBottom: compact ? '0.65rem' : '0.85rem',
          fontSize: compact ? '0.72rem' : '0.78rem',
          fontWeight: 600,
          color: '#334155'
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '3px',
              backgroundColor: '#22c55e',
              border: '1px solid #16a34a',
              display: 'inline-block'
            }}
          />
          Available ({monthStats.available})
        </span>

        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '3px',
              backgroundColor: '#ef4444',
              border: '1px solid #dc2626',
              display: 'inline-block'
            }}
          />
          Reserved ({monthStats.reserved})
        </span>

        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '3px',
              background: 'linear-gradient(135deg, #fde047 0%, #eab308 100%)',
              border: '1px solid #ca8a04',
              display: 'inline-block'
            }}
          />
          {compact ? 'Yours' : 'Your Reservation'}{monthStats.mine > 0 ? ` (${monthStats.mine})` : ''}
        </span>
      </div>

      {/* Weekday Labels */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: compact ? '4px' : '6px',
          marginBottom: '4px',
          textAlign: 'center'
        }}
      >
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            style={{
              fontSize: compact ? '0.68rem' : '0.75rem',
              fontWeight: 700,
              color: '#64748b',
              padding: '0.2rem 0'
            }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: compact ? '4px' : '6px'
        }}
      >
        {calendarDays.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} style={{ height: compact ? '34px' : '44px' }} />;
          }

          const isCheckInSelected = Boolean(selectedCheckIn && cell.dateStr === selectedCheckIn);
          const isCheckOutSelected = Boolean(selectedCheckOut && cell.dateStr === selectedCheckOut);
          const isWithinSelectedStay = Boolean(
            selectedCheckIn &&
              selectedCheckOut &&
              cell.dateStr >= selectedCheckIn &&
              cell.dateStr < selectedCheckOut
          );
          const isSelectedBoundary = isCheckInSelected || isCheckOutSelected;

          // Base palette per state
          let bg = '#dcfce7';
          let border = '1px solid #4ade80';
          let color = '#14532d';
          let cursor = onSelectRange ? 'pointer' : 'default';
          let extraBg = null;

          if (cell.state === 'past') {
            bg = '#f1f5f9';
            border = '1px solid #e2e8f0';
            color = '#94a3b8';
            cursor = 'not-allowed';
          } else if (cell.state === 'unavailable') {
            bg = '#f1f5f9';
            border = '1px solid #cbd5e1';
            color = '#64748b';
            cursor = 'not-allowed';
          } else if (cell.state === 'reserved') {
            bg = '#fee2e2';
            border = '1px solid #f87171';
            color = '#991b1b';
            cursor = pickingCheckout && selectedCheckIn && cell.dateStr > selectedCheckIn ? 'pointer' : 'default';
          } else if (cell.state === 'mine') {
            extraBg = 'linear-gradient(135deg, #fef08a 0%, #facc15 100%)';
            border = '1.5px solid #ca8a04';
            color = '#713f12';
            cursor = 'pointer';
          }

          const titleText =
            cell.state === 'past'
              ? `${cell.dateStr} — Past`
              : cell.state === 'mine'
              ? `${cell.dateStr} — Your reservation (${cell.booking.checkIn} → ${cell.booking.checkOut})`
              : cell.state === 'reserved'
              ? `${cell.dateStr} — Reserved (${cell.booking.checkIn} → ${cell.booking.checkOut})`
              : cell.state === 'unavailable'
              ? `${cell.dateStr} — Host paused bookings`
              : `${cell.dateStr} — Available`;

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => handleDayClick(cell)}
              title={titleText}
              aria-label={titleText}
              style={{
                position: 'relative',
                height: compact ? '36px' : '46px',
                borderRadius: '8px',
                border: isSelectedBoundary
                  ? '2px solid #2563eb'
                  : isWithinSelectedStay
                  ? '2px solid #60a5fa'
                  : border,
                background: extraBg || bg,
                color,
                fontWeight: cell.state === 'mine' || cell.isToday || isSelectedBoundary ? 800 : 600,
                fontSize: compact ? '0.78rem' : '0.85rem',
                cursor,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                transition: 'transform 0.1s ease, box-shadow 0.1s ease',
                boxShadow: isSelectedBoundary
                  ? '0 0 0 2px rgba(37, 99, 235, 0.25)'
                  : cell.state === 'mine'
                  ? '0 1px 3px rgba(202, 138, 4, 0.25)'
                  : 'none'
              }}
            >
              <span style={{ lineHeight: 1 }}>{cell.day}</span>

              {/* Subtle status markers */}
              {cell.state === 'mine' && (
                <Crown
                  size={compact ? 9 : 10}
                  color="#854d0e"
                  fill="#eab308"
                  style={{ position: 'absolute', top: '2px', right: '3px' }}
                />
              )}

              {cell.isToday && (
                <span
                  style={{
                    fontSize: '0.55rem',
                    fontWeight: 800,
                    lineHeight: 1,
                    marginTop: '2px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.02em'
                  }}
                >
                  Today
                </span>
              )}

              {!cell.isToday && isCheckInSelected && (
                <span style={{ fontSize: '0.55rem', fontWeight: 800, color: '#1d4ed8', lineHeight: 1, marginTop: '2px' }}>
                  IN
                </span>
              )}

              {!cell.isToday && !isCheckInSelected && isCheckOutSelected && (
                <span style={{ fontSize: '0.55rem', fontWeight: 800, color: '#1d4ed8', lineHeight: 1, marginTop: '2px' }}>
                  OUT
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Interactive Hint / Inspected Day Info */}
      {(selectionHint || (inspectedDay && inspectedDay.booking)) && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.75rem',
            borderRadius: '8px',
            backgroundColor:
              inspectedDay?.state === 'mine'
                ? '#fefce8'
                : inspectedDay?.state === 'reserved'
                ? '#fef2f2'
                : '#eff6ff',
            border:
              inspectedDay?.state === 'mine'
                ? '1px solid #fde047'
                : inspectedDay?.state === 'reserved'
                ? '1px solid #fecaca'
                : '1px solid #bfdbfe',
            color:
              inspectedDay?.state === 'mine'
                ? '#854d0e'
                : inspectedDay?.state === 'reserved'
                ? '#991b1b'
                : '#1e40af',
            fontSize: '0.76rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
        >
          <Info size={14} style={{ flexShrink: 0 }} />
          <span>{selectionHint}</span>
        </div>
      )}

      {/* Current User's Reserved Ranges Summary for This Room */}
      {showUserSummary && userBookings.length > 0 && (
        <div
          style={{
            marginTop: '0.85rem',
            padding: '0.7rem 0.85rem',
            borderRadius: '8px',
            backgroundColor: '#fefce8',
            border: '1px solid #facc15',
            fontSize: '0.78rem',
            color: '#713f12'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
            <span style={{ fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Crown size={14} color="#ca8a04" fill="#fde047" />
              Your Reserved Dates for This Room:
            </span>
            <Link to="/my-bookings" style={{ fontWeight: 700, color: '#b45309', textDecoration: 'underline', fontSize: '0.74rem' }}>
              Manage Bookings &rarr;
            </Link>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {userBookings.map((b, idx) => (
              <span
                key={`${b.checkIn}-${b.checkOut}-${idx}`}
                style={{
                  backgroundColor: '#fef08a',
                  border: '1px solid #eab308',
                  padding: '2px 8px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  color: '#713f12'
                }}
              >
                {b.checkIn} &rarr; {b.checkOut} ({b.status})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
