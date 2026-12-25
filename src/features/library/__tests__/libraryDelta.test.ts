import { describe, it, expect } from 'vitest';
import { applyBookPageDelta } from '../libraryDelta';

describe('applyBookPageDelta (Review Focus #2)', () => {
  it('clamps book pages at totalPages and adds only actual delta to daily readingPages', () => {
    const res = applyBookPageDelta(196, 200, 10, 5);
    expect(res).toEqual({
      nextBookPages: 200,
      nextDailyReadingPages: 9,
      actualDelta: 4,
      newlyFinished: true,
    });
  });

  it('clamps negative deltas cleanly at zero on both book and daily readingPages', () => {
    const res = applyBookPageDelta(2, 200, -10, 1);
    expect(res).toEqual({
      nextBookPages: 0,
      nextDailyReadingPages: 0,
      actualDelta: -2,
      newlyFinished: false,
    });
  });

  it('returns zero delta without marking newlyFinished if book was already finished', () => {
    const res = applyBookPageDelta(200, 200, 5, 12);
    expect(res).toEqual({
      nextBookPages: 200,
      nextDailyReadingPages: 12,
      actualDelta: 0,
      newlyFinished: false,
    });
  });
});
