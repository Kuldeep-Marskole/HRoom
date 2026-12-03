export const MAX_STAY_DAYS = 15;

/**
 * Format a Date object as local YYYY-MM-DD without UTC timezone drift.
 */
export function formatLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get today's local calendar date in YYYY-MM-DD format.
 */
export function getTodayDateString() {
  return formatLocalDate(new Date());
}

/**
 * Parse a YYYY-MM-DD string into UTC midnight milliseconds, or null if invalid.
 */
export function parseDateOnlyToUtcMs(dateStr) {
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
 * Add days to a YYYY-MM-DD string and return a YYYY-MM-DD string.
 */
export function addDaysToDateString(dateStr, days) {
  const ms = parseDateOnlyToUtcMs(dateStr);
  if (ms === null) return getTodayDateString();
  const d = new Date(ms);
  d.setUTCDate(d.getUTCDate() + days);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculate stay duration in days/nights between two YYYY-MM-DD strings.
 */
export function calculateStayDays(checkIn, checkOut) {
  const inMs = parseDateOnlyToUtcMs(checkIn);
  const outMs = parseDateOnlyToUtcMs(checkOut);
  if (inMs === null || outMs === null) return 0;
  return Math.round((outMs - inMs) / (1000 * 60 * 60 * 24));
}

/**
 * Check whether two [check_in, check_out) ranges overlap.
 */
export function doDateRangesOverlap(checkInA, checkOutA, checkInB, checkOutB) {
  return checkInA < checkOutB && checkOutA > checkInB;
}

/**
 * Classify a booking relative to today's date for student & owner portals.
 */
export function classifyBooking(booking, todayStr = getTodayDateString()) {
  const status = booking.status;
  const checkIn = String(booking.check_in).slice(0, 10);
  const checkOut = String(booking.check_out).slice(0, 10);

  if (status === 'cancelled') {
    return {
      isExpired: false,
      isUpcoming: false,
      isActiveToday: false,
      isCheckingOutToday: false,
      phase: 'cancelled'
    };
  }

  const isExpired = checkOut < todayStr || (status === 'pending' && checkIn < todayStr);
  if (isExpired) {
    return {
      isExpired: true,
      isUpcoming: false,
      isActiveToday: false,
      isCheckingOutToday: false,
      phase: 'expired'
    };
  }

  const isActiveToday = status === 'confirmed' && checkIn <= todayStr && checkOut > todayStr;
  const isCheckingOutToday = status === 'confirmed' && checkOut === todayStr;

  let phase = 'upcoming';
  if (isActiveToday) phase = 'active';
  else if (isCheckingOutToday) phase = 'checking_out_today';

  return {
    isExpired: false,
    isUpcoming: true,
    isActiveToday,
    isCheckingOutToday,
    phase
  };
}
