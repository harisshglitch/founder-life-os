import { describe, it, expect } from 'vitest';
import {
  dailyLogToRow,
  rowToDailyLog,
  profileToRow,
  rowToProfile,
  skillToRow,
  rowToSkill,
  bookToRow,
  rowToBook,
  calendarBlockToRow,
  rowToCalendarBlock,
  goalToRow,
  rowToGoal,
  journalToRow,
  rowToJournal,
  moneyEntryToRow,
  rowToMoneyEntry,
} from '../dbMappers';
import { createBlankDayLog } from '../constants';

describe('database row mappers', () => {
  it('round-trips daily_logs without undefined leaks or numeric string coercion bugs', () => {
    const log = {
      ...createBlankDayLog('2026-12-25'),
      waterL: 3.5,
      sleepHours: 7.5,
      extraMin: 195,
      extraSkillId: null,
      phoneLogged: true,
      phoneMin: 35,
      tasks: [{ id: 't1', text: 'Ship build', done: true }],
    };
    const row = dailyLogToRow('u-1', log);
    expect(row.user_id).toBe('u-1');
    expect(row.log_date).toBe('2026-12-25');
    expect(row.extra_skill_id).toBeNull();
    // Simulate Postgres numeric returning string
    const hydrated = rowToDailyLog({ ...row, water_l: '3.50', sleep_hours: '7.50' });
    expect(hydrated.waterL).toBe(3.5);
    expect(hydrated.sleepHours).toBe(7.5);
    expect(hydrated.tasks).toEqual([{ id: 't1', text: 'Ship build', done: true }]);
  });

  it('round-trips profiles, skills, books, calendar blocks, goals, journal, and money rows', () => {
    const p = rowToProfile(
      profileToRow({
        userId: 'u-1',
        displayName: 'Harissh',
        username: 'harissh',
        avatarUrl: null,
        theme: 'blush',
        currency: '₹',
        soundMuted: true,
        shareJournal: false,
        shareMoney: true,
      })
    );
    expect(p.theme).toBe('blush');
    expect(p.shareMoney).toBe(true);

    const sk = rowToSkill(
      skillToRow('u-1', {
        id: 'sk-1',
        name: 'Quant',
        category: 'Finance & Quant',
        targetDate: '2027-03-01',
        notes: 'Study stochastic calculus',
        completed: false,
        completedAt: null,
      })
    );
    expect(sk.name).toBe('Quant');

    const bk = rowToBook(
      bookToRow('u-1', {
        id: 'bk-1',
        title: 'DDIA',
        author: 'Kleppmann',
        totalPages: 600,
        currentPages: 120,
        status: 'reading',
        spineIdx: 2,
        rating: 5,
        takeaway: 'Great book',
        finishedAt: null,
      })
    );
    expect(bk.currentPages).toBe(120);

    const cb = rowToCalendarBlock(
      calendarBlockToRow('u-1', {
        id: 'cb-1',
        blockDate: '2026-12-25',
        startMin: 540,
        endMin: 660,
        title: 'Deep Work',
        category: 'deep_work',
        done: false,
        notes: '',
      })
    );
    expect(cb.endMin).toBe(660);

    const gl = rowToGoal(
      goalToRow('u-1', {
        id: 'g-1',
        year: 2027,
        quarter: 1,
        title: 'Launch SaaS',
        category: 'Business',
        status: 'active',
        progressPct: 40,
        nextSteps: [{ id: 's1', text: 'Ship MVP', done: true }],
        notes: '',
      })
    );
    expect(gl.nextSteps).toHaveLength(1);

    const jr = rowToJournal(
      journalToRow('u-1', {
        entryDate: '2026-12-25',
        mood: 'good',
        needle: 'Shipped',
        lesson: 'Test RLS',
        priority: 'Deploy',
        threeGoodThings: ['A', 'B', 'C'],
        freeText: 'All good',
      })
    );
    expect(jr.threeGoodThings).toEqual(['A', 'B', 'C']);

    const mn = rowToMoneyEntry(
      moneyEntryToRow('u-1', {
        id: 'm-1',
        entryDate: '2026-12-25',
        entryType: 'expense',
        amount: 450.5,
        category: 'Food & Dining',
        note: 'Lunch',
      })
    );
    expect(mn.amount).toBe(450.5);
  });
});
