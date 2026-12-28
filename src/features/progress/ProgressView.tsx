import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { parseDateStr } from '../../lib/dates';
import {
  computeMonthStats,
  computeWeeklyAnalytics,
  evaluateDay,
  getDayLogSafe,
} from '../../lib/scoring';
import { MonthlyMatrixSubTab } from './MonthlyMatrixSubTab';
import { PerHabitTrackingSubTab } from './PerHabitTrackingSubTab';
import { StatusSubTab } from './StatusSubTab';

export function ProgressView() {
  const { activeData, selectedDate } = useWorkspace();
  const [subTab, setSubTab] = useState<'record' | 'status' | 'matrix'>('record');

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Boxes, Curves &amp; Direction for Every Habit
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

      {subTab === 'record' && <PerHabitTrackingSubTab monthStats={monthStats} />}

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
