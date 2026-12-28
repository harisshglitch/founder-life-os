import { LibraryView } from './LibraryView';
import { SkillsView } from '../skills/SkillsView';

/**
 * Unified "Library & Skills" hub:
 * - Top: Warm Walnut 3D Bookshelf with 1-line quick add and 1-tap finished check-off
 * - Bottom: Simple Skills to Master tick-box checklist (zero categories, zero focus timer)
 */
export function LibrarySkillsView() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
          Reading &amp; Mastery
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold leading-tight mt-0.5">
          Library &amp; Skills
        </h1>
      </div>

      <LibraryView embedded />

      <div className="border-t pt-6" style={{ borderColor: 'var(--border-subtle)' }}>
        <SkillsView embedded />
      </div>
    </div>
  );
}
