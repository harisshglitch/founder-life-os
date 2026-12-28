import { useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';

interface SkillsViewProps {
  embedded?: boolean;
}

/**
 * Simple, zero-clutter Skills checklist:
 * - Add as many skills to master as you want in one line (no categories, no focus timer)
 * - Tick each skill off with 1 tap
 */
export function SkillsView({ embedded = false }: SkillsViewProps) {
  const { activeData, myProfile, isReadOnly, upsertSkill, toggleSkill, deleteSkill } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'learning' | 'mastered'>('all');
  const [skillName, setSkillName] = useState('');

  const skills = activeData.skills;
  const completedCount = skills.filter((s) => s.completed).length;
  const pct = skills.length ? Math.round((completedCount / skills.length) * 100) : 0;

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !skillName.trim()) return;
    upsertSkill({
      name: skillName.trim(),
      category: 'General',
      targetDate: null,
      notes: '',
      completed: false,
      completedAt: null,
    });
    setSkillName('');
    playChime('tick', myProfile.soundMuted);
  };

  const visible = skills.filter((s) =>
    filter === 'learning' ? !s.completed : filter === 'mastered' ? s.completed : true
  );

  return (
    <section className={`space-y-4 ${embedded ? '' : 'max-w-3xl mx-auto'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`font-editorial font-semibold leading-tight ${embedded ? 'text-2xl' : 'text-3xl'}`}>
            Skills to Master
          </h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {completedCount} of {skills.length} completed
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `All (${skills.length})` },
                { id: 'learning', label: `To Learn (${skills.length - completedCount})` },
                { id: 'mastered', label: `Done (${completedCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className="tactile-btn px-3 py-1 rounded-full text-xs font-semibold"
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
          <ProgressRing pct={pct} size={46} stroke={4} color="var(--success)" />
        </div>
      </div>

      {!isReadOnly && (
        <SurfaceCard className="p-4 rounded-[22px]">
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              placeholder="Add any skill to master..."
              aria-label="New skill name"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border text-base sm:text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="submit"
              className="tactile-btn px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </form>
        </SurfaceCard>
      )}

      <SurfaceCard className="rounded-[24px] p-3 sm:p-4">
        {visible.length === 0 ? (
          <p className="text-xs text-center py-7" style={{ color: 'var(--text-muted)' }}>
            {skills.length === 0
              ? 'Add any skill you want to master above and tick it off when done.'
              : 'No skills in this filter.'}
          </p>
        ) : (
          <div className="space-y-2">
            {visible.map((sk) => (
              <div
                key={sk.id}
                className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl border transition-colors"
                style={{
                  background: sk.completed
                    ? 'color-mix(in srgb, var(--success) 7%, var(--bg-elevated))'
                    : 'var(--bg-elevated)',
                  borderColor: sk.completed
                    ? 'color-mix(in srgb, var(--success) 35%, transparent)'
                    : 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  disabled={isReadOnly}
                  aria-label={`Toggle skill ${sk.name}`}
                  onClick={() => {
                    toggleSkill(sk.id);
                    playChime(sk.completed ? 'tick' : 'celebrate', myProfile.soundMuted);
                  }}
                  className="flex items-center gap-3 text-left flex-1 min-w-0 disabled:opacity-75"
                >
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                      sk.completed ? 'met-pop' : ''
                    }`}
                    style={
                      sk.completed
                        ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#ffffff' }
                        : { background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }
                    }
                  >
                    {sk.completed && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span
                    className={`text-sm font-medium truncate ${
                      sk.completed ? 'line-through opacity-60' : ''
                    }`}
                  >
                    {sk.name}
                  </span>
                </button>

                {sk.completed && sk.completedAt && (
                  <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--success)' }}>
                    {sk.completedAt}
                  </span>
                )}

                {!isReadOnly && (
                  <button
                    type="button"
                    aria-label={`Delete ${sk.name}`}
                    onClick={() => deleteSkill(sk.id)}
                    className="tactile-btn p-1.5 rounded-lg opacity-70 hover:opacity-100"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </section>
  );
}
