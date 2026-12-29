import { useMemo, useState, type FormEvent } from 'react';
import { Heart, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { HeroGlassSculpture } from '../../components/HeroGlassSculpture';
import { PrivacyLockedCard } from '../../components/PrivacyLockedCard';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { MONEY_CATEGORIES, MONTH_NAMES } from '../../lib/constants';
import { getMonthDates, getSelectableYears, parseDateStr } from '../../lib/dates';
import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';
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
  // Days with a logged expense, so a "no-spend" mark that contradicts a real expense is visible
  const expenseDaySet = useMemo(
    () => new Set(monthEntries.filter((e) => e.entryType === 'expense').map((e) => e.entryDate)),
    [monthEntries]
  );
  // Monday-first calendar offset (0 = Monday ... 6 = Sunday)
  const leadingBlanks = monthDates.length > 0 ? (parseDateStr(monthDates[0]).getDay() + 6) % 7 : 0;
  const yearOptions = useMemo(
    () => getSelectableYears(activeData.moneyEntries.map((m) => m.entryDate), [year]),
    [activeData.moneyEntries, year]
  );
  const MAX_JAR_AMOUNT = 9_999_999_999;

  // Enforce privacy screen when viewing a squadmate who keeps Money private
  if (isReadOnly && !activeProfile.shareMoney) {
    return <PrivacyLockedCard ownerName={activeProfile.displayName} moduleName="Money" />;
  }

  const handleAddEntry = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    const amt = Number(entryForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    // Save inside the currently viewed month if the user browsed away from selectedDate's month
    const entryDate = selectedDate.startsWith(monthPrefix) ? selectedDate : `${monthPrefix}-01`;
    addMoneyEntry({
      entryDate,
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
    <div className="space-y-5">
      {/* Money Hero with Floating 3D Translucent Glass Coins (00:08-00:11) */}
      <section className="surface-card rounded-[26px] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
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
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold">
            {MONTH_NAMES[month0]} {year}
          </h1>
          <div className="flex gap-2 pt-1">
            <select
              aria-label="Money month"
              value={month0}
              onChange={(e) => setMonth0(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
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
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
        <HeroGlassSculpture variant="coins" />
      </section>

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
              const clipId = `mason-clip-${jar.id}`;
              const fillY = 128 - (pct / 100) * 86;
              return (
                <div
                  key={jar.id}
                  onPointerMove={(e) => applyCardTilt3D(e, 4.5)}
                  onPointerLeave={resetCardTilt3D}
                  className="card-3d p-4 rounded-2xl border flex flex-col items-center gap-3 relative"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="w-full flex items-center justify-between relative z-10">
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

                  {/* 3D Illustrated Glass Mason Jar (Amber 00:10-00:11) */}
                  <svg viewBox="0 0 110 140" className="w-[104px] h-[132px] select-none relative z-10 depth-3d-mid" aria-hidden="true">
                    <defs>
                      <clipPath id={clipId}>
                        <path d="M22 40 Q22 32 32 30 L78 30 Q88 32 88 40 L88 118 Q88 128 76 128 L34 128 Q22 128 22 118 Z" />
                      </clipPath>
                    </defs>
                    {/* Ground shadow */}
                    <ellipse cx="55" cy="133" rx="31" ry="4" fill="rgba(24, 36, 30, 0.14)" />
                    {/* Silver Screw-Top Mason Lid */}
                    <rect x="33" y="8" width="44" height="12" rx="3" fill="#c9ced4" stroke="#8b949e" strokeWidth="1.2" />
                    <line x1="34" y1="12" x2="76" y2="12" stroke="#ffffff" strokeWidth="1.2" opacity="0.65" />
                    <line x1="34" y1="16" x2="76" y2="16" stroke="#78808a" strokeWidth="0.9" opacity="0.55" />
                    <rect x="36" y="20" width="38" height="8" rx="2" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1.2" />
                    {/* Jar Glass Body */}
                    <path
                      d="M20 40 Q20 30 32 28 L78 28 Q90 30 90 40 L90 119 Q90 130 76 130 L34 130 Q20 130 20 119 Z"
                      fill="var(--bg-surface)"
                      fillOpacity="0.65"
                      stroke="var(--border-strong)"
                      strokeWidth="1.6"
                    />
                    {/* Animated Wavy Fill Clipped Inside Jar */}
                    <g clipPath={`url(#${clipId})`}>
                      <g style={{ transform: `translateY(${fillY}px)`, transition: 'transform 0.65s var(--ease-spring)' }}>
                        {pct > 0 && (
                          <>
                            <svg x="0" y="-7" width="220" height="14" className="water-wave-track">
                              <path
                                d="M0 7 Q28 2 55 7 T110 7 T165 7 T220 7 L220 14 L0 14 Z"
                                fill={jar.color || '#4da87a'}
                                opacity="0.58"
                              />
                            </svg>
                            <rect x="0" y="0" width="110" height="110" fill={jar.color || '#4da87a'} opacity="0.82" />
                          </>
                        )}
                      </g>
                    </g>
                    {/* Glass Specular Reflections */}
                    <path d="M28 44 L28 114" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
                    <path d="M82 48 L82 108" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.26" />
                    {/* Centered Percentage Pill */}
                    <rect x="37" y="72" width="36" height="20" rx="10" fill="rgba(18, 24, 34, 0.56)" />
                    <text x="55" y="85" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff" className="tabular-nums">
                      {pct}%
                    </text>
                  </svg>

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
                        aria-label={`Amount for ${jar.name}`}
                        value={dep}
                        onChange={(e) => setDepositInputs((prev) => ({ ...prev, [jar.id]: e.target.value }))}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border text-xs tabular-nums outline-none"
                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                      />
                      <button
                        type="button"
                        aria-label={`Withdraw from ${jar.name}`}
                        disabled={jar.currentAmount <= 0}
                        onClick={() => {
                          const amt = Math.max(0, Number(dep) || 0);
                          if (!amt) return;
                          const next = Math.max(0, Number((jar.currentAmount - amt).toFixed(2)));
                          upsertSavingsJar({ ...jar, currentAmount: next });
                          playChime('tick', myProfile.soundMuted);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold border disabled:opacity-40"
                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                      >
                        - Withdraw
                      </button>
                      <button
                        type="button"
                        aria-label={`Add to ${jar.name}`}
                        onClick={() => {
                          const amt = Math.max(0, Number(dep) || 0);
                          if (!amt) return;
                          const next = Math.min(MAX_JAR_AMOUNT, Number((jar.currentAmount + amt).toFixed(2)));
                          upsertSavingsJar({ ...jar, currentAmount: next });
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
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
              <span
                key={wd}
                aria-hidden="true"
                className="text-center text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                {wd}
              </span>
            ))}
            {Array.from({ length: leadingBlanks }, (_, i) => (
              <span key={`blank-${i}`} aria-hidden="true" />
            ))}
            {monthDates.map((d, idx) => {
              const marked = noSpendSet.has(d);
              const hasExpense = expenseDaySet.has(d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={isReadOnly}
                  aria-label={`${d}${marked ? ' no-spend day' : ''}${hasExpense ? ', has expenses' : ''}`}
                  title={hasExpense ? 'An expense is logged on this day' : undefined}
                  onClick={() => {
                    toggleNoSpendDay(d);
                    playChime('tick', myProfile.soundMuted);
                  }}
                  className={`tactile-btn relative aspect-square rounded-xl border text-xs font-bold tabular-nums flex flex-col items-center justify-center gap-0.5 transition disabled:cursor-default ${marked ? 'met-pop' : ''}`}
                  style={
                    marked
                      ? {
                          background: 'var(--success-soft)',
                          borderColor: hasExpense ? 'var(--warning)' : 'var(--success)',
                          color: 'var(--success)',
                        }
                      : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }
                  }
                >
                  {marked && <Heart className="w-3 h-3 fill-current" />}
                  <span>{idx + 1}</span>
                  {hasExpense && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                      style={{ background: 'var(--warning)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: 'var(--warning)' }} />
            Dot = an expense is logged that day
          </p>
        </SurfaceCard>
      </div>
    </div>
  );
}
