import { useMemo, useState } from 'react';
import {
  BookMarked,
  Brain,
  Check,
  Cpu,
  Droplets,
  Dumbbell,
  Eye,
  Flame,
  GraduationCap,
  Languages,
  Link2,
  Minus,
  Moon,
  Smartphone,
  Snowflake,
  TrendingDown,
  TrendingUp,
  Trophy,
  User,
  UserPlus,
  Users,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { copyTextReliably } from '../../lib/audio';
import { CORE_HABITS_META, HABIT_COLORS, STRONG_DAY_MIN_MET, THRESHOLDS, type CoreHabitMeta } from '../../lib/constants';
import {
  formatHumanDate,
  formatShortDay,
  getLastNDates,
  getWeekDatesMonSun,
  parseDateStr,
  shiftDateStr,
  todayDateStr,
} from '../../lib/dates';
import { buildSquadInviteUrl } from '../../lib/inviteLinks';
import {
  FOUNDER_CURVE_COLORS,
  calcDeltaPct,
  computeHabitStreaks,
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  getHabitVolumeScore,
  isCoreHabitMet,
  type DeltaResult,
  type MonthStats,
} from '../../lib/scoring';
import type { CoreHabitId, DailyLog, UserDataset } from '../../types/domain';

type TrendWindow = 7 | 14 | 30;
type TrackingScope = 'self' | 'squad';

interface PerHabitTrackingSubTabProps {
  monthStats: MonthStats;
}

const HABIT_ICONS: Record<CoreHabitId, LucideIcon> = {
  water: Droplets,
  gym: Dumbbell,
  coldShower: Snowflake,
  nutrition: Utensils,
  sleep: Moon,
  college: GraduationCap,
  extra: Cpu,
  language: Languages,
  reading: BookMarked,
  meditation: Brain,
  phone: Smartphone,
};

const GRID_WEEKS = 18;
const SHORT_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getRawMetricValue(log: DailyLog, id: CoreHabitId): number {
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

function formatWindowSum(id: CoreHabitId, rawSum: number, days: number): string {
  switch (id) {
    case 'water':
      return `${Number(rawSum.toFixed(1))} L`;
    case 'sleep':
      return `${Number(rawSum.toFixed(1))} h`;
    case 'reading':
      return `${Math.round(rawSum)} pg`;
    case 'college':
    case 'extra':
    case 'language':
      return formatMinsToHm(rawSum);
    case 'meditation':
      return `${Math.round(rawSum)}m`;
    case 'phone':
      return formatMinsToHm(rawSum);
    case 'gym':
    case 'coldShower':
    case 'nutrition':
      return `${Math.round(rawSum)}/${days}d`;
  }
}

function formatSingleDayHabit(log: DailyLog, id: CoreHabitId): string {
  const met = isCoreHabitMet(log, id);
  switch (id) {
    case 'water':
      return `${log.waterL} L (${met ? 'Goal met' : 'Below 3L'})`;
    case 'sleep':
      return `${log.sleepHours} h (${met ? 'Goal met' : 'Below 6h'})`;
    case 'reading':
      return `${log.readingPages} pg (${met ? 'Goal met' : 'Below 10 pg'})`;
    case 'college':
      return `${formatMinsToHm(log.collegeMin)} (${met ? 'Goal met' : 'Below 1h'})`;
    case 'extra':
      return `${formatMinsToHm(log.extraMin)} (${met ? 'Goal met' : 'Below 3h'})`;
    case 'language':
      return `${formatMinsToHm(log.languageMin || 0)} (${met ? 'Goal met' : 'Below 15m'})`;
    case 'meditation':
      return `${log.meditationMin}m (${met ? 'Goal met' : 'Below 10m'})`;
    case 'gym':
      return log.gymDone ? 'Done' : 'Not done';
    case 'coldShower':
      return log.coldShowerDone ? 'Done' : 'Not done';
    case 'nutrition':
      return log.nutritionDone ? 'Done' : 'Not done';
    case 'phone':
      if (!log.phoneLogged) return 'Not logged';
      return log.phoneMin > THRESHOLDS.phoneMaxMin
        ? `${formatMinsToHm(log.phoneMin)} (Over 1h)`
        : `${formatMinsToHm(log.phoneMin)} (Under 1h)`;
  }
}

function getGoalThresholdValue(id: CoreHabitId): number | null {
  switch (id) {
    case 'water':
      return THRESHOLDS.waterL;
    case 'sleep':
      return THRESHOLDS.sleepHours;
    case 'reading':
      return THRESHOLDS.readingPages;
    case 'college':
      return THRESHOLDS.collegeMin;
    case 'extra':
      return THRESHOLDS.extraMin;
    case 'language':
      return THRESHOLDS.languageMin;
    case 'meditation':
      return THRESHOLDS.meditationMin;
    default:
      return null;
  }
}

function formatGoalShort(id: CoreHabitId): string {
  switch (id) {
    case 'water':
      return '3L';
    case 'sleep':
      return '6h';
    case 'reading':
      return '10p';
    case 'college':
      return '1h';
    case 'extra':
      return '3h';
    case 'language':
      return '15m';
    case 'meditation':
      return '10m';
    case 'phone':
      return '≤1h';
    default:
      return '70%';
  }
}

/** Monotone-clamped smooth cubic spline so curves never overshoot below 0 or above top axis */
function buildClampedCurve(
  points: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  const clamp = (y: number) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clamp(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clamp(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function TrendBadge({
  delta,
  compact = false,
  suffix = '',
}: {
  delta: DeltaResult;
  compact?: boolean;
  suffix?: string;
}) {
  const pad = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]';
  if (delta.status === 'up') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-bold tabular-nums shrink-0 ${pad}`}
        style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
      >
        <TrendingUp className="w-3 h-3" />
        Improving{suffix ? ` ${suffix}` : ''} {delta.pct > 0 ? `+${delta.pct}%` : ''}
      </span>
    );
  }
  if (delta.status === 'down') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-bold tabular-nums shrink-0 ${pad}`}
        style={{ background: 'color-mix(in srgb, var(--danger) 15%, transparent)', color: 'var(--danger)' }}
      >
        <TrendingDown className="w-3 h-3" />
        Decreasing{suffix ? ` ${suffix}` : ''} {delta.pct}%
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold tabular-nums shrink-0 ${pad}`}
      style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
    >
      <Minus className="w-3 h-3" />
      Steady{suffix ? ` ${suffix}` : ''} 0%
    </span>
  );
}

interface ActiveFounderEntry {
  userId: string;
  displayName: string;
  isMe: boolean;
  color: string;
  dataset: UserDataset;
}

/**
 * Upgraded A-to-Z Tracking Record:
 * - Instant Self vs Squad (N/3) toggle right inside Tracking
 * - Top Overall Trend Curve with Today's Improving / Decreasing Pulse (who improved today & who decreased today with %)
 * - Full-width labeled SVG curves (Y-axis + X-axis + hover crosshair) — overlaying all squad founders in Squad mode
 * - Balanced, weekday-labeled (Mon..Sun + SEP..DEC) 18-week box panels with live hovered-date readout on every habit
 */
export function PerHabitTrackingSubTab({ monthStats }: PerHabitTrackingSubTabProps) {
  const {
    currentUserId,
    activeProfile,
    activeData,
    squad,
    squadMembers,
    datasetsByUser,
    selectedDate,
    setSelectedDate,
    setViewingUserId,
    showToast,
  } = useWorkspace();

  const [scope, setScope] = useState<TrackingScope>('self');
  const [windowDays, setWindowDays] = useState<TrendWindow>(14);
  const [overallHoverIdx, setOverallHoverIdx] = useState<number | null>(null);
  const [boxHoverByHabit, setBoxHoverByHabit] = useState<Partial<Record<CoreHabitId, string>>>({});
  const [deepDive, setDeepDive] = useState<CoreHabitMeta | null>(null);
  const [copiedSeatInvite, setCopiedSeatInvite] = useState(false);

  // Build ordered 1..3 squad list (current viewed / logged-in user first, then up to 2 squadmates)
  const squadFounders: ActiveFounderEntry[] = useMemo(() => {
    const primaryUid = activeProfile.userId || currentUserId;
    const otherIds = squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== primaryUid)
      .slice(0, 2);
    const orderedIds = [primaryUid, ...otherIds];

    const list: ActiveFounderEntry[] = [];
    orderedIds.forEach((uid, idx) => {
      const ds = uid === primaryUid ? activeData : datasetsByUser[uid];
      if (!ds) return;
      list.push({
        userId: uid,
        displayName: ds.profile.displayName || (uid === currentUserId ? 'You' : `Founder ${idx + 1}`),
        isMe: uid === currentUserId,
        color: FOUNDER_CURVE_COLORS[idx % FOUNDER_CURVE_COLORS.length],
        dataset: ds,
      });
    });
    return list;
  }, [activeData, activeProfile.userId, currentUserId, datasetsByUser, squadMembers]);

  const visibleFounders = useMemo(
    () => (scope === 'squad' ? squadFounders : squadFounders.slice(0, 1)),
    [scope, squadFounders]
  );

  const primaryFounder = squadFounders[0];
  const logsByDate = primaryFounder?.dataset.logsByDate ?? activeData.logsByDate;
  // Each peer keeps their own founder color so a shared box shows exactly WHO completed it
  const peerFounders = useMemo(
    () => squadFounders.slice(1).map((f) => ({ color: f.color, logsByDate: f.dataset.logsByDate })),
    [squadFounders]
  );
  const todayStr = todayDateStr();

  // Shared 18-week grid anchored to the real today (only shifts back for very old selected dates)
  const { weekCols, monthHeaders } = useMemo(() => {
    const windowStart = shiftDateStr(getWeekDatesMonSun(todayStr)[0], -(GRID_WEEKS - 1) * 7);
    const anchor = selectedDate < windowStart ? selectedDate : todayStr;
    const thisWeek = getWeekDatesMonSun(anchor);
    const cols: string[][] = [];
    for (let w = GRID_WEEKS - 1; w >= 0; w--) {
      const monday = shiftDateStr(thisWeek[0], -w * 7);
      cols.push(Array.from({ length: 7 }, (_, d) => shiftDateStr(monday, d)));
    }
    const headers: Array<{ colIdx: number; label: string }> = [];
    let lastMonth = -1;
    cols.forEach((week, colIdx) => {
      if (colIdx > GRID_WEEKS - 2) return;
      const firstOfMonth = week.find((dStr) => parseDateStr(dStr).getDate() === 1);
      const refDate = parseDateStr(firstOfMonth ?? week[0]);
      const m = refDate.getMonth();
      if (m !== lastMonth) {
        if (headers.length === 0 || colIdx - headers[headers.length - 1].colIdx >= 3) {
          headers.push({ colIdx, label: SHORT_MONTHS[m] });
          lastMonth = m;
        }
      }
    });
    return { weekCols: cols, monthHeaders: headers };
  }, [selectedDate, todayStr]);

  const curDates = useMemo(() => getLastNDates(selectedDate, windowDays, 0), [selectedDate, windowDays]);
  const prevDates = useMemo(() => getLastNDates(selectedDate, windowDays, windowDays), [selectedDate, windowDays]);
  const yesterdayStr = useMemo(() => shiftDateStr(selectedDate, -1), [selectedDate]);

  // Full 3-founder daily + overall growth analytics (ALWAYS computed across ALL linked squadmates for top Daily Status)
  const allSquadGrowthData = useMemo(() => {
    const raw = squadFounders.map((founder) => {
      const fLogs = founder.dataset.logsByDate;
      let curVol = 0;
      let prevVol = 0;
      let coreSum = 0;
      let prevCoreSum = 0;

      const points = curDates.map((dStr) => {
        const ev = evaluateDay(getDayLogSafe(fLogs, dStr));
        curVol += ev.volumeScore;
        coreSum += ev.corePct;
        return { dateStr: dStr, pct: ev.corePct, met: ev.metCount, vol: ev.volumeScore };
      });
      prevDates.forEach((dStr) => {
        const ev = evaluateDay(getDayLogSafe(fLogs, dStr));
        prevVol += ev.volumeScore;
        prevCoreSum += ev.corePct;
      });

      const todayEval = evaluateDay(getDayLogSafe(fLogs, selectedDate));
      const yestEval = evaluateDay(getDayLogSafe(fLogs, yesterdayStr));
      const todayCoreDiff = todayEval.corePct - yestEval.corePct;
      const todayMetDiff = todayEval.metCount - yestEval.metCount;
      const todayVolDelta = calcDeltaPct(todayEval.volumeScore, yestEval.volumeScore);
      const todayStatus: 'up' | 'down' | 'flat' =
        todayCoreDiff > 0 || (todayCoreDiff === 0 && todayEval.volumeScore > yestEval.volumeScore)
          ? 'up'
          : todayCoreDiff < 0 || (todayCoreDiff === 0 && todayEval.volumeScore < yestEval.volumeScore)
            ? 'down'
            : 'flat';

      const avgPct = Math.round(coreSum / windowDays);
      const prevAvgPct = Math.round(prevCoreSum / windowDays);
      const periodCoreDiff = avgPct - prevAvgPct;
      const periodDelta = calcDeltaPct(curVol, prevVol);

      // Consecutive strong days (metCount >= STRONG_DAY_MIN_MET) with today-grace
      const startOffset =
        selectedDate >= todayStr && todayEval.metCount < STRONG_DAY_MIN_MET ? 1 : 0;
      let strongStreak = 0;
      for (let offset = startOffset; offset < 365; offset++) {
        const d = shiftDateStr(selectedDate, -offset);
        if (evaluateDay(getDayLogSafe(fLogs, d)).metCount >= STRONG_DAY_MIN_MET) {
          strongStreak += 1;
        } else {
          break;
        }
      }

      return {
        founder,
        points,
        avgPct,
        prevAvgPct,
        periodCoreDiff,
        todayEval,
        yestEval,
        todayCoreDiff,
        todayMetDiff,
        todayStatus,
        todayDelta: { pct: todayCoreDiff, status: todayStatus } as DeltaResult,
        todayVolDelta,
        periodDelta,
        strongStreak,
        skillsMastered: founder.dataset.skills.filter((s) => s.completed).length,
        skillsTotal: founder.dataset.skills.length,
        booksFinished: founder.dataset.books.filter((b) => b.status === 'finished').length,
      };
    });

    // Rank active founders by today's completion %, breaking ties by volume score
    const sortedForRank = [...raw].sort(
      (a, b) =>
        b.todayEval.corePct - a.todayEval.corePct ||
        b.todayEval.volumeScore - a.todayEval.volumeScore
    );
    const hasLeader = (sortedForRank[0]?.todayEval.volumeScore ?? 0) > 0;
    const isTie =
      hasLeader &&
      sortedForRank.length > 1 &&
      sortedForRank[0].todayEval.corePct === sortedForRank[1].todayEval.corePct &&
      sortedForRank[0].todayEval.volumeScore === sortedForRank[1].todayEval.volumeScore;

    const rankByUid = new Map<string, number>();
    sortedForRank.forEach((item, idx) => {
      if (item.todayEval.volumeScore > 0) rankByUid.set(item.founder.userId, idx + 1);
    });

    const squadAvgTodayPct = raw.length
      ? Math.round(raw.reduce((sum, r) => sum + r.todayEval.corePct, 0) / raw.length)
      : 0;

    return {
      items: raw.map((item) => ({ ...item, rank: rankByUid.get(item.founder.userId) ?? null })),
      squadAvgTodayPct,
      leaderName: !hasLeader ? null : isTie ? 'Tied' : sortedForRank[0].founder.displayName,
      leaderPct: hasLeader ? sortedForRank[0].todayEval.corePct : 0,
    };
  }, [squadFounders, curDates, prevDates, selectedDate, yesterdayStr, windowDays, todayStr]);

  const overallFoundersData = useMemo(
    () => (scope === 'squad' ? allSquadGrowthData.items : allSquadGrowthData.items.slice(0, 1)),
    [scope, allSquadGrowthData.items]
  );

  const todayImprovingList = overallFoundersData.filter((d) => d.todayStatus === 'up');
  const todayDecreasingList = overallFoundersData.filter((d) => d.todayStatus === 'down');
  const todaySteadyList = overallFoundersData.filter((d) => d.todayStatus === 'flat');

  const handleCopyInviteFromTracking = async () => {
    if (!squad) {
      showToast('Create or open your squad in the Squad tab first.');
      return;
    }
    const { url, isLocalOnly } = buildSquadInviteUrl(squad.code);
    const ok = await copyTextReliably(url);
    if (!ok) {
      showToast(`Share this invite link: ${url}`);
      return;
    }
    setCopiedSeatInvite(true);
    window.setTimeout(() => setCopiedSeatInvite(false), 2200);
    showToast(
      isLocalOnly
        ? `Copied localhost link (${squad.code}) — use the live GitHub Pages link for friends.`
        : 'Squad invite link copied. Send it to your co-founder.'
    );
  };

  // Per-habit records across ALL visible founders (Self = 1 founder, Squad = 1..3 founders!)
  const { habitRecords, selfHabitCounts } = useMemo(() => {
    const records = CORE_HABITS_META.map((h) => {
      const threshold = getGoalThresholdValue(h.id);

      // Compute shared max scale across visible founders so overlaid curves share the exact same Y scale!
      let sharedMaxRaw = (threshold ?? 1) * 1.4;
      if (h.id !== 'gym' && h.id !== 'coldShower' && h.id !== 'nutrition' && h.id !== 'phone') {
        visibleFounders.forEach((f) => {
          curDates.forEach((dStr) => {
            const v = getRawMetricValue(getDayLogSafe(f.dataset.logsByDate, dStr), h.id);
            if (v > sharedMaxRaw) sharedMaxRaw = v;
          });
        });
      }
      sharedMaxRaw = Math.max(sharedMaxRaw, 1);

      const founderSeries = visibleFounders.map((founder) => {
        const fLogs = founder.dataset.logsByDate;
        let curVol = 0;
        let prevVol = 0;
        let curRaw = 0;
        let prevRaw = 0;
        let curHits = 0;

        curDates.forEach((dStr) => {
          const l = getDayLogSafe(fLogs, dStr);
          curVol += getHabitVolumeScore(l, h.id);
          curRaw += getRawMetricValue(l, h.id);
          if (isCoreHabitMet(l, h.id)) curHits += 1;
        });
        prevDates.forEach((dStr) => {
          const l = getDayLogSafe(fLogs, dStr);
          prevVol += getHabitVolumeScore(l, h.id);
          prevRaw += getRawMetricValue(l, h.id);
        });

        let curveValues: number[];
        let thresholdRatio: number | null = null;

        if (h.id === 'gym' || h.id === 'coldShower' || h.id === 'nutrition') {
          curveValues = curDates.map((dStr) => {
            const roll7 = getLastNDates(dStr, 7, 0);
            const hits7 = roll7.filter((rd) => isCoreHabitMet(getDayLogSafe(fLogs, rd), h.id)).length;
            return hits7 / 7;
          });
          thresholdRatio = 0.7;
        } else if (h.id === 'phone') {
          curveValues = curDates.map((dStr) => {
            const score = getHabitVolumeScore(getDayLogSafe(fLogs, dStr), 'phone');
            return Math.min(1, score / 1.15);
          });
          thresholdRatio = 1 / 1.15;
        } else {
          curveValues = curDates.map((dStr) => {
            const v = getRawMetricValue(getDayLogSafe(fLogs, dStr), h.id);
            return Math.min(1, v / sharedMaxRaw);
          });
          thresholdRatio = threshold ? Math.min(0.92, threshold / sharedMaxRaw) : null;
        }

        const delta = calcDeltaPct(curVol, prevVol);
        const hitPct = Math.round((curHits / windowDays) * 100);
        const streaks = computeHabitStreaks(fLogs, h.id, selectedDate, 365);

        return {
          founder,
          delta,
          hitPct,
          curHits,
          curFormatted: formatWindowSum(h.id, curRaw, windowDays),
          prevFormatted: formatWindowSum(h.id, prevRaw, windowDays),
          streaks,
          curveValues,
          thresholdRatio,
        };
      });

      const primary = founderSeries[0];
      return {
        meta: h,
        color: HABIT_COLORS[h.id],
        primary,
        founderSeries,
        thresholdRatio: primary?.thresholdRatio ?? null,
      };
    });

    const improving = records.filter((r) => r.primary?.delta.status === 'up').length;
    const decreasing = records.filter((r) => r.primary?.delta.status === 'down').length;
    const steady = records.filter((r) => r.primary?.delta.status === 'flat').length;

    return {
      habitRecords: records,
      selfHabitCounts: { improving, decreasing, steady },
    };
  }, [visibleFounders, curDates, prevDates, selectedDate, windowDays]);

  // Overall Chart SVG geometry (full width, clean axes)
  const OW = 720;
  const OH = 178;
  const opL = 36;
  const opR = 14;
  const opT = 14;
  const opB = 28;
  const oPlotW = OW - opL - opR;
  const oPlotH = OH - opT - opB;
  const oxFor = (i: number) =>
    curDates.length <= 1 ? opL + oPlotW / 2 : opL + (i / (curDates.length - 1)) * oPlotW;
  const oyFor = (pct: number) => opT + oPlotH - (Math.max(0, Math.min(100, pct)) / 100) * oPlotH;

  const activeOverallIdx =
    overallHoverIdx !== null && overallHoverIdx < curDates.length
      ? overallHoverIdx
      : curDates.length - 1;
  const activeOverallDate = curDates[activeOverallIdx] ?? selectedDate;

  const xTickIndices = useMemo(() => {
    if (curDates.length <= 7) return curDates.map((_, i) => i);
    const step = Math.max(1, Math.ceil((curDates.length - 1) / 5));
    const list: number[] = [];
    for (let i = 0; i < curDates.length; i += step) list.push(i);
    if (list[list.length - 1] !== curDates.length - 1) list.push(curDates.length - 1);
    return list;
  }, [curDates]);

  const startShort = curDates[0] ? formatShortDay(curDates[0]) : null;
  const midShort = curDates[Math.floor(curDates.length / 2)]
    ? formatShortDay(curDates[Math.floor(curDates.length / 2)])
    : null;
  const endShort = curDates[curDates.length - 1] ? formatShortDay(curDates[curDates.length - 1]) : null;

  return (
    <div className="space-y-5">
      {/* 0. TOP DAILY 3-FOUNDER OVERALL GROWTH STATUS BOARD (ALWAYS COMPARES ALL 3 FRIENDS EVERY DAY) */}
      <SurfaceCard
        data-testid="daily-squad-growth-banner"
        className="p-5 rounded-[24px] space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              Daily Overall Growth Status · {formatHumanDate(selectedDate)}
            </p>
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold leading-tight mt-0.5">
              3-Founder Daily Comparison
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-semibold"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              Squad avg today:{' '}
              <strong style={{ color: 'var(--accent)' }}>{allSquadGrowthData.squadAvgTodayPct}%</strong>
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-semibold"
              style={{
                background: allSquadGrowthData.leaderName
                  ? 'color-mix(in srgb, var(--success) 10%, var(--bg-elevated))'
                  : 'var(--bg-elevated)',
                borderColor: allSquadGrowthData.leaderName
                  ? 'color-mix(in srgb, var(--success) 35%, var(--border-subtle))'
                  : 'var(--border-subtle)',
                color: allSquadGrowthData.leaderName ? 'var(--success)' : 'var(--text-muted)',
              }}
            >
              <Trophy className="w-3.5 h-3.5" />
              {allSquadGrowthData.leaderName
                ? allSquadGrowthData.leaderName === 'Tied'
                  ? `Tied at ${allSquadGrowthData.leaderPct}%`
                  : `Leading: ${allSquadGrowthData.leaderName} (${allSquadGrowthData.leaderPct}%)`
                : 'No logs yet today'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[0, 1, 2].map((slotIdx) => {
            const item = allSquadGrowthData.items[slotIdx];
            if (!item) {
              return (
                <div
                  key={`open-seat-${slotIdx}`}
                  className="rounded-2xl border border-dashed p-4 flex flex-col justify-between gap-3"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <UserPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>Founder Seat {slotIdx + 1}/3 Open</span>
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Send your invite link so your friend&apos;s daily score and {windowDays}-day growth appear right here automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyInviteFromTracking()}
                    className="tactile-btn w-full py-2 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent)',
                    }}
                  >
                    {copiedSeatInvite ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                    {copiedSeatInvite ? 'Invite Link Copied' : 'Copy Invite Link'}
                  </button>
                </div>
              );
            }

            const dailyColor =
              item.todayStatus === 'up'
                ? 'var(--success)'
                : item.todayStatus === 'down'
                  ? 'var(--danger)'
                  : 'var(--text-muted)';
            const dailyDeltaText =
              item.todayCoreDiff > 0
                ? `+${item.todayCoreDiff} pts`
                : item.todayCoreDiff < 0
                  ? `${item.todayCoreDiff} pts`
                  : '0 pts';
            const periodDiffText =
              item.periodCoreDiff > 0
                ? `+${item.periodCoreDiff} pts`
                : item.periodCoreDiff < 0
                  ? `${item.periodCoreDiff} pts`
                  : '0 pts';

            return (
              <div
                key={item.founder.userId}
                data-testid={`daily-growth-card-${slotIdx}`}
                className="rounded-2xl border p-4 flex flex-col justify-between gap-2.5"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: `color-mix(in srgb, ${item.founder.color} 38%, var(--border-subtle))`,
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: item.founder.color }}
                      />
                      <span className="font-bold text-sm truncate">
                        {item.founder.displayName}
                        {item.founder.isMe ? ' (You)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                      {item.rank !== null && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            background: `color-mix(in srgb, ${item.founder.color} 18%, var(--bg-surface))`,
                            color: item.founder.color,
                          }}
                        >
                          #{item.rank}
                        </span>
                      )}
                      <span className="text-sm font-bold">{item.todayEval.corePct}%</span>
                    </div>
                  </div>

                  {/* Today's progress bar */}
                  <div
                    className="h-1.5 w-full rounded-full overflow-hidden"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.todayEval.corePct}%`,
                        background: item.founder.color,
                      }}
                    />
                  </div>

                  {/* Accurate Today vs Yesterday status */}
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span style={{ color: 'var(--text-muted)' }}>
                      Today: <strong style={{ color: 'var(--text-primary)' }}>{item.todayEval.metCount}/{item.todayEval.totalCore}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold" style={{ color: dailyColor }}>
                      {item.todayStatus === 'up' ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : item.todayStatus === 'down' ? (
                        <TrendingDown className="w-3 h-3" />
                      ) : (
                        <Minus className="w-3 h-3" />
                      )}
                      {item.todayStatus === 'up'
                        ? `Up ${dailyDeltaText} vs yest`
                        : item.todayStatus === 'down'
                          ? `Down ${dailyDeltaText} vs yest`
                          : 'Same as yesterday'}
                    </span>
                  </div>

                  {/* Overall Growth over selected window (7D / 14D / 30D) */}
                  <div
                    className="pt-2 border-t flex flex-wrap items-center justify-between gap-1.5 text-[11px] tabular-nums"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>
                      {windowDays}D avg: <strong style={{ color: 'var(--text-primary)' }}>{item.avgPct}%</strong> ({periodDiffText})
                    </span>
                    <TrendBadge delta={item.periodDelta} compact />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  <span>
                    {item.strongStreak}d streak · {item.skillsMastered}/{item.skillsTotal} skills · {item.booksFinished} books
                  </span>
                  {!item.founder.isMe && (
                    <button
                      type="button"
                      onClick={() => setViewingUserId(item.founder.userId)}
                      className="tactile-btn inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Eye className="w-3 h-3" />
                      Inspect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SurfaceCard>

      {/* 1. TOP CONTROL BAR + OVERALL TREND CURVE + TODAY'S IMPROVING / DECREASING PULSE */}
      <SurfaceCard className="p-5 rounded-[24px] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-xl sm:text-2xl font-semibold leading-tight">
                {scope === 'squad'
                  ? `Squad Comparison Curve (${windowDays} days)`
                  : `Overall Trend Curve (${windowDays} days)`}
              </h2>
              {scope === 'self' && overallFoundersData[0] && (
                <TrendBadge delta={overallFoundersData[0].periodDelta} />
              )}
            </div>
            <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {scope === 'squad'
                ? `Comparing ${visibleFounders.length} of 3 founders across every curve · Last ${windowDays}d vs prior ${windowDays}d`
                : `Avg ${overallFoundersData[0]?.avgPct ?? 0}% daily · ${selfHabitCounts.improving} improving, ${selfHabitCounts.steady} steady, ${selfHabitCounts.decreasing} decreasing`}
            </p>
          </div>

          {/* SELF vs SQUAD Toggle + 7D / 14D / 30D Range Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center p-0.5 rounded-full border text-xs"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              role="group"
              aria-label="Tracking comparison scope"
            >
              <button
                type="button"
                aria-pressed={scope === 'self'}
                onClick={() => setScope('self')}
                className="tactile-btn px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                style={
                  scope === 'self'
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                <User className="w-3.5 h-3.5" />
                Self
              </button>
              <button
                type="button"
                aria-pressed={scope === 'squad'}
                onClick={() => setScope('squad')}
                className="tactile-btn px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                style={
                  scope === 'squad'
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                <Users className="w-3.5 h-3.5" />
                Squad ({squadFounders.length}/3)
              </button>
            </div>

            <div
              className="inline-flex items-center p-0.5 rounded-full border text-xs"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              role="group"
              aria-label="Trend window"
            >
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setWindowDays(days);
                    setOverallHoverIdx(null);
                  }}
                  className="tactile-btn px-2.5 py-1 rounded-full text-xs font-semibold"
                  style={
                    windowDays === days
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* TODAY'S PULSE BANNER — WHO IS IMPROVING TODAY & WHO IS DECREASING TODAY WITH % */}
        <div
          data-testid="today-pulse-summary"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
        >
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
            style={{
              background: 'color-mix(in srgb, var(--success) 8%, var(--bg-elevated))',
              borderColor: 'color-mix(in srgb, var(--success) 32%, var(--border-subtle))',
            }}
          >
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: 'var(--success)' }}>
                <TrendingUp className="w-3 h-3" />
                Improving Today
              </p>
              <p className="text-xs font-semibold truncate mt-0.5 tabular-nums">
                {todayImprovingList.length > 0
                  ? todayImprovingList
                      .map(
                        (d) =>
                          `${d.founder.displayName} (${d.todayEval.corePct}% · ${d.todayCoreDiff >= 0 ? `+${d.todayCoreDiff}` : d.todayCoreDiff} pts vs yest)`
                      )
                      .join(' · ')
                  : 'None yet today'}
              </p>
            </div>
            <span className="text-sm font-bold tabular-nums shrink-0" style={{ color: 'var(--success)' }}>
              {todayImprovingList.length}/{overallFoundersData.length}
            </span>
          </div>

          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
            style={{
              background:
                todayDecreasingList.length > 0
                  ? 'color-mix(in srgb, var(--danger) 8%, var(--bg-elevated))'
                  : 'var(--bg-elevated)',
              borderColor:
                todayDecreasingList.length > 0
                  ? 'color-mix(in srgb, var(--danger) 35%, var(--border-subtle))'
                  : 'var(--border-subtle)',
            }}
          >
            <div className="min-w-0">
              <p
                className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
                style={{ color: todayDecreasingList.length > 0 ? 'var(--danger)' : 'var(--text-muted)' }}
              >
                <TrendingDown className="w-3 h-3" />
                Decreasing Today
              </p>
              <p className="text-xs font-semibold truncate mt-0.5 tabular-nums">
                {todayDecreasingList.length > 0
                  ? todayDecreasingList
                      .map(
                        (d) =>
                          `${d.founder.displayName} (${d.todayEval.corePct}% · ${d.todayCoreDiff} pts vs yest)`
                      )
                      .join(' · ')
                  : todaySteadyList.length > 0
                    ? `Steady: ${todaySteadyList.map((d) => `${d.founder.displayName} (${d.todayEval.corePct}%)`).join(' · ')}`
                    : 'None declining today'}
              </p>
            </div>
            <span
              className="text-sm font-bold tabular-nums shrink-0"
              style={{ color: todayDecreasingList.length > 0 ? 'var(--danger)' : 'var(--text-muted)' }}
            >
              {todayDecreasingList.length}/{overallFoundersData.length}
            </span>
          </div>
        </div>

        {/* Founder Color Legend Cards (shows every active founder's today % & period trend) */}
        <div className="flex flex-wrap gap-2">
          {overallFoundersData.map((item) => (
            <div
              key={item.founder.userId}
              className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-full border text-xs"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: `color-mix(in srgb, ${item.founder.color} 42%, var(--border-subtle))`,
              }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: item.founder.color }}
              />
              <span className="font-bold">
                {item.founder.displayName}
                {item.founder.isMe ? ' (You)' : ''}
              </span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                Today {item.todayEval.corePct}% · {windowDays}D avg {item.avgPct}%
              </span>
              <TrendBadge delta={item.periodDelta} compact />
            </div>
          ))}
          {scope === 'squad' && squadFounders.length < 3 && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-full border border-dashed text-[11px]" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}>
              {squadFounders.length}/3 linked · Invite co-founders in Squad to overlay their curves here
            </span>
          )}
        </div>

        {/* Full-Width Interactive SVG Overall Curve (Y-axis + X-axis + Hover Scrubber) */}
        <div
          className="rounded-2xl border p-3 space-y-2"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <svg
            viewBox={`0 0 ${OW} ${OH}`}
            className="w-full h-auto max-h-[205px] select-none overflow-visible"
            role="img"
            aria-label={`${scope === 'squad' ? 'Squad' : 'Overall'} ${windowDays}-day habit completion curve`}
            onMouseLeave={() => setOverallHoverIdx(null)}
          >
            <defs>
              {overallFoundersData.map((item) => (
                <linearGradient
                  key={`og-${item.founder.userId}`}
                  id={`overall-grad-${item.founder.userId}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={item.founder.color} stopOpacity={scope === 'self' ? '0.32' : '0.16'} />
                  <stop offset="100%" stopColor={item.founder.color} stopOpacity="0.01" />
                </linearGradient>
              ))}
            </defs>

            {/* Y-axis ticks & dashed horizontal guides */}
            {[0, 50, 100].map((tick) => {
              const y = oyFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={opL}
                    y1={y}
                    x2={OW - opR}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeDasharray={tick === 50 ? '4 4' : undefined}
                    strokeWidth="1"
                  />
                  <text x={opL - 8} y={y + 3} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Active vertical scrubber */}
            {curDates.length > 0 && (
              <line
                x1={oxFor(activeOverallIdx)}
                y1={opT}
                x2={oxFor(activeOverallIdx)}
                y2={opT + oPlotH}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
              />
            )}

            {/* Curves for Self or All Squad Founders */}
            {overallFoundersData.map((item) => {
              const pts = item.points.map((pt, i) => ({ x: oxFor(i), y: oyFor(pt.pct) }));
              const line = buildClampedCurve(pts, opT, opT + oPlotH);
              const area =
                pts.length > 1
                  ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(opT + oPlotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(opT + oPlotH).toFixed(1)} Z`
                  : '';
              const activePt = pts[activeOverallIdx];
              return (
                <g key={item.founder.userId}>
                  {area && <path d={area} fill={`url(#overall-grad-${item.founder.userId})`} />}
                  {line && (
                    <path
                      d={line}
                      fill="none"
                      stroke={item.founder.color}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  )}
                  {windowDays <= 14 &&
                    pts.map((pt, idx) => (
                      <circle
                        key={curDates[idx]}
                        cx={pt.x}
                        cy={pt.y}
                        r={idx === activeOverallIdx ? 4.8 : 2.8}
                        fill={idx === activeOverallIdx ? item.founder.color : 'var(--bg-surface)'}
                        stroke={item.founder.color}
                        strokeWidth="1.8"
                      />
                    ))}
                  {windowDays > 14 && activePt && (
                    <circle
                      cx={activePt.x}
                      cy={activePt.y}
                      r="5"
                      fill={item.founder.color}
                      stroke="var(--bg-surface)"
                      strokeWidth="2"
                    />
                  )}
                </g>
              );
            })}

            {/* X-axis dates */}
            {xTickIndices.map((idx) => {
              const dInfo = formatShortDay(curDates[idx]);
              return (
                <text
                  key={curDates[idx]}
                  x={oxFor(idx)}
                  y={OH - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill={idx === activeOverallIdx ? 'var(--text-primary)' : 'var(--text-muted)'}
                  fontWeight={idx === activeOverallIdx ? '700' : '400'}
                >
                  {dInfo.monthShort} {dInfo.dayNum}
                </text>
              );
            })}

            {/* Interactive hit zones */}
            {curDates.map((dStr, idx) => {
              const colW = curDates.length > 1 ? oPlotW / (curDates.length - 1) : oPlotW;
              return (
                <rect
                  key={`hit-${dStr}`}
                  x={Math.max(opL, oxFor(idx) - colW / 2)}
                  y={opT}
                  width={colW}
                  height={oPlotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setOverallHoverIdx(idx)}
                  onClick={() => {
                    setOverallHoverIdx(idx);
                    setSelectedDate(dStr);
                  }}
                />
              );
            })}
          </svg>

          {/* Synchronized Active Day Readout Strip */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <span className="font-semibold">{formatHumanDate(activeOverallDate)}</span>
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              {overallFoundersData.map((item) => {
                const pt = item.points[activeOverallIdx];
                return (
                  <span key={`rd-${item.founder.userId}`} className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: item.founder.color }} />
                    <strong>{item.founder.displayName}:</strong> {pt ? `${pt.pct}% (${pt.met}/${CORE_HABITS_META.length})` : '0%'}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </SurfaceCard>

      {/* 2. ALL 9 INDIVIDUAL HABIT TRACKING CARDS — FULL-WIDTH CURVES + CLEAR WEEKDAY-LABELED BOX PANELS */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h2 className="font-editorial text-xl font-semibold leading-tight">
              {scope === 'squad'
                ? 'Each Habit · Squad Curve Comparison & Box Record'
                : 'Each Habit · Curve & Box Record'}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {scope === 'squad'
                ? 'Every habit overlays all squadmates in their founder colors · Click any habit title for streak stats'
                : 'Click any habit title for streak details · Hover or tap any box to inspect that date'}
            </p>
          </div>
        </div>

        <div data-testid="per-habit-tracking-grid" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {habitRecords.map((rec) => {
            const Icon = HABIT_ICONS[rec.meta.id];
            const primary = rec.primary;
            if (!primary) return null;

            const isSelectedDeep = deepDive?.id === rec.meta.id;
            const hoveredBoxDate = boxHoverByHabit[rec.meta.id];
            const inspectDate = hoveredBoxDate && hoveredBoxDate <= todayStr ? hoveredBoxDate : selectedDate;
            const inspectLog = getDayLogSafe(logsByDate, inspectDate);

            // Edge-to-edge curve geometry (460 x 88)
            const CW = 460;
            const CH = 88;
            const cpL = 30;
            const cpR = 10;
            const cpT = 10;
            const cpB = 18;
            const cPlotW = CW - cpL - cpR;
            const cPlotH = CH - cpT - cpB;
            const cxFor = (i: number) =>
              curDates.length <= 1 ? cpL + cPlotW / 2 : cpL + (i / (curDates.length - 1)) * cPlotW;
            const cyFor = (ratio: number) => cpT + cPlotH - Math.max(0, Math.min(1, ratio)) * cPlotH;
            const thresholdY = rec.thresholdRatio != null ? cyFor(rec.thresholdRatio) : null;

            const statusBorderTint =
              primary.delta.status === 'up'
                ? `color-mix(in srgb, ${rec.color} 38%, var(--border-subtle))`
                : primary.delta.status === 'down'
                  ? 'color-mix(in srgb, var(--danger) 38%, var(--border-subtle))'
                  : 'var(--border-subtle)';

            return (
              <div
                key={rec.meta.id}
                className="surface-card p-4 sm:p-5 rounded-[22px] space-y-3.5"
                style={{ borderColor: statusBorderTint }}
              >
                {/* Card Header: Icon + Name + Streak + Trend Badge */}
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDeepDive(isSelectedDeep ? null : rec.meta)}
                    className="flex items-center gap-2.5 text-left min-w-0"
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                      style={{
                        background: `color-mix(in srgb, ${rec.color} 16%, var(--bg-elevated))`,
                        borderColor: `color-mix(in srgb, ${rec.color} 36%, transparent)`,
                        color: rec.color,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-semibold leading-tight truncate">{rec.meta.label}</h3>
                        {primary.streaks.currentStreak > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums shrink-0"
                            style={{
                              background: `color-mix(in srgb, ${rec.color} 16%, transparent)`,
                              color: rec.color,
                            }}
                          >
                            <Flame className="w-2.5 h-2.5" />
                            {primary.streaks.currentStreak}d
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {windowDays}d: <strong style={{ color: 'var(--text-primary)' }}>{primary.curFormatted}</strong> vs{' '}
                        {primary.prevFormatted} · {primary.hitPct}% days met
                      </p>
                    </div>
                  </button>

                  <TrendBadge delta={primary.delta} />
                </div>

                {/* Per-Habit Squad Comparison Pills when Squad mode is active */}
                {scope === 'squad' && (
                  <div
                    data-testid={`habit-squad-compare-${rec.meta.id}`}
                    className="flex flex-wrap gap-1.5"
                  >
                    {rec.founderSeries.map((fs) => (
                      <span
                        key={fs.founder.userId}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] tabular-nums"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderColor: `color-mix(in srgb, ${fs.founder.color} 38%, var(--border-subtle))`,
                        }}
                      >
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: fs.founder.color }} />
                        <strong style={{ color: 'var(--text-primary)' }}>{fs.founder.displayName}:</strong>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {fs.curFormatted} ({fs.hitPct}%)
                        </span>
                        <span
                          className="font-bold"
                          style={{
                            color:
                              fs.delta.status === 'up'
                                ? 'var(--success)'
                                : fs.delta.status === 'down'
                                  ? 'var(--danger)'
                                  : 'var(--text-muted)',
                          }}
                        >
                          {fs.delta.status === 'up'
                            ? `↑+${fs.delta.pct}%`
                            : fs.delta.status === 'down'
                              ? `↓${fs.delta.pct}%`
                              : '→0%'}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {/* FULL-WIDTH EDGE-TO-EDGE TREND CURVE PANEL (Y-AXIS + GOAL LINE + X-AXIS) */}
                <div
                  className="rounded-xl border px-3 py-2.5 space-y-1"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    <span>
                      {windowDays}-day curve · Target: <strong>{rec.meta.rule}</strong>
                    </span>
                    <span className="tabular-nums font-semibold" style={{ color: rec.color }}>
                      {primary.curHits}/{windowDays} days hit
                    </span>
                  </div>

                  <svg
                    viewBox={`0 0 ${CW} ${CH}`}
                    className="w-full h-[88px] overflow-visible select-none"
                    role="img"
                    aria-label={`${rec.meta.label} ${windowDays}-day ${scope === 'squad' ? 'squad ' : ''}trend curve`}
                  >
                    <defs>
                      <linearGradient id={`habit-grad-${rec.meta.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={rec.color} stopOpacity="0.34" />
                        <stop offset="100%" stopColor={rec.color} stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {/* Base & Top horizontal guides + Y labels */}
                    <line x1={cpL} y1={cpT} x2={CW - cpR} y2={cpT} stroke="var(--border-subtle)" strokeWidth="0.9" />
                    <line
                      x1={cpL}
                      y1={cpT + cPlotH}
                      x2={CW - cpR}
                      y2={cpT + cPlotH}
                      stroke="var(--border-subtle)"
                      strokeWidth="0.9"
                    />
                    <text x={cpL - 5} y={cpT + cPlotH + 3} textAnchor="end" fontSize="8.5" fill="var(--text-muted)">
                      0
                    </text>

                    {/* Dashed Goal Threshold Line + label */}
                    {thresholdY != null && (
                      <g>
                        <line
                          x1={cpL}
                          y1={thresholdY}
                          x2={CW - cpR}
                          y2={thresholdY}
                          stroke={rec.color}
                          strokeOpacity="0.48"
                          strokeDasharray="4 3"
                          strokeWidth="1.1"
                        />
                        <text
                          x={cpL - 5}
                          y={thresholdY + 3}
                          textAnchor="end"
                          fontSize="8.5"
                          fontWeight="700"
                          fill={rec.color}
                        >
                          {formatGoalShort(rec.meta.id)}
                        </text>
                      </g>
                    )}

                    {/* Draw either Self's rich habit curve OR all Squad founders overlaid */}
                    {rec.founderSeries.map((fs) => {
                      const strokeColor = scope === 'squad' ? fs.founder.color : rec.color;
                      const pts = fs.curveValues.map((v, idx) => ({ x: cxFor(idx), y: cyFor(v) }));
                      const linePath = buildClampedCurve(pts, cpT, cpT + cPlotH);
                      const areaPath =
                        scope === 'self' && pts.length > 1
                          ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(cpT + cPlotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(cpT + cPlotH).toFixed(1)} Z`
                          : '';
                      const lastPt = pts[pts.length - 1];
                      return (
                        <g key={fs.founder.userId}>
                          {areaPath && <path d={areaPath} fill={`url(#habit-grad-${rec.meta.id})`} />}
                          {linePath && (
                            <path
                              d={linePath}
                              fill="none"
                              stroke={strokeColor}
                              strokeWidth={scope === 'squad' ? '2.4' : '2.6'}
                              strokeLinecap="round"
                            />
                          )}
                          {lastPt && (
                            <circle
                              cx={lastPt.x}
                              cy={lastPt.y}
                              r="3.8"
                              fill={strokeColor}
                              stroke="var(--bg-surface)"
                              strokeWidth="1.5"
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* Clean X-axis Start / Mid / Today labels */}
                    {startShort && (
                      <text x={cpL} y={CH - 3} textAnchor="start" fontSize="8.5" fill="var(--text-muted)">
                        {startShort.monthShort} {startShort.dayNum}
                      </text>
                    )}
                    {midShort && (
                      <text x={cpL + cPlotW / 2} y={CH - 3} textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">
                        {midShort.monthShort} {midShort.dayNum}
                      </text>
                    )}
                    {endShort && (
                      <text x={CW - cpR} y={CH - 3} textAnchor="end" fontSize="8.5" fontWeight="600" fill="var(--text-primary)">
                        {endShort.monthShort} {endShort.dayNum}
                      </text>
                    )}
                  </svg>
                </div>

                {/* BALANCED, CRYSTAL-CLEAR 18-WEEK BOX PANEL (WEEKDAY LABELS + CENTERED GRID + LIVE DAY FOOTER) */}
                <div
                  className="rounded-xl border p-3 space-y-2.5"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex justify-center">
                    <div className="inline-flex items-start gap-2">
                      {/* Left Weekday Labels */}
                      <div className="flex flex-col pt-[14px] gap-[3px] select-none" aria-hidden="true">
                        {WEEKDAY_LABELS.map((day, idx) => (
                          <span
                            key={day}
                            className="h-[11px] text-[8.5px] font-semibold leading-[11px] text-right w-5"
                            style={{ color: 'var(--text-muted)', opacity: idx % 2 === 0 ? 0.85 : 0.35 }}
                          >
                            {day}
                          </span>
                        ))}
                      </div>

                      <div>
                        {/* Month Headers */}
                        <div
                          className="grid gap-[3px] mb-1 select-none h-[10px]"
                          style={{ gridTemplateColumns: `repeat(${GRID_WEEKS}, 11px)` }}
                        >
                          {weekCols.map((_, colIdx) => {
                            const hdr = monthHeaders.find((h) => h.colIdx === colIdx);
                            return (
                              <span
                                key={`th-${rec.meta.id}-${colIdx}`}
                                className="text-[8.5px] font-bold tracking-wider leading-none overflow-visible whitespace-nowrap"
                                style={{ color: 'var(--text-muted)', opacity: hdr ? 0.85 : 0 }}
                              >
                                {hdr ? hdr.label : ''}
                              </span>
                            );
                          })}
                        </div>

                        {/* 18 weeks x 7 days = 126 bordered boxes */}
                        <div
                          data-testid={`tracking-boxes-${rec.meta.id}`}
                          role="img"
                          aria-label={`${rec.meta.label} 18-week box history`}
                          onMouseLeave={() =>
                            setBoxHoverByHabit((prev) => {
                              const next = { ...prev };
                              delete next[rec.meta.id];
                              return next;
                            })
                          }
                          onClick={(e) => {
                            const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-square-date]');
                            const dStr = cell?.dataset.squareDate;
                            if (dStr && dStr <= todayStr) setSelectedDate(dStr);
                          }}
                          className="grid gap-[3px]"
                          style={{
                            gridTemplateColumns: `repeat(${GRID_WEEKS}, 11px)`,
                            gridTemplateRows: 'repeat(7, 11px)',
                            gridAutoFlow: 'column',
                          }}
                        >
                          {weekCols.flatMap((week) =>
                            week.map((dateStr) => {
                              const isFuture = dateStr > todayStr;
                              const isSelected = dateStr === selectedDate;
                              const dayLog = getDayLogSafe(logsByDate, dateStr);
                              const met = !isFuture && isCoreHabitMet(dayLog, rec.meta.id);
                              const vol = !isFuture ? getHabitVolumeScore(dayLog, rec.meta.id) : 0;
                              const warn =
                                !isFuture &&
                                rec.meta.id === 'phone' &&
                                dayLog.phoneLogged &&
                                dayLog.phoneMin > THRESHOLDS.phoneMaxMin;
                              const peerColors =
                                scope === 'squad' && !isFuture
                                  ? peerFounders
                                      .filter((p) => isCoreHabitMet(getDayLogSafe(p.logsByDate, dateStr), rec.meta.id))
                                      .map((p) => p.color)
                                  : [];
                              const peerMet = peerColors.length > 0;
                              const peerFill =
                                peerColors.length >= 2
                                  ? `linear-gradient(180deg, ${peerColors[0]} 0% 50%, ${peerColors[1]} 50% 100%)`
                                  : peerColors[0] ?? 'transparent';

                              let bg = 'var(--grid-sq-empty)';
                              let border = '1px solid var(--grid-sq-border)';
                              let shadow = 'none';

                              if (warn) {
                                bg = 'var(--danger)';
                                border = '1px solid var(--danger)';
                              } else if (met && peerMet) {
                                bg =
                                  peerColors.length >= 2
                                    ? `linear-gradient(90deg, ${rec.color} 0% 50%, ${peerColors[0]} 50% 75%, ${peerColors[1]} 75% 100%)`
                                    : `linear-gradient(90deg, ${rec.color} 0% 50%, ${peerColors[0]} 50% 100%)`;
                                border = `1px solid ${rec.color}`;
                                shadow = `0 1px 5px color-mix(in srgb, ${rec.color} 45%, transparent)`;
                              } else if (met) {
                                bg = rec.color;
                                border = `1px solid ${rec.color}`;
                                shadow = `inset 0 1px 0 rgba(255,255,255,0.38), 0 1px 5px color-mix(in srgb, ${rec.color} 42%, transparent)`;
                              } else if (peerMet) {
                                bg =
                                  peerColors.length >= 2
                                    ? `linear-gradient(90deg, var(--grid-sq-empty) 0% 50%, ${peerColors[0]} 50% 75%, ${peerColors[1]} 75% 100%)`
                                    : `linear-gradient(90deg, var(--grid-sq-empty) 0% 50%, ${peerFill} 50% 100%)`;
                              } else if (vol > 0) {
                                bg = `color-mix(in srgb, ${rec.color} 36%, var(--bg-surface))`;
                                border = `1px solid color-mix(in srgb, ${rec.color} 55%, transparent)`;
                              }

                              return (
                                <span
                                  key={dateStr}
                                  data-square-date={dateStr}
                                  data-future={isFuture ? 'true' : undefined}
                                  onMouseEnter={() =>
                                    !isFuture &&
                                    setBoxHoverByHabit((prev) => ({ ...prev, [rec.meta.id]: dateStr }))
                                  }
                                  title={`${formatHumanDate(dateStr)} · ${rec.meta.label}: ${
                                    isFuture ? 'Upcoming' : formatSingleDayHabit(dayLog, rec.meta.id)
                                  }`}
                                  className="grid-sq block w-[11px] h-[11px] rounded-[2.5px]"
                                  style={{
                                    background: bg,
                                    border,
                                    boxShadow: shadow,
                                    opacity: isFuture ? 0.28 : 1,
                                    outline: isSelected ? '1.5px solid var(--text-primary)' : 'none',
                                    outlineOffset: isSelected ? '1px' : undefined,
                                    cursor: isFuture ? 'default' : 'pointer',
                                  }}
                                />
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean Box Panel Footer: Active/Hovered Day Readout + Compact Legend */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[10.5px]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="tabular-nums truncate" style={{ color: 'var(--text-muted)' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{formatShortDay(inspectDate).monthShort} {formatShortDay(inspectDate).dayNum}:</strong>{' '}
                      {formatSingleDayHabit(inspectLog, rec.meta.id)}
                    </span>
                    <div className="flex items-center gap-2.5 shrink-0" style={{ color: 'var(--text-muted)' }}>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-[2.5px] inline-block"
                          style={{ background: 'var(--grid-sq-empty)', border: '1px solid var(--grid-sq-border)' }}
                        />
                        Missed
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-[2.5px] inline-block"
                          style={{ background: rec.color }}
                        />
                        Met
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Deep-Dive Streak & Consistency Drawer */}
      {deepDive &&
        (() => {
          const streaks = computeHabitStreaks(logsByDate, deepDive.id, selectedDate, 365);
          const monthHits = monthStats.dates.filter((d) =>
            isCoreHabitMet(getDayLogSafe(logsByDate, d), deepDive.id)
          ).length;
          return (
            <SurfaceCard className="p-5 rounded-[24px] space-y-3 drawer-reveal">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                    Habit Deep-Dive
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold">{deepDive.label}</h2>
                </div>
                <button
                  type="button"
                  aria-label="Close deep dive"
                  onClick={() => setDeepDive(null)}
                  className="tactile-btn p-1.5 rounded-full"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Current Streak
                  </p>
                  <p className="font-editorial text-2xl font-bold" style={{ color: 'var(--accent)' }}>
                    {streaks.currentStreak}d
                  </p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Best Streak
                  </p>
                  <p className="font-editorial text-2xl font-bold" style={{ color: 'var(--success)' }}>
                    {streaks.bestStreak}d
                  </p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Month Hits
                  </p>
                  <p className="font-editorial text-2xl font-bold">
                    {monthHits}/{monthStats.dates.length}
                  </p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Rule
                  </p>
                  <p className="text-sm font-bold mt-1.5" style={{ color: 'var(--accent)' }}>
                    {deepDive.rule}
                  </p>
                </div>
              </div>
            </SurfaceCard>
          );
        })()}
    </div>
  );
}
