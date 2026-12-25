import { useMemo, useState, type FormEvent } from 'react';
import { Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { PrivacyLockedCard } from '../../components/PrivacyLockedCard';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { MONEY_CATEGORIES, MONTH_NAMES } from '../../lib/constants';
import { getMonthDates, parseDateStr } from '../../lib/dates';
import type { MoneyEntryType } from '../../types/domain';

export function MoneyView() {
  const {
    activeData,
    activeProfile,
    myProfile,
    selectedDate,
    isReadOnly,
    addMoneyEntry,
    deleteMoneyEntry,
    upsertSavingsJar,
    deleteSavingsJar,
    toggleNoSpendDay,
  } = useWorkspace();

  const curD = parseDateStr(selectedDate);
  const [month0, setMonth0] = useState(() => curD.getMonth());
  const [year, setYear] = useState(() => curD.getFullYear());

  const [entryForm, setEntryForm] = useState({
    entryType: 'expense' as MoneyEntryType,
    amount: '',
    category: MONEY_CATEGORIES[0] as string,
    note: '',
  });

  const [jarForm, setJarForm] = useState({ name: '', targetAmount: '10000' });
  const [depositInputs, setDepositInputs] = useState<Record<string, string>>({});

  const currency = activeProfile.currency || '₹';
  const monthPrefix = `${year}-${String(month0 + 1).padStart(2, '0')}`;
  const monthDates = useMemo(() => getMonthDates(year, month0), [year, month0]);

  const monthEntries = useMemo(
    () => activeData.moneyEntries.filter((e) => e.entryDate.startsWith(monthPrefix)),
    [activeData.moneyEntries, monthPrefix]
  );

  const totalExpense = useMemo(
    () => monthEntries.filter((e) => e.entryType === 'expense').reduce((s, e) => s + e.amount, 0),
    [monthEntries]
  );
  const totalIncome = useMemo(
    () => monthEntries.filter((e) => e.entryType === 'income').reduce((s, e) => s + e.amount, 0),
    [monthEntries]
  );

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of monthEntries) {
      if (e.entryType !== 'expense') continue;
      map[e.category] = (map[e.category] || 0) + e.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [monthEntries]);

  const noSpendSet = useMemo(() => new Set(activeData.noSpendDays), [activeData.noSpendDays]);
  const monthNoSpendCount = monthDates.filter((d) => noSpendSet.has(d)).length;

  // Enforce privacy screen when viewing a squadmate who keeps Money private
  if (isReadOnly && !activeProfile.shareMoney) {
    return <PrivacyLockedCard ownerName={activeProfile.displayName} moduleName="Money" />;
  }

  const handleAddEntry = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    const amt = Number(entryForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    addMoneyEntry({
      entryDate: selectedDate,
      entryType: entryForm.entryType,
      amount: Number(amt.toFixed(2)),
      category: entryForm.category,
      note: entryForm.note.trim(),
    });
    setEntryForm({ ...entryForm, amount: '', note: '' });
    playChime('tick', myProfile.soundMuted);
  };

  const handleAddJar = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !jarForm.name.trim()) return;
    const target = Math.max(1, Number(jarForm.targetAmount) || 10000);
    upsertSavingsJar({
      name: jarForm.name.trim(),
      targetAmount: target,
      currentAmount: 0,
      color: '#4da87a',
    });
    setJarForm({ name: '', targetAmount: '10000' });
    playChime('tick', myProfile.soundMuted);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              Spending, Savings Jars &amp; No-Spend Days
            </p>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              {activeProfile.shareMoney ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {activeProfile.shareMoney ? 'Shared Read-Only' : 'Private'}
            </span>
          </div>
          <h1 className="font-editorial text-3xl font-semibold">
            {MONTH_NAMES[month0]} {year}
          </h1>
        </div>

        <div className="flex gap-2">
          <select
            aria-label="Money month"
            value={month0}
            onChange={(e) => setMonth0(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold outline-none"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Money year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold outline-none"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {[2025, 2026, 2027, 2028, 2029, 2030].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SurfaceCard className="p-5">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Month Spending
          </p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {currency}
            {totalExpense.toLocaleString()}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Month Income
          </p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums" style={{ color: 'var(--success)' }}>
            {currency}
            {totalIncome.toLocaleString()}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            No-Spend Days ({MONTH_NAMES[month0].slice(0, 3)})
          </p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums" style={{ color: 'var(--accent)' }}>
            {monthNoSpendCount} / {monthDates.length}
          </p>
        </SurfaceCard>
      </div>

      {/* Illustrated Savings Jars */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              Savings Jars
            </p>
            <h2 className="font-editorial text-2xl font-semibold">Watch Your Goals Fill Up</h2>
          </div>
          {!isReadOnly && (
            <form onSubmit={handleAddJar} className="flex flex-wrap gap-2">
              <input
                placeholder="Jar name (e.g., Runway)"
                value={jarForm.name}
                onChange={(e) => setJarForm({ ...jarForm, name: e.target.value })}
                className="px-3 py-1.5 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                min="1"
                placeholder="Target"
                value={jarForm.targetAmount}
                onChange={(e) => setJarForm({ ...jarForm, targetAmount: e.target.value })}
                className="w-24 px-3 py-1.5 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Jar
              </button>
            </form>
          )}
        </div>

        {activeData.savingsJars.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Create a savings jar to visually track runway, travel, or gear targets.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeData.savingsJars.map((jar) => {
              const pct = Math.min(100, Math.round((jar.currentAmount / Math.max(1, jar.targetAmount)) * 100));
              const dep = depositInputs[jar.id] ?? '500';
              return (
                <div
                  key={jar.id}
                  className="p-4 rounded-2xl border flex flex-col items-center gap-3"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="font-editorial text-lg font-semibold">{jar.name}</span>
                    {!isReadOnly && (
                      <button
                        type="button"
                        aria-label={`Delete jar ${jar.name}`}
                        onClick={() => deleteSavingsJar(jar.id)}
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Mason Jar Illustration */}
                  <div className="flex flex-col items-center">
                    <div
                      className="w-12 h-3 rounded-t-md border-2 border-b-0"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface)' }}
                    />
                    <div
                      className="w-24 h-28 rounded-2xl border-2 relative overflow-hidden"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface)' }}
                    >
                      <div
                        className="absolute bottom-0 inset-x-0 transition-all duration-500"
                        style={{ height: `${pct}%`, background: jar.color || 'var(--success)', opacity: 0.78 }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-full bg-black/25 text-white">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs font-semibold tabular-nums">
                    {currency}
                    {jar.currentAmount.toLocaleString()} / {currency}
                    {jar.targetAmount.toLocaleString()}
                  </p>

                  {!isReadOnly && (
                    <div className="w-full flex gap-1.5">
                      <input
                        type="number"
                        min="1"
                        value={dep}
                        onChange={(e) => setDepositInputs((prev) => ({ ...prev, [jar.id]: e.target.value }))}
                        className="flex-1 px-2.5 py-1 rounded-lg border text-xs tabular-nums outline-none"
                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Math.max(0, Number(dep) || 0);
                          if (!amt) return;
                          upsertSavingsJar({ ...jar, currentAmount: jar.currentAmount + amt });
                          playChime('tick', myProfile.soundMuted);
                        }}
                        className="px-3 py-1 rounded-lg text-xs font-bold"
                        style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                      >
                        + Add
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      {/* Spend Breakdown + No-Spend Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfaceCard className="p-5 space-y-4">
          <h2 className="font-editorial text-xl font-semibold">Entries &amp; Breakdown</h2>

          {!isReadOnly && (
            <form onSubmit={handleAddEntry} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <select
                value={entryForm.entryType}
                onChange={(e) => setEntryForm({ ...entryForm, entryType: e.target.value as MoneyEntryType })}
                className="px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder={`Amount (${currency})`}
                value={entryForm.amount}
                onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                className="px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={entryForm.category}
                onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })}
                className="px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {MONEY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                placeholder="Note..."
                value={entryForm.note}
                onChange={(e) => setEntryForm({ ...entryForm, note: e.target.value })}
                className="px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 py-2 px-3 rounded-xl text-xs font-bold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Add Entry
              </button>
            </form>
          )}

          {/* Category Bars */}
          {byCategory.length > 0 && (
            <div className="space-y-2">
              {byCategory.map(([cat, amt]) => {
                const pct = totalExpense > 0 ? Math.round((amt / totalExpense) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1 text-xs">
                    <div className="flex justify-between tabular-nums">
                      <span>{cat}</span>
                      <span className="font-bold">
                        {currency}
                        {amt.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
                      <div className="h-full" style={{ width: `${pct}%`, background: 'var(--accent)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent Month Transactions */}
          <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scroll">
            {monthEntries.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No entries recorded in {MONTH_NAMES[month0]}.
              </p>
            ) : (
              monthEntries.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-xs"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  <div>
                    <p className="font-semibold">
                      {m.category} {m.note ? `· ${m.note}` : ''}
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {m.entryDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="font-bold tabular-nums"
                      style={{ color: m.entryType === 'income' ? 'var(--success)' : 'var(--text-primary)' }}
                    >
                      {m.entryType === 'income' ? '+' : '-'}
                      {currency}
                      {m.amount.toLocaleString()}
                    </span>
                    {!isReadOnly && (
                      <button
                        type="button"
                        aria-label={`Delete money entry ${m.category}`}
                        onClick={() => deleteMoneyEntry(m.id)}
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </SurfaceCard>

        {/* No-Spend Days Calendar */}
        <SurfaceCard className="p-5 space-y-3">
          <h2 className="font-editorial text-xl font-semibold">No-Spend Days</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {isReadOnly
              ? `Zero-discretionary spend days marked in ${MONTH_NAMES[month0]}.`
              : `Tap any day in ${MONTH_NAMES[month0]} to mark it as a zero-spend day.`}
          </p>
          <div className="grid grid-cols-7 gap-2">
            {monthDates.map((d, idx) => {
              const marked = noSpendSet.has(d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => {
                    toggleNoSpendDay(d);
                    playChime('tick', myProfile.soundMuted);
                  }}
                  className="aspect-square rounded-xl border text-xs font-bold tabular-nums flex items-center justify-center transition disabled:cursor-default"
                  style={
                    marked
                      ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#fff' }
                      : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }
                  }
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
