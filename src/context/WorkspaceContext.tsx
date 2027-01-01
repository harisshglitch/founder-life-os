import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createBlankDayLog } from '../lib/constants';
import { todayDateStr } from '../lib/dates';
import {
  bookToRow,
  bucketItemToRow,
  calendarBlockToRow,
  customHabitToRow,
  dailyLogToRow,
  goalToRow,
  journalToRow,
  moneyEntryToRow,
  profileToRow,
  rowToBook,
  rowToBucketItem,
  rowToCalendarBlock,
  rowToCustomHabit,
  rowToDailyLog,
  rowToGoal,
  rowToJournal,
  rowToMoneyEntry,
  rowToProfile,
  rowToSavingsJar,
  rowToSkill,
  rowToSquad,
  rowToSquadMember,
  rowToSundayReset,
  rowToWeeklyTask,
  savingsJarToRow,
  skillToRow,
  sundayResetToRow,
  weeklyTaskToRow,
} from '../lib/dbMappers';
import { idbDelete, idbRead, idbWrite } from '../lib/idbCache';
import { clearPendingJoinCode, peekPendingJoinCode } from '../lib/inviteLinks';
import { deterministicUuid, makeUuid, type NormalizedImportData } from '../lib/backup';
import { supabase } from '../lib/supabase';
import type {
  Book,
  BucketListItem,
  CalendarBlock,
  CustomHabit,
  DailyLog,
  Goal,
  JournalEntry,
  MoneyEntry,
  Profile,
  SavingsJar,
  Skill,
  Squad,
  SquadMember,
  SundayReset,
  UserDataset,
  WeeklyTask,
} from '../types/domain';

export type SyncStatus = 'Cloud Synced' | 'Syncing...' | 'Offline Cached';

export interface OutboxOp {
  key: string;
  table: string;
  action: 'upsert' | 'delete';
  row?: Record<string, unknown>;
  onConflict?: string;
  match?: Record<string, string>;
  updatedAt: number;
}

export interface WorkspaceContextValue {
  currentUserId: string;
  viewingUserId: string;
  setViewingUserId: (uid: string) => void;
  isReadOnly: boolean;
  loadingData: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;
  selectedDate: string;
  setSelectedDate: (dateStr: string) => void;
  myData: UserDataset;
  activeData: UserDataset;
  myProfile: Profile;
  activeProfile: Profile;
  squad: Squad | null;
  squadMembers: SquadMember[];
  datasetsByUser: Record<string, UserDataset>;
  toast: string | null;
  showToast: (msg: string) => void;
  pendingSquadSwitchCode: string | null;
  confirmSquadSwitch: () => Promise<void>;
  cancelSquadSwitch: () => void;

  // Mutators (strictly guarded by !isReadOnly + Postgres RLS)
  updateProfile: (patch: Partial<Profile>) => void;
  updateDayLog: (dateStr: string, patchOrFn: Partial<DailyLog> | ((prev: DailyLog) => DailyLog)) => void;
  addCustomHabit: (habit: Omit<CustomHabit, 'id' | 'sortOrder' | 'archived'>) => void;
  deleteCustomHabit: (id: string) => void;
  addWeeklyTask: (weekKey: string, text: string) => void;
  toggleWeeklyTask: (id: string) => void;
  deleteWeeklyTask: (id: string) => void;
  upsertSkill: (skill: Omit<Skill, 'id'> & { id?: string }) => void;
  toggleSkill: (id: string) => void;
  deleteSkill: (id: string) => void;
  upsertBook: (book: Omit<Book, 'id'> & { id?: string }) => void;
  adjustBookPages: (bookId: string, requestedDelta: number, dateStr: string) => { actualDelta: number; newlyFinished: boolean };
  deleteBook: (id: string) => void;
  upsertCalendarBlock: (block: Omit<CalendarBlock, 'id'> & { id?: string }) => void;
  deleteCalendarBlock: (id: string) => void;
  upsertGoal: (goal: Omit<Goal, 'id'> & { id?: string }) => void;
  deleteGoal: (id: string) => void;
  upsertBucketItem: (item: Omit<BucketListItem, 'id'> & { id?: string }) => void;
  deleteBucketItem: (id: string) => void;
  saveSundayReset: (reset: SundayReset) => void;
  saveJournalEntry: (dateStr: string, patch: Partial<JournalEntry>) => void;
  addMoneyEntry: (entry: Omit<MoneyEntry, 'id'>) => void;
  deleteMoneyEntry: (id: string) => void;
  upsertSavingsJar: (jar: Omit<SavingsJar, 'id'> & { id?: string }) => void;
  deleteSavingsJar: (id: string) => void;
  toggleNoSpendDay: (dateStr: string) => void;
  createSquad: () => Promise<{ ok: boolean; error?: string }>;
  joinSquad: (code: string) => Promise<{ ok: boolean; error?: string }>;
  leaveSquad: () => Promise<{ ok: boolean; error?: string }>;
  importBackupData: (data: NormalizedImportData) => Promise<{ ok: boolean; error?: string }>;
  refreshAll: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const REALTIME_TABLES = [
  'profiles',
  'squads',
  'squad_members',
  'daily_logs',
  'custom_habits',
  'weekly_tasks',
  'skills',
  'books',
  'calendar_blocks',
  'goals',
  'bucket_list_items',
  'sunday_resets',
  'journal_entries',
  'money_entries',
  'savings_jars',
  'money_no_spend_days',
] as const;

const UNSAFE_OBJ_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

async function upsertChunked(
  table: string,
  rows: Record<string, unknown>[],
  onConflict?: string
): Promise<void> {
  if (!supabase || rows.length === 0) return;
  const CHUNK = 200;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK);
    const { error } = await supabase
      .from(table)
      .upsert(slice, onConflict ? { onConflict } : undefined);
    if (error) throw new Error(error.message);
  }
}

export function createEmptyDataset(userId: string, displayName = 'Founder'): UserDataset {
  return {
    profile: {
      userId,
      displayName,
      username: null,
      avatarUrl: null,
      theme: 'meadow',
      worldScene: 'fuji',
      skyMode: 'auto',
      countdownTitle: '',
      countdownDate: '',
      currency: '₹',
      soundMuted: false,
      shareJournal: false,
      shareMoney: false,
    },
    logsByDate: {},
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
    noSpendDays: [],
  };
}

interface WorkspaceProviderProps {
  currentUserId: string;
  initialDisplayName?: string;
  initialDatasets?: Record<string, UserDataset>;
  initialSquad?: Squad | null;
  initialSquadMembers?: SquadMember[];
  disableCloudSync?: boolean;
  children: ReactNode;
}

export function WorkspaceProvider({
  currentUserId,
  initialDisplayName = 'Founder',
  initialDatasets,
  initialSquad = null,
  initialSquadMembers = [],
  disableCloudSync = false,
  children,
}: WorkspaceProviderProps) {
  const [datasetsByUser, setDatasetsByUser] = useState<Record<string, UserDataset>>(() => {
    if (initialDatasets && initialDatasets[currentUserId]) {
      return initialDatasets;
    }
    return { [currentUserId]: createEmptyDataset(currentUserId, initialDisplayName) };
  });
  const [viewingUserId, setViewingUserIdState] = useState<string>(currentUserId);
  const [squad, setSquad] = useState<Squad | null>(initialSquad);
  const [squadMembers, setSquadMembers] = useState<SquadMember[]>(initialSquadMembers);
  const [selectedDate, setSelectedDate] = useState<string>(() => todayDateStr());
  const [loadingData, setLoadingData] = useState(!disableCloudSync);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    disableCloudSync || !supabase ? 'Offline Cached' : 'Cloud Synced'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingSquadSwitchCode, setPendingSquadSwitchCode] = useState<string | null>(null);

  const pendingFlushersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const outboxRef = useRef<Map<string, OutboxOp>>(new Map());
  const lastLocalWriteByTableRef = useRef<Map<string, number>>(new Map());
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef(0);
  const lastFocusSyncRef = useRef(0);
  const mutationSeqRef = useRef(0);
  const cloudHydratedRef = useRef(false);
  const needsPostFlushRefreshRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const datasetsRef = useRef(datasetsByUser);
  datasetsRef.current = datasetsByUser;

  const outboxStorageKey = `outbox_${currentUserId}`;
  const datasetStorageKey = `dataset_${currentUserId}`;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const isReadOnly = viewingUserId !== currentUserId;

  const setViewingUserId = useCallback(
    (uid: string) => {
      setViewingUserIdState(uid || currentUserId);
    },
    [currentUserId]
  );

  const persistOutbox = useCallback(() => {
    if (disableCloudSync) return;
    if (outboxRef.current.size === 0) {
      void idbDelete(outboxStorageKey);
    } else {
      void idbWrite(outboxStorageKey, Array.from(outboxRef.current.values()));
    }
  }, [disableCloudSync, outboxStorageKey]);

  const executeOutboxOp = useCallback(async (op: OutboxOp): Promise<void> => {
    if (!supabase) return;
    lastLocalWriteByTableRef.current.set(op.table, Date.now());
    if (op.action === 'upsert' && op.row) {
      const { error } = await supabase
        .from(op.table)
        .upsert(op.row, op.onConflict ? { onConflict: op.onConflict } : undefined);
      if (error) throw error;
    } else if (op.action === 'delete' && op.match) {
      const entries = Object.entries(op.match);
      if (entries.length === 0) return;
      // Chain .eq() across all match keys (e.g. id + user_id, or user_id + log_date)
      let query: unknown = supabase.from(op.table).delete();
      for (const [col, val] of entries) {
        query = (query as { eq: (c: string, v: string) => unknown }).eq(col, val);
      }
      const { error } = (await (query as Promise<{ error: { message: string } | null }>)) ?? { error: null };
      if (error) throw error;
    }
    lastLocalWriteByTableRef.current.set(op.table, Date.now());
  }, []);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const replayOutboxOpsRef = useRef<() => Promise<boolean>>(async () => false);

  const scheduleOutboxRetry = useCallback(() => {
    if (disableCloudSync || !supabase || outboxRef.current.size === 0) return;
    clearRetryTimer();
    const delays = [5000, 12000, 25000];
    const delay = delays[Math.min(retryAttemptRef.current, delays.length - 1)];
    retryAttemptRef.current += 1;
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (outboxRef.current.size > 0) {
        void replayOutboxOpsRef.current();
      }
    }, delay);
  }, [clearRetryTimer, disableCloudSync]);

  const replayOutboxOps = useCallback(async (): Promise<boolean> => {
    if (disableCloudSync || !supabase) return false;
    clearRetryTimer();

    // Load any durable persisted offline ops from IndexedDB before flushing
    const persisted = await idbRead<OutboxOp[]>(outboxStorageKey);
    const hadPersisted = Array.isArray(persisted) && persisted.length > 0;
    if (hadPersisted) {
      for (const item of persisted) {
        if (!item || typeof item.key !== 'string') continue;
        const cur = outboxRef.current.get(item.key);
        if (!cur || item.updatedAt > cur.updatedAt) {
          outboxRef.current.set(item.key, item);
        }
      }
    }

    if (outboxRef.current.size === 0) return true;

    setSyncStatus('Syncing...');
    let lastErrMsg: string | null = null;
    const entries = Array.from(outboxRef.current.values()).sort((a, b) => a.updatedAt - b.updatedAt);
    for (const op of entries) {
      // Skip if a timer is still debouncing a newer edit on this key
      if (pendingFlushersRef.current.has(op.key)) continue;
      try {
        await executeOutboxOp(op);
        const latest = outboxRef.current.get(op.key);
        if (latest && latest.updatedAt === op.updatedAt) {
          outboxRef.current.delete(op.key);
        }
      } catch (err) {
        lastErrMsg = err instanceof Error ? err.message : 'Network or sync error';
        // Keep in durable outbox for next retry
      }
    }

    if (hadPersisted || outboxRef.current.size > 0) {
      persistOutbox();
    }

    if (pendingFlushersRef.current.size === 0 && outboxRef.current.size === 0) {
      retryAttemptRef.current = 0;
      setSyncError(null);
      setLastSyncedAt(Date.now());
      setSyncStatus('Cloud Synced');
      return true;
    }
    if (outboxRef.current.size > 0) {
      setSyncError(lastErrMsg);
      setSyncStatus('Offline Cached');
      scheduleOutboxRetry();
    }
    return false;
  }, [clearRetryTimer, disableCloudSync, executeOutboxOp, outboxStorageKey, persistOutbox, scheduleOutboxRetry]);

  replayOutboxOpsRef.current = replayOutboxOps;

  // Enqueue a serializable mutation into the durable IndexedDB outbox + debounced cloud writer
  const enqueueSyncOp = useCallback(
    (op: Omit<OutboxOp, 'updatedAt'>) => {
      if (disableCloudSync || !supabase) {
        setSyncStatus('Offline Cached');
        return;
      }
      const stamped: OutboxOp = { ...op, updatedAt: Date.now() + mutationSeqRef.current };
      outboxRef.current.set(stamped.key, stamped);
      lastLocalWriteByTableRef.current.set(stamped.table, Date.now());
      persistOutbox();
      setSyncStatus('Syncing...');

      const existingTimer = pendingFlushersRef.current.get(stamped.key);
      if (existingTimer) clearTimeout(existingTimer);

      const timer = setTimeout(async () => {
        pendingFlushersRef.current.delete(stamped.key);
        const current = outboxRef.current.get(stamped.key);
        if (!current || current.updatedAt !== stamped.updatedAt) return;
        try {
          await executeOutboxOp(current);
          const after = outboxRef.current.get(stamped.key);
          if (after && after.updatedAt === current.updatedAt) {
            outboxRef.current.delete(stamped.key);
            persistOutbox();
          }
          if (pendingFlushersRef.current.size === 0 && outboxRef.current.size === 0) {
            retryAttemptRef.current = 0;
            setSyncError(null);
            setLastSyncedAt(Date.now());
            setSyncStatus('Cloud Synced');
          }
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Write queued offline');
          setSyncStatus('Offline Cached');
          scheduleOutboxRetry();
        }
      }, 600);

      pendingFlushersRef.current.set(stamped.key, timer);
    },
    [disableCloudSync, executeOutboxOp, persistOutbox, scheduleOutboxRetry]
  );

  const flushPendingNow = useCallback(() => {
    pendingFlushersRef.current.forEach((timer) => clearTimeout(timer));
    pendingFlushersRef.current.clear();
    if (outboxRef.current.size > 0) {
      persistOutbox();
      void replayOutboxOps();
    }
  }, [persistOutbox, replayOutboxOps]);

  const refreshAllRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    const onHide = () => flushPendingNow();
    const onOnline = () => {
      retryAttemptRef.current = 0;
      void replayOutboxOps().then((ok) => {
        if (ok && cloudHydratedRef.current) {
          void refreshAllRef.current();
        }
      });
    };
    const onWakeSync = () => {
      if (disableCloudSync || !supabase) return;
      if (outboxRef.current.size > 0) {
        void replayOutboxOps();
      }
      const now = Date.now();
      if (cloudHydratedRef.current && now - lastFocusSyncRef.current >= 15_000) {
        lastFocusSyncRef.current = now;
        void refreshAllRef.current();
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushPendingNow();
      else if (document.visibilityState === 'visible') onWakeSync();
    };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onWakeSync);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onWakeSync);
      document.removeEventListener('visibilitychange', onVis);
      clearRetryTimer();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      pendingFlushersRef.current.forEach((t) => clearTimeout(t));
      pendingFlushersRef.current.clear();
    };
  }, [clearRetryTimer, disableCloudSync, flushPendingNow, replayOutboxOps]);

  const mutateMyData = useCallback(
    (updater: (prev: UserDataset) => UserDataset): UserDataset => {
      mutationSeqRef.current += 1;
      const current = datasetsRef.current[currentUserId] ?? createEmptyDataset(currentUserId, initialDisplayName);
      const next = updater(current);
      datasetsRef.current = { ...datasetsRef.current, [currentUserId]: next };
      setDatasetsByUser((prevMap) => ({ ...prevMap, [currentUserId]: next }));
      void idbWrite(datasetStorageKey, next);
      return next;
    },
    [currentUserId, datasetStorageKey, initialDisplayName]
  );

  const fetchTablePaginated = useCallback(
    async (
      table: string,
      orders: Array<{ col: string; ascending: boolean }>
    ): Promise<Record<string, unknown>[]> => {
      if (!supabase) return [];
      const PAGE = 1000;
      const out: Record<string, unknown>[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = supabase.from(table).select('*');
        for (const ord of orders) {
          q = q.order(ord.col, { ascending: ord.ascending });
        }
        const { data, error } = await q.range(from, from + PAGE - 1);
        if (error) throw error;
        const rows = (data ?? []) as Record<string, unknown>[];
        out.push(...rows);
        if (rows.length < PAGE) break;
      }
      return out;
    },
    []
  );

  // Hydrate everything from Supabase after replaying any durable offline outbox mutations
  const refreshAll = useCallback(async () => {
    if (disableCloudSync || !supabase) {
      setLoadingData(false);
      return;
    }

    const outboxClean = await replayOutboxOps();
    const sb = supabase;
    const seqAtStart = mutationSeqRef.current;

    try {
      const [
        profilesRows,
        squadsRows,
        membersRows,
        logsRows,
        customRows,
        weeklyRows,
        skillsRows,
        booksRows,
        calRows,
        goalsRows,
        bucketRows,
        resetRows,
        journalRows,
        moneyRows,
        jarsRows,
        noSpendRows,
      ] = await Promise.all([
        fetchTablePaginated('profiles', [{ col: 'user_id', ascending: true }]),
        fetchTablePaginated('squads', [{ col: 'id', ascending: true }]),
        fetchTablePaginated('squad_members', [
          { col: 'squad_id', ascending: true },
          { col: 'user_id', ascending: true },
        ]),
        fetchTablePaginated('daily_logs', [
          { col: 'user_id', ascending: true },
          { col: 'log_date', ascending: false },
        ]),
        fetchTablePaginated('custom_habits', [
          { col: 'sort_order', ascending: true },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('weekly_tasks', [
          { col: 'sort_order', ascending: true },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('skills', [
          { col: 'created_at', ascending: false },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('books', [
          { col: 'created_at', ascending: false },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('calendar_blocks', [
          { col: 'start_min', ascending: true },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('goals', [
          { col: 'quarter', ascending: true },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('bucket_list_items', [
          { col: 'position', ascending: true },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('sunday_resets', [
          { col: 'user_id', ascending: true },
          { col: 'week_key', ascending: false },
        ]),
        fetchTablePaginated('journal_entries', [
          { col: 'user_id', ascending: true },
          { col: 'entry_date', ascending: false },
        ]),
        fetchTablePaginated('money_entries', [
          { col: 'entry_date', ascending: false },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('savings_jars', [
          { col: 'created_at', ascending: true },
          { col: 'id', ascending: true },
        ]),
        fetchTablePaginated('money_no_spend_days', [
          { col: 'user_id', ascending: true },
          { col: 'log_date', ascending: false },
        ]),
      ]);

      const nextMap: Record<string, UserDataset> = {};
      const ensure = (uid: string): UserDataset => {
        if (!nextMap[uid]) nextMap[uid] = createEmptyDataset(uid, initialDisplayName);
        return nextMap[uid];
      };
      ensure(currentUserId);

      for (const row of profilesRows) {
        const p = rowToProfile(row);
        ensure(p.userId).profile = p;
      }
      for (const row of logsRows) {
        const log = rowToDailyLog(row);
        if (log.userId) ensure(log.userId).logsByDate[log.logDate] = log;
      }
      for (const row of customRows) {
        const item = rowToCustomHabit(row);
        if (item.userId) ensure(item.userId).customHabits.push(item);
      }
      for (const row of weeklyRows) {
        const item = rowToWeeklyTask(row);
        if (item.userId) ensure(item.userId).weeklyTasks.push(item);
      }
      for (const row of skillsRows) {
        const item = rowToSkill(row);
        if (item.userId) ensure(item.userId).skills.push(item);
      }
      for (const row of booksRows) {
        const item = rowToBook(row);
        if (item.userId) ensure(item.userId).books.push(item);
      }
      for (const row of calRows) {
        const item = rowToCalendarBlock(row);
        if (item.userId) ensure(item.userId).calendarBlocks.push(item);
      }
      for (const row of goalsRows) {
        const item = rowToGoal(row);
        if (item.userId) ensure(item.userId).goals.push(item);
      }
      for (const row of bucketRows) {
        const item = rowToBucketItem(row);
        if (item.userId) ensure(item.userId).bucketListItems.push(item);
      }
      for (const row of resetRows) {
        const item = rowToSundayReset(row);
        if (item.userId) ensure(item.userId).sundayResets[item.weekKey] = item;
      }
      for (const row of journalRows) {
        const item = rowToJournal(row);
        if (item.userId) ensure(item.userId).journalByDate[item.entryDate] = item;
      }
      for (const row of moneyRows) {
        const item = rowToMoneyEntry(row);
        if (item.userId) ensure(item.userId).moneyEntries.push(item);
      }
      for (const row of jarsRows) {
        const item = rowToSavingsJar(row);
        if (item.userId) ensure(item.userId).savingsJars.push(item);
      }
      for (const row of noSpendRows) {
        const uid = String(row.user_id);
        const dt = String(row.log_date);
        ensure(uid).noSpendDays.push(dt);
      }

      if (!profilesRows.some((r) => String(r.user_id) === currentUserId)) {
        const { error: upErr } = await sb.from('profiles').upsert(profileToRow(nextMap[currentUserId].profile));
        if (upErr) throw upErr;
      }

      // Preserve local dataset whenever in-flight or unflushed offline outbox mutations exist (SYNC-1 & Finding #2)
      const hasLocalEdits =
        !outboxClean ||
        mutationSeqRef.current !== seqAtStart ||
        pendingFlushersRef.current.size > 0 ||
        outboxRef.current.size > 0;
      if (hasLocalEdits && datasetsRef.current[currentUserId]) {
        nextMap[currentUserId] = datasetsRef.current[currentUserId];
      }

      const activeSquad = squadsRows.length > 0 ? rowToSquad(squadsRows[0]) : null;
      const members = membersRows.map(rowToSquadMember);

      cloudHydratedRef.current = true;
      setSquad(activeSquad);
      setSquadMembers(members);
      datasetsRef.current = nextMap;
      setDatasetsByUser(nextMap);
      if (!hasLocalEdits) {
        void idbWrite(datasetStorageKey, nextMap[currentUserId]);
        setSyncError(null);
        setLastSyncedAt(Date.now());
        setSyncStatus('Cloud Synced');
      } else if (outboxRef.current.size > 0) {
        setSyncStatus('Offline Cached');
      }

      setViewingUserIdState((cur) => (nextMap[cur] ? cur : currentUserId));
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not reach cloud database');
      setSyncStatus('Offline Cached');
    } finally {
      setLoadingData(false);
    }
  }, [currentUserId, datasetStorageKey, disableCloudSync, fetchTablePaginated, initialDisplayName, replayOutboxOps]);

  refreshAllRef.current = refreshAll;

  // Targeted single-table refresh for Realtime events (avoids hammering all 16 tables on every edit)
  const refreshDirtyTables = useCallback(
    async (tables: ReadonlySet<string>) => {
      if (disableCloudSync || !supabase || !cloudHydratedRef.current || tables.size === 0) return;
      if (tables.has('squads') || tables.has('squad_members') || tables.size >= 5) {
        await refreshAll();
        return;
      }

      try {
        const hasPendingSelf = pendingFlushersRef.current.size > 0 || outboxRef.current.size > 0;
        const patchFns: Array<(base: Record<string, UserDataset>) => void> = [];

        if (tables.has('profiles')) {
          const rows = await fetchTablePaginated('profiles', [{ col: 'user_id', ascending: true }]);
          patchFns.push((map) => {
            for (const r of rows) {
              const p = rowToProfile(r);
              if (!map[p.userId]) continue;
              if (p.userId === currentUserId && hasPendingSelf) continue;
              map[p.userId] = { ...map[p.userId], profile: p };
            }
          });
        }

        if (tables.has('daily_logs')) {
          const rows = await fetchTablePaginated('daily_logs', [
            { col: 'user_id', ascending: true },
            { col: 'log_date', ascending: false },
          ]);
          patchFns.push((map) => {
            Object.keys(map).forEach((uid) => {
              if (uid !== currentUserId || !hasPendingSelf) {
                map[uid] = { ...map[uid], logsByDate: {} };
              }
            });
            for (const r of rows) {
              const l = rowToDailyLog(r);
              if (!l.userId || !map[l.userId]) continue;
              if (l.userId === currentUserId && hasPendingSelf) continue;
              map[l.userId].logsByDate[l.logDate] = l;
            }
          });
        }

        if (tables.has('skills')) {
          const rows = await fetchTablePaginated('skills', [
            { col: 'created_at', ascending: false },
            { col: 'id', ascending: true },
          ]);
          patchFns.push((map) => {
            Object.keys(map).forEach((uid) => {
              if (uid !== currentUserId || !hasPendingSelf) map[uid] = { ...map[uid], skills: [] };
            });
            for (const r of rows) {
              const item = rowToSkill(r);
              if (item.userId && map[item.userId] && (item.userId !== currentUserId || !hasPendingSelf)) {
                map[item.userId].skills.push(item);
              }
            }
          });
        }

        if (tables.has('books')) {
          const rows = await fetchTablePaginated('books', [
            { col: 'created_at', ascending: false },
            { col: 'id', ascending: true },
          ]);
          patchFns.push((map) => {
            Object.keys(map).forEach((uid) => {
              if (uid !== currentUserId || !hasPendingSelf) map[uid] = { ...map[uid], books: [] };
            });
            for (const r of rows) {
              const item = rowToBook(r);
              if (item.userId && map[item.userId] && (item.userId !== currentUserId || !hasPendingSelf)) {
                map[item.userId].books.push(item);
              }
            }
          });
        }

        if (
          tables.has('goals') ||
          tables.has('custom_habits') ||
          tables.has('weekly_tasks') ||
          tables.has('calendar_blocks') ||
          tables.has('bucket_list_items') ||
          tables.has('sunday_resets') ||
          tables.has('journal_entries') ||
          tables.has('money_entries') ||
          tables.has('savings_jars') ||
          tables.has('money_no_spend_days')
        ) {
          await refreshAll();
          return;
        }

        if (patchFns.length > 0) {
          const nextMap: Record<string, UserDataset> = {};
          for (const [uid, ds] of Object.entries(datasetsRef.current)) {
            nextMap[uid] = { ...ds };
          }
          for (const fn of patchFns) fn(nextMap);
          datasetsRef.current = nextMap;
          setDatasetsByUser(nextMap);
          setLastSyncedAt(Date.now());
          if (!hasPendingSelf && nextMap[currentUserId]) {
            void idbWrite(datasetStorageKey, nextMap[currentUserId]);
          }
        }
      } catch {
        // Keep cached state intact on transient Realtime fetch hiccup
      }
    },
    [currentUserId, datasetStorageKey, disableCloudSync, fetchTablePaginated, refreshAll]
  );

  // Initial cache read + cloud hydrate + Realtime live squad sync across all 16 workspace tables
  useEffect(() => {
    if (disableCloudSync) return;
    let active = true;

    idbRead<UserDataset>(datasetStorageKey).then((cached) => {
      if (
        active &&
        !cloudHydratedRef.current &&
        mutationSeqRef.current === 0 &&
        cached &&
        cached.profile?.userId === currentUserId
      ) {
        datasetsRef.current = { ...datasetsRef.current, [currentUserId]: cached };
        setDatasetsByUser((prev) => ({ ...prev, [currentUserId]: cached }));
      }
    });

    void refreshAll();

    const sb = supabase;
    if (!sb) return;
    let rtTimer: ReturnType<typeof setTimeout> | null = null;
    const dirtyTables = new Set<string>();

    const scheduleRealtimeFlush = (delayMs = 850) => {
      if (rtTimer) clearTimeout(rtTimer);
      rtTimer = setTimeout(() => {
        if (!active) return;
        // Reschedule instead of dropping updates if a local debounce write is still in flight
        if (pendingFlushersRef.current.size > 0) {
          needsPostFlushRefreshRef.current = true;
          scheduleRealtimeFlush(700);
          return;
        }
        needsPostFlushRefreshRef.current = false;
        const snapshot = new Set(dirtyTables);
        dirtyTables.clear();
        void refreshDirtyTables(snapshot);
      }, delayMs);
    };

    let channel = sb.channel(`squad-live-${currentUserId}`);
    for (const tbl of REALTIME_TABLES) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: tbl },
        (payload?: { new?: Record<string, unknown>; old?: Record<string, unknown> }) => {
          // Skip redundant self-echo right after our own optimistic write to this table
          const eventUid = String(payload?.new?.user_id ?? payload?.old?.user_id ?? '');
          const lastWriteTs = lastLocalWriteByTableRef.current.get(tbl) ?? 0;
          if (
            tbl !== 'squads' &&
            tbl !== 'squad_members' &&
            eventUid === currentUserId &&
            Date.now() - lastWriteTs < 4000
          ) {
            return;
          }
          dirtyTables.add(tbl);
          scheduleRealtimeFlush();
        }
      );
    }
    channel.subscribe((status?: string) => {
      if (!active) return;
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        void refreshAllRef.current();
      }
    });

    return () => {
      active = false;
      if (rtTimer) clearTimeout(rtTimer);
      void sb.removeChannel(channel);
    };
  }, [currentUserId, datasetStorageKey, disableCloudSync, refreshAll, refreshDirtyTables]);

  // ================= GUARDED MUTATORS =================
  const updateProfile = useCallback(
    (patch: Partial<Profile>) => {
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch, userId: currentUserId },
      }));
      enqueueSyncOp({
        key: 'profile',
        table: 'profiles',
        action: 'upsert',
        row: profileToRow(nextDs.profile),
      });
    },
    [currentUserId, enqueueSyncOp, mutateMyData]
  );

  const updateDayLog = useCallback(
    (dateStr: string, patchOrFn: Partial<DailyLog> | ((prev: DailyLog) => DailyLog)) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => {
        const cur = prev.logsByDate[dateStr] ?? createBlankDayLog(dateStr);
        const rawNext =
          typeof patchOrFn === 'function'
            ? { ...patchOrFn(cur), logDate: dateStr }
            : { ...cur, ...patchOrFn, logDate: dateStr };
        const nextLog: DailyLog = {
          ...rawNext,
          waterL: Math.min(99.9, Math.max(0, Number(rawNext.waterL) || 0)),
          sleepHours: Math.min(24, Math.max(0, Number(rawNext.sleepHours) || 0)),
          dayRating: Math.min(5, Math.max(0, Math.round(Number(rawNext.dayRating) || 0))),
          energyLevel: Math.min(5, Math.max(0, Math.round(Number(rawNext.energyLevel) || 0))),
        };
        return {
          ...prev,
          logsByDate: { ...prev.logsByDate, [dateStr]: nextLog },
        };
      });
      const nextLog = nextDs.logsByDate[dateStr];
      if (nextLog) {
        enqueueSyncOp({
          key: `log:${dateStr}`,
          table: 'daily_logs',
          action: 'upsert',
          row: dailyLogToRow(currentUserId, nextLog),
          onConflict: 'user_id,log_date',
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const addCustomHabit = useCallback(
    (habit: Omit<CustomHabit, 'id' | 'sortOrder' | 'archived'>) => {
      if (isReadOnly) return;
      const id = makeUuid();
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        customHabits: [
          ...prev.customHabits,
          { ...habit, id, userId: currentUserId, sortOrder: prev.customHabits.length, archived: false },
        ],
      }));
      const created = nextDs.customHabits.find((h) => h.id === id);
      if (created) {
        enqueueSyncOp({
          key: `ch:${id}`,
          table: 'custom_habits',
          action: 'upsert',
          row: customHabitToRow(currentUserId, created),
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteCustomHabit = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        customHabits: prev.customHabits.filter((h) => h.id !== id),
      }));
      enqueueSyncOp({
        key: `ch:${id}`,
        table: 'custom_habits',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const addWeeklyTask = useCallback(
    (weekKey: string, text: string) => {
      if (isReadOnly || !text.trim()) return;
      const id = makeUuid();
      const nextDs = mutateMyData((prev) => {
        const count = prev.weeklyTasks.filter((t) => t.weekKey === weekKey).length;
        const created: WeeklyTask = {
          id,
          userId: currentUserId,
          weekKey,
          text: text.trim(),
          done: false,
          sortOrder: count,
        };
        return { ...prev, weeklyTasks: [...prev.weeklyTasks, created] };
      });
      const created = nextDs.weeklyTasks.find((t) => t.id === id);
      if (created) {
        enqueueSyncOp({
          key: `wt:${id}`,
          table: 'weekly_tasks',
          action: 'upsert',
          row: weeklyTaskToRow(currentUserId, created),
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const toggleWeeklyTask = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        weeklyTasks: prev.weeklyTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
      }));
      const updated = nextDs.weeklyTasks.find((t) => t.id === id);
      if (updated) {
        enqueueSyncOp({
          key: `wt:${id}`,
          table: 'weekly_tasks',
          action: 'upsert',
          row: weeklyTaskToRow(currentUserId, updated),
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteWeeklyTask = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        weeklyTasks: prev.weeklyTasks.filter((t) => t.id !== id),
      }));
      enqueueSyncOp({
        key: `wt:${id}`,
        table: 'weekly_tasks',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const upsertSkill = useCallback(
    (skill: Omit<Skill, 'id'> & { id?: string }) => {
      if (isReadOnly || !skill.name.trim()) return;
      const finalSkill: Skill = { ...skill, id: skill.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.skills.some((s) => s.id === finalSkill.id);
        return {
          ...prev,
          skills: exists
            ? prev.skills.map((s) => (s.id === finalSkill.id ? finalSkill : s))
            : [finalSkill, ...prev.skills],
        };
      });
      enqueueSyncOp({
        key: `sk:${finalSkill.id}`,
        table: 'skills',
        action: 'upsert',
        row: skillToRow(currentUserId, finalSkill),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const toggleSkill = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        skills: prev.skills.map((s) => {
          if (s.id !== id) return s;
          const nextDone = !s.completed;
          return { ...s, completed: nextDone, completedAt: nextDone ? selectedDate : null };
        }),
      }));
      const updated = nextDs.skills.find((s) => s.id === id);
      if (updated) {
        enqueueSyncOp({
          key: `sk:${id}`,
          table: 'skills',
          action: 'upsert',
          row: skillToRow(currentUserId, updated),
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData, selectedDate]
  );

  const deleteSkill = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        skills: prev.skills.filter((s) => s.id !== id),
      }));
      enqueueSyncOp({
        key: `sk:${id}`,
        table: 'skills',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const upsertBook = useCallback(
    (book: Omit<Book, 'id'> & { id?: string }) => {
      if (isReadOnly || !book.title.trim()) return;
      const finalBook: Book = { ...book, id: book.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.books.some((b) => b.id === finalBook.id);
        return {
          ...prev,
          books: exists
            ? prev.books.map((b) => (b.id === finalBook.id ? finalBook : b))
            : [finalBook, ...prev.books],
        };
      });
      enqueueSyncOp({
        key: `bk:${finalBook.id}`,
        table: 'books',
        action: 'upsert',
        row: bookToRow(currentUserId, finalBook),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const adjustBookPages = useCallback(
    (bookId: string, requestedDelta: number, dateStr: string): { actualDelta: number; newlyFinished: boolean } => {
      if (isReadOnly || requestedDelta === 0) return { actualDelta: 0, newlyFinished: false };
      let computedDelta = 0;
      let computedNewlyFinished = false;

      const nextDs = mutateMyData((prev) => {
        const target = prev.books.find((b) => b.id === bookId);
        if (!target) return prev;
        const clamped = Math.min(target.totalPages, Math.max(0, Math.round(target.currentPages + requestedDelta)));
        computedDelta = clamped - target.currentPages;
        computedNewlyFinished = target.currentPages < target.totalPages && clamped >= target.totalPages;
        if (computedDelta === 0) return prev;

        const nextBooks = prev.books.map((b) => {
          if (b.id !== bookId) return b;
          const status: Book['status'] =
            clamped >= b.totalPages ? 'finished' : clamped > 0 ? 'reading' : b.status === 'finished' ? 'reading' : b.status;
          return {
            ...b,
            currentPages: clamped,
            status,
            finishedAt: status === 'finished' ? (b.finishedAt ?? dateStr) : null,
          };
        });

        const curLog = prev.logsByDate[dateStr] ?? createBlankDayLog(dateStr);
        const updatedLog: DailyLog = {
          ...curLog,
          readingPages: Math.max(0, (curLog.readingPages || 0) + computedDelta),
        };
        return {
          ...prev,
          books: nextBooks,
          logsByDate: { ...prev.logsByDate, [dateStr]: updatedLog },
        };
      });

      if (computedDelta !== 0) {
        const updatedBook = nextDs.books.find((b) => b.id === bookId);
        const updatedLog = nextDs.logsByDate[dateStr];
        if (updatedBook) {
          enqueueSyncOp({
            key: `bk:${bookId}`,
            table: 'books',
            action: 'upsert',
            row: bookToRow(currentUserId, updatedBook),
          });
        }
        if (updatedLog) {
          enqueueSyncOp({
            key: `log:${dateStr}`,
            table: 'daily_logs',
            action: 'upsert',
            row: dailyLogToRow(currentUserId, updatedLog),
            onConflict: 'user_id,log_date',
          });
        }
      }
      return { actualDelta: computedDelta, newlyFinished: computedNewlyFinished };
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteBook = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({ ...prev, books: prev.books.filter((b) => b.id !== id) }));
      enqueueSyncOp({
        key: `bk:${id}`,
        table: 'books',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const upsertCalendarBlock = useCallback(
    (block: Omit<CalendarBlock, 'id'> & { id?: string }) => {
      if (
        isReadOnly ||
        !block.title.trim() ||
        block.startMin < 0 ||
        block.endMin <= block.startMin ||
        block.endMin > 1440
      ) {
        return;
      }
      const finalBlock: CalendarBlock = { ...block, id: block.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.calendarBlocks.some((b) => b.id === finalBlock.id);
        const list = exists
          ? prev.calendarBlocks.map((b) => (b.id === finalBlock.id ? finalBlock : b))
          : [...prev.calendarBlocks, finalBlock];
        list.sort((a, b) => a.startMin - b.startMin);
        return { ...prev, calendarBlocks: list };
      });
      enqueueSyncOp({
        key: `cb:${finalBlock.id}`,
        table: 'calendar_blocks',
        action: 'upsert',
        row: calendarBlockToRow(currentUserId, finalBlock),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteCalendarBlock = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        calendarBlocks: prev.calendarBlocks.filter((b) => b.id !== id),
      }));
      enqueueSyncOp({
        key: `cb:${id}`,
        table: 'calendar_blocks',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const upsertGoal = useCallback(
    (goal: Omit<Goal, 'id'> & { id?: string }) => {
      if (isReadOnly || !goal.title.trim()) return;
      const finalGoal: Goal = { ...goal, id: goal.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.goals.some((g) => g.id === finalGoal.id);
        return {
          ...prev,
          goals: exists
            ? prev.goals.map((g) => (g.id === finalGoal.id ? finalGoal : g))
            : [...prev.goals, finalGoal],
        };
      });
      enqueueSyncOp({
        key: `gl:${finalGoal.id}`,
        table: 'goals',
        action: 'upsert',
        row: goalToRow(currentUserId, finalGoal),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      enqueueSyncOp({
        key: `gl:${id}`,
        table: 'goals',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const upsertBucketItem = useCallback(
    (item: Omit<BucketListItem, 'id'> & { id?: string }) => {
      if (isReadOnly || !item.title.trim()) return;
      const finalItem: BucketListItem = { ...item, id: item.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.bucketListItems.some((b) => b.id === finalItem.id);
        const list = exists
          ? prev.bucketListItems.map((b) => (b.id === finalItem.id ? finalItem : b))
          : [...prev.bucketListItems, finalItem];
        list.sort((a, b) => a.position - b.position);
        return { ...prev, bucketListItems: list };
      });
      enqueueSyncOp({
        key: `bl:${finalItem.id}`,
        table: 'bucket_list_items',
        action: 'upsert',
        row: bucketItemToRow(currentUserId, finalItem),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteBucketItem = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        bucketListItems: prev.bucketListItems.filter((b) => b.id !== id),
      }));
      enqueueSyncOp({
        key: `bl:${id}`,
        table: 'bucket_list_items',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const saveSundayReset = useCallback(
    (reset: SundayReset) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        sundayResets: { ...prev.sundayResets, [reset.weekKey]: reset },
      }));
      enqueueSyncOp({
        key: `sr:${reset.weekKey}`,
        table: 'sunday_resets',
        action: 'upsert',
        row: sundayResetToRow(currentUserId, reset),
        onConflict: 'user_id,week_key',
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const saveJournalEntry = useCallback(
    (dateStr: string, patch: Partial<JournalEntry>) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => {
        const cur = prev.journalByDate[dateStr] ?? {
          entryDate: dateStr,
          mood: prev.logsByDate[dateStr]?.mood ?? '',
          needle: '',
          lesson: '',
          priority: '',
          threeGoodThings: [],
          freeText: '',
        };
        const nextEntry: JournalEntry = { ...cur, ...patch, entryDate: dateStr };
        return {
          ...prev,
          journalByDate: { ...prev.journalByDate, [dateStr]: nextEntry },
        };
      });
      const nextEntry = nextDs.journalByDate[dateStr];
      if (nextEntry) {
        enqueueSyncOp({
          key: `jr:${dateStr}`,
          table: 'journal_entries',
          action: 'upsert',
          row: journalToRow(currentUserId, nextEntry),
          onConflict: 'user_id,entry_date',
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const addMoneyEntry = useCallback(
    (entry: Omit<MoneyEntry, 'id'>) => {
      if (isReadOnly || !Number.isFinite(entry.amount) || entry.amount < 0 || entry.amount >= 10000000000) {
        return;
      }
      const created: MoneyEntry = { ...entry, id: makeUuid(), userId: currentUserId };
      mutateMyData((prev) => ({
        ...prev,
        moneyEntries: [created, ...prev.moneyEntries],
      }));
      enqueueSyncOp({
        key: `mn:${created.id}`,
        table: 'money_entries',
        action: 'upsert',
        row: moneyEntryToRow(currentUserId, created),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteMoneyEntry = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        moneyEntries: prev.moneyEntries.filter((m) => m.id !== id),
      }));
      enqueueSyncOp({
        key: `mn:${id}`,
        table: 'money_entries',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const upsertSavingsJar = useCallback(
    (jar: Omit<SavingsJar, 'id'> & { id?: string }) => {
      if (isReadOnly || !jar.name.trim() || !Number.isFinite(jar.targetAmount) || jar.targetAmount <= 0) {
        return;
      }
      const finalJar: SavingsJar = {
        ...jar,
        id: jar.id || makeUuid(),
        userId: currentUserId,
        targetAmount: Math.min(9999999999.99, jar.targetAmount),
        currentAmount: Math.min(9999999999.99, Math.max(0, Number(jar.currentAmount) || 0)),
      };
      mutateMyData((prev) => {
        const exists = prev.savingsJars.some((j) => j.id === finalJar.id);
        return {
          ...prev,
          savingsJars: exists
            ? prev.savingsJars.map((j) => (j.id === finalJar.id ? finalJar : j))
            : [...prev.savingsJars, finalJar],
        };
      });
      enqueueSyncOp({
        key: `jar:${finalJar.id}`,
        table: 'savings_jars',
        action: 'upsert',
        row: savingsJarToRow(currentUserId, finalJar),
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const deleteSavingsJar = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        savingsJars: prev.savingsJars.filter((j) => j.id !== id),
      }));
      enqueueSyncOp({
        key: `jar:${id}`,
        table: 'savings_jars',
        action: 'delete',
        match: { id, user_id: currentUserId },
      });
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const toggleNoSpendDay = useCallback(
    (dateStr: string) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => {
        const exists = prev.noSpendDays.includes(dateStr);
        return {
          ...prev,
          noSpendDays: exists
            ? prev.noSpendDays.filter((d) => d !== dateStr)
            : [...prev.noSpendDays, dateStr].sort(),
        };
      });
      const added = nextDs.noSpendDays.includes(dateStr);
      if (added) {
        enqueueSyncOp({
          key: `nospend:${dateStr}`,
          table: 'money_no_spend_days',
          action: 'upsert',
          row: { user_id: currentUserId, log_date: dateStr },
          onConflict: 'user_id,log_date',
        });
      } else {
        enqueueSyncOp({
          key: `nospend:${dateStr}`,
          table: 'money_no_spend_days',
          action: 'delete',
          match: { user_id: currentUserId, log_date: dateStr },
        });
      }
    },
    [currentUserId, enqueueSyncOp, isReadOnly, mutateMyData]
  );

  const createSquad = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) return { ok: false, error: 'Cloud sync unavailable.' };
    const { error } = await supabase.rpc('create_squad');
    if (error) return { ok: false, error: error.message };
    await refreshAll();
    showToast('Squad created. Share your 6-character code with your 2 friends.');
    return { ok: true };
  }, [refreshAll, showToast]);

  const joinSquad = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase) return { ok: false, error: 'Cloud sync unavailable.' };
      const clean = code.trim().toUpperCase();
      const { error } = await supabase.rpc('join_squad', { p_code: clean });
      if (error) return { ok: false, error: error.message };
      await refreshAll();
      showToast(`Joined squad ${clean}. All your personal data is preserved.`);
      return { ok: true };
    },
    [refreshAll, showToast]
  );

  // Safely handle ?join=SQUADCODE invite links:
  // - If already in that squad (e.g. right after invite-gated signup), clear silently.
  // - If user has no squad yet, join automatically.
  // - If user is ALREADY in a DIFFERENT squad, require explicit confirmation to prevent 1-click cross-squad exfiltration (SEC-C3).
  useEffect(() => {
    if (loadingData || disableCloudSync || !supabase) return;
    const pendingCode = peekPendingJoinCode();
    if (!pendingCode) return;
    clearPendingJoinCode();
    if (squad?.code === pendingCode) return;
    if (squad && squad.code !== pendingCode) {
      setPendingSquadSwitchCode(pendingCode);
      return;
    }
    void joinSquad(pendingCode).then((res) => {
      if (!res.ok && res.error) {
        showToast(res.error);
      }
    });
  }, [disableCloudSync, joinSquad, loadingData, showToast, squad]);

  const confirmSquadSwitch = useCallback(async () => {
    const code = pendingSquadSwitchCode;
    setPendingSquadSwitchCode(null);
    if (!code) return;
    const res = await joinSquad(code);
    if (!res.ok && res.error) {
      showToast(res.error);
    }
  }, [joinSquad, pendingSquadSwitchCode, showToast]);

  const cancelSquadSwitch = useCallback(() => {
    setPendingSquadSwitchCode(null);
  }, []);

  const leaveSquad = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) return { ok: false, error: 'Cloud sync unavailable.' };
    const { error } = await supabase.rpc('leave_squad');
    if (error) return { ok: false, error: error.message };
    setViewingUserIdState(currentUserId);
    await refreshAll();
    showToast('Left squad. All your personal data remains intact.');
    return { ok: true };
  }, [currentUserId, refreshAll, showToast]);

  const importBackupData = useCallback(
    async (rawData: NormalizedImportData): Promise<{ ok: boolean; error?: string }> => {
      if (isReadOnly) return { ok: false, error: 'Cannot import while viewing a squadmate.' };

      // Preserve any pending profile privacy-toggle write instead of dropping it (SEC-H5)
      const pendingProfileOp = outboxRef.current.get('profile');
      pendingFlushersRef.current.forEach((timer) => clearTimeout(timer));
      pendingFlushersRef.current.clear();
      outboxRef.current.clear();
      if (pendingProfileOp) {
        outboxRef.current.set('profile', pendingProfileOp);
        await executeOutboxOp(pendingProfileOp).then(() => {
          outboxRef.current.delete('profile');
        }).catch(() => {});
      }
      persistOutbox();

      const ownedDs = datasetsRef.current[currentUserId] ?? createEmptyDataset(currentUserId, initialDisplayName);
      const ownedSkillIds = new Set(ownedDs.skills.map((s) => s.id));
      const ownedHabitIds = new Set(ownedDs.customHabits.map((c) => c.id));
      const ownedBookIds = new Set(ownedDs.books.map((b) => b.id));
      const ownedWtIds = new Set(ownedDs.weeklyTasks.map((w) => w.id));
      const ownedCalIds = new Set(ownedDs.calendarBlocks.map((c) => c.id));
      const ownedGoalIds = new Set(ownedDs.goals.map((g) => g.id));
      const ownedMoneyIds = new Set(ownedDs.moneyEntries.map((m) => m.id));
      const ownedJarIds = new Set(ownedDs.savingsJars.map((j) => j.id));
      const ownedBucketByYearPos = new Map(ownedDs.bucketListItems.map((b) => [`${b.year}:${b.position}`, b.id]));

      // Always remap unrecognized foreign UUIDs deterministically per user so cross-user PK collisions never fail RLS (L-8)
      const resolveId = (kind: string, rawId: string, ownedSet: Set<string>): string => {
        if (ownedSet.has(rawId)) return rawId;
        return deterministicUuid(`import:${currentUserId}:${kind}`, rawId);
      };

      const skillRemap = new Map<string, string>();
      const skills = rawData.skills.map((s) => {
        const id = resolveId('skill', s.id, ownedSkillIds);
        skillRemap.set(s.id, id);
        return { ...s, id, userId: currentUserId };
      });
      const habitRemap = new Map<string, string>();
      const customHabits = rawData.customHabits.map((c) => {
        const id = resolveId('habit', c.id, ownedHabitIds);
        habitRemap.set(c.id, id);
        return { ...c, id, userId: currentUserId };
      });
      const books = rawData.books.map((b) => ({
        ...b,
        id: resolveId('book', b.id, ownedBookIds),
        userId: currentUserId,
      }));
      const weeklyTasks = rawData.weeklyTasks.map((w) => ({
        ...w,
        id: resolveId('weekly', w.id, ownedWtIds),
        userId: currentUserId,
      }));
      const calendarBlocks = rawData.calendarBlocks.map((c) => ({
        ...c,
        id: resolveId('cal', c.id, ownedCalIds),
        userId: currentUserId,
      }));
      const goals = rawData.goals.map((g) => ({
        ...g,
        id: resolveId('goal', g.id, ownedGoalIds),
        userId: currentUserId,
      }));
      const moneyEntries = rawData.moneyEntries.map((m) => ({
        ...m,
        id: resolveId('money', m.id, ownedMoneyIds),
        userId: currentUserId,
      }));
      const savingsJars = rawData.savingsJars.map((j) => ({
        ...j,
        id: resolveId('jar', j.id, ownedJarIds),
        userId: currentUserId,
      }));
      const bucketListItems = rawData.bucketListItems.map((b) => {
        const key = `${b.year}:${b.position}`;
        const existingId = ownedBucketByYearPos.get(key);
        const id = existingId ?? deterministicUuid(`import:${currentUserId}:bucket`, `${key}:${b.id}`);
        return { ...b, id, userId: currentUserId };
      });
      const logsByDate: Record<string, DailyLog> = {};
      for (const [d, log] of Object.entries(rawData.logsByDate)) {
        const remappedCustom: Record<string, number> = {};
        for (const [k, v] of Object.entries(log.customHabitValues || {})) {
          const nextKey = habitRemap.get(k) ?? k;
          if (!UNSAFE_OBJ_KEYS.has(nextKey) && nextKey.length <= 64) {
            remappedCustom[nextKey] = v;
          }
        }
        logsByDate[d] = {
          ...log,
          userId: currentUserId,
          extraSkillId: log.extraSkillId ? (skillRemap.get(log.extraSkillId) ?? null) : null,
          customHabitValues: remappedCustom,
        };
      }
      const data: NormalizedImportData = {
        ...rawData,
        logsByDate,
        skills,
        customHabits,
        books,
        weeklyTasks,
        calendarBlocks,
        goals,
        bucketListItems,
        moneyEntries,
        savingsJars,
      };

      mutateMyData((prev) => {
        const mergedBucketMap = new Map<string, BucketListItem>();
        prev.bucketListItems.forEach((b) => mergedBucketMap.set(`${b.year}:${b.position}`, b));
        data.bucketListItems.forEach((b) => mergedBucketMap.set(`${b.year}:${b.position}`, b));

        return {
          ...prev,
          logsByDate: { ...prev.logsByDate, ...data.logsByDate },
          skills: [...data.skills, ...prev.skills.filter((s) => !data.skills.some((ns) => ns.id === s.id))],
          books: [...data.books, ...prev.books.filter((b) => !data.books.some((nb) => nb.id === b.id))],
          customHabits: [
            ...prev.customHabits.filter((c) => !data.customHabits.some((nc) => nc.id === c.id)),
            ...data.customHabits,
          ],
          weeklyTasks: [
            ...prev.weeklyTasks.filter((w) => !data.weeklyTasks.some((nw) => nw.id === w.id)),
            ...data.weeklyTasks,
          ],
          calendarBlocks: [
            ...prev.calendarBlocks.filter((c) => !data.calendarBlocks.some((nc) => nc.id === c.id)),
            ...data.calendarBlocks,
          ],
          goals: [...prev.goals.filter((g) => !data.goals.some((ng) => ng.id === g.id)), ...data.goals],
          bucketListItems: Array.from(mergedBucketMap.values()).sort((a, b) => a.position - b.position),
          sundayResets: { ...prev.sundayResets, ...data.sundayResets },
          journalByDate: { ...prev.journalByDate, ...data.journalByDate },
          moneyEntries: [
            ...data.moneyEntries,
            ...prev.moneyEntries.filter((m) => !data.moneyEntries.some((nm) => nm.id === m.id)),
          ],
          savingsJars: [
            ...prev.savingsJars.filter((j) => !data.savingsJars.some((nj) => nj.id === j.id)),
            ...data.savingsJars,
          ],
          noSpendDays: Array.from(new Set([...prev.noSpendDays, ...data.noSpendDays])).sort(),
        };
      });

      if (supabase && !disableCloudSync) {
        setSyncStatus('Syncing...');
        try {
          await upsertChunked('skills', data.skills.map((s) => skillToRow(currentUserId, s)));
          await upsertChunked(
            'daily_logs',
            Object.values(data.logsByDate).map((l) => dailyLogToRow(currentUserId, l)),
            'user_id,log_date'
          );
          await upsertChunked('custom_habits', data.customHabits.map((c) => customHabitToRow(currentUserId, c)));
          await upsertChunked('weekly_tasks', data.weeklyTasks.map((w) => weeklyTaskToRow(currentUserId, w)));
          await upsertChunked('books', data.books.map((b) => bookToRow(currentUserId, b)));
          await upsertChunked('calendar_blocks', data.calendarBlocks.map((c) => calendarBlockToRow(currentUserId, c)));
          await upsertChunked('goals', data.goals.map((g) => goalToRow(currentUserId, g)));
          await upsertChunked(
            'bucket_list_items',
            data.bucketListItems.map((b) => bucketItemToRow(currentUserId, b)),
            'user_id,year,position'
          );
          await upsertChunked(
            'sunday_resets',
            Object.values(data.sundayResets).map((r) => sundayResetToRow(currentUserId, r)),
            'user_id,week_key'
          );
          await upsertChunked(
            'journal_entries',
            Object.values(data.journalByDate).map((j) => journalToRow(currentUserId, j)),
            'user_id,entry_date'
          );
          await upsertChunked('money_entries', data.moneyEntries.map((m) => moneyEntryToRow(currentUserId, m)));
          await upsertChunked('savings_jars', data.savingsJars.map((j) => savingsJarToRow(currentUserId, j)));
          await upsertChunked(
            'money_no_spend_days',
            data.noSpendDays.map((d) => ({ user_id: currentUserId, log_date: d })),
            'user_id,log_date'
          );
          setSyncStatus('Cloud Synced');
        } catch (err) {
          setSyncStatus('Offline Cached');
          return { ok: false, error: err instanceof Error ? err.message : 'Cloud restore failed.' };
        }
      }
      showToast('Backup restored and synced.');
      return { ok: true };
    },
    [currentUserId, disableCloudSync, executeOutboxOp, initialDisplayName, isReadOnly, mutateMyData, persistOutbox, showToast]
  );

  const myData = datasetsByUser[currentUserId] ?? createEmptyDataset(currentUserId, initialDisplayName);
  const activeData = datasetsByUser[viewingUserId] ?? myData;

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      currentUserId,
      viewingUserId,
      setViewingUserId,
      isReadOnly,
      loadingData,
      syncStatus,
      lastSyncedAt,
      syncError,
      selectedDate,
      setSelectedDate,
      myData,
      activeData,
      myProfile: myData.profile,
      activeProfile: activeData.profile,
      squad,
      squadMembers,
      datasetsByUser,
      toast,
      showToast,
      pendingSquadSwitchCode,
      confirmSquadSwitch,
      cancelSquadSwitch,
      updateProfile,
      updateDayLog,
      addCustomHabit,
      deleteCustomHabit,
      addWeeklyTask,
      toggleWeeklyTask,
      deleteWeeklyTask,
      upsertSkill,
      toggleSkill,
      deleteSkill,
      upsertBook,
      adjustBookPages,
      deleteBook,
      upsertCalendarBlock,
      deleteCalendarBlock,
      upsertGoal,
      deleteGoal,
      upsertBucketItem,
      deleteBucketItem,
      saveSundayReset,
      saveJournalEntry,
      addMoneyEntry,
      deleteMoneyEntry,
      upsertSavingsJar,
      deleteSavingsJar,
      toggleNoSpendDay,
      createSquad,
      joinSquad,
      leaveSquad,
      importBackupData,
      refreshAll,
    }),
    [
      currentUserId,
      viewingUserId,
      setViewingUserId,
      isReadOnly,
      loadingData,
      syncStatus,
      lastSyncedAt,
      syncError,
      selectedDate,
      myData,
      activeData,
      squad,
      squadMembers,
      datasetsByUser,
      toast,
      showToast,
      pendingSquadSwitchCode,
      confirmSquadSwitch,
      cancelSquadSwitch,
      updateProfile,
      updateDayLog,
      addCustomHabit,
      deleteCustomHabit,
      addWeeklyTask,
      toggleWeeklyTask,
      deleteWeeklyTask,
      upsertSkill,
      toggleSkill,
      deleteSkill,
      upsertBook,
      adjustBookPages,
      deleteBook,
      upsertCalendarBlock,
      deleteCalendarBlock,
      upsertGoal,
      deleteGoal,
      upsertBucketItem,
      deleteBucketItem,
      saveSundayReset,
      saveJournalEntry,
      addMoneyEntry,
      deleteMoneyEntry,
      upsertSavingsJar,
      deleteSavingsJar,
      toggleNoSpendDay,
      createSquad,
      joinSquad,
      leaveSquad,
      importBackupData,
      refreshAll,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
