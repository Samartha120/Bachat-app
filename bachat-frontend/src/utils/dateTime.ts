/**
 * Shared local calendar & intraday time-slot helpers.
 * Keeps frontend day/hour bucketing aligned with the backend ledger engine
 * without midnight-to-05:45 UTC off-by-one shifts.
 */

export const getLocalDateYmd = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getOffsetLocalDateYmd = (offsetDays: number, from: Date = new Date()): string => {
  const copy = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  return getLocalDateYmd(copy);
};

export const parseLocalYmd = (ymd: string): Date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(ymd);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
};

/**
 * Extracts local hour (0..23) from an ISO or Spring Boot LocalDateTime string.
 */
export const extractLocalHour = (timestamp?: string, fallbackHour: number = 12): number => {
  if (!timestamp) return fallbackHour;
  // Naive LocalDateTime from backend (no Z or offset): read HH directly as local hour
  const naiveMatch = /T(\d{2}):\d{2}/.exec(timestamp);
  if (naiveMatch && !/(Z|[+-]\d{2}:?\d{2})$/i.test(timestamp)) {
    const h = Number(naiveMatch[1]);
    if (!isNaN(h) && h >= 0 && h <= 23) return h;
  }
  const d = new Date(timestamp);
  return isNaN(d.getTime()) ? fallbackHour : d.getHours();
};

/**
 * Maps an hour (0..23) to the 4 intraday trend slots:
 * 0 = Morning (00:00–11:59), 1 = Midday (12:00–14:59),
 * 2 = Afternoon (15:00–17:59), 3 = Evening (18:00–23:59).
 */
export const getDaySlotIndexFromHour = (hour: number): number => {
  if (hour < 12) return 0;
  if (hour < 15) return 1;
  if (hour < 18) return 2;
  return 3;
};

export const getCurrentDaySlotIndex = (now: Date = new Date()): number =>
  getDaySlotIndexFromHour(now.getHours());
