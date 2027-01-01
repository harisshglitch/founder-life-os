import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { parseDateStr } from '../../lib/dates';
import {
  computeMonthStats,
  computeWeeklyAnalytics,
  evaluateDay,
  getDayLogSafe,
} from '../../lib/scoring';
import type { DailyLog } from '../../types/domain';
import { Consistency40WeekCard } from '../today/Consistency40WeekCard';
import { HabitSquareBoard, type SquareBoardFocus } from '../today/HabitSquareBoard';
import { LifeBalanceCard } from '../today/LifeBalanceCard';
import { ThisWeekCard } from '../today/ThisWeekCard';
import { MonthlyMatrixSubTab } from './MonthlyMatrixSubTab';
import { PerHabitTrackingSubTab } from './PerHabitTrackingSubTab';
import { StatusSubTab } from './StatusSubTab';

export function ProgressView() {
  const {
    currentUserId,
    activeData,
    activeProfile,
    datasetsByUser,
    squadMembers,
    selectedDate,
    setSelectedDate,
  } = useWorkspace();
  const [subTab, setSubTab] = useState<'record' | 'status' | 'matrix'>('record');
  const [squareFocus, setSquareFocus] = useState<SquareBoardFocus>('all');

  const initialD = parseDateStr(selectedDate);
  const [matrixMonth, setMatrixMonth] = useState(() => initialD.getMonth());
  const [matrixYear, setMatrixYear] = useState(() => initialD.getFullYear());

  useEffect(() => {
    const d = parseDateStr(selectedDate);
    setMatrixMonth(d.getMonth());
    setMatrixYear(d.getFullYear());
  }, [selectedDate]);

  const todayEval = useMemo(
    () => evaluateDay(getDayLogSafe(activeData.logsByDate, selectedDate)),
    [activeData.logsByDate, selectedDate]
  );
  const weekly = useMemo(
    () => computeWeeklyAnalytics(activeData.logsByDate, selectedDate),
    [activeData.logsByDate, selectedDate]
  );
  const monthStats = useMemo(
    () => computeMonthStats(activeData.logsByDate, matrixYear, matrixMonth),
    [activeData.logsByDate, matrixYear, matrixMonth]
  );

  const peerLogsList = useMemo(() => {
    const activeUid = activeProfile.userId || currentUserId;
    return squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== activeUid)
      .map((uid) => datasetsByUser[uid]?.logsByDate)
      .filter((logs): logs is Record<string, DailyLog> => Boolean(logs));
  }, [activeProfile.userId, currentUserId, datasetsByUser, squadMembers]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Boxes, Curves, Life Balance &amp; 40-Week Consistency
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold leading-tight mt-0.5">
            Tracking Record
          </h1>
        </div>

        <div
          className="flex flex-wrap gap-1 p-1 rounded-full border"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              { id: 'record', label: 'Per-Habit Record' },
              { id: 'status', label: 'Status & Focus' },
              { id: 'matrix', label: 'Monthly Matrix' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSubTab(st.id)}
              className="tactile-btn px-3.5 py-1.5 rounded-full text-xs font-semibold"
              style={
                subTab === st.id
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'record' && (
        <div className="space-y-5">
          <PerHabitTrackingSubTab monthStats={monthStats} />

          {/* Long-Term SoftHour Overview: 40-Week Consistency + Life Balance Rings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8">
              <Consistency40WeekCard
                selectedDate={selectedDate}
                logsByDate={activeData.logsByDate}
                onSelectDate={setSelectedDate}
              />
            </div>
            <div className="lg:col-span-4">
              <LifeBalanceCard
                selectedDate={selectedDate}
                logsByDate={activeData.logsByDate}
              />
            </div>
          </div>

          {/* 14-Week Interactive Habit Square Board + 7-Day Momentum Curve */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8">
              <HabitSquareBoard
                focus={squareFocus}
                onChangeFocus={setSquareFocus}
                selectedDate={selectedDate}
                logsByDate={activeData.logsByDate}
                peerLogsList={peerLogsList}
                onSelectDate={setSelectedDate}
              />
            </div>
            <div className="lg:col-span-4">
              <ThisWeekCard
                selectedDate={selectedDate}
                logsByDate={activeData.logsByDate}
                onSelectDate={setSelectedDate}
              />
            </div>
          </div>
        </div>
      )}

      {subTab === 'status' && (
        <StatusSubTab
          todayEval={todayEval}
          weekly={weekly}
          monthStats={monthStats}
          matrixMonth={matrixMonth}
        />
      )}

      {subTab === 'matrix' && (
        <MonthlyMatrixSubTab
          matrixMonth={matrixMonth}
          matrixYear={matrixYear}
          setMatrixMonth={setMatrixMonth}
          setMatrixYear={setMatrixYear}
          monthStats={monthStats}
        />
      )}
    </div>
  );
}
