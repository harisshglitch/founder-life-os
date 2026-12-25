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
import { makeUuid, type NormalizedImportData } from '../lib/backup';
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
  adjustBookPages: (bookId: string, nextPages: number, readingDelta: number, dateStr: string) => void;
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

  // Schedule debounced Supabase writes + flush on page hide
  const scheduleSync = useCallback(
    (key: string, fn: () => Promise<void>) => {
      if (disableCloudSync || !supabase) {
        setSyncStatus('Offline Cached');
        return;
      }
      setSyncStatus('Syncing...');
      const existing = pendingFlushersRef.current.get(key);
      if (existing) clearTimeout(existing.timer);
      const timer = setTimeout(async () => {
        pendingFlushersRef.current.delete(key);
        try {
          await fn();
          if (pendingFlushersRef.current.size === 0) {
            setSyncStatus('Cloud Synced');
          }
        } catch {
          setSyncStatus('Offline Cached');
        }
      }, 600);
      pendingFlushersRef.current.set(key, { timer, fn });
    },
    [disableCloudSync]
  );

  const flushPendingNow = useCallback(() => {
    pendingFlushersRef.current.forEach((entry, key) => {
      clearTimeout(entry.timer);
      pendingFlushersRef.current.delete(key);
      void entry.fn();
    });
  }, []);

  useEffect(() => {
    const onHide = () => flushPendingNow();
    window.addEventListener('pagehide', onHide);
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushPendingNow();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [flushPendingNow]);

  // Helper to update my dataset & mirror to IndexedDB
  const mutateMyData = useCallback(
    (updater: (prev: UserDataset) => UserDataset): UserDataset => {
      const current = datasetsRef.current[currentUserId] ?? createEmptyDataset(currentUserId, initialDisplayName);
      const next = updater(current);
      datasetsRef.current = { ...datasetsRef.current, [currentUserId]: next };
      setDatasetsByUser((prevMap) => ({ ...prevMap, [currentUserId]: next }));
      void idbWrite(`dataset_${currentUserId}`, next);
      return next;
    },
    [currentUserId, initialDisplayName]
  );

  // Hydrate everything from Supabase (RLS automatically returns self + squadmates' permitted rows)
  const refreshAll = useCallback(async () => {
    if (disableCloudSync || !supabase) {
      setLoadingData(false);
      return;
    }

    try {
      const [
        profilesRes,
        squadsRes,
        membersRes,
        logsRes,
        customRes,
        weeklyRes,
        skillsRes,
        booksRes,
        calRes,
        goalsRes,
        bucketRes,
        resetRes,
        journalRes,
        moneyRes,
        jarsRes,
        noSpendRes,
      ] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('squads').select('*'),
        supabase.from('squad_members').select('*'),
        supabase.from('daily_logs').select('*'),
        supabase.from('custom_habits').select('*').order('sort_order', { ascending: true }),
        supabase.from('weekly_tasks').select('*').order('sort_order', { ascending: true }),
        supabase.from('skills').select('*').order('created_at', { ascending: false }),
        supabase.from('books').select('*').order('created_at', { ascending: false }),
        supabase.from('calendar_blocks').select('*').order('start_min', { ascending: true }),
        supabase.from('goals').select('*').order('quarter', { ascending: true }),
        supabase.from('bucket_list_items').select('*').order('position', { ascending: true }),
        supabase.from('sunday_resets').select('*'),
        supabase.from('journal_entries').select('*'),
        supabase.from('money_entries').select('*').order('entry_date', { ascending: false }),
        supabase.from('savings_jars').select('*').order('created_at', { ascending: true }),
        supabase.from('money_no_spend_days').select('*'),
      ]);

      const nextMap: Record<string, UserDataset> = {};
      const ensure = (uid: string): UserDataset => {
        if (!nextMap[uid]) nextMap[uid] = createEmptyDataset(uid, initialDisplayName);
        return nextMap[uid];
      };
      ensure(currentUserId);

      for (const row of profilesRes.data ?? []) {
        const p = rowToProfile(row);
        ensure(p.userId).profile = p;
      }
      for (const row of logsRes.data ?? []) {
        const log = rowToDailyLog(row);
        if (log.userId) ensure(log.userId).logsByDate[log.logDate] = log;
      }
      for (const row of customRes.data ?? []) {
        const item = rowToCustomHabit(row);
        if (item.userId) ensure(item.userId).customHabits.push(item);
      }
      for (const row of weeklyRes.data ?? []) {
        const item = rowToWeeklyTask(row);
        if (item.userId) ensure(item.userId).weeklyTasks.push(item);
      }
      for (const row of skillsRes.data ?? []) {
        const item = rowToSkill(row);
        if (item.userId) ensure(item.userId).skills.push(item);
      }
      for (const row of booksRes.data ?? []) {
        const item = rowToBook(row);
        if (item.userId) ensure(item.userId).books.push(item);
      }
      for (const row of calRes.data ?? []) {
        const item = rowToCalendarBlock(row);
        if (item.userId) ensure(item.userId).calendarBlocks.push(item);
      }
      for (const row of goalsRes.data ?? []) {
        const item = rowToGoal(row);
        if (item.userId) ensure(item.userId).goals.push(item);
      }
      for (const row of bucketRes.data ?? []) {
        const item = rowToBucketItem(row);
        if (item.userId) ensure(item.userId).bucketListItems.push(item);
      }
      for (const row of resetRes.data ?? []) {
        const item = rowToSundayReset(row);
        if (item.userId) ensure(item.userId).sundayResets[item.weekKey] = item;
      }
      for (const row of journalRes.data ?? []) {
        const item = rowToJournal(row);
        if (item.userId) ensure(item.userId).journalByDate[item.entryDate] = item;
      }
      for (const row of moneyRes.data ?? []) {
        const item = rowToMoneyEntry(row);
        if (item.userId) ensure(item.userId).moneyEntries.push(item);
      }
      for (const row of jarsRes.data ?? []) {
        const item = rowToSavingsJar(row);
        if (item.userId) ensure(item.userId).savingsJars.push(item);
      }
      for (const row of noSpendRes.data ?? []) {
        const uid = String(row.user_id);
        const dt = String(row.log_date);
        ensure(uid).noSpendDays.push(dt);
      }

      // Ensure my own profile exists in DB if auth trigger missed anything
      if (!(profilesRes.data ?? []).some((r) => String(r.user_id) === currentUserId)) {
        await supabase.from('profiles').upsert(profileToRow(nextMap[currentUserId].profile));
      }

      const activeSquad = squadsRes.data && squadsRes.data.length > 0 ? rowToSquad(squadsRes.data[0]) : null;
      const members = (membersRes.data ?? []).map(rowToSquadMember);

      setSquad(activeSquad);
      setSquadMembers(members);
      setDatasetsByUser(nextMap);
      void idbWrite(`dataset_${currentUserId}`, nextMap[currentUserId]);
      setSyncStatus('Cloud Synced');

      // Reset read-only view if viewing someone no longer in our squad
      setViewingUserIdState((cur) => (nextMap[cur] ? cur : currentUserId));
    } catch {
      setSyncStatus('Offline Cached');
    } finally {
      setLoadingData(false);
    }
  }, [currentUserId, disableCloudSync, initialDisplayName]);

  // Initial cache read + cloud hydrate + Realtime live squad sync
  useEffect(() => {
    if (disableCloudSync) return;
    let active = true;

    idbRead<UserDataset>(`dataset_${currentUserId}`).then((cached) => {
      if (active && cached && cached.profile?.userId === currentUserId) {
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
    (bookId: string, nextPages: number, readingDelta: number, dateStr: string) => {
      if (isReadOnly) return;
      const nextDs = mutateMyData((prev) => {
        const nextBooks = prev.books.map((b) => {
          if (b.id !== bookId) return b;
          const clamped = Math.min(b.totalPages, Math.max(0, Math.round(nextPages)));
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
          readingPages: Math.max(0, (curLog.readingPages || 0) + readingDelta),
        };
        return {
          ...prev,
          books: nextBooks,
          logsByDate: { ...prev.logsByDate, [dateStr]: updatedLog },
        };
      });

      const updatedBook = nextDs.books.find((b) => b.id === bookId);
      const updatedLog = nextDs.logsByDate[dateStr];
      scheduleSync(`bk_${bookId}`, async () => {
        if (supabase && updatedBook) {
          const { error } = await supabase.from('books').upsert(bookToRow(currentUserId, updatedBook));
          if (error) throw error;
        }
      });
      if (readingDelta !== 0) {
        scheduleSync(`log_${dateStr}`, async () => {
          if (supabase && updatedLog) {
            const { error } = await supabase
              .from('daily_logs')
              .upsert(dailyLogToRow(currentUserId, updatedLog), { onConflict: 'user_id,log_date' });
            if (error) throw error;
          }
        });
      }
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
    async (data: NormalizedImportData): Promise<{ ok: boolean; error?: string }> => {
      mutateMyData((prev) => ({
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
        bucketListItems: [
          ...prev.bucketListItems.filter((b) => !data.bucketListItems.some((nb) => nb.id === b.id)),
          ...data.bucketListItems,
        ],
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
      }));

      if (supabase && !disableCloudSync) {
        setSyncStatus('Syncing...');
        try {
          if (data.skills.length) {
            await supabase.from('skills').upsert(data.skills.map((s) => skillToRow(currentUserId, s)));
          }
          const logRows = Object.values(data.logsByDate).map((l) => dailyLogToRow(currentUserId, l));
          if (logRows.length) {
            await supabase.from('daily_logs').upsert(logRows, { onConflict: 'user_id,log_date' });
          }
          if (data.customHabits.length) {
            await supabase
              .from('custom_habits')
              .upsert(data.customHabits.map((c) => customHabitToRow(currentUserId, c)));
          }
          if (data.weeklyTasks.length) {
            await supabase
              .from('weekly_tasks')
              .upsert(data.weeklyTasks.map((w) => weeklyTaskToRow(currentUserId, w)));
          }
          if (data.books.length) {
            await supabase.from('books').upsert(data.books.map((b) => bookToRow(currentUserId, b)));
          }
          if (data.calendarBlocks.length) {
            await supabase
              .from('calendar_blocks')
              .upsert(data.calendarBlocks.map((c) => calendarBlockToRow(currentUserId, c)));
          }
          if (data.goals.length) {
            await supabase.from('goals').upsert(data.goals.map((g) => goalToRow(currentUserId, g)));
          }
          if (data.bucketListItems.length) {
            await supabase
              .from('bucket_list_items')
              .upsert(data.bucketListItems.map((b) => bucketItemToRow(currentUserId, b)), {
                onConflict: 'user_id,year,position',
              });
          }
          const resetRows = Object.values(data.sundayResets).map((r) => sundayResetToRow(currentUserId, r));
          if (resetRows.length) {
            await supabase.from('sunday_resets').upsert(resetRows, { onConflict: 'user_id,week_key' });
          }
          const jRows = Object.values(data.journalByDate).map((j) => journalToRow(currentUserId, j));
          if (jRows.length) {
            await supabase.from('journal_entries').upsert(jRows, { onConflict: 'user_id,entry_date' });
          }
          if (data.moneyEntries.length) {
            await supabase
              .from('money_entries')
              .upsert(data.moneyEntries.map((m) => moneyEntryToRow(currentUserId, m)));
          }
          if (data.savingsJars.length) {
            await supabase
              .from('savings_jars')
              .upsert(data.savingsJars.map((j) => savingsJarToRow(currentUserId, j)));
          }
          if (data.noSpendDays.length) {
            await supabase
              .from('money_no_spend_days')
              .upsert(
                data.noSpendDays.map((d) => ({ user_id: currentUserId, log_date: d })),
                { onConflict: 'user_id,log_date' }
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
    [currentUserId, disableCloudSync, mutateMyData, showToast]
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
