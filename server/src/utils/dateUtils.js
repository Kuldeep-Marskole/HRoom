const MAX_STAY_DAYS = 15;

/**
 * Format a Date object as local YYYY-MM-DD without UTC timezone shifts.
 */
function formatLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get today's local calendar date in YYYY-MM-DD format.
 */
function getTodayDateString() {
  return formatLocalDate(new Date());
}

/**
 * Parse a strict YYYY-MM-DD date string into UTC midnight timestamp, or null if invalid.
 */
function parseDateOnlyToUtcMs(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(year, month - 1, day);
  const verify = new Date(utcMs);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMs;
}

/**
 * Calculate integer stay duration in days/nights between two YYYY-MM-DD strings.
 */
function calculateStayDays(checkIn, checkOut) {
  const inMs = parseDateOnlyToUtcMs(checkIn);
  const outMs = parseDateOnlyToUtcMs(checkOut);
  if (inMs === null || outMs === null) return null;
  return Math.round((outMs - inMs) / (1000 * 60 * 60 * 24));
}

/**
 * Classify a booking relative to today's date as upcoming (incl. active), expired, or cancelled.
 */
function classifyBooking(booking, todayStr = getTodayDateString()) {
  const status = booking.status;
  const checkIn = String(booking.check_in).slice(0, 10);
  const checkOut = String(booking.check_out).slice(0, 10);

  if (status === 'cancelled') {
    return {
      is_expired: false,
      is_upcoming: false,
      is_active_today: false,
      booking_phase: 'cancelled'
    };
  }

  const isExpired = checkOut < todayStr || (status === 'pending' && checkIn < todayStr);
  if (isExpired) {
    return {
      is_expired: true,
      is_upcoming: false,
      is_active_today: false,
      booking_phase: 'expired'
    };
  }

  const isActiveToday = status === 'confirmed' && checkIn <= todayStr && checkOut > todayStr;
  return {
    is_expired: false,
    is_upcoming: true,
    is_active_today: isActiveToday,
    booking_phase: isActiveToday ? 'active' : 'upcoming'
  };
}

/**
 * Summarize counts across classified bookings.
 */
function summarizeBookings(bookings) {
  return bookings.reduce(
    (acc, b) => {
      acc.total += 1;
      if (b.booking_phase === 'cancelled') {
        acc.cancelled += 1;
      } else if (b.is_expired) {
        acc.expired += 1;
      } else {
        acc.upcoming += 1;
        if (b.is_active_today) acc.active += 1;
      }
      return acc;
    },
    { total: 0, upcoming: 0, active: 0, expired: 0, cancelled: 0 }
  );
}

module.exports = {
  MAX_STAY_DAYS,
  formatLocalDate,
  getTodayDateString,
  parseDateOnlyToUtcMs,
  calculateStayDays,
  classifyBooking,
  summarizeBookings
};
