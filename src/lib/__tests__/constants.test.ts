import { describe, it, expect } from 'vitest';
import { CORE_HABITS_META, THRESHOLDS, createBlankDayLog } from '../constants';

describe('domain constants', () => {
  it('defines all 11 core habits in canonical order including Cold Shower and New Language', () => {
    expect(CORE_HABITS_META.map((h) => h.id)).toEqual([
      'water',
      'nutrition',
      'gym',
      'coldShower',
      'sleep',
      'reading',
      'college',
      'extra',
      'language',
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
      languageMin: 15,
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
