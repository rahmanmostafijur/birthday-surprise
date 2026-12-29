import { describe, expect, test } from 'vitest';
import {
  formatBirthdayDate,
  getRemaining,
  getTimeZoneOffsetMs,
  resolveBirthday,
  validateBirthday,
  zonedTimeToUtc,
  hasBirthdayArrived,
} from '@/lib/countdown';
import { birthdayConfig } from '@/config/birthday';

const DHAKA = { month: 1, day: 11, hour: 0, timeZone: 'Asia/Dhaka' };

describe('time zone math', () => {
  test('Asia/Dhaka is UTC+6', () => {
    expect(getTimeZoneOffsetMs(Date.UTC(2027, 0, 1), 'Asia/Dhaka')).toBe(6 * 3600_000);
  });

  test('midnight 11 Jan in Dhaka is 18:00 UTC on 10 Jan', () => {
    expect(zonedTimeToUtc(2027, 1, 11, 0, 'Asia/Dhaka')).toBe(Date.UTC(2027, 0, 10, 18));
  });

  test('handles DST zones (New York, summer)', () => {
    expect(zonedTimeToUtc(2026, 7, 4, 12, 'America/New_York')).toBe(Date.UTC(2026, 6, 4, 16));
  });
});

describe('resolveBirthday', () => {
  test('points to the upcoming birthday later in the same season', () => {
    const now = Date.UTC(2026, 11, 11, 10);
    const { targetMs, isToday } = resolveBirthday(DHAKA, now);
    expect(targetMs).toBe(Date.UTC(2027, 0, 10, 18));
    expect(isToday).toBe(false);
  });

  test('stays on today during the birthday itself', () => {
    const now = Date.UTC(2027, 0, 11, 6); // noon in Dhaka on the 11th
    const { targetMs, isToday } = resolveBirthday(DHAKA, now);
    expect(targetMs).toBe(Date.UTC(2027, 0, 10, 18));
    expect(isToday).toBe(true);
  });

  test('rolls over to next year once the day is over', () => {
    const now = Date.UTC(2027, 0, 12, 0); // 06:00 on the 12th in Dhaka
    expect(resolveBirthday(DHAKA, now).targetMs).toBe(Date.UTC(2028, 0, 10, 18));
  });

  test('respects a fixed year', () => {
    const { targetMs } = resolveBirthday({ ...DHAKA, year: 2030 }, Date.UTC(2026, 0, 1));
    expect(targetMs).toBe(Date.UTC(2030, 0, 10, 18));
  });
});

describe('getRemaining', () => {
  test('splits the difference into units', () => {
    const now = 0;
    const target = ((2 * 24 + 8) * 3600 + 27 * 60 + 16) * 1000;
    expect(getRemaining(target, now)).toMatchObject({ days: 2, hours: 8, minutes: 27, seconds: 16, isComplete: false });
  });

  test('never goes negative', () => {
    expect(getRemaining(1000, 5000)).toMatchObject({ days: 0, seconds: 0, isComplete: true });
  });
});

describe('validation and formatting', () => {
  test('rejects an impossible month', () => {
    expect(() => validateBirthday({ ...DHAKA, month: 13 })).toThrow(/month/);
  });

  test('rejects an unknown time zone', () => {
    expect(() => validateBirthday({ ...DHAKA, timeZone: 'Mars/Olympus' })).toThrow(/timeZone/);
  });

  test('formats the come-back date', () => {
    expect(formatBirthdayDate(DHAKA)).toBe('11 January');
  });
});

describe('locking the site until the birthday', () => {
  const { birthday, lockUntilBirthday } = birthdayConfig;
  const midnightInDhaka = Date.UTC(2027, 0, 10, 18);

  test('the lock is on', () => {
    expect(lockUntilBirthday).toBe(true);
  });

  test('stays locked until the last second of 10 January in Bangladesh', () => {
    expect(hasBirthdayArrived(birthday, Date.UTC(2026, 11, 30))).toBe(false);
    expect(hasBirthdayArrived(birthday, midnightInDhaka - 1000)).toBe(false);
  });

  test('opens at midnight in Bangladesh', () => {
    expect(hasBirthdayArrived(birthday, midnightInDhaka)).toBe(true);
  });

  test('stays open after the birthday', () => {
    expect(hasBirthdayArrived(birthday, Date.UTC(2027, 0, 12))).toBe(true);
    expect(hasBirthdayArrived(birthday, Date.UTC(2027, 5, 1))).toBe(true);
    expect(hasBirthdayArrived(birthday, Date.UTC(2029, 0, 1))).toBe(true);
  });
});
