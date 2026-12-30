import { createBlankDayLog } from './constants';
import { isValidDateStr, isValidISOWeekKey } from './dates';
import type {
  BackupV3,
  BackupV4,
  Book,
  BucketListItem,
  CalendarBlock,
  CalendarCategory,
  CustomHabit,
  DailyLog,
  Goal,
  GoalStep,
  JournalEntry,
  MoneyEntry,
  SavingsJar,
  Skill,
  SlipReasonId,
  SundayReset,
  TaskItem,
  UserDataset,
  WeeklyTask,
} from '../types/domain';

export interface ParsedBackupSummary {
  dailyLogs: number;
  skills: number;
  books: number;
  customHabits: number;
  weeklyTasks: number;
  journalEntries: number;
  calendarBlocks: number;
  goals: number;
  bucketListItems: number;
  sundayResets: number;
  moneyEntries: number;
  savingsJars: number;
  noSpendDays: number;
}

export interface NormalizedImportData {
  sourceUserId?: string;
  logsByDate: Record<string, DailyLog>;
  customHabits: CustomHabit[];
  weeklyTasks: WeeklyTask[];
  skills: Skill[];
  books: Book[];
  calendarBlocks: CalendarBlock[];
  goals: Goal[];
  bucketListItems: BucketListItem[];
  sundayResets: Record<string, SundayReset>;
  journalByDate: Record<string, JournalEntry>;
  moneyEntries: MoneyEntry[];
  savingsJars: SavingsJar[];
  noSpendDays: string[];
}

export type ParsedBackupResult =
  | { ok: true; sourceVersion: 3 | 4; data: NormalizedImportData; summary: ParsedBackupSummary }
  | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

function isSafeRecordKey(k: string): boolean {
  return k.length > 0 && k.length <= 64 && !FORBIDDEN_KEYS.has(k);
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}
const VALID_CAL_CATS: ReadonlySet<string> = new Set([
  'college',
  'extra',
  'gym',
  'deep_work',
  'personal',
  'rest',
]);
const VALID_SLIP_REASONS: ReadonlySet<string> = new Set([
  '',
  'college_load',
  'low_sleep',
  'phone',
  'low_energy',
  'over_scoped',
  'external',
]);

export function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Deterministic RFC-4122 v5-shaped UUID for idempotent legacy v3 imports
export function deterministicUuid(namespace: string, key: string): string {
  const input = `${namespace}::${key}`;
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  const words = seeds.map((seed, sIdx) => {
    let h = seed ^ (input.length + sIdx * 31);
    for (let i = 0; i < input.length; i++) {
      h = Math.imul(h ^ input.charCodeAt(i), 16777619 + sIdx * 2);
      h = (h << 13) | (h >>> 19);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    return (h >>> 0).toString(16).padStart(8, '0');
  });
  const hex = words.join('');
  // Set version nibble = 5, variant = 8..b
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

function ensureUuid(raw: unknown, deterministicNs?: string, fallbackKey?: string): string {
  if (typeof raw === 'string' && UUID_RE.test(raw)) return raw;
  if (deterministicNs && (typeof raw === 'string' || fallbackKey)) {
    return deterministicUuid(deterministicNs, typeof raw === 'string' && raw ? raw : fallbackKey || '');
  }
  return makeUuid();
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function exportV4Backup(dataset: UserDataset): BackupV4 {
  return {
    version: 4,
    exportedAt: new Date().toISOString(),
    dataset,
  };
}

function summarize(data: NormalizedImportData): ParsedBackupSummary {
  return {
    dailyLogs: Object.keys(data.logsByDate).length,
    skills: data.skills.length,
    books: data.books.length,
    customHabits: data.customHabits.length,
    weeklyTasks: data.weeklyTasks.length,
    journalEntries: Object.keys(data.journalByDate).length,
    calendarBlocks: data.calendarBlocks.length,
    goals: data.goals.length,
    bucketListItems: data.bucketListItems.length,
    sundayResets: Object.keys(data.sundayResets).length,
    moneyEntries: data.moneyEntries.length,
    savingsJars: data.savingsJars.length,
    noSpendDays: data.noSpendDays.length,
  };
}

function normalizeV3(parsed: BackupV3): ParsedBackupResult {
  if (!isPlainObject(parsed.userData)) {
    return { ok: false, error: 'Legacy v3 backup is missing userData.' };
  }

  const skillIdMap = new Map<string, string>();
  const skills: Skill[] = (Array.isArray(parsed.userData.skills) ? parsed.userData.skills : [])
    .filter((s): s is Record<string, unknown> => isPlainObject(s) && typeof s.name === 'string' && s.name.trim().length > 0)
    .map((s, idx) => {
      const name = String(s.name).trim();
      const newId = ensureUuid(s.id, 'v3-skill', `${name}:${idx}`);
      if (typeof s.id === 'string' && s.id) skillIdMap.set(s.id, newId);
      return {
        id: newId,
        name,
        category: typeof s.category === 'string' && s.category ? s.category : 'Core',
        targetDate: typeof s.targetDate === 'string' && isValidDateStr(s.targetDate) ? s.targetDate : null,
        notes: typeof s.notes === 'string' ? s.notes : '',
        completed: Boolean(s.completed),
        completedAt: typeof s.completedAt === 'string' && isValidDateStr(s.completedAt) ? s.completedAt : null,
      };
    });

  const customHabitIdMap = new Map<string, string>();
  const customHabits: CustomHabit[] = (
    Array.isArray(parsed.userData.customHabits) ? parsed.userData.customHabits : []
  )
    .filter((ch): ch is Record<string, unknown> => isPlainObject(ch) && typeof ch.name === 'string' && ch.name.trim().length > 0)
    .map((ch, idx) => {
      const name = String(ch.name).trim();
      const newId = ensureUuid(ch.id, 'v3-custom-habit', `${name}:${idx}`);
      if (typeof ch.id === 'string' && ch.id) customHabitIdMap.set(ch.id, newId);
      return {
        id: newId,
        name,
        habitType: ch.type === 'counter' ? 'counter' : 'check',
        unit: typeof ch.unit === 'string' ? ch.unit : '',
        target: Math.max(1, Math.round(Number(ch.target) || 1)),
        sortOrder: idx,
        archived: false,
      };
    });

  const books: Book[] = (Array.isArray(parsed.userData.books) ? parsed.userData.books : [])
    .filter((b): b is Record<string, unknown> => isPlainObject(b) && typeof b.title === 'string' && b.title.trim().length > 0)
    .map((b, idx) => {
      const title = String(b.title).trim();
      const totalPages = Math.max(1, Math.round(Number(b.totalPages) || 100));
      const currentPages = Math.min(totalPages, Math.max(0, Math.round(Number(b.currentPage) || 0)));
      const status = currentPages >= totalPages ? 'finished' : currentPages > 0 ? 'reading' : 'want';
      return {
        id: ensureUuid(b.id, 'v3-book', `${title}:${idx}`),
        title,
        author: typeof b.author === 'string' ? b.author : '',
        totalPages,
        currentPages,
        status,
        spineIdx: Math.max(0, Math.min(5, Math.round(Number(b.spineIdx) || 0))),
        rating: 0,
        takeaway: '',
        finishedAt: null,
      };
    });

  const weeklyTasks: WeeklyTask[] = [];
  if (isPlainObject(parsed.userData.weeklyTasks)) {
    for (const [weekKey, list] of Object.entries(parsed.userData.weeklyTasks)) {
      if (!isValidISOWeekKey(weekKey) || !Array.isArray(list)) continue;
      list.forEach((item, idx) => {
        if (!isPlainObject(item) || typeof item.text !== 'string' || !item.text.trim()) return;
        const text = item.text.trim();
        weeklyTasks.push({
          id: ensureUuid(item.id, 'v3-weekly-task', `${weekKey}:${text}:${idx}`),
          weekKey,
          text,
          done: Boolean(item.done),
          sortOrder: idx,
        });
      });
    }
  }

  const logsByDate: Record<string, DailyLog> = {};
  if (isPlainObject(parsed.userData.logsByDate)) {
    for (const [dateStr, raw] of Object.entries(parsed.userData.logsByDate)) {
      if (!isValidDateStr(dateStr) || !isPlainObject(raw)) continue;
      const blank = createBlankDayLog(dateStr);
      const rawExtraSkill = typeof raw.extraSkillId === 'string' ? raw.extraSkillId : '';
      const mappedSkillId = rawExtraSkill ? (skillIdMap.get(rawExtraSkill) ?? null) : null;

      const tasks: TaskItem[] = Array.isArray(raw.tasks)
        ? raw.tasks
            .filter(isPlainObject)
            .map((t, idx) => ({
              id: typeof t.id === 'string' && t.id ? t.id : deterministicUuid('v3-task', `${dateStr}:${idx}:${String(t.text ?? '')}`),
              text: typeof t.text === 'string' ? t.text.trim() : '',
              done: Boolean(t.done),
            }))
            .filter((t) => t.text.length > 0)
        : [];

      const customHabitValues: Record<string, number> = {};
      if (isPlainObject(raw.customHabitValues)) {
        for (const [oldId, val] of Object.entries(raw.customHabitValues)) {
          const mappedId = customHabitIdMap.get(oldId) ?? oldId;
          if (!isSafeRecordKey(mappedId)) continue;
          customHabitValues[mappedId] = Math.min(100000, Math.max(0, Number(val) || 0));
        }
      }

      logsByDate[dateStr] = {
        ...blank,
        waterL: Math.min(99.9, Math.max(0, Number(raw.waterL) || 0)),
        nutritionDone: Boolean(raw.nutritionDone),
        nutritionNote: typeof raw.nutritionNote === 'string' ? raw.nutritionNote : '',
        gymDone: Boolean(raw.gymDone),
        gymSplit: typeof raw.gymSplit === 'string' ? raw.gymSplit : '',
        gymNote: typeof raw.gymNote === 'string' ? raw.gymNote : '',
        sleepHours: Math.min(24, Math.max(0, Number(raw.sleepHours) || 0)),
        readingPages: Math.max(0, Math.round(Number(raw.readingPages) || 0)),
        collegeMin: Math.max(0, Math.round(Number(raw.collegeMin) || 0)),
        collegeNote: typeof raw.collegeNote === 'string' ? raw.collegeNote : '',
        extraMin: Math.max(0, Math.round(Number(raw.extraMin) || 0)),
        extraSkillId: mappedSkillId,
        extraNote: typeof raw.extraNote === 'string' ? raw.extraNote : '',
        meditationMin: Math.max(0, Math.round(Number(raw.meditationMin) || 0)),
        phoneMin: Math.max(0, Math.round(Number(raw.phoneMin) || 0)),
        phoneLogged: Boolean(raw.phoneLogged),
        dayRating: Math.min(5, Math.max(0, Math.round(Number(raw.dayRating) || 0))),
        mood: '',
        dayNote: typeof raw.dayNote === 'string' ? raw.dayNote : '',
        tasks,
        customHabitValues,
      };
    }
  }

  const journalByDate: Record<string, JournalEntry> = {};
  if (isPlainObject(parsed.journalMap)) {
    for (const [dateStr, raw] of Object.entries(parsed.journalMap)) {
      if (!isValidDateStr(dateStr) || !isPlainObject(raw)) continue;
      journalByDate[dateStr] = {
        entryDate: dateStr,
        mood: '',
        needle: typeof raw.needle === 'string' ? raw.needle : '',
        lesson: typeof raw.lesson === 'string' ? raw.lesson : '',
        priority: typeof raw.priority === 'string' ? raw.priority : '',
        threeGoodThings: [],
        freeText: typeof raw.text === 'string' ? raw.text : '',
      };
    }
  }

  const data: NormalizedImportData = {
    logsByDate,
    customHabits,
    weeklyTasks,
    skills,
    books,
    calendarBlocks: [],
    goals: [],
    bucketListItems: [],
    sundayResets: {},
    journalByDate,
    moneyEntries: [],
    savingsJars: [],
    noSpendDays: [],
  };

  return { ok: true, sourceVersion: 3, data, summary: summarize(data) };
}

function normalizeV4(parsed: BackupV4): ParsedBackupResult {
  const ds = (parsed as unknown as { dataset?: unknown }).dataset;
  if (!isPlainObject(ds) || !isPlainObject(ds.logsByDate)) {
    return { ok: false, error: 'v4 backup is missing a valid dataset.logsByDate object.' };
  }

  const skillIdMap = new Map<string, string>();
  const skills: Skill[] = (Array.isArray(ds.skills) ? ds.skills : [])
    .filter((s): s is Record<string, unknown> => isPlainObject(s) && typeof s.name === 'string' && s.name.trim().length > 0)
    .map((s) => {
      const newId = ensureUuid(s.id);
      if (typeof s.id === 'string' && s.id) skillIdMap.set(s.id, newId);
      return {
        id: newId,
        name: String(s.name).trim(),
        category: typeof s.category === 'string' && s.category ? s.category : 'Core',
        targetDate: typeof s.targetDate === 'string' && isValidDateStr(s.targetDate) ? s.targetDate : null,
        notes: typeof s.notes === 'string' ? s.notes : '',
        completed: Boolean(s.completed),
        completedAt: typeof s.completedAt === 'string' && isValidDateStr(s.completedAt) ? s.completedAt : null,
      };
    });

  const customHabitIdMap = new Map<string, string>();
  const customHabits: CustomHabit[] = (Array.isArray(ds.customHabits) ? ds.customHabits : [])
    .filter((c): c is Record<string, unknown> => isPlainObject(c) && typeof c.name === 'string' && c.name.trim().length > 0)
    .map((c, idx) => {
      const newId = ensureUuid(c.id);
      if (typeof c.id === 'string' && c.id) customHabitIdMap.set(c.id, newId);
      return {
        id: newId,
        name: String(c.name).trim(),
        habitType: c.habitType === 'counter' ? 'counter' : 'check',
        unit: typeof c.unit === 'string' ? c.unit : '',
        target: Math.max(1, Math.round(Number(c.target) || 1)),
        sortOrder: Number.isFinite(Number(c.sortOrder)) ? Math.round(Number(c.sortOrder)) : idx,
        archived: Boolean(c.archived),
      };
    });

  const logsByDate: Record<string, DailyLog> = {};
  for (const [d, raw] of Object.entries(ds.logsByDate)) {
    if (!isValidDateStr(d) || !isPlainObject(raw)) continue;
    const rawSkill = typeof raw.extraSkillId === 'string' ? raw.extraSkillId : '';
    const customHabitValues: Record<string, number> = {};
    if (isPlainObject(raw.customHabitValues)) {
      for (const [k, v] of Object.entries(raw.customHabitValues)) {
        const mappedKey = customHabitIdMap.get(k) ?? k;
        if (!isSafeRecordKey(mappedKey)) continue;
        customHabitValues[mappedKey] = Math.min(100000, Math.max(0, Number(v) || 0));
      }
    }
    const tasks: TaskItem[] = Array.isArray(raw.tasks)
      ? raw.tasks
          .filter(isPlainObject)
          .map((t) => ({
            id: typeof t.id === 'string' && t.id ? t.id : makeUuid(),
            text: typeof t.text === 'string' ? t.text.trim() : '',
            done: Boolean(t.done),
          }))
          .filter((t) => t.text.length > 0)
      : [];

    logsByDate[d] = {
      ...createBlankDayLog(d),
      waterL: Math.min(99.9, Math.max(0, Number(raw.waterL) || 0)),
      nutritionDone: Boolean(raw.nutritionDone),
      nutritionNote: typeof raw.nutritionNote === 'string' ? raw.nutritionNote : '',
      gymDone: Boolean(raw.gymDone),
      gymSplit: typeof raw.gymSplit === 'string' ? raw.gymSplit : '',
      gymNote: typeof raw.gymNote === 'string' ? raw.gymNote : '',
      coldShowerDone: Boolean(raw.coldShowerDone),
      sleepHours: Math.min(24, Math.max(0, Number(raw.sleepHours) || 0)),
      readingPages: Math.max(0, Math.round(Number(raw.readingPages) || 0)),
      collegeMin: Math.min(1440, Math.max(0, Math.round(Number(raw.collegeMin) || 0))),
      collegeNote: typeof raw.collegeNote === 'string' ? raw.collegeNote : '',
      extraMin: Math.min(1440, Math.max(0, Math.round(Number(raw.extraMin) || 0))),
      extraSkillId: rawSkill ? (skillIdMap.get(rawSkill) ?? null) : null,
      extraNote: typeof raw.extraNote === 'string' ? raw.extraNote : '',
      languageMin: Math.min(1440, Math.max(0, Math.round(Number(raw.languageMin) || 0))),
      languageNote: typeof raw.languageNote === 'string' ? raw.languageNote.slice(0, 500) : '',
      meditationMin: Math.min(1440, Math.max(0, Math.round(Number(raw.meditationMin) || 0))),
      phoneMin: Math.min(1440, Math.max(0, Math.round(Number(raw.phoneMin) || 0))),
      phoneLogged: Boolean(raw.phoneLogged),
      dayRating: Math.min(5, Math.max(0, Math.round(Number(raw.dayRating) || 0))),
      energyLevel: Math.min(5, Math.max(0, Math.round(Number(raw.energyLevel) || 0))),
      mood: typeof raw.mood === 'string' ? raw.mood : '',
      slipReason: (typeof raw.slipReason === 'string' && VALID_SLIP_REASONS.has(raw.slipReason)
        ? raw.slipReason
        : '') as SlipReasonId,
      dayNote: typeof raw.dayNote === 'string' ? raw.dayNote : '',
      tasks,
      customHabitValues,
    };
  }

  const weeklyTasks: WeeklyTask[] = (Array.isArray(ds.weeklyTasks) ? ds.weeklyTasks : [])
    .filter(
      (t): t is Record<string, unknown> =>
        isPlainObject(t) &&
        typeof t.weekKey === 'string' &&
        isValidISOWeekKey(t.weekKey) &&
        typeof t.text === 'string' &&
        t.text.trim().length > 0
    )
    .map((t, idx) => ({
      id: ensureUuid(t.id),
      weekKey: String(t.weekKey),
      text: String(t.text).trim(),
      done: Boolean(t.done),
      sortOrder: Number.isFinite(Number(t.sortOrder)) ? Math.round(Number(t.sortOrder)) : idx,
    }));

  const books: Book[] = (Array.isArray(ds.books) ? ds.books : [])
    .filter((b): b is Record<string, unknown> => isPlainObject(b) && typeof b.title === 'string' && b.title.trim().length > 0)
    .map((b) => {
      const totalPages = Math.max(1, Math.round(Number(b.totalPages) || 100));
      const currentPages = Math.min(totalPages, Math.max(0, Math.round(Number(b.currentPages) || 0)));
      const status =
        b.status === 'want' || b.status === 'reading' || b.status === 'finished'
          ? b.status
          : currentPages >= totalPages
            ? 'finished'
            : currentPages > 0
              ? 'reading'
              : 'want';
      return {
        id: ensureUuid(b.id),
        title: String(b.title).trim(),
        author: typeof b.author === 'string' ? b.author : '',
        totalPages,
        currentPages,
        status,
        spineIdx: Math.max(0, Math.min(5, Math.round(Number(b.spineIdx) || 0))),
        rating: Math.max(0, Math.min(5, Math.round(Number(b.rating) || 0))),
        takeaway: typeof b.takeaway === 'string' ? b.takeaway : '',
        finishedAt: typeof b.finishedAt === 'string' && isValidDateStr(b.finishedAt) ? b.finishedAt : null,
      };
    });

  const calendarBlocks: CalendarBlock[] = (Array.isArray(ds.calendarBlocks) ? ds.calendarBlocks : [])
    .filter((cb): cb is Record<string, unknown> => {
      if (!isPlainObject(cb)) return false;
      if (typeof cb.blockDate !== 'string' || !isValidDateStr(cb.blockDate)) return false;
      if (typeof cb.title !== 'string' || !cb.title.trim()) return false;
      const s = Math.round(Number(cb.startMin));
      const e = Math.round(Number(cb.endMin));
      return Number.isFinite(s) && Number.isFinite(e) && s >= 0 && s < 1440 && e > s && e <= 1440;
    })
    .map((cb) => ({
      id: ensureUuid(cb.id),
      blockDate: String(cb.blockDate),
      startMin: Math.round(Number(cb.startMin)),
      endMin: Math.round(Number(cb.endMin)),
      title: String(cb.title).trim(),
      category: (typeof cb.category === 'string' && VALID_CAL_CATS.has(cb.category)
        ? cb.category
        : 'deep_work') as CalendarCategory,
      done: Boolean(cb.done),
      notes: typeof cb.notes === 'string' ? cb.notes : '',
    }));

  const goals: Goal[] = (Array.isArray(ds.goals) ? ds.goals : [])
    .filter((g): g is Record<string, unknown> => isPlainObject(g) && typeof g.title === 'string' && g.title.trim().length > 0)
    .map((g) => {
      const yr = Math.round(Number(g.year) || new Date().getFullYear());
      const q = Math.min(4, Math.max(1, Math.round(Number(g.quarter) || 1))) as 1 | 2 | 3 | 4;
      const steps: GoalStep[] = Array.isArray(g.nextSteps)
        ? g.nextSteps
            .filter(isPlainObject)
            .map((st) => ({
              id: typeof st.id === 'string' && st.id ? st.id : makeUuid(),
              text: typeof st.text === 'string' ? st.text.trim() : '',
              done: Boolean(st.done),
            }))
            .filter((st) => st.text.length > 0)
        : [];
      return {
        id: ensureUuid(g.id),
        year: Math.min(2100, Math.max(2020, yr)),
        quarter: q,
        title: String(g.title).trim(),
        category: typeof g.category === 'string' && g.category ? g.category : 'Personal',
        status: g.status === 'completed' || g.status === 'paused' ? g.status : 'active',
        progressPct: Math.min(100, Math.max(0, Math.round(Number(g.progressPct) || 0))),
        nextSteps: steps,
        notes: typeof g.notes === 'string' ? g.notes : '',
      };
    });

  // Deduplicate bucketListItems by (year, position)
  const bucketSeen = new Set<string>();
  const bucketListItems: BucketListItem[] = [];
  for (const raw of Array.isArray(ds.bucketListItems) ? ds.bucketListItems : []) {
    if (!isPlainObject(raw) || typeof raw.title !== 'string' || !raw.title.trim()) continue;
    const year = Math.min(2100, Math.max(2020, Math.round(Number(raw.year) || new Date().getFullYear())));
    const position = Math.max(1, Math.round(Number(raw.position) || 1));
    const key = `${year}:${position}`;
    if (bucketSeen.has(key)) continue;
    bucketSeen.add(key);
    bucketListItems.push({
      id: ensureUuid(raw.id),
      year,
      position,
      title: String(raw.title).trim(),
      completed: Boolean(raw.completed),
      completedAt: typeof raw.completedAt === 'string' && isValidDateStr(raw.completedAt) ? raw.completedAt : null,
      memoryNote: typeof raw.memoryNote === 'string' ? raw.memoryNote : '',
    });
  }

  const sundayResets: Record<string, SundayReset> = {};
  if (isPlainObject(ds.sundayResets)) {
    for (const [wk, raw] of Object.entries(ds.sundayResets)) {
      if (!isValidISOWeekKey(wk) || !isPlainObject(raw)) continue;
      const validCompletedAt =
        typeof raw.completedAt === 'string' && !Number.isNaN(Date.parse(raw.completedAt))
          ? new Date(raw.completedAt).toISOString()
          : null;
      sundayResets[wk] = {
        weekKey: wk,
        wins: typeof raw.wins === 'string' ? raw.wins : '',
        slipped: typeof raw.slipped === 'string' ? raw.slipped : '',
        adjustments: typeof raw.adjustments === 'string' ? raw.adjustments : '',
        topPriorities: Array.isArray(raw.topPriorities)
          ? raw.topPriorities.filter((x): x is string => typeof x === 'string')
          : [],
        completedAt: validCompletedAt,
      };
    }
  }

  const journalByDate: Record<string, JournalEntry> = {};
  if (isPlainObject(ds.journalByDate)) {
    for (const [dt, raw] of Object.entries(ds.journalByDate)) {
      if (!isValidDateStr(dt) || !isPlainObject(raw)) continue;
      journalByDate[dt] = {
        entryDate: dt,
        mood: typeof raw.mood === 'string' ? raw.mood : '',
        needle: typeof raw.needle === 'string' ? raw.needle : '',
        lesson: typeof raw.lesson === 'string' ? raw.lesson : '',
        priority: typeof raw.priority === 'string' ? raw.priority : '',
        threeGoodThings: Array.isArray(raw.threeGoodThings)
          ? raw.threeGoodThings.filter((x): x is string => typeof x === 'string')
          : [],
        freeText: typeof raw.freeText === 'string' ? raw.freeText : '',
      };
    }
  }

  const moneyEntries: MoneyEntry[] = (Array.isArray(ds.moneyEntries) ? ds.moneyEntries : [])
    .filter((m): m is Record<string, unknown> => {
      if (!isPlainObject(m)) return false;
      if (typeof m.entryDate !== 'string' || !isValidDateStr(m.entryDate)) return false;
      const amt = Number(m.amount);
      return Number.isFinite(amt) && amt >= 0 && amt < 10000000000;
    })
    .map((m) => ({
      id: ensureUuid(m.id),
      entryDate: String(m.entryDate),
      entryType: m.entryType === 'income' ? 'income' : 'expense',
      amount: Number(Number(m.amount).toFixed(2)),
      category: typeof m.category === 'string' && m.category ? m.category : 'Other',
      note: typeof m.note === 'string' ? m.note : '',
    }));

  const savingsJars: SavingsJar[] = (Array.isArray(ds.savingsJars) ? ds.savingsJars : [])
    .filter((j): j is Record<string, unknown> => {
      if (!isPlainObject(j) || typeof j.name !== 'string' || !j.name.trim()) return false;
      const t = Number(j.targetAmount);
      return Number.isFinite(t) && t > 0 && t < 10000000000;
    })
    .map((j) => ({
      id: ensureUuid(j.id),
      name: String(j.name).trim(),
      targetAmount: Number(Number(j.targetAmount).toFixed(2)),
      currentAmount: Math.min(9999999999.99, Math.max(0, Number(Number(j.currentAmount || 0).toFixed(2)))),
      color: typeof j.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(j.color) ? j.color : '#4da87a',
    }));

  const sourceUserId =
    isPlainObject(ds.profile) && typeof ds.profile.userId === 'string' && UUID_RE.test(ds.profile.userId)
      ? ds.profile.userId
      : undefined;

  const data: NormalizedImportData = {
    sourceUserId,
    logsByDate,
    customHabits: dedupeById(customHabits),
    weeklyTasks: dedupeById(weeklyTasks),
    skills: dedupeById(skills),
    books: dedupeById(books),
    calendarBlocks: dedupeById(calendarBlocks),
    goals: dedupeById(goals),
    bucketListItems: dedupeById(bucketListItems),
    sundayResets,
    journalByDate,
    moneyEntries: dedupeById(moneyEntries),
    savingsJars: dedupeById(savingsJars),
    noSpendDays: Array.isArray(ds.noSpendDays)
      ? Array.from(new Set(ds.noSpendDays.filter((d): d is string => typeof d === 'string' && isValidDateStr(d)))).sort()
      : [],
  };

  return { ok: true, sourceVersion: 4, data, summary: summarize(data) };
}

export function parseBackupJson(rawText: string): ParsedBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup file root must be a JSON object.' };
  }

  const version = parsed.version;
  if (version === 3) return normalizeV3(parsed as unknown as BackupV3);
  if (version === 4) return normalizeV4(parsed as unknown as BackupV4);
  return { ok: false, error: 'Unsupported backup format. Expected Founder OS v3 or v4 JSON.' };
}
