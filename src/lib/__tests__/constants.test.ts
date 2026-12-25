import { describe, it, expect } from 'vitest';
import { CORE_HABITS_META, THRESHOLDS, createBlankDayLog } from '../constants';

describe('domain constants', () => {
  it('defines all 9 core habits in canonical Gemini v3 order', () => {
    expect(CORE_HABITS_META.map((h) => h.id)).toEqual([
      'water',
      'nutrition',
      'gym',
      'sleep',
      'reading',
      'college',
      'extra',
      'meditation',
      'phone',
    ]);
  });

  it('pins exact strict thresholds from spec', () => {
    expect(THRESHOLDS).toEqual({
      waterL: 3.0,
      sleepHours: 6.0,
      readingPages: 10,
      collegeMin: 60,
      extraMin: 180,
      meditationMin: 10,
      phoneMaxMin: 60,
    });
  });

  it('creates a zeroed blank day log for a local date', () => {
    const log = createBlankDayLog('2026-12-25');
    expect(log.logDate).toBe('2026-12-25');
    expect(log.waterL).toBe(0);
    expect(log.phoneLogged).toBe(false);
    expect(log.tasks).toEqual([]);
  });
});
