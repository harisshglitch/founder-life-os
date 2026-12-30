import {
  CORE_HABITS_META,
  CORRELATION_MIN_ACTIVE_DAYS,
  SLIP_REASONS,
  STRONG_DAY_MIN_MET,
  THRESHOLDS,
  createBlankDayLog,
  type CoreHabitMeta,
} from './constants';
import { getLastNDates, getMonthDates, shiftDateStr, todayDateStr } from './dates';
import type { CoreHabitId, DailyLog, SlipReasonId, UserDataset } from '../types/domain';

export interface DayEvaluation {
  metCount: number;
  totalCore: number;
  corePct: number;
  volumeScore: number;
}

export interface DeltaResult {
  pct: number;
  status: 'up' | 'down' | 'flat';
}

export interface HabitWeeklyBreakdown extends CoreHabitMeta {
  thisHits: number;
  prevHits: number;
  thisVol: number;
  prevVol: number;
  thisRaw: number;
  prevRaw: number;
  missedYesterday: boolean;
  pct: number;
  delta: DeltaResult;
}

export interface WeeklyAnalytics {
  thisVol: number;
  prevVol: number;
  wowDelta: DeltaResult;
  avgCorePct: number;
  habitList: HabitWeeklyBreakdown[];
  needsAttention: HabitWeeklyBreakdown[];
  building: HabitWeeklyBreakdown[];
  strong: HabitWeeklyBreakdown[];
  topFocus: HabitWeeklyBreakdown | null;
}

export interface MonthWeekBucket {
  label: string;
  dates: string[];
  done: number;
  missed: number;
  pct: number;
}

export interface MonthStats {
  dates: string[];
  dailyPcts: number[];
  monthAvg: number;
  weeks: MonthWeekBucket[];
}

export interface YearInReviewStats {
  year: number;
  activeDays: number;
  strongDayStreak: number;
  avgCorePct: number;
  totalWaterL: number;
  gymSessions: number;
  coldShowerDays: number;
  nutritionDays: number;
  avgSleepHours: number;
  totalPagesRead: number;
  booksFinished: number;
  totalCollegeHours: number;
  totalExtraHours: number;
  totalLanguageMin: number;
  totalMeditationMin: number;
  phoneUnderLimitDays: number;
  skillsMastered: number;
  bucketListDone: number;
  bucketListTotal: number;
  noSpendCount: number | null;
  monthlyAvgPcts: number[];
}

export function getDayLogSafe(
  logsByDate: Record<string, DailyLog> | undefined,
  dateStr: string
): DailyLog {
  const existing = logsByDate?.[dateStr];
  return existing ? { ...createBlankDayLog(dateStr), ...existing, logDate: dateStr } : createBlankDayLog(dateStr);
}

export function isCoreHabitMet(log: DailyLog, habitId: CoreHabitId): boolean {
  switch (habitId) {
    case 'water':
      return (Number(log.waterL) || 0) >= THRESHOLDS.waterL;
    case 'nutrition':
      return Boolean(log.nutritionDone);
    case 'gym':
      return Boolean(log.gymDone);
    case 'coldShower':
      return Boolean(log.coldShowerDone);
    case 'sleep':
      return (Number(log.sleepHours) || 0) >= THRESHOLDS.sleepHours;
    case 'reading':
      return (Number(log.readingPages) || 0) >= THRESHOLDS.readingPages;
    case 'college':
      return (Number(log.collegeMin) || 0) >= THRESHOLDS.collegeMin;
    case 'extra':
      return (Number(log.extraMin) || 0) >= THRESHOLDS.extraMin;
    case 'language':
      return (Number(log.languageMin) || 0) >= THRESHOLDS.languageMin;
    case 'meditation':
      return (Number(log.meditationMin) || 0) >= THRESHOLDS.meditationMin;
    case 'phone':
      return Boolean(log.phoneLogged) && (Number(log.phoneMin) || 0) <= THRESHOLDS.phoneMaxMin;
  }
}

export function scoreThresholdVolume(actual: number, min: number): number {
  const a = Number(actual) || 0;
  if (a <= 0 || min <= 0) return 0;
  if (a < min) return Math.min(0.85, (a / min) * 0.85);
  return Math.min(2.0, 1.0 + 0.45 * Math.log2(a / min));
}

export function getHabitVolumeScore(log: DailyLog, habitId: CoreHabitId): number {
  switch (habitId) {
    case 'water':
      return scoreThresholdVolume(log.waterL, THRESHOLDS.waterL);
    case 'nutrition':
      return log.nutritionDone ? 1.0 : 0;
    case 'gym':
      return log.gymDone ? 1.0 : 0;
    case 'coldShower':
      return log.coldShowerDone ? 1.0 : 0;
    case 'sleep':
      return scoreThresholdVolume(log.sleepHours, THRESHOLDS.sleepHours);
    case 'reading':
      return scoreThresholdVolume(log.readingPages, THRESHOLDS.readingPages);
    case 'college':
      return scoreThresholdVolume(log.collegeMin, THRESHOLDS.collegeMin);
    case 'extra':
      return scoreThresholdVolume(log.extraMin, THRESHOLDS.extraMin);
    case 'language':
      return scoreThresholdVolume(log.languageMin ?? 0, THRESHOLDS.languageMin);
    case 'meditation':
      return scoreThresholdVolume(log.meditationMin, THRESHOLDS.meditationMin);
    case 'phone': {
      if (!log.phoneLogged) return 0;
      const m = Number(log.phoneMin) || 0;
      if (m <= 30) return 1.15;
      if (m <= THRESHOLDS.phoneMaxMin) return 1.0;
      return Math.max(0, 1.0 - (m - THRESHOLDS.phoneMaxMin) / 60);
    }
  }
}

export function evaluateDay(log: DailyLog): DayEvaluation {
  let metCount = 0;
  let volumeScore = 0;
  for (const h of CORE_HABITS_META) {
    if (isCoreHabitMet(log, h.id)) metCount += 1;
    volumeScore += getHabitVolumeScore(log, h.id);
  }
  const corePct = Math.round((metCount / CORE_HABITS_META.length) * 100);
  return {
    metCount,
    totalCore: CORE_HABITS_META.length,
    corePct,
    volumeScore: Number(volumeScore.toFixed(2)),
  };
}

export function calcDeltaPct(current: number, previous: number): DeltaResult {
  if (previous <= 0 && current <= 0) return { pct: 0, status: 'flat' };
  if (previous <= 0 && current > 0) return { pct: 100, status: 'up' };
  const pct = Math.round(((current - previous) / previous) * 100);
  return { pct, status: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
}

export function formatMinsToHm(mins: number): string {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

function getRawHabitValue(log: DailyLog, id: CoreHabitId): number {
  switch (id) {
    case 'water':
      return Number(log.waterL) || 0;
    case 'nutrition':
      return log.nutritionDone ? 1 : 0;
    case 'gym':
      return log.gymDone ? 1 : 0;
    case 'coldShower':
      return log.coldShowerDone ? 1 : 0;
    case 'sleep':
      return Number(log.sleepHours) || 0;
    case 'reading':
      return Number(log.readingPages) || 0;
    case 'college':
      return Number(log.collegeMin) || 0;
    case 'extra':
      return Number(log.extraMin) || 0;
    case 'language':
      return Number(log.languageMin) || 0;
    case 'meditation':
      return Number(log.meditationMin) || 0;
    case 'phone':
      return log.phoneLogged ? Number(log.phoneMin) || 0 : 0;
  }
}

export function computeWeeklyAnalytics(
  logsByDate: Record<string, DailyLog>,
  selectedDate: string
): WeeklyAnalytics {
  const thisWeekDates = getLastNDates(selectedDate, 7, 0);
  const prevWeekDates = getLastNDates(selectedDate, 7, 7);
  const yesterdayLog = getDayLogSafe(logsByDate, shiftDateStr(selectedDate, -1));

  let thisVol = 0;
  let prevVol = 0;
  let thisCoreSum = 0;

  const perHabit = new Map<CoreHabitId, Omit<HabitWeeklyBreakdown, 'pct' | 'delta'>>();
  for (const h of CORE_HABITS_META) {
    perHabit.set(h.id, {
      ...h,
      thisHits: 0,
      prevHits: 0,
      thisVol: 0,
      prevVol: 0,
      thisRaw: 0,
      prevRaw: 0,
      missedYesterday: !isCoreHabitMet(yesterdayLog, h.id),
    });
  }

  for (const d of thisWeekDates) {
    const l = getDayLogSafe(logsByDate, d);
    const ev = evaluateDay(l);
    thisVol += ev.volumeScore;
    thisCoreSum += ev.corePct;
    for (const h of CORE_HABITS_META) {
      const entry = perHabit.get(h.id)!;
      if (isCoreHabitMet(l, h.id)) entry.thisHits += 1;
      entry.thisVol += getHabitVolumeScore(l, h.id);
      entry.thisRaw += getRawHabitValue(l, h.id);
    }
  }

  for (const d of prevWeekDates) {
    const l = getDayLogSafe(logsByDate, d);
    const ev = evaluateDay(l);
    prevVol += ev.volumeScore;
    for (const h of CORE_HABITS_META) {
      const entry = perHabit.get(h.id)!;
      if (isCoreHabitMet(l, h.id)) entry.prevHits += 1;
      entry.prevVol += getHabitVolumeScore(l, h.id);
      entry.prevRaw += getRawHabitValue(l, h.id);
    }
  }

  const habitList: HabitWeeklyBreakdown[] = CORE_HABITS_META.map((h) => {
    const item = perHabit.get(h.id)!;
    const pct = Math.round((item.thisHits / 7) * 100);
    const delta = calcDeltaPct(item.thisVol, item.prevVol);
    return { ...item, pct, delta };
  });

  const needsAttention = habitList.filter((h) => h.pct < 60).sort((a, b) => a.pct - b.pct);
  const building = habitList.filter((h) => h.pct >= 60 && h.pct < 80);
  const strong = habitList.filter((h) => h.pct >= 80);
  const topFocus = needsAttention[0] ?? building[0] ?? null;

  return {
    thisVol: Number(thisVol.toFixed(1)),
    prevVol: Number(prevVol.toFixed(1)),
    wowDelta: calcDeltaPct(thisVol, prevVol),
    avgCorePct: Math.round(thisCoreSum / 7),
    habitList,
    needsAttention,
    building,
    strong,
    topFocus,
  };
}

export function computeMonthStats(
  logsByDate: Record<string, DailyLog>,
  year: number,
  month0: number
): MonthStats {
  const dates = getMonthDates(year, month0);
  const dailyPcts = dates.map((d) => evaluateDay(getDayLogSafe(logsByDate, d)).corePct);
  const monthAvg = dailyPcts.length
    ? Math.round(dailyPcts.reduce((a, b) => a + b, 0) / dailyPcts.length)
    : 0;

  const weeks: MonthWeekBucket[] = [0, 1, 2, 3, 4].map((wIdx) => {
    const slice = dates.slice(wIdx * 7, wIdx * 7 + 7);
    let done = 0;
    const total = slice.length * CORE_HABITS_META.length;
    for (const d of slice) {
      const l = getDayLogSafe(logsByDate, d);
      for (const h of CORE_HABITS_META) {
        if (isCoreHabitMet(l, h.id)) done += 1;
      }
    }
    return {
      label: `Week ${wIdx + 1}`,
      dates: slice,
      done,
      missed: Math.max(0, total - done),
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  });

  return { dates, dailyPcts, monthAvg, weeks };
}

export function computeHabitStreaks(
  logsByDate: Record<string, DailyLog>,
  habitId: CoreHabitId,
  anchorDate: string,
  windowDays = 365
): { currentStreak: number; bestStreak: number } {
  const dates = getLastNDates(anchorDate, windowDays);
  const today = todayDateStr();
  let startIdx = dates.length - 1;
  // Grant a today-grace window so an active multi-day streak does not drop to 0 every morning before today is logged
  if (
    startIdx >= 1 &&
    anchorDate >= today &&
    !isCoreHabitMet(getDayLogSafe(logsByDate, dates[startIdx]), habitId)
  ) {
    startIdx -= 1;
  }

  let currentStreak = 0;
  for (let i = startIdx; i >= 0; i--) {
    if (isCoreHabitMet(getDayLogSafe(logsByDate, dates[i]), habitId)) {
      currentStreak += 1;
    } else {
      break;
    }
  }
  let bestStreak = 0;
  let run = 0;
  for (const d of dates) {
    if (isCoreHabitMet(getDayLogSafe(logsByDate, d), habitId)) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 0;
    }
  }
  return { currentStreak, bestStreak };
}

export function computeYearInReview(
  dataset: UserDataset,
  year: number,
  includeMoney: boolean
): YearInReviewStats {
  const yearPrefix = `${year}-`;
  let activeDays = 0;
  let coreSum = 0;
  let totalWaterL = 0;
  let gymSessions = 0;
  let coldShowerDays = 0;
  let nutritionDays = 0;
  let sleepSum = 0;
  let sleepCount = 0;
  let totalPagesRead = 0;
  let totalCollegeMin = 0;
  let totalExtraMin = 0;
  let totalLanguageMin = 0;
  let totalMeditationMin = 0;
  let phoneUnderLimitDays = 0;

  let strongDayStreak = 0;
  let currentStrongRun = 0;
  const monthlyAvgPcts: number[] = [];

  const today = todayDateStr();
  const currentYear = new Date().getFullYear();

  for (let m = 0; m < 12; m++) {
    const mDates = getMonthDates(year, m);
    let mCoreSum = 0;
    let mDenom = 0;
    for (const d of mDates) {
      const log = getDayLogSafe(dataset.logsByDate, d);
      const ev = evaluateDay(log);
      if (d <= today) {
        mCoreSum += ev.corePct;
        mDenom += 1;
      }
      if (ev.volumeScore > 0) {
        activeDays += 1;
        coreSum += ev.corePct;
      }
      if (ev.metCount >= STRONG_DAY_MIN_MET) {
        currentStrongRun += 1;
        if (currentStrongRun > strongDayStreak) strongDayStreak = currentStrongRun;
      } else if (d <= today) {
        currentStrongRun = 0;
      }
      totalWaterL += Number(log.waterL) || 0;
      if (log.gymDone) gymSessions += 1;
      if (log.coldShowerDone) coldShowerDays += 1;
      if (log.nutritionDone) nutritionDays += 1;
      if ((Number(log.sleepHours) || 0) > 0) {
        sleepSum += Number(log.sleepHours);
        sleepCount += 1;
      }
      totalPagesRead += Number(log.readingPages) || 0;
      totalCollegeMin += Number(log.collegeMin) || 0;
      totalExtraMin += Number(log.extraMin) || 0;
      totalLanguageMin += Number(log.languageMin) || 0;
      totalMeditationMin += Number(log.meditationMin) || 0;
      if (isCoreHabitMet(log, 'phone')) phoneUnderLimitDays += 1;
    }
    monthlyAvgPcts.push(mDenom > 0 ? Math.round(mCoreSum / mDenom) : 0);
  }

  const booksFinished = dataset.books.filter((b) => {
    if (b.status !== 'finished') return false;
    if (b.finishedAt) return b.finishedAt.startsWith(yearPrefix);
    if (b.createdAt) return b.createdAt.startsWith(yearPrefix);
    return year === currentYear;
  }).length;

  const skillsMastered = dataset.skills.filter((s) => {
    if (!s.completed) return false;
    if (s.completedAt) return s.completedAt.startsWith(yearPrefix);
    if (s.createdAt) return s.createdAt.startsWith(yearPrefix);
    return year === currentYear;
  }).length;

  const yearBucket = dataset.bucketListItems.filter((item) => item.year === year);
  const bucketListDone = yearBucket.filter((item) => item.completed).length;

  const noSpendCount = includeMoney
    ? dataset.noSpendDays.filter((d) => d.startsWith(yearPrefix)).length
    : null;

  return {
    year,
    activeDays,
    strongDayStreak,
    avgCorePct: activeDays > 0 ? Math.round(coreSum / activeDays) : 0,
    totalWaterL: Number(totalWaterL.toFixed(1)),
    gymSessions,
    coldShowerDays,
    nutritionDays,
    avgSleepHours: sleepCount > 0 ? Number((sleepSum / sleepCount).toFixed(1)) : 0,
    totalPagesRead,
    booksFinished,
    totalCollegeHours: Number((totalCollegeMin / 60).toFixed(1)),
    totalExtraHours: Number((totalExtraMin / 60).toFixed(1)),
    totalLanguageMin,
    totalMeditationMin,
    phoneUnderLimitDays,
    skillsMastered,
    bucketListDone,
    bucketListTotal: yearBucket.length,
    noSpendCount,
    monthlyAvgPcts,
  };
}

export type SquadComparisonRange = 7 | 14 | 30 | 90;

export const FOUNDER_CURVE_COLORS = ['#28b47b', '#f07c3e', '#7668f0'] as const;

export interface FounderCurvePoint {
  date: string;
  corePct: number;
  volumeScore: number;
  metCount: number;
}

export interface FounderCurveSeries {
  userId: string;
  displayName: string;
  color: string;
  points: FounderCurvePoint[];
  currentAvgCorePct: number;
  prevAvgCorePct: number;
  currentVolSum: number;
  prevVolSum: number;
  trendDelta: DeltaResult;
  trendLabel: 'Improving' | 'Declining' | 'Steady';
  todayEval: DayEvaluation;
  strongStreak: number;
  consistencyPct30d: number | null;
  bestUpgradeHabit: { label: string; deltaPct: number } | null;
  topSlipHabit: { label: string; deltaPct: number; pct: number } | null;
  skillsMastered: number;
  skillsTotal: number;
  booksFinished: number;
  booksTotal: number;
  todayHabitValues: Record<CoreHabitId, { met: boolean; display: string }>;
  weekHabitHits: Record<CoreHabitId, number>;
}

export interface SquadComparisonResult {
  dates: string[];
  days: SquadComparisonRange;
  series: FounderCurveSeries[];
}

function formatHabitTodayValue(log: DailyLog, id: CoreHabitId): string {
  switch (id) {
    case 'water':
      return log.waterL > 0 ? `${Number(log.waterL.toFixed(1))}L` : '--';
    case 'nutrition':
      return log.nutritionDone ? 'Done' : '--';
    case 'gym':
      return log.gymDone ? (log.gymSplit ? log.gymSplit : 'Done') : '--';
    case 'coldShower':
      return log.coldShowerDone ? 'Done' : '--';
    case 'sleep':
      return log.sleepHours > 0 ? `${log.sleepHours}h` : '--';
    case 'reading':
      return log.readingPages > 0 ? `${log.readingPages} pg` : '--';
    case 'college':
      return log.collegeMin > 0 ? formatMinsToHm(log.collegeMin) : '--';
    case 'extra':
      return log.extraMin > 0 ? formatMinsToHm(log.extraMin) : '--';
    case 'language':
      return (log.languageMin || 0) > 0 ? formatMinsToHm(log.languageMin || 0) : '--';
    case 'meditation':
      return log.meditationMin > 0 ? `${log.meditationMin}m` : '--';
    case 'phone':
      return log.phoneLogged ? formatMinsToHm(log.phoneMin) : '--';
  }
}

export function computeSquadComparison(
  members: Array<{ userId: string; displayName: string; dataset: UserDataset }>,
  selectedDate: string,
  days: SquadComparisonRange = 7
): SquadComparisonResult {
  const dates = getLastNDates(selectedDate, days, 0);
  const prevDates = getLastNDates(selectedDate, days, days);
  const weekDates = getLastNDates(selectedDate, 7, 0);

  const series: FounderCurveSeries[] = members.slice(0, 3).map((member, idx) => {
    const logsByDate = member.dataset.logsByDate;
    let currentCoreSum = 0;
    let currentVolSum = 0;
    const points: FounderCurvePoint[] = dates.map((date) => {
      const ev = evaluateDay(getDayLogSafe(logsByDate, date));
      currentCoreSum += ev.corePct;
      currentVolSum += ev.volumeScore;
      return {
        date,
        corePct: ev.corePct,
        volumeScore: ev.volumeScore,
        metCount: ev.metCount,
      };
    });

    let prevCoreSum = 0;
    let prevVolSum = 0;
    for (const date of prevDates) {
      const ev = evaluateDay(getDayLogSafe(logsByDate, date));
      prevCoreSum += ev.corePct;
      prevVolSum += ev.volumeScore;
    }

    const trendDelta = calcDeltaPct(currentVolSum, prevVolSum);
    const trendLabel: 'Improving' | 'Declining' | 'Steady' =
      trendDelta.status === 'up' ? 'Improving' : trendDelta.status === 'down' ? 'Declining' : 'Steady';

    // Consecutive strong days (metCount >= STRONG_DAY_MIN_MET) with today-grace so morning logins do not reset active streaks to 0
    const today = todayDateStr();
    const startOffset =
      selectedDate >= today && evaluateDay(getDayLogSafe(logsByDate, selectedDate)).metCount < STRONG_DAY_MIN_MET
        ? 1
        : 0;
    let strongStreak = 0;
    for (let offset = startOffset; offset < 365; offset++) {
      const d = shiftDateStr(selectedDate, -offset);
      if (evaluateDay(getDayLogSafe(logsByDate, d)).metCount >= STRONG_DAY_MIN_MET) {
        strongStreak += 1;
      } else {
        break;
      }
    }
    const consistencyPct30d = computeConsistencyInsights(logsByDate, selectedDate, 30).neverMissTwicePct;

    const weekly = computeWeeklyAnalytics(logsByDate, selectedDate);
    const improvingHabits = weekly.habitList
      .filter((h) => h.delta.status === 'up' && h.thisHits > 0)
      .sort((a, b) => b.delta.pct - a.delta.pct);
    const bestUpgradeHabit = improvingHabits[0]
      ? { label: improvingHabits[0].short, deltaPct: improvingHabits[0].delta.pct }
      : null;

    const decliningHabits = weekly.habitList
      .filter((h) => h.delta.status === 'down')
      .sort((a, b) => a.delta.pct - b.delta.pct);
    const fallbackWeak = weekly.needsAttention[0];
    const topSlipHabit = decliningHabits[0]
      ? { label: decliningHabits[0].short, deltaPct: decliningHabits[0].delta.pct, pct: decliningHabits[0].pct }
      : fallbackWeak
        ? { label: fallbackWeak.short, deltaPct: fallbackWeak.delta.pct, pct: fallbackWeak.pct }
        : null;

    const todayLog = getDayLogSafe(logsByDate, selectedDate);
    const todayEval = evaluateDay(todayLog);

    const todayHabitValues = {} as Record<CoreHabitId, { met: boolean; display: string }>;
    const weekHabitHits = {} as Record<CoreHabitId, number>;
    for (const h of CORE_HABITS_META) {
      todayHabitValues[h.id] = {
        met: isCoreHabitMet(todayLog, h.id),
        display: formatHabitTodayValue(todayLog, h.id),
      };
      let hits = 0;
      for (const wd of weekDates) {
        if (isCoreHabitMet(getDayLogSafe(logsByDate, wd), h.id)) hits += 1;
      }
      weekHabitHits[h.id] = hits;
    }

    return {
      userId: member.userId,
      displayName: member.displayName,
      color: FOUNDER_CURVE_COLORS[idx % FOUNDER_CURVE_COLORS.length],
      points,
      currentAvgCorePct: Math.round(currentCoreSum / dates.length),
      prevAvgCorePct: Math.round(prevCoreSum / prevDates.length),
      currentVolSum: Number(currentVolSum.toFixed(1)),
      prevVolSum: Number(prevVolSum.toFixed(1)),
      trendDelta,
      trendLabel,
      todayEval,
      strongStreak,
      consistencyPct30d,
      bestUpgradeHabit,
      topSlipHabit,
      skillsMastered: member.dataset.skills.filter((s) => s.completed).length,
      skillsTotal: member.dataset.skills.length,
      booksFinished: member.dataset.books.filter((b) => b.status === 'finished').length,
      booksTotal: member.dataset.books.length,
      todayHabitValues,
      weekHabitHits,
    };
  });

  return { dates, days, series };
}

export interface KeystonePattern {
  habitId: CoreHabitId;
  label: string;
  short: string;
  color: string;
  avgOthersWhenMet: number;
  avgOthersWhenMissed: number;
  lift: number;
  metDays: number;
  missedDays: number;
}

export interface ConsistencyInsights {
  neverMissTwicePct: number | null;
  doubleMissCount: number;
  evaluatedDays: number;
  worstRepeatMissHabit: { id: CoreHabitId; label: string; short: string; doubleMisses: number } | null;
  atRiskToday: CoreHabitId[];
  hasPriorHistory: boolean;
  topSlipReasons: Array<{ id: Exclude<SlipReasonId, ''>; label: string; count: number }>;
  activeDays90: number;
  correlationMinDays: number;
  correlationsUnlocked: boolean;
  keystonePatterns: KeystonePattern[];
  sleepExtraPattern: {
    goodSleepAvgMin: number;
    shortSleepAvgMin: number;
    diffPct: number;
  } | null;
}

/**
 * Deterministic Anti-Inconsistency & Bottleneck Engine:
 * - Never-Miss-Twice Rate: % of consecutive habit-day pairs without 2 misses in a row (starting from the user's first active day in the window, excluding unfinished today).
 * - Today's At-Risk Habits: habits missed yesterday and still unmet today (hidden on brand-new accounts with 0 prior logged days).
 * - Top Slip Reasons: ranked 1-tap root-cause tags over the last `windowDays` days.
 * - Cross-Habit Keystone & Sleep->Output Patterns: strictly gated behind >= 14 active logged days in the last 90 days; subtracts each habit from its own day score to eliminate self-correlation.
 */
export function computeConsistencyInsights(
  logsByDate: Record<string, DailyLog>,
  selectedDate: string,
  windowDays = 30
): ConsistencyInsights {
  const today = todayDateStr();
  const yesterdayStr = shiftDateStr(selectedDate, -1);

  // Check whether any active history exists strictly before selectedDate so brand-new Day-1 users stay uncluttered
  const hasPriorHistory = Object.entries(logsByDate).some(
    ([dStr, log]) => dStr < selectedDate && evaluateDay(getDayLogSafe({ [dStr]: log }, dStr)).volumeScore > 0
  );

  const todayLog = getDayLogSafe(logsByDate, selectedDate);
  const yesterdayLog = getDayLogSafe(logsByDate, yesterdayStr);
  const atRiskToday: CoreHabitId[] = hasPriorHistory
    ? CORE_HABITS_META.filter(
        (h) => !isCoreHabitMet(yesterdayLog, h.id) && !isCoreHabitMet(todayLog, h.id)
      ).map((h) => h.id)
    : [];

  // Never-Miss-Twice calculation over elapsed days (ends yesterday when viewing today so mornings don't tank consistency)
  const evalEnd = selectedDate >= today ? shiftDateStr(selectedDate, -1) : selectedDate;
  const windowDates = getLastNDates(evalEnd, windowDays, 0);
  const windowLogs = windowDates.map((d) => getDayLogSafe(logsByDate, d));
  const firstActiveIdx = windowLogs.findIndex((l) => evaluateDay(l).volumeScore > 0);

  let neverMissTwicePct: number | null = null;
  let doubleMissCount = 0;
  let evaluatedDays = 0;
  let worstRepeatMissHabit: ConsistencyInsights['worstRepeatMissHabit'] = null;

  if (firstActiveIdx !== -1 && windowLogs.length - firstActiveIdx >= 2) {
    const activeSlice = windowLogs.slice(firstActiveIdx);
    evaluatedDays = activeSlice.length;
    const totalPairs = (activeSlice.length - 1) * CORE_HABITS_META.length;
    let worstCount = 0;

    for (const h of CORE_HABITS_META) {
      let habitDoubleMisses = 0;
      for (let i = 1; i < activeSlice.length; i++) {
        if (!isCoreHabitMet(activeSlice[i - 1], h.id) && !isCoreHabitMet(activeSlice[i], h.id)) {
          habitDoubleMisses += 1;
        }
      }
      doubleMissCount += habitDoubleMisses;
      if (habitDoubleMisses > worstCount) {
        worstCount = habitDoubleMisses;
        worstRepeatMissHabit = {
          id: h.id,
          label: h.label,
          short: h.short,
          doubleMisses: habitDoubleMisses,
        };
      }
    }

    neverMissTwicePct =
      totalPairs > 0 ? Math.round(((totalPairs - doubleMissCount) / totalPairs) * 100) : null;
  }

  // Ranked 1-tap slip reasons over the last `windowDays` days ending selectedDate
  const reasonDates = getLastNDates(selectedDate, windowDays, 0);
  const reasonCounts = new Map<Exclude<SlipReasonId, ''>, number>();
  for (const d of reasonDates) {
    const r = getDayLogSafe(logsByDate, d).slipReason;
    if (r) {
      reasonCounts.set(r, (reasonCounts.get(r) ?? 0) + 1);
    }
  }
  const topSlipReasons = SLIP_REASONS.map((meta) => ({
    id: meta.id,
    label: meta.label,
    count: reasonCounts.get(meta.id) ?? 0,
  }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  // Cross-habit correlations over last 90 elapsed days, strictly unlocked once >= 14 active days exist
  const corrDates = getLastNDates(selectedDate, 90, 0).filter((d) => d <= today);
  const activeLogs90 = corrDates
    .map((d) => getDayLogSafe(logsByDate, d))
    .filter((l) => evaluateDay(l).volumeScore > 0);
  const activeDays90 = activeLogs90.length;
  const correlationsUnlocked = activeDays90 >= CORRELATION_MIN_ACTIVE_DAYS;

  const keystonePatterns: KeystonePattern[] = [];
  let sleepExtraPattern: ConsistencyInsights['sleepExtraPattern'] = null;

  if (correlationsUnlocked) {
    const precomputed = activeLogs90.map((log) => ({
      log,
      metCount: evaluateDay(log).metCount,
    }));

    for (const h of CORE_HABITS_META) {
      let metSum = 0;
      let metDays = 0;
      let missSum = 0;
      let missedDays = 0;
      for (const item of precomputed) {
        const met = isCoreHabitMet(item.log, h.id);
        // Subtract this habit itself so lift reflects genuine cross-habit correlation (out of the other 10 habits)
        const otherMet = item.metCount - (met ? 1 : 0);
        if (met) {
          metSum += otherMet;
          metDays += 1;
        } else {
          missSum += otherMet;
          missedDays += 1;
        }
      }
      if (metDays >= 3 && missedDays >= 3) {
        const avgOthersWhenMet = Number((metSum / metDays).toFixed(1));
        const avgOthersWhenMissed = Number((missSum / missedDays).toFixed(1));
        const lift = Number((avgOthersWhenMet - avgOthersWhenMissed).toFixed(1));
        if (lift >= 0.5) {
          keystonePatterns.push({
            habitId: h.id,
            label: h.label,
            short: h.short,
            color: h.color,
            avgOthersWhenMet,
            avgOthersWhenMissed,
            lift,
            metDays,
            missedDays,
          });
        }
      }
    }
    keystonePatterns.sort((a, b) => b.lift - a.lift);
    keystonePatterns.splice(3);

    // Explicit Sleep -> Extra Learning pattern when both >=6h and logged <6h have >= 3 days
    const goodSleepLogs = activeLogs90.filter((l) => (Number(l.sleepHours) || 0) >= THRESHOLDS.sleepHours);
    const shortSleepLogs = activeLogs90.filter(
      (l) => (Number(l.sleepHours) || 0) > 0 && (Number(l.sleepHours) || 0) < THRESHOLDS.sleepHours
    );
    if (goodSleepLogs.length >= 3 && shortSleepLogs.length >= 3) {
      const goodAvg = Math.round(
        goodSleepLogs.reduce((s, l) => s + (Number(l.extraMin) || 0), 0) / goodSleepLogs.length
      );
      const shortAvg = Math.round(
        shortSleepLogs.reduce((s, l) => s + (Number(l.extraMin) || 0), 0) / shortSleepLogs.length
      );
      if (goodAvg > 0 || shortAvg > 0) {
        const diffPct =
          goodAvg > 0 ? Math.round(((shortAvg - goodAvg) / goodAvg) * 100) : 0;
        sleepExtraPattern = {
          goodSleepAvgMin: goodAvg,
          shortSleepAvgMin: shortAvg,
          diffPct,
        };
      }
    }
  }

  return {
    neverMissTwicePct,
    doubleMissCount,
    evaluatedDays,
    worstRepeatMissHabit,
    atRiskToday,
    hasPriorHistory,
    topSlipReasons,
    activeDays90,
    correlationMinDays: CORRELATION_MIN_ACTIVE_DAYS,
    correlationsUnlocked,
    keystonePatterns,
    sleepExtraPattern,
  };
}
