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
import { idbRead, idbWrite } from '../lib/idbCache';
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

export interface WorkspaceContextValue {
  currentUserId: string;
  viewingUserId: string;
  setViewingUserId: (uid: string) => void;
  isReadOnly: boolean;
  loadingData: boolean;
  syncStatus: SyncStatus;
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

export function createEmptyDataset(userId: string, displayName = 'Founder'): UserDataset {
  return {
    profile: {
      userId,
      displayName,
      username: null,
      avatarUrl: null,
      theme: 'meadow',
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
  const [toast, setToast] = useState<string | null>(null);

  const pendingFlushersRef = useRef<Map<string, { timer: ReturnType<typeof setTimeout>; fn: () => Promise<void> }>>(
    new Map()
  );
  const failedSyncsRef = useRef<Map<string, () => Promise<void>>>(new Map());
  const mutationSeqRef = useRef(0);
  const cloudHydratedRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const datasetsRef = useRef(datasetsByUser);
  datasetsRef.current = datasetsByUser;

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

  // Schedule debounced Supabase writes + retry queue on failure
  const scheduleSync = useCallback(
    (key: string, fn: () => Promise<void>) => {
      if (disableCloudSync || !supabase) {
        setSyncStatus('Offline Cached');
        return;
      }
      setSyncStatus('Syncing...');
      failedSyncsRef.current.delete(key);
      const existing = pendingFlushersRef.current.get(key);
      if (existing) clearTimeout(existing.timer);
      const timer = setTimeout(async () => {
        pendingFlushersRef.current.delete(key);
        try {
          await fn();
          if (pendingFlushersRef.current.size === 0 && failedSyncsRef.current.size === 0) {
            setSyncStatus('Cloud Synced');
          }
        } catch {
          failedSyncsRef.current.set(key, fn);
          setSyncStatus('Offline Cached');
        }
      }, 600);
      pendingFlushersRef.current.set(key, { timer, fn });
    },
    [disableCloudSync]
  );

  const retryFailedSyncs = useCallback(async () => {
    if (disableCloudSync || !supabase || failedSyncsRef.current.size === 0) return;
    const entries = Array.from(failedSyncsRef.current.entries());
    setSyncStatus('Syncing...');
    for (const [key, fn] of entries) {
      try {
        await fn();
        failedSyncsRef.current.delete(key);
      } catch {
        // Keep in queue for next reconnect
      }
    }
    if (pendingFlushersRef.current.size === 0 && failedSyncsRef.current.size === 0) {
      setSyncStatus('Cloud Synced');
    } else if (failedSyncsRef.current.size > 0) {
      setSyncStatus('Offline Cached');
    }
  }, [disableCloudSync]);

  const flushPendingNow = useCallback(() => {
    pendingFlushersRef.current.forEach((entry, key) => {
      clearTimeout(entry.timer);
      pendingFlushersRef.current.delete(key);
      void entry.fn().catch(() => {
        failedSyncsRef.current.set(key, entry.fn);
      });
    });
  }, []);

  useEffect(() => {
    const onHide = () => flushPendingNow();
    const onOnline = () => void retryFailedSyncs();
    window.addEventListener('pagehide', onHide);
    window.addEventListener('online', onOnline);
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushPendingNow();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [flushPendingNow, retryFailedSyncs]);

  // Helper to update my dataset & mirror to IndexedDB
  const mutateMyData = useCallback(
    (updater: (prev: UserDataset) => UserDataset): UserDataset => {
      mutationSeqRef.current += 1;
      const current = datasetsRef.current[currentUserId] ?? createEmptyDataset(currentUserId, initialDisplayName);
      const next = updater(current);
      datasetsRef.current = { ...datasetsRef.current, [currentUserId]: next };
      setDatasetsByUser((prevMap) => ({ ...prevMap, [currentUserId]: next }));
      void idbWrite(`dataset_${currentUserId}`, next);
      return next;
    },
    [currentUserId, initialDisplayName]
  );

  // Hydrate everything from Supabase with pagination + strict error checking + race guard
  const refreshAll = useCallback(async () => {
    if (disableCloudSync || !supabase) {
      setLoadingData(false);
      return;
    }

    await retryFailedSyncs();
    const sb = supabase;
    const seqAtStart = mutationSeqRef.current;

    const fetchAllRows = async (
      table: string,
      orderCol?: string,
      ascending = true
    ): Promise<Record<string, unknown>[]> => {
      const PAGE = 1000;
      const out: Record<string, unknown>[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = sb.from(table).select('*');
        if (orderCol) q = q.order(orderCol, { ascending });
        const { data, error } = await q.range(from, from + PAGE - 1);
        if (error) throw error;
        const rows = (data ?? []) as Record<string, unknown>[];
        out.push(...rows);
        if (rows.length < PAGE) break;
      }
      return out;
    };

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
        fetchAllRows('profiles'),
        fetchAllRows('squads'),
        fetchAllRows('squad_members'),
        fetchAllRows('daily_logs'),
        fetchAllRows('custom_habits', 'sort_order', true),
        fetchAllRows('weekly_tasks', 'sort_order', true),
        fetchAllRows('skills', 'created_at', false),
        fetchAllRows('books', 'created_at', false),
        fetchAllRows('calendar_blocks', 'start_min', true),
        fetchAllRows('goals', 'quarter', true),
        fetchAllRows('bucket_list_items', 'position', true),
        fetchAllRows('sunday_resets'),
        fetchAllRows('journal_entries'),
        fetchAllRows('money_entries', 'entry_date', false),
        fetchAllRows('savings_jars', 'created_at', true),
        fetchAllRows('money_no_spend_days'),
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

      // Guard against overwriting in-flight local edits (Finding #2)
      const hasLocalEdits =
        mutationSeqRef.current !== seqAtStart ||
        pendingFlushersRef.current.size > 0 ||
        failedSyncsRef.current.size > 0;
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
        void idbWrite(`dataset_${currentUserId}`, nextMap[currentUserId]);
        setSyncStatus('Cloud Synced');
      }

      setViewingUserIdState((cur) => (nextMap[cur] ? cur : currentUserId));
    } catch {
      setSyncStatus('Offline Cached');
    } finally {
      setLoadingData(false);
    }
  }, [currentUserId, disableCloudSync, initialDisplayName, retryFailedSyncs]);

  // Initial cache read + cloud hydrate + Realtime live squad sync
  useEffect(() => {
    if (disableCloudSync) return;
    let active = true;

    idbRead<UserDataset>(`dataset_${currentUserId}`).then((cached) => {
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
    const scheduleRefresh = () => {
      if (rtTimer) clearTimeout(rtTimer);
      rtTimer = setTimeout(() => {
        if (pendingFlushersRef.current.size === 0) {
          void refreshAll();
        }
      }, 900);
    };

    const channel = sb
      .channel(`squad-live-${currentUserId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_logs' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'squad_members' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'skills' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'books' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goals' }, scheduleRefresh)
      .subscribe();

    return () => {
      active = false;
      if (rtTimer) clearTimeout(rtTimer);
      void sb.removeChannel(channel);
    };
  }, [currentUserId, disableCloudSync, refreshAll]);

  // ================= GUARDED MUTATORS =================
  const updateProfile = useCallback(
    (patch: Partial<Profile>) => {
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch, userId: currentUserId },
      }));
      const nextProfile = nextDs.profile;
      scheduleSync('profile', async () => {
        if (supabase) {
          const { error } = await supabase.from('profiles').upsert(profileToRow(nextProfile));
          if (error) throw error;
        }
      });
    },
    [currentUserId, mutateMyData, scheduleSync]
  );

  const updateDayLog = useCallback(
    (dateStr: string, patchOrFn: Partial<DailyLog> | ((prev: DailyLog) => DailyLog)) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => {
        const cur = prev.logsByDate[dateStr] ?? createBlankDayLog(dateStr);
        const nextLog =
          typeof patchOrFn === 'function'
            ? { ...patchOrFn(cur), logDate: dateStr }
            : { ...cur, ...patchOrFn, logDate: dateStr };
        return {
          ...prev,
          logsByDate: { ...prev.logsByDate, [dateStr]: nextLog },
        };
      });
      const nextLog = nextDs.logsByDate[dateStr];
      scheduleSync(`log_${dateStr}`, async () => {
        if (supabase && nextLog) {
          const { error } = await supabase
            .from('daily_logs')
            .upsert(dailyLogToRow(currentUserId, nextLog), { onConflict: 'user_id,log_date' });
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`ch_add_${id}`, async () => {
        if (supabase && created) {
          const { error } = await supabase.from('custom_habits').insert(customHabitToRow(currentUserId, created));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteCustomHabit = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        customHabits: prev.customHabits.filter((h) => h.id !== id),
      }));
      scheduleSync(`ch_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('custom_habits').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`wt_add_${id}`, async () => {
        if (supabase && created) {
          const { error } = await supabase.from('weekly_tasks').insert(weeklyTaskToRow(currentUserId, created));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const toggleWeeklyTask = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        weeklyTasks: prev.weeklyTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
      }));
      const updated = nextDs.weeklyTasks.find((t) => t.id === id);
      scheduleSync(`wt_tog_${id}`, async () => {
        if (supabase && updated) {
          const { error } = await supabase.from('weekly_tasks').update({ done: updated.done }).eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteWeeklyTask = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        weeklyTasks: prev.weeklyTasks.filter((t) => t.id !== id),
      }));
      scheduleSync(`wt_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('weekly_tasks').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`sk_${finalSkill.id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('skills').upsert(skillToRow(currentUserId, finalSkill));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const toggleSkill = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => ({
        ...prev,
        skills: prev.skills.map((s) => {
          if (s.id !== id) return s;
          const nextDone = !s.completed;
          return { ...s, completed: nextDone, completedAt: nextDone ? todayDateStr() : null };
        }),
      }));
      const updated = nextDs.skills.find((s) => s.id === id);
      scheduleSync(`sk_${id}`, async () => {
        if (supabase && updated) {
          const { error } = await supabase.from('skills').upsert(skillToRow(currentUserId, updated));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteSkill = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        skills: prev.skills.filter((s) => s.id !== id),
      }));
      scheduleSync(`sk_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('skills').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`bk_${finalBook.id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('books').upsert(bookToRow(currentUserId, finalBook));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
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
        scheduleSync(`bk_${bookId}`, async () => {
          if (supabase && updatedBook) {
            const { error } = await supabase.from('books').upsert(bookToRow(currentUserId, updatedBook));
            if (error) throw error;
          }
        });
        scheduleSync(`log_${dateStr}`, async () => {
          if (supabase && updatedLog) {
            const { error } = await supabase
              .from('daily_logs')
              .upsert(dailyLogToRow(currentUserId, updatedLog), { onConflict: 'user_id,log_date' });
            if (error) throw error;
          }
        });
      }
      return { actualDelta: computedDelta, newlyFinished: computedNewlyFinished };
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteBook = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({ ...prev, books: prev.books.filter((b) => b.id !== id) }));
      scheduleSync(`bk_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('books').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
  );

  const upsertCalendarBlock = useCallback(
    (block: Omit<CalendarBlock, 'id'> & { id?: string }) => {
      if (isReadOnly || !block.title.trim() || block.endMin <= block.startMin) return;
      const finalBlock: CalendarBlock = { ...block, id: block.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.calendarBlocks.some((b) => b.id === finalBlock.id);
        const list = exists
          ? prev.calendarBlocks.map((b) => (b.id === finalBlock.id ? finalBlock : b))
          : [...prev.calendarBlocks, finalBlock];
        list.sort((a, b) => a.startMin - b.startMin);
        return { ...prev, calendarBlocks: list };
      });
      scheduleSync(`cb_${finalBlock.id}`, async () => {
        if (supabase) {
          const { error } = await supabase
            .from('calendar_blocks')
            .upsert(calendarBlockToRow(currentUserId, finalBlock));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteCalendarBlock = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        calendarBlocks: prev.calendarBlocks.filter((b) => b.id !== id),
      }));
      scheduleSync(`cb_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('calendar_blocks').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`gl_${finalGoal.id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('goals').upsert(goalToRow(currentUserId, finalGoal));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      scheduleSync(`gl_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('goals').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`bl_${finalItem.id}`, async () => {
        if (supabase) {
          const { error } = await supabase
            .from('bucket_list_items')
            .upsert(bucketItemToRow(currentUserId, finalItem));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteBucketItem = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        bucketListItems: prev.bucketListItems.filter((b) => b.id !== id),
      }));
      scheduleSync(`bl_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('bucket_list_items').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
  );

  const saveSundayReset = useCallback(
    (reset: SundayReset) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        sundayResets: { ...prev.sundayResets, [reset.weekKey]: reset },
      }));
      scheduleSync(`sr_${reset.weekKey}`, async () => {
        if (supabase) {
          const { error } = await supabase
            .from('sunday_resets')
            .upsert(sundayResetToRow(currentUserId, reset), { onConflict: 'user_id,week_key' });
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const saveJournalEntry = useCallback(
    (dateStr: string, patch: Partial<JournalEntry>) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => {
        const cur = prev.journalByDate[dateStr] ?? {
          entryDate: dateStr,
          mood: '',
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
      scheduleSync(`jr_${dateStr}`, async () => {
        if (supabase && nextEntry) {
          const { error } = await supabase
            .from('journal_entries')
            .upsert(journalToRow(currentUserId, nextEntry), { onConflict: 'user_id,entry_date' });
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const addMoneyEntry = useCallback(
    (entry: Omit<MoneyEntry, 'id'>) => {
      if (isReadOnly || entry.amount < 0) return;
      const created: MoneyEntry = { ...entry, id: makeUuid(), userId: currentUserId };
      mutateMyData((prev) => ({
        ...prev,
        moneyEntries: [created, ...prev.moneyEntries],
      }));
      scheduleSync(`mn_${created.id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('money_entries').insert(moneyEntryToRow(currentUserId, created));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteMoneyEntry = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        moneyEntries: prev.moneyEntries.filter((m) => m.id !== id),
      }));
      scheduleSync(`mn_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('money_entries').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
  );

  const upsertSavingsJar = useCallback(
    (jar: Omit<SavingsJar, 'id'> & { id?: string }) => {
      if (isReadOnly || !jar.name.trim()) return;
      const finalJar: SavingsJar = { ...jar, id: jar.id || makeUuid(), userId: currentUserId };
      mutateMyData((prev) => {
        const exists = prev.savingsJars.some((j) => j.id === finalJar.id);
        return {
          ...prev,
          savingsJars: exists
            ? prev.savingsJars.map((j) => (j.id === finalJar.id ? finalJar : j))
            : [...prev.savingsJars, finalJar],
        };
      });
      scheduleSync(`jar_${finalJar.id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('savings_jars').upsert(savingsJarToRow(currentUserId, finalJar));
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
  );

  const deleteSavingsJar = useCallback(
    (id: string) => {
      if (isReadOnly) return;
      mutateMyData((prev) => ({
        ...prev,
        savingsJars: prev.savingsJars.filter((j) => j.id !== id),
      }));
      scheduleSync(`jar_del_${id}`, async () => {
        if (supabase) {
          const { error } = await supabase.from('savings_jars').delete().eq('id', id);
          if (error) throw error;
        }
      });
    },
    [isReadOnly, mutateMyData, scheduleSync]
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
      scheduleSync(`nospend_${dateStr}`, async () => {
        if (!supabase) return;
        if (added) {
          const { error } = await supabase
            .from('money_no_spend_days')
            .upsert({ user_id: currentUserId, log_date: dateStr }, { onConflict: 'user_id,log_date' });
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('money_no_spend_days')
            .delete()
            .eq('user_id', currentUserId)
            .eq('log_date', dateStr);
          if (error) throw error;
        }
      });
    },
    [currentUserId, isReadOnly, mutateMyData, scheduleSync]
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
      const { error } = await supabase.rpc('join_squad', { p_code: code.trim().toUpperCase() });
      if (error) return { ok: false, error: error.message };
      await refreshAll();
      showToast(`Joined squad ${code.trim().toUpperCase()}. All your personal data is preserved.`);
      return { ok: true };
    },
    [refreshAll, showToast]
  );

  // Automatically process ?join=SQUADCODE invite links once initial workspace hydration completes
  useEffect(() => {
    if (loadingData || disableCloudSync || !supabase) return;
    const pendingCode = peekPendingJoinCode();
    if (!pendingCode) return;
    clearPendingJoinCode();
    if (squad?.code === pendingCode) return;
    void joinSquad(pendingCode).then((res) => {
      if (!res.ok && res.error) {
        showToast(res.error);
      }
    });
  }, [disableCloudSync, joinSquad, loadingData, showToast, squad?.code]);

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

      // Cancel pending debounced writes so stale pre-import edits cannot overwrite imported rows
      pendingFlushersRef.current.forEach((entry) => clearTimeout(entry.timer));
      pendingFlushersRef.current.clear();

      // Re-key foreign UUIDs deterministically per user so cross-account imports never collide under RLS
      // while repeated imports of the same legacy v3 backup remain idempotent.
      const ownedDs = datasetsRef.current[currentUserId] ?? createEmptyDataset(currentUserId, initialDisplayName);
      const isSameAccount = Boolean(rawData.sourceUserId && rawData.sourceUserId === currentUserId);
      const ownedSkillIds = new Set(ownedDs.skills.map((s) => s.id));
      const ownedHabitIds = new Set(ownedDs.customHabits.map((c) => c.id));
      const ownedBookIds = new Set(ownedDs.books.map((b) => b.id));
      const ownedWtIds = new Set(ownedDs.weeklyTasks.map((w) => w.id));
      const ownedCalIds = new Set(ownedDs.calendarBlocks.map((c) => c.id));
      const ownedGoalIds = new Set(ownedDs.goals.map((g) => g.id));
      const ownedMoneyIds = new Set(ownedDs.moneyEntries.map((m) => m.id));
      const ownedJarIds = new Set(ownedDs.savingsJars.map((j) => j.id));
      const ownedBucketByYearPos = new Map(ownedDs.bucketListItems.map((b) => [`${b.year}:${b.position}`, b.id]));

      const resolveId = (kind: string, rawId: string, ownedSet: Set<string>): string => {
        if (isSameAccount || ownedSet.has(rawId)) return rawId;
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
        const id = existingId ?? (isSameAccount ? b.id : deterministicUuid(`import:${currentUserId}:bucket`, `${key}:${b.id}`));
        return { ...b, id, userId: currentUserId };
      });
      const logsByDate: Record<string, DailyLog> = {};
      for (const [d, log] of Object.entries(rawData.logsByDate)) {
        const remappedCustom: Record<string, number> = {};
        for (const [k, v] of Object.entries(log.customHabitValues || {})) {
          remappedCustom[habitRemap.get(k) ?? k] = v;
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
          const check = (res: { error: { message: string } | null }) => {
            if (res.error) throw new Error(res.error.message);
          };
          if (data.skills.length) {
            check(await supabase.from('skills').upsert(data.skills.map((s) => skillToRow(currentUserId, s))));
          }
          const logRows = Object.values(data.logsByDate).map((l) => dailyLogToRow(currentUserId, l));
          if (logRows.length) {
            check(await supabase.from('daily_logs').upsert(logRows, { onConflict: 'user_id,log_date' }));
          }
          if (data.customHabits.length) {
            check(
              await supabase
                .from('custom_habits')
                .upsert(data.customHabits.map((c) => customHabitToRow(currentUserId, c)))
            );
          }
          if (data.weeklyTasks.length) {
            check(
              await supabase
                .from('weekly_tasks')
                .upsert(data.weeklyTasks.map((w) => weeklyTaskToRow(currentUserId, w)))
            );
          }
          if (data.books.length) {
            check(await supabase.from('books').upsert(data.books.map((b) => bookToRow(currentUserId, b))));
          }
          if (data.calendarBlocks.length) {
            check(
              await supabase
                .from('calendar_blocks')
                .upsert(data.calendarBlocks.map((c) => calendarBlockToRow(currentUserId, c)))
            );
          }
          if (data.goals.length) {
            check(await supabase.from('goals').upsert(data.goals.map((g) => goalToRow(currentUserId, g))));
          }
          if (data.bucketListItems.length) {
            check(
              await supabase
                .from('bucket_list_items')
                .upsert(data.bucketListItems.map((b) => bucketItemToRow(currentUserId, b)), {
                  onConflict: 'user_id,year,position',
                })
            );
          }
          const resetRows = Object.values(data.sundayResets).map((r) => sundayResetToRow(currentUserId, r));
          if (resetRows.length) {
            check(await supabase.from('sunday_resets').upsert(resetRows, { onConflict: 'user_id,week_key' }));
          }
          const jRows = Object.values(data.journalByDate).map((j) => journalToRow(currentUserId, j));
          if (jRows.length) {
            check(await supabase.from('journal_entries').upsert(jRows, { onConflict: 'user_id,entry_date' }));
          }
          if (data.moneyEntries.length) {
            check(
              await supabase
                .from('money_entries')
                .upsert(data.moneyEntries.map((m) => moneyEntryToRow(currentUserId, m)))
            );
          }
          if (data.savingsJars.length) {
            check(
              await supabase
                .from('savings_jars')
                .upsert(data.savingsJars.map((j) => savingsJarToRow(currentUserId, j)))
            );
          }
          if (data.noSpendDays.length) {
            check(
              await supabase
                .from('money_no_spend_days')
                .upsert(
                  data.noSpendDays.map((d) => ({ user_id: currentUserId, log_date: d })),
                  { onConflict: 'user_id,log_date' }
                )
            );
          }
          setSyncStatus('Cloud Synced');
        } catch (err) {
          setSyncStatus('Offline Cached');
          return { ok: false, error: err instanceof Error ? err.message : 'Cloud restore failed.' };
        }
      }
      showToast('Backup restored and synced.');
      return { ok: true };
    },
    [currentUserId, disableCloudSync, initialDisplayName, isReadOnly, mutateMyData, showToast]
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
      selectedDate,
      myData,
      activeData,
      squad,
      squadMembers,
      datasetsByUser,
      toast,
      showToast,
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
