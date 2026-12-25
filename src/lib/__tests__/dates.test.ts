import { describe, it, expect } from 'vitest';
import {
  toDateStr,
  parseDateStr,
  shiftDateStr,
  getISOWeekKey,
  getNextISOWeekKey,
  getMonthDates,
  getLastNDates,
  getWeekDatesMonSun,
  getTimeOfDayBucket,
} from '../dates';

describe('local timezone date utilities', () => {
  it('formats 00:15 local time to the same local calendar day without UTC rollback', () => {
    const afterMidnight = new Date(2026, 11, 25, 0, 15, 0);
    expect(toDateStr(afterMidnight)).toBe('2026-12-25');
  });

  it('round-trips parseDateStr and shiftDateStr across leap year and month boundaries', () => {
    const d = parseDateStr('2028-02-28');
    expect(d.getFullYear()).toBe(2028);
    expect(d.getMonth()).toBe(1);
    expect(d.getDate()).toBe(28);
    expect(shiftDateStr('2028-02-28', 1)).toBe('2028-02-29');
    expect(shiftDateStr('2028-02-29', 1)).toBe('2028-03-01');
    expect(shiftDateStr('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('computes ISO week keys and advances across year boundaries', () => {
    expect(getISOWeekKey('2026-12-28')).toBe('2026-W53');
    expect(getNextISOWeekKey('2026-W53')).toBe('2027-W01');
    expect(getNextISOWeekKey('2026-W01')).toBe('2026-W02');
  });

  it('returns exact days for a month, rolling window, and Mon-Sun week', () => {
    expect(getMonthDates(2026, 1)).toHaveLength(28);
    expect(getMonthDates(2028, 1)).toHaveLength(29);
    expect(getLastNDates('2026-12-25', 3)).toEqual(['2026-12-23', '2026-12-24', '2026-12-25']);
    expect(getLastNDates('2026-12-25', 3, 3)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    // 2026-12-25 is a Friday -> Monday is 2026-12-21, Sunday is 2026-12-27
    const wk = getWeekDatesMonSun('2026-12-25');
    expect(wk).toHaveLength(7);
    expect(wk[0]).toBe('2026-12-21');
    expect(wk[6]).toBe('2026-12-27');
  });

  it('maps local hours to time-of-day buckets', () => {
    expect(getTimeOfDayBucket(new Date(2026, 5, 1, 7, 0))).toBe('morning');
    expect(getTimeOfDayBucket(new Date(2026, 5, 1, 14, 0))).toBe('afternoon');
    expect(getTimeOfDayBucket(new Date(2026, 5, 1, 19, 0))).toBe('evening');
    expect(getTimeOfDayBucket(new Date(2026, 5, 1, 23, 0))).toBe('night');
  });
});
