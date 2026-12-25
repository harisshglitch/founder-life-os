import { describe, it, expect } from 'vitest';
import { exportV4Backup, parseBackupJson } from '../backup';
import { createBlankDayLog } from '../constants';
import type { UserDataset } from '../../types/domain';

describe('v3 and v4 backup parser', () => {
  it('imports legacy Gemini v3 JSON, remapping skill IDs deterministically and nulling dangling links', () => {
    const v3Raw = JSON.stringify({
      version: 3,
      exportedAt: '2026-12-20T10:00:00.000Z',
      userData: {
        displayName: 'Harissh',
        username: 'harissh',
        skills: [
          { id: 'sk_100', name: 'System Design', category: 'Tech & Engineering', completed: true, completedAt: '2026-12-19' },
        ],
        books: [
          { id: 'bk_1', title: 'Clean Code', author: 'Martin', totalPages: 300, currentPage: 300, spineIdx: 2 },
        ],
        customHabits: [
          { id: 'ch_1', name: 'Cold Shower', type: 'check', unit: '', target: 1 },
        ],
        weeklyTasks: {
          '2026-W51': [{ id: 'wt_1', text: 'Finish prototype', done: true }],
        },
        logsByDate: {
          '2026-12-19': {
            waterL: 3.5,
            nutritionDone: true,
            extraMin: 195,
            extraSkillId: 'sk_100',
            phoneLogged: true,
            phoneMin: 40,
            tasks: [{ id: 't_1', text: 'Ship PR', done: true }],
            customHabitValues: { ch_1: 1 },
          },
          '2026-12-20': {
            extraMin: 60,
            extraSkillId: 'sk_dangling_missing',
          },
        },
      },
      journalMap: {
        '2026-12-19': {
          text: 'Focused day.',
          needle: 'Shipped auth',
          lesson: 'Keep scope tight',
          priority: 'Test RLS',
        },
      },
    });

    const res = parseBackupJson(v3Raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.sourceVersion).toBe(3);
    expect(res.summary.dailyLogs).toBe(2);
    expect(res.summary.skills).toBe(1);
    expect(res.summary.books).toBe(1);
    expect(res.summary.journalEntries).toBe(1);

    const mappedSkillId = res.data.skills[0].id;
    expect(mappedSkillId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(res.data.logsByDate['2026-12-19'].extraSkillId).toBe(mappedSkillId);
    expect(res.data.logsByDate['2026-12-20'].extraSkillId).toBeNull();
    expect(res.data.books[0].status).toBe('finished');
    expect(res.data.journalByDate['2026-12-19'].freeText).toBe('Focused day.');
    const mappedCustomId = res.data.customHabits[0].id;
    expect(res.data.logsByDate['2026-12-19'].customHabitValues[mappedCustomId]).toBe(1);
  });

  it('round-trips v4 backup exports cleanly', () => {
    const ds: UserDataset = {
      profile: {
        userId: 'u1',
        displayName: 'Founder',
        username: 'founder',
        avatarUrl: null,
        theme: 'plum-gold',
        currency: '₹',
        soundMuted: false,
        shareJournal: false,
        shareMoney: false,
      },
      logsByDate: { '2026-12-25': { ...createBlankDayLog('2026-12-25'), waterL: 4 } },
      customHabits: [],
      weeklyTasks: [],
      skills: [],
      books: [],
      calendarBlocks: [],
      goals: [],
      bucketListItems: [],
      sundayResets: {},
      journalByDate: {},
      moneyEntries: [],
      savingsJars: [],
      noSpendDays: ['2026-12-25'],
    };
    const exported = JSON.stringify(exportV4Backup(ds));
    const parsed = parseBackupJson(exported);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.sourceVersion).toBe(4);
    expect(parsed.data.logsByDate['2026-12-25'].waterL).toBe(4);
    expect(parsed.data.noSpendDays).toEqual(['2026-12-25']);
  });

  it('rejects malformed or unsupported backup files cleanly', () => {
    expect(parseBackupJson('{not valid json').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ version: 99 })).ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ version: 3 })).ok).toBe(false);
  });
});
