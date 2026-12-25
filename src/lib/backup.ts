import { createBlankDayLog } from './constants';
import { DATE_RE } from './dates';
import type {
  BackupV3,
  BackupV4,
  Book,
  CustomHabit,
  DailyLog,
  JournalEntry,
  Skill,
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
  logsByDate: Record<string, DailyLog>;
  customHabits: CustomHabit[];
  weeklyTasks: WeeklyTask[];
  skills: Skill[];
  books: Book[];
  calendarBlocks: UserDataset['calendarBlocks'];
  goals: UserDataset['goals'];
  bucketListItems: UserDataset['bucketListItems'];
  sundayResets: UserDataset['sundayResets'];
  journalByDate: Record<string, JournalEntry>;
  moneyEntries: UserDataset['moneyEntries'];
  savingsJars: UserDataset['savingsJars'];
  noSpendDays: string[];
}

export type ParsedBackupResult =
  | { ok: true; sourceVersion: 3 | 4; data: NormalizedImportData; summary: ParsedBackupSummary }
  | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function ensureUuid(raw: unknown): string {
  return typeof raw === 'string' && UUID_RE.test(raw) ? raw : makeUuid();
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
  if (!parsed.userData || typeof parsed.userData !== 'object') {
    return { ok: false, error: 'Legacy v3 backup is missing userData.' };
  }

  const skillIdMap = new Map<string, string>();
  const skills: Skill[] = (Array.isArray(parsed.userData.skills) ? parsed.userData.skills : [])
    .filter((s) => s && typeof s.name === 'string' && s.name.trim())
    .map((s) => {
      const newId = ensureUuid(s.id);
      if (typeof s.id === 'string') skillIdMap.set(s.id, newId);
      return {
        id: newId,
        name: String(s.name).trim(),
        category: typeof s.category === 'string' && s.category ? s.category : 'Core',
        targetDate: typeof s.targetDate === 'string' && DATE_RE.test(s.targetDate) ? s.targetDate : null,
        notes: typeof s.notes === 'string' ? s.notes : '',
        completed: Boolean(s.completed),
        completedAt: typeof s.completedAt === 'string' && DATE_RE.test(s.completedAt) ? s.completedAt : null,
      };
    });

  const customHabitIdMap = new Map<string, string>();
  const customHabits: CustomHabit[] = (
    Array.isArray(parsed.userData.customHabits) ? parsed.userData.customHabits : []
  )
    .filter((ch) => ch && typeof ch.name === 'string' && ch.name.trim())
    .map((ch, idx) => {
      const newId = ensureUuid(ch.id);
      if (typeof ch.id === 'string') customHabitIdMap.set(ch.id, newId);
      return {
        id: newId,
        name: String(ch.name).trim(),
        habitType: ch.type === 'counter' ? 'counter' : 'check',
        unit: typeof ch.unit === 'string' ? ch.unit : '',
        target: Math.max(1, Math.round(Number(ch.target) || 1)),
        sortOrder: idx,
        archived: false,
      };
    });

  const books: Book[] = (Array.isArray(parsed.userData.books) ? parsed.userData.books : [])
    .filter((b) => b && typeof b.title === 'string' && b.title.trim())
    .map((b) => {
      const totalPages = Math.max(1, Math.round(Number(b.totalPages) || 100));
      const currentPages = Math.min(totalPages, Math.max(0, Math.round(Number(b.currentPage) || 0)));
      const status = currentPages >= totalPages ? 'finished' : currentPages > 0 ? 'reading' : 'want';
      return {
        id: ensureUuid(b.id),
        title: String(b.title).trim(),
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
  if (parsed.userData.weeklyTasks && typeof parsed.userData.weeklyTasks === 'object') {
    for (const [weekKey, list] of Object.entries(parsed.userData.weeklyTasks)) {
      if (!/^\d{4}-W\d{2}$/.test(weekKey) || !Array.isArray(list)) continue;
      list.forEach((item, idx) => {
        if (!item || typeof item.text !== 'string' || !item.text.trim()) return;
        weeklyTasks.push({
          id: ensureUuid(item.id),
          weekKey,
          text: item.text.trim(),
          done: Boolean(item.done),
          sortOrder: idx,
        });
      });
    }
  }

  const logsByDate: Record<string, DailyLog> = {};
  if (parsed.userData.logsByDate && typeof parsed.userData.logsByDate === 'object') {
    for (const [dateStr, raw] of Object.entries(parsed.userData.logsByDate)) {
      if (!DATE_RE.test(dateStr) || !raw || typeof raw !== 'object') continue;
      const blank = createBlankDayLog(dateStr);
      const rawExtraSkill = typeof raw.extraSkillId === 'string' ? raw.extraSkillId : '';
      const mappedSkillId = rawExtraSkill ? (skillIdMap.get(rawExtraSkill) ?? null) : null;

      const tasks: TaskItem[] = Array.isArray(raw.tasks)
        ? raw.tasks
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .map((t) => ({
              id: typeof t.id === 'string' && t.id ? t.id : makeUuid(),
              text: typeof t.text === 'string' ? t.text : '',
              done: Boolean(t.done),
            }))
            .filter((t) => t.text.trim().length > 0)
        : [];

      const customHabitValues: Record<string, number> = {};
      if (raw.customHabitValues && typeof raw.customHabitValues === 'object') {
        for (const [oldId, val] of Object.entries(raw.customHabitValues as Record<string, unknown>)) {
          const mappedId = customHabitIdMap.get(oldId) ?? oldId;
          customHabitValues[mappedId] = Math.max(0, Number(val) || 0);
        }
      }

      logsByDate[dateStr] = {
        ...blank,
        waterL: Math.max(0, Number(raw.waterL) || 0),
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
  if (parsed.journalMap && typeof parsed.journalMap === 'object') {
    for (const [dateStr, raw] of Object.entries(parsed.journalMap)) {
      if (!DATE_RE.test(dateStr) || !raw || typeof raw !== 'object') continue;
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
  const ds = parsed.dataset;
  if (!ds || typeof ds !== 'object' || typeof ds.logsByDate !== 'object') {
    return { ok: false, error: 'v4 backup is missing dataset payload.' };
  }
  const skillIdMap = new Map<string, string>();
  const skills: Skill[] = (Array.isArray(ds.skills) ? ds.skills : []).map((s) => {
    const newId = ensureUuid(s.id);
    if (s.id) skillIdMap.set(s.id, newId);
    return { ...s, id: newId };
  });

  const logsByDate: Record<string, DailyLog> = {};
  for (const [d, log] of Object.entries(ds.logsByDate || {})) {
    if (!DATE_RE.test(d) || !log) continue;
    logsByDate[d] = {
      ...createBlankDayLog(d),
      ...log,
      logDate: d,
      extraSkillId: log.extraSkillId ? (skillIdMap.get(log.extraSkillId) ?? null) : null,
    };
  }

  const data: NormalizedImportData = {
    logsByDate,
    customHabits: (Array.isArray(ds.customHabits) ? ds.customHabits : []).map((c) => ({
      ...c,
      id: ensureUuid(c.id),
    })),
    weeklyTasks: (Array.isArray(ds.weeklyTasks) ? ds.weeklyTasks : []).map((t) => ({
      ...t,
      id: ensureUuid(t.id),
    })),
    skills,
    books: (Array.isArray(ds.books) ? ds.books : []).map((b) => ({
      ...b,
      id: ensureUuid(b.id),
    })),
    calendarBlocks: (Array.isArray(ds.calendarBlocks) ? ds.calendarBlocks : []).map((cb) => ({
      ...cb,
      id: ensureUuid(cb.id),
    })),
    goals: (Array.isArray(ds.goals) ? ds.goals : []).map((g) => ({
      ...g,
      id: ensureUuid(g.id),
    })),
    bucketListItems: (Array.isArray(ds.bucketListItems) ? ds.bucketListItems : []).map((item) => ({
      ...item,
      id: ensureUuid(item.id),
    })),
    sundayResets: ds.sundayResets && typeof ds.sundayResets === 'object' ? ds.sundayResets : {},
    journalByDate: ds.journalByDate && typeof ds.journalByDate === 'object' ? ds.journalByDate : {},
    moneyEntries: (Array.isArray(ds.moneyEntries) ? ds.moneyEntries : []).map((m) => ({
      ...m,
      id: ensureUuid(m.id),
    })),
    savingsJars: (Array.isArray(ds.savingsJars) ? ds.savingsJars : []).map((j) => ({
      ...j,
      id: ensureUuid(j.id),
    })),
    noSpendDays: Array.isArray(ds.noSpendDays)
      ? ds.noSpendDays.filter((d): d is string => typeof d === 'string' && DATE_RE.test(d))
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

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup file root must be a JSON object.' };
  }

  const version = (parsed as { version?: unknown }).version;
  if (version === 3) return normalizeV3(parsed as BackupV3);
  if (version === 4) return normalizeV4(parsed as BackupV4);
  return { ok: false, error: 'Unsupported backup format. Expected Founder OS v3 or v4 JSON.' };
}
