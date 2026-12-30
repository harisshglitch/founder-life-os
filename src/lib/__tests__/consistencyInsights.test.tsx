import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../context/WorkspaceContext';
import { ProgressView } from '../../features/progress/ProgressView';
import { TodayView } from '../../features/today/TodayView';
import { exportV4Backup, parseBackupJson } from '../backup';
import { createBlankDayLog } from '../constants';
import { shiftDateStr, todayDateStr } from '../dates';
import { dailyLogToRow, rowToDailyLog } from '../dbMappers';
import {
  computeConsistencyInsights,
  getHabitVolumeScore,
  isCoreHabitMet,
} from '../scoring';
import type { DailyLog } from '../../types/domain';

describe('11 core habits (Cold Shower + New Language) and Anti-Inconsistency Engine', () => {
  it('enforces Cold Shower toggle, New Language min 15m volume curve, DB mapper, and v4 backup round-trip', () => {
    const base = createBlankDayLog('2026-12-30');
    expect(isCoreHabitMet(base, 'coldShower')).toBe(false);
    expect(isCoreHabitMet(base, 'language')).toBe(false);

    const partialLang = { ...base, languageMin: 10 };
    expect(isCoreHabitMet(partialLang, 'language')).toBe(false);
    expect(getHabitVolumeScore(partialLang, 'language')).toBeGreaterThan(0);
    expect(getHabitVolumeScore(partialLang, 'language')).toBeLessThan(1);

    const fullLog: DailyLog = {
      ...base,
      coldShowerDone: true,
      languageMin: 30,
      languageNote: 'Spanish · 30m speaking',
      slipReason: 'college_load',
    };
    expect(isCoreHabitMet(fullLog, 'coldShower')).toBe(true);
    expect(isCoreHabitMet(fullLog, 'language')).toBe(true);
    expect(getHabitVolumeScore(fullLog, 'language')).toBeCloseTo(1.45, 2);

    // DB mapper round-trip + invalid slip reason sanitization
    const row = dailyLogToRow('u1', fullLog);
    expect(row.cold_shower_done).toBe(true);
    expect(row.language_min).toBe(30);
    expect(row.language_note).toBe('Spanish · 30m speaking');
    expect(row.slip_reason).toBe('college_load');

    const restored = rowToDailyLog({ ...row, slip_reason: 'not_valid_tag' });
    expect(restored.coldShowerDone).toBe(true);
    expect(restored.languageMin).toBe(30);
    expect(restored.languageNote).toBe('Spanish · 30m speaking');
    expect(restored.slipReason).toBe('');

    // v4 backup round-trip
    const ds = createEmptyDataset('u1', 'Harissh');
    ds.logsByDate['2026-12-30'] = fullLog;
    const parsed = parseBackupJson(JSON.stringify(exportV4Backup(ds)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.logsByDate['2026-12-30'].coldShowerDone).toBe(true);
    expect(parsed.data.logsByDate['2026-12-30'].languageMin).toBe(30);
    expect(parsed.data.logsByDate['2026-12-30'].languageNote).toBe('Spanish · 30m speaking');
    expect(parsed.data.logsByDate['2026-12-30'].slipReason).toBe('college_load');
  });

  it('computes Never-Miss-Twice rate cleanly, stays null with <2 elapsed days, and unlocks 14-day keystone patterns without self-correlation', () => {
    const today = todayDateStr();
    const empty = computeConsistencyInsights({}, today, 30);
    expect(empty.neverMissTwicePct).toBeNull();
    expect(empty.hasPriorHistory).toBe(false);
    expect(empty.atRiskToday).toEqual([]);
    expect(empty.correlationsUnlocked).toBe(false);

    // 13 active days: still locked (1 day short of 14)
    const logs13: Record<string, DailyLog> = {};
    for (let i = 1; i <= 13; i++) {
      const d = shiftDateStr(today, -i);
      logs13[d] = { ...createBlankDayLog(d), waterL: 3.5, slipReason: i <= 3 ? 'college_load' : '' };
    }
    const res13 = computeConsistencyInsights(logs13, today, 30);
    expect(res13.correlationsUnlocked).toBe(false);
    expect(res13.activeDays90).toBe(13);
    expect(res13.neverMissTwicePct).not.toBeNull();
    expect(res13.topSlipReasons[0]).toEqual({ id: 'college_load', label: 'College load', count: 3 });

    // 14 active days: 7 strong days (gym + sleep>=6h + 8 others, extra=240m) and 7 weak days (gym=false, sleep=5h, only water met, extra=60m)
    const logs14: Record<string, DailyLog> = {};
    for (let i = 1; i <= 14; i++) {
      const d = shiftDateStr(today, -i);
      if (i % 2 === 0) {
        logs14[d] = {
          ...createBlankDayLog(d),
          waterL: 3.5,
          nutritionDone: true,
          gymDone: true,
          coldShowerDone: true,
          sleepHours: 7.5,
          readingPages: 15,
          collegeMin: 60,
          extraMin: 240,
          languageMin: 20,
          meditationMin: 10,
          phoneLogged: true,
          phoneMin: 30,
        };
      } else {
        logs14[d] = {
          ...createBlankDayLog(d),
          waterL: 3.0,
          sleepHours: 5.0,
          extraMin: 60,
          slipReason: 'low_sleep',
        };
      }
    }
    const res14 = computeConsistencyInsights(logs14, today, 30);
    expect(res14.correlationsUnlocked).toBe(true);
    // Alternating every other day means ZERO consecutive 2-day misses for habits met on even days!
    // Odd-day habits missed on odd days are met on even days -> 100% Never-Miss-Twice!
    expect(res14.neverMissTwicePct).toBe(100);
    expect(res14.keystonePatterns.length).toBeGreaterThan(0);
    // Self-exclusion check: on met days all 10 OTHER habits are met (10.0), on missed days only water is met (1.0) -> lift = 9.0 (NOT 10.0!)
    const gymPattern = res14.keystonePatterns.find((p) => p.avgOthersWhenMet === 10);
    expect(gymPattern).toBeDefined();
    expect(gymPattern?.lift).toBe(9);
    // Sleep -> Extra Learning pattern
    expect(res14.sleepExtraPattern).toEqual({
      goodSleepAvgMin: 240,
      shortSleepAvgMin: 60,
      diffPct: -75,
    });
  });

  it('shows inline 2nd day Never-Miss-Twice cue on Today, hides it once logged, and saves 1-tap Slip Reason into Status & Focus insights', () => {
    const today = todayDateStr();
    const yesterday = shiftDateStr(today, -1);
    const me = createEmptyDataset('u1', 'Harissh');
    // Yesterday: water met, coldShower & language missed
    me.logsByDate[yesterday] = {
      ...createBlankDayLog(yesterday),
      waterL: 3.5,
    };

    function SlipProbe() {
      const { activeData, selectedDate } = useWorkspace();
      return <span data-testid="slip-probe">{activeData.logsByDate[selectedDate]?.slipReason || 'none'}</span>;
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <TodayView onOpenCheckIn={vi.fn()} onOpenSkills={vi.fn()} onOpenLibrary={vi.fn()} />
        <SlipProbe />
      </WorkspaceProvider>
    );

    const list = screen.getByTestId('habits-tracker-list');
    const coldRow = list.querySelector('[data-habit-id="coldShower"]') as HTMLElement;
    const langRow = list.querySelector('[data-habit-id="language"]') as HTMLElement;
    const waterRow = list.querySelector('[data-habit-id="water"]') as HTMLElement;

    // Cold shower & New language were missed yesterday -> show "2nd day" badge; Water was met yesterday -> no badge
    expect(within(coldRow).getByText('2nd day')).toBeInTheDocument();
    expect(within(langRow).getByText('2nd day')).toBeInTheDocument();
    expect(within(waterRow).queryByText('2nd day')).not.toBeInTheDocument();

    // Logging Cold Shower removes its "2nd day" badge immediately
    fireEvent.click(screen.getByRole('button', { name: /^Log Cold shower$/i }));
    expect(within(coldRow).queryByText('2nd day')).not.toBeInTheDocument();

    // Stepping New Language 3x (+5m -> 15m) meets its minimum and clears its "2nd day" badge
    const langPlus = screen.getByRole('button', { name: /Increase New language/i });
    fireEvent.click(langPlus);
    fireEvent.click(langPlus);
    fireEvent.click(langPlus);
    expect(within(langRow).queryByText('2nd day')).not.toBeInTheDocument();
    expect(within(langRow).getByText('15m / 15m')).toBeInTheDocument();

    // 1-tap Slip Reason chip toggles on and off
    fireEvent.click(screen.getByRole('button', { name: 'College load' }));
    expect(screen.getByTestId('slip-probe').textContent).toBe('college_load');
    fireEvent.click(screen.getByRole('button', { name: 'College load' }));
    expect(screen.getByTestId('slip-probe').textContent).toBe('none');
  });

  it('renders Consistency & Bottleneck Insights inside Tracking -> Status & Focus with honest 14-day lock', () => {
    const today = todayDateStr();
    const me = createEmptyDataset('u1', 'Harissh');
    me.logsByDate[today] = { ...createBlankDayLog(today), waterL: 3.5, slipReason: 'low_sleep' };
    me.logsByDate[shiftDateStr(today, -1)] = { ...createBlankDayLog(shiftDateStr(today, -1)), waterL: 3.5 };
    me.logsByDate[shiftDateStr(today, -2)] = { ...createBlankDayLog(shiftDateStr(today, -2)), waterL: 3.5 };

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <ProgressView />
      </WorkspaceProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Status & Focus/i }));
    const card = screen.getByTestId('consistency-bottleneck-insights');
    expect(within(card).getByText(/Consistency & Bottleneck Insights/i)).toBeInTheDocument();
    expect(within(card).getAllByText(/Low sleep/i).length).toBeGreaterThanOrEqual(1);
    expect(within(card).getByText(/Log 11 more active days to unlock 14-day pattern insights/i)).toBeInTheDocument();
  });
});
