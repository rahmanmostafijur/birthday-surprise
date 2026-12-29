import type { BirthdayDate } from '@/config/types';

const MS_SECOND = 1000;
const MS_MINUTE = 60 * MS_SECOND;
const MS_HOUR = 60 * MS_MINUTE;
const MS_DAY = 24 * MS_HOUR;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isComplete: boolean;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Offset (ms) of `timeZone` from UTC at the instant `utcMs`. */
export function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = getFormatter(timeZone).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** Converts a wall-clock time in `timeZone` to a UTC timestamp. */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  timeZone: string,
): number {
  const guess = Date.UTC(year, month - 1, day, hour);
  const first = getTimeZoneOffsetMs(guess, timeZone);
  const candidate = guess - first;
  const second = getTimeZoneOffsetMs(candidate, timeZone);
  return second === first ? candidate : guess - second;
}

/** The calendar year "now" falls in, as seen from `timeZone`. */
export function getZonedYear(nowMs: number, timeZone: string): number {
  return new Date(nowMs + getTimeZoneOffsetMs(nowMs, timeZone)).getUTCFullYear();
}

export function validateBirthday(b: BirthdayDate): void {
  if (!Number.isInteger(b.month) || b.month < 1 || b.month > 12) {
    throw new Error(`birthday.month must be 1–12, got ${b.month}`);
  }
  if (!Number.isInteger(b.day) || b.day < 1 || b.day > 31) {
    throw new Error(`birthday.day must be 1–31, got ${b.day}`);
  }
  const hour = b.hour ?? 0;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error(`birthday.hour must be 0–23, got ${hour}`);
  }
  try {
    getFormatter(b.timeZone);
  } catch {
    throw new Error(`birthday.timeZone "${b.timeZone}" is not a valid IANA time zone`);
  }
}

export interface BirthdayTarget {
  /** UTC timestamp the countdown points to. */
  targetMs: number;
  /** True while we are inside the 24 hours of the birthday itself. */
  isToday: boolean;
}

/**
 * Resolves the birthday the countdown should point to. Without a fixed year
 * this is the next upcoming birthday; during the birthday itself it stays on
 * today so the experience reads as "arrived" for the whole day.
 */
export function resolveBirthday(b: BirthdayDate, nowMs: number): BirthdayTarget {
  validateBirthday(b);
  const hour = b.hour ?? 0;
  const at = (year: number): number => zonedTimeToUtc(year, b.month, b.day, hour, b.timeZone);

  if (b.year !== undefined) {
    const targetMs = at(b.year);
    return { targetMs, isToday: nowMs >= targetMs && nowMs < targetMs + MS_DAY };
  }

  const year = getZonedYear(nowMs, b.timeZone);
  for (const y of [year - 1, year, year + 1]) {
    const targetMs = at(y);
    if (nowMs < targetMs + MS_DAY) {
      return { targetMs, isToday: nowMs >= targetMs };
    }
  }
  return { targetMs: at(year + 2), isToday: false };
}

/**
 * True from the birthday's first second. With a fixed year it stays true for
 * good; without one it turns false again when the day is over.
 */
export function hasBirthdayArrived(b: BirthdayDate, nowMs: number): boolean {
  return nowMs >= resolveBirthday(b, nowMs).targetMs;
}

export function getRemaining(targetMs: number, nowMs: number): Remaining {
  const totalMs = Math.max(0, targetMs - nowMs);
  return {
    days: Math.floor(totalMs / MS_DAY),
    hours: Math.floor((totalMs % MS_DAY) / MS_HOUR),
    minutes: Math.floor((totalMs % MS_HOUR) / MS_MINUTE),
    seconds: Math.floor((totalMs % MS_MINUTE) / MS_SECOND),
    totalMs,
    isComplete: totalMs === 0,
  };
}

/** "11 January" */
export function formatBirthdayDate(b: BirthdayDate): string {
  return `${b.day} ${MONTHS[b.month - 1]}`;
}

export const pad2 = (n: number): string => String(n).padStart(2, '0');
