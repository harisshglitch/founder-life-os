import { useMemo, useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { parseDateStr } from '../../lib/dates';
import {
  computeMonthStats,
  computeWeeklyAnalytics,
  evaluateDay,
  getDayLogSafe,
} from '../../lib/scoring';
import { HabitBoxesSubTab } from './HabitBoxesSubTab';
import { MonthlyMatrixSubTab } from './MonthlyMatrixSubTab';
import { StatusSubTab } from './StatusSubTab';

export function ProgressView() {
  const { activeData, selectedDate } = useWorkspace();
  const [subTab, setSubTab] = useState<'status' | 'matrix' | 'boxes'>('status');

  const initialD = parseDateStr(selectedDate);
  const [matrixMonth, setMatrixMonth] = useState(() => initialD.getMonth());
  const [matrixYear, setMatrixYear] = useState(() => initialD.getFullYear());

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Volume-Weighted Performance Engine
          </p>
          <h1 className="font-editorial text-3xl font-semibold">Progress &amp; Diagnostics</h1>
        </div>

        <div
          className="flex flex-wrap gap-1 p-1 rounded-xl border"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              { id: 'status', label: 'Status & Improvement' },
              { id: 'matrix', label: 'Monthly Matrix' },
              { id: 'boxes', label: 'Habit Boxes & Graphs' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSubTab(st.id)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition"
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

      {subTab === 'boxes' && <HabitBoxesSubTab monthStats={monthStats} />}
    </div>
  );
}
