import { useState, type FormEvent } from 'react';
import { Award, Check, Plus, Trash2, X } from 'lucide-react';
import { HeroGlassSculpture } from '../../components/HeroGlassSculpture';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { makeUuid } from '../../lib/backup';
import { getSelectableYears, todayDateStr } from '../../lib/dates';
import type { BucketListItem } from '../../types/domain';
import { CountdownCard } from '../today/CountdownCard';

export function GoalsView() {
  const {
    activeData,
    activeProfile,
    myProfile,
    isReadOnly,
    updateProfile,
    upsertGoal,
    deleteGoal,
    upsertBucketItem,
    deleteBucketItem,
  } = useWorkspace();

  const [year, setYear] = useState(() => new Date().getFullYear());
  const [quarterFilter, setQuarterFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [goalForm, setGoalForm] = useState({ title: '', quarter: 1 as 1 | 2 | 3 | 4, category: 'Founder' });
  const [stepDrafts, setStepDrafts] = useState<Record<string, string>>({});
  const [bucketTitle, setBucketTitle] = useState('');
  const [stampedModal, setStampedModal] = useState<BucketListItem | null>(null);

  const yearGoals = activeData.goals.filter(
    (g) => g.year === year && (quarterFilter === 0 || g.quarter === quarterFilter)
  );
  const yearBucket = activeData.bucketListItems
    .filter((b) => b.year === year)
    .sort((a, b) => a.position - b.position);
  const bucketDone = yearBucket.filter((b) => b.completed).length;
  const yy = String(year).slice(-2);
  const currentYear = new Date().getFullYear();
  const yearOptions = getSelectableYears(
    [],
    [
      ...activeData.goals.map((g) => g.year),
      ...activeData.bucketListItems.map((b) => b.year),
      year,
      currentYear + 1,
    ]
  );

  const handleAddGoal = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !goalForm.title.trim()) return;
    upsertGoal({
      year,
      quarter: goalForm.quarter,
      title: goalForm.title.trim(),
      category: goalForm.category,
      status: 'active',
      progressPct: 0,
      nextSteps: [],
      notes: '',
    });
    setGoalForm({ ...goalForm, title: '' });
    playChime('tick', myProfile.soundMuted);
  };

  const handleAddBucket = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !bucketTitle.trim()) return;
    const maxPos = yearBucket.reduce((m, item) => Math.max(m, item.position), 0);
    upsertBucketItem({
      year,
      position: maxPos + 1,
      title: bucketTitle.trim(),
      completed: false,
      completedAt: null,
      memoryNote: '',
    });
    setBucketTitle('');
    playChime('tick', myProfile.soundMuted);
  };

  return (
    <div className="space-y-6">
      {/* Goals Hero + Pinned SoftHour Countdown Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-8 surface-card rounded-[26px] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              Where You&apos;re Headed
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold">
              Goals &amp; {yy} Things for {year}
            </h1>
            <div className="pt-1">
              <select
                aria-label="Goals year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-bold outline-none"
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
          <HeroGlassSculpture variant="bars" />
        </section>

        <div className="lg:col-span-4">
          <CountdownCard
            title={activeProfile.countdownTitle}
            targetDate={activeProfile.countdownDate}
            disabled={isReadOnly}
            onSave={(countdownTitle, countdownDate) =>
              updateProfile({ countdownTitle, countdownDate })
            }
          />
        </div>
      </div>

      {/* Quarter Filter & Add Form */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([0, 1, 2, 3, 4] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuarterFilter(q)}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold"
              style={
                quarterFilter === q
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
              }
            >
              {q === 0 ? 'All Quarters' : `Q${q}`}
            </button>
          ))}
        </div>
      </div>

      {!isReadOnly && (
        <SurfaceCard className="p-4">
          <form onSubmit={handleAddGoal} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              placeholder="Goal title (e.g., Run a 10K race, Launch MVP)"
              value={goalForm.title}
              onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
              className="lg:col-span-2 px-3.5 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <select
              value={goalForm.quarter}
              onChange={(e) => setGoalForm({ ...goalForm, quarter: Number(e.target.value) as 1 | 2 | 3 | 4 })}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <option value={1}>Q1 (Jan–Mar)</option>
              <option value={2}>Q2 (Apr–Jun)</option>
              <option value={3}>Q3 (Jul–Sep)</option>
              <option value={4}>Q4 (Oct–Dec)</option>
            </select>
            <input
              placeholder="Category"
              value={goalForm.category}
              onChange={(e) => setGoalForm({ ...goalForm, category: e.target.value })}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              + Add Goal
            </button>
          </form>
        </SurfaceCard>
      )}

      {/* Quarterly Goals Grid */}
      {yearGoals.length === 0 ? (
        <SurfaceCard className="p-6 text-center text-xs">
          <p style={{ color: 'var(--text-muted)' }}>No quarterly goals set for {year} yet.</p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {yearGoals.map((g, idx) => (
            <SurfaceCard
              key={g.id}
              bento
              met={g.progressPct >= 100}
              tileIndex={idx}
              className="p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mb-1"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    Q{g.quarter} · {g.category}
                  </span>
                  <h2 className="font-editorial text-xl font-semibold">{g.title}</h2>
                </div>
                {!isReadOnly && (
                  <button
                    type="button"
                    aria-label={`Delete goal ${g.title}`}
                    onClick={() => deleteGoal(g.id)}
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Progress Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold tabular-nums">
                  <span style={{ color: 'var(--text-muted)' }}>Progress</span>
                  <span style={{ color: g.progressPct >= 100 ? 'var(--success)' : 'var(--accent)' }}>
                    {g.progressPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={isReadOnly}
                  value={g.progressPct}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    upsertGoal({ ...g, progressPct: pct, status: pct >= 100 ? 'completed' : 'active' });
                  }}
                  className="w-full"
                />
              </div>

              {/* Next Small Steps */}
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Next Small Steps
                </p>
                {g.nextSteps.map((st) => (
                  <div key={st.id} className="flex items-center justify-between text-xs gap-2">
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        const nextSteps = g.nextSteps.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x));
                        const pct = Math.round((nextSteps.filter((x) => x.done).length / nextSteps.length) * 100);
                        upsertGoal({
                          ...g,
                          nextSteps,
                          progressPct: pct,
                          status: pct >= 100 ? 'completed' : 'active',
                        });
                      }}
                      className="flex items-center gap-2 text-left flex-1"
                    >
                      <span
                        className="w-4 h-4 rounded border flex items-center justify-center shrink-0"
                        style={
                          st.done
                            ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#fff' }
                            : { borderColor: 'var(--border-strong)' }
                        }
                      >
                        {st.done && <Check className="w-3 h-3" />}
                      </span>
                      <span className={st.done ? 'line-through opacity-60' : ''}>{st.text}</span>
                    </button>
                    {!isReadOnly && (
                      <button
                        type="button"
                        aria-label={`Delete step ${st.text}`}
                        onClick={() => {
                          const nextSteps = g.nextSteps.filter((x) => x.id !== st.id);
                          const pct =
                            nextSteps.length > 0
                              ? Math.round((nextSteps.filter((x) => x.done).length / nextSteps.length) * 100)
                              : g.progressPct;
                          upsertGoal({
                            ...g,
                            nextSteps,
                            progressPct: pct,
                            status: pct >= 100 ? 'completed' : 'active',
                          });
                        }}
                        className="tactile-btn p-1 rounded-full shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                {!isReadOnly && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = (stepDrafts[g.id] || '').trim();
                      if (!text) return;
                      const nextSteps = [...g.nextSteps, { id: makeUuid(), text, done: false }];
                      const pct = Math.round((nextSteps.filter((x) => x.done).length / nextSteps.length) * 100);
                      upsertGoal({
                        ...g,
                        nextSteps,
                        progressPct: pct,
                        status: pct >= 100 ? 'completed' : 'active',
                      });
                      setStepDrafts((prev) => ({ ...prev, [g.id]: '' }));
                    }}
                    className="flex gap-1.5 pt-1"
                  >
                    <input
                      placeholder="Add next small step..."
                      value={stepDrafts[g.id] || ''}
                      onChange={(e) => setStepDrafts((prev) => ({ ...prev, [g.id]: e.target.value }))}
                      className="flex-1 px-2.5 py-1 rounded-lg border text-xs outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg text-xs font-bold"
                      style={{ background: 'var(--bg-elevated)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      {/* Annual Bucket List Stamp Book */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              Annual Stamp Book
            </p>
            <h2 className="font-editorial text-2xl font-semibold">
              {yy} Things for {year} ({bucketDone}/{yearBucket.length} Stamped)
            </h2>
          </div>
          {!isReadOnly && (
            <form onSubmit={handleAddBucket} className="flex gap-2">
              <input
                placeholder="Add bucket list item..."
                value={bucketTitle}
                onChange={(e) => setBucketTitle(e.target.value)}
                className="px-3.5 py-1.5 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Add Stamp
              </button>
            </form>
          )}
        </div>

        {yearBucket.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Add memorable milestones and experiences you want to stamp off in {year}.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {yearBucket.map((item, idx) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl border flex flex-col gap-2 transition"
                style={{
                  background: item.completed ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: item.completed ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
               <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => {
                    const nextDone = !item.completed;
                    const updated: BucketListItem = {
                      ...item,
                      completed: nextDone,
                      completedAt: nextDone
                        ? year < currentYear
                          ? `${year}-12-31`
                          : todayDateStr()
                        : null,
                    };
                    upsertBucketItem(updated);
                    if (nextDone) {
                      playChime('celebrate', myProfile.soundMuted);
                      setStampedModal(updated);
                    }
                  }}
                  className="flex items-center gap-3 text-left flex-1 min-w-0"
                >
                  <span
                    className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0"
                    style={
                      item.completed
                        ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }
                    }
                  >
                    {item.completed ? <Award className="w-4 h-4" /> : idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-xs font-semibold truncate ${item.completed ? 'line-through' : ''}`}>
                      {item.title}
                    </p>
                    {item.completedAt && (
                      <p className="text-[10px]" style={{ color: 'var(--accent)' }}>
                        Stamped {item.completedAt}
                      </p>
                    )}
                  </div>
                </button>
                {!isReadOnly && (
                  <button
                    type="button"
                    aria-label={`Delete bucket item ${item.title}`}
                    onClick={() => deleteBucketItem(item.id)}
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
               </div>
                {item.completed && (isReadOnly ? item.memoryNote : true) && (
                  <input
                    aria-label={`Memory note for ${item.title}`}
                    disabled={isReadOnly}
                    maxLength={280}
                    placeholder="Add a memory note..."
                    value={item.memoryNote}
                    onChange={(e) => upsertBucketItem({ ...item, memoryNote: e.target.value })}
                    className="w-full px-2.5 py-1 rounded-lg border text-base sm:text-[11px] outline-none disabled:opacity-75"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      {/* Celebratory Stamp Toast Card */}
      {stampedModal && (
        <SurfaceCard className="p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Stamp Collected
              </p>
              <p className="font-editorial text-lg font-semibold">{stampedModal.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStampedModal(null)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold"
            style={{ background: 'var(--bg-elevated)' }}
          >
            Dismiss
          </button>
        </SurfaceCard>
      )}
    </div>
  );
}
