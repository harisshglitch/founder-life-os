import { useMemo, useState, type FormEvent } from 'react';
import { Award, Check, Edit3, Trash2 } from 'lucide-react';
import { HeroGlassSculpture } from '../../components/HeroGlassSculpture';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { SKILL_CATEGORIES } from '../../lib/constants';
import { formatMinsToHm } from '../../lib/scoring';
import { FocusTimerCard } from './FocusTimerCard';

export function SkillsView() {
  const {
    activeData,
    myProfile,
    selectedDate,
    isReadOnly,
    updateDayLog,
    upsertSkill,
    toggleSkill,
    deleteSkill,
  } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'learning' | 'mastered'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: SKILL_CATEGORIES[0] as string,
    targetDate: '',
    notes: '',
  });

  const skills = activeData.skills;
  const masteredCount = skills.filter((s) => s.completed).length;
  const masteryPct = skills.length ? Math.round((masteredCount / skills.length) * 100) : 0;

  // Aggregate total Extra Learning minutes linked to each skill
  const minsBySkill = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of Object.values(activeData.logsByDate)) {
      if (log.extraSkillId && log.extraMin > 0) {
        map[log.extraSkillId] = (map[log.extraSkillId] || 0) + log.extraMin;
      }
    }
    return map;
  }, [activeData.logsByDate]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !form.name.trim()) return;
    const existing = editingId ? skills.find((s) => s.id === editingId) : undefined;
    upsertSkill({
      id: editingId ?? undefined,
      name: form.name.trim(),
      category: form.category,
      targetDate: form.targetDate || null,
      notes: form.notes.trim(),
      completed: existing?.completed ?? false,
      completedAt: existing?.completedAt ?? null,
    });
    setEditingId(null);
    setForm({ name: '', category: SKILL_CATEGORIES[0], targetDate: '', notes: '' });
    playChime('tick', myProfile.soundMuted);
  };

  const visible = skills.filter((s) =>
    filter === 'learning' ? !s.completed : filter === 'mastered' ? s.completed : true
  );

  return (
    <div className="space-y-5">
      {/* Work & Skills Hero with Floating 3D Workspace Glass Cards (00:15-00:16) */}
      <section className="surface-card rounded-[26px] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Focus Timer &amp; Founder Roadmap
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold leading-tight">Work &amp; Skills</h1>
          <div className="flex items-center gap-3 pt-1">
            <ProgressRing pct={masteryPct} size={46} stroke={4.5} color="var(--success)" />
            <div className="text-xs">
              <p className="font-bold">
                {masteredCount} / {skills.length} Skills Mastered
              </p>
              <p style={{ color: 'var(--text-muted)' }}>Focus timer logs directly into Extra Learning or College Study</p>
            </div>
          </div>
        </div>
        <HeroGlassSculpture variant="work" />
      </section>

      {/* Clean 2-Column Work Studio: Left = Add Skill & Roadmap | Right = 3D Circular Focus Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {!isReadOnly && (
            <SurfaceCard className="p-5">
              <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <input
                  placeholder="Skill name (e.g., C++, Quantitative Trading, Sales...)"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="lg:col-span-2 px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  {SKILL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="Target mastery date"
                  value={form.targetDate}
                  onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                  className="px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="submit"
                  className="tactile-btn px-4 py-2 rounded-xl text-xs font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {editingId ? 'Update Skill' : '+ Add Skill'}
                </button>
                <input
                  placeholder="Optional sub-topics, resources, or milestones..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="sm:col-span-2 lg:col-span-5 px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </form>
            </SurfaceCard>
          )}
        </div>

        <div className="lg:col-span-4">
          <FocusTimerCard
            disabled={isReadOnly}
            onLogExtra={(mins) => {
              updateDayLog(selectedDate, (cur) => ({ ...cur, extraMin: cur.extraMin + mins }));
              playChime('celebrate', myProfile.soundMuted);
            }}
            onLogCollege={(mins) => {
              updateDayLog(selectedDate, (cur) => ({ ...cur, collegeMin: cur.collegeMin + mins }));
              playChime('celebrate', myProfile.soundMuted);
            }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: `All (${skills.length})` },
            { id: 'learning', label: `Learning (${skills.length - masteredCount})` },
            { id: 'mastered', label: `Mastered (${masteredCount})` },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold transition"
            style={
              filter === f.id
                ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <SurfaceCard className="p-8 text-center text-xs" >
          <p style={{ color: 'var(--text-muted)' }}>No skills in this filter yet.</p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visible.map((sk, idx) => {
            const loggedMins = minsBySkill[sk.id] || 0;
            return (
              <SurfaceCard
                key={sk.id}
                bento
                met={sk.completed}
                tileIndex={idx}
                className="p-4 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      toggleSkill(sk.id);
                      playChime(sk.completed ? 'tick' : 'celebrate', myProfile.soundMuted);
                    }}
                    className="flex items-start gap-3 text-left flex-1"
                  >
                    <span
                      className="mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                      style={
                        sk.completed
                          ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#fff' }
                          : { borderColor: 'var(--border-strong)' }
                      }
                    >
                      {sk.completed && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div>
                      <h2 className="font-editorial text-xl font-semibold">{sk.name}</h2>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                          style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                        >
                          {sk.category}
                        </span>
                        {loggedMins > 0 && (
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-full font-semibold tabular-nums"
                            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                          >
                            {formatMinsToHm(loggedMins)} logged
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {!isReadOnly && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${sk.name}`}
                        onClick={() => {
                          setEditingId(sk.id);
                          setForm({
                            name: sk.name,
                            category: sk.category,
                            targetDate: sk.targetDate || '',
                            notes: sk.notes || '',
                          });
                        }}
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${sk.name}`}
                        onClick={() => deleteSkill(sk.id)}
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {sk.notes && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {sk.notes}
                  </p>
                )}

                <div
                  className="flex items-center justify-between pt-2 border-t text-[11px]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>
                    {sk.targetDate ? `Target: ${sk.targetDate}` : 'No target date'}
                  </span>
                  {sk.completed ? (
                    <span className="font-bold flex items-center gap-1" style={{ color: 'var(--success)' }}>
                      <Award className="w-3.5 h-3.5" /> Mastered {sk.completedAt}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--warning)' }}>In Progress</span>
                  )}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
