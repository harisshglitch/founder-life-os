import { describe, it, expect } from 'vitest';
import { createBlankDayLog } from '../constants';
import {
  isCoreHabitMet,
  scoreThresholdVolume,
  getHabitVolumeScore,
  evaluateDay,
  calcDeltaPct,
  formatMinsToHm,
  computeWeeklyAnalytics,
  computeMonthStats,
  computeHabitStreaks,
  computeYearInReview,
} from '../scoring';
import type { DailyLog, UserDataset } from '../../types/domain';

describe('Gemini v3 parity scoring and analytics', () => {
  it('scores threshold volume with proportional sub-minimum and log2 beyond-minimum cap at 2.0', () => {
    expect(scoreThresholdVolume(0, 3)).toBe(0);
    expect(scoreThresholdVolume(-2, 3)).toBe(0);
    expect(scoreThresholdVolume(1.5, 3)).toBeCloseTo(0.425, 4);
    expect(scoreThresholdVolume(3, 3)).toBeCloseTo(1.0, 4);
    expect(scoreThresholdVolume(6, 3)).toBeCloseTo(1.45, 4);
    expect(scoreThresholdVolume(100, 3)).toBe(2.0);
  });

  it('enforces inverse Phone Usage cap (logged && <=60m, bonus <=30m, decay >60m)', () => {
    const base = createBlankDayLog('2026-12-25');
    expect(isCoreHabitMet(base, 'phone')).toBe(false);
    expect(getHabitVolumeScore(base, 'phone')).toBe(0);

    const under30 = { ...base, phoneLogged: true, phoneMin: 25 };
    expect(isCoreHabitMet(under30, 'phone')).toBe(true);
    expect(getHabitVolumeScore(under30, 'phone')).toBe(1.15);

    const at60 = { ...base, phoneLogged: true, phoneMin: 60 };
    expect(isCoreHabitMet(at60, 'phone')).toBe(true);
    expect(getHabitVolumeScore(at60, 'phone')).toBe(1.0);

    const over90 = { ...base, phoneLogged: true, phoneMin: 90 };
    expect(isCoreHabitMet(over90, 'phone')).toBe(false);
    expect(getHabitVolumeScore(over90, 'phone')).toBeCloseTo(0.5, 4);

    const over150 = { ...base, phoneLogged: true, phoneMin: 150 };
    expect(getHabitVolumeScore(over150, 'phone')).toBe(0);
  });

  it('evaluates full day corePct and volumeScore accurately', () => {
    const perfect: DailyLog = {
      ...createBlankDayLog('2026-12-25'),
      waterL: 3,
      nutritionDone: true,
      gymDone: true,
      coldShowerDone: true,
      sleepHours: 6,
      readingPages: 10,
      collegeMin: 60,
      extraMin: 180,
      languageMin: 15,
      meditationMin: 10,
      phoneLogged: true,
      phoneMin: 45,
    };
    const ev = evaluateDay(perfect);
    expect(ev).toEqual({ metCount: 11, totalCore: 11, corePct: 100, volumeScore: 11 });
  });

  it('computes calcDeltaPct and formatMinsToHm accurately', () => {
    expect(calcDeltaPct(0, 0)).toEqual({ pct: 0, status: 'flat' });
    expect(calcDeltaPct(5, 0)).toEqual({ pct: 100, status: 'up' });
    expect(calcDeltaPct(15, 10)).toEqual({ pct: 50, status: 'up' });
    expect(calcDeltaPct(8, 10)).toEqual({ pct: -20, status: 'down' });
    expect(formatMinsToHm(0)).toBe('0m');
    expect(formatMinsToHm(45)).toBe('45m');
    expect(formatMinsToHm(120)).toBe('2h');
    expect(formatMinsToHm(195)).toBe('3h 15m');
  });

  it('computes rolling 7D vs prior 7D WoW brackets and deterministic canonical #1 Focus tie-break', () => {
    const logs: Record<string, DailyLog> = {};
    // Make water 6/7 (86% strong), nutrition 5/7 (71% building), all others 0/7 (needsAttention -> canonical tie-break picks gym)
    const days = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];
    days.forEach((d, idx) => {
      logs[d] = {
        ...createBlankDayLog(d),
        waterL: idx < 6 ? 3 : 0,
        nutritionDone: idx < 5,
      };
    });
    const wk = computeWeeklyAnalytics(logs, '2026-12-25');
    expect(wk.strong.map((h) => h.id)).toEqual(['water']);
    expect(wk.building.map((h) => h.id)).toEqual(['nutrition']);
    expect(wk.topFocus?.id).toBe('gym');
  });

  it('computes monthly stats, habit streaks, and Year-in-Review respecting includeMoney privacy', () => {
    const logs: Record<string, DailyLog> = {};
    const strongDays = ['2026-12-23', '2026-12-24', '2026-12-25'];
    strongDays.forEach((d) => {
      logs[d] = {
        ...createBlankDayLog(d),
        waterL: 3.5,
        nutritionDone: true,
        gymDone: true,
        sleepHours: 7,
        readingPages: 15,
        collegeMin: 60,
        extraMin: 180,
        meditationMin: 10,
      };
    });
    const streaks = computeHabitStreaks(logs, 'water', '2026-12-25', 30);
    expect(streaks).toEqual({ currentStreak: 3, bestStreak: 3 });

    const mStats = computeMonthStats(logs, 2026, 11);
    expect(mStats.dailyPcts).toHaveLength(31);
    expect(mStats.weeks).toHaveLength(5);

    const ds: UserDataset = {
      profile: {
        userId: 'u1',
        displayName: 'Harissh',
        username: 'harissh',
        avatarUrl: null,
        theme: 'meadow',
        currency: '₹',
        soundMuted: false,
        shareJournal: false,
        shareMoney: false,
      },
      logsByDate: logs,
      customHabits: [],
      weeklyTasks: [],
      skills: [{ id: 's1', name: 'C++', category: 'Tech & Engineering', targetDate: null, notes: '', completed: true, completedAt: '2026-12-25' }],
      books: [{ id: 'b1', title: 'Zero to One', author: 'Thiel', totalPages: 200, currentPages: 200, status: 'finished', spineIdx: 0, rating: 5, takeaway: '', finishedAt: '2026-12-25' }],
      calendarBlocks: [],
      goals: [],
      bucketListItems: [{ id: 'bl1', year: 2026, position: 1, title: 'Ship v1', completed: true, completedAt: '2026-12-25', memoryNote: '' }],
      sundayResets: {},
      journalByDate: {},
      moneyEntries: [],
      savingsJars: [],
      noSpendDays: ['2026-12-24', '2026-12-25'],
    };

    const yWithMoney = computeYearInReview(ds, 2026, true);
    expect(yWithMoney.activeDays).toBe(3);
    expect(yWithMoney.strongDayStreak).toBe(3);
    expect(yWithMoney.totalWaterL).toBeCloseTo(10.5, 2);
    expect(yWithMoney.booksFinished).toBe(1);
    expect(yWithMoney.skillsMastered).toBe(1);
    expect(yWithMoney.bucketListDone).toBe(1);
    expect(yWithMoney.noSpendCount).toBe(2);

    const yNoMoney = computeYearInReview(ds, 2026, false);
    expect(yNoMoney.noSpendCount).toBeNull();
  });
});
