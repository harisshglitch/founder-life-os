import { useEffect, useState } from 'react';

interface BreatheWidgetProps {
  disabled: boolean;
  onLogMinutes: (mins: number) => void;
}

type PatternId = 'box' | 'calm';

const PATTERNS: Record<PatternId, { label: string; phases: Array<{ name: string; secs: number }> }> = {
  box: {
    label: 'Box',
    phases: [
      { name: 'Inhale', secs: 4 },
      { name: 'Hold', secs: 4 },
      { name: 'Exhale', secs: 4 },
      { name: 'Hold', secs: 4 },
    ],
  },
  calm: {
    label: '4-7-8',
    phases: [
      { name: 'Inhale', secs: 4 },
      { name: 'Hold', secs: 7 },
      { name: 'Exhale', secs: 8 },
    ],
  },
};

export function BreatheWidget({ disabled, onLogMinutes }: BreatheWidgetProps) {
  const [pattern, setPattern] = useState<PatternId>('box');
  const [targetMin, setTargetMin] = useState(5);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= targetMin * 60) {
          setRunning(false);
          return targetMin * 60;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, targetMin]);

  const phases = PATTERNS[pattern].phases;
  const cycleLen = phases.reduce((a, p) => a + p.secs, 0);
  const posInCycle = elapsedSec % cycleLen;
  let acc = 0;
  let activePhase = phases[0];
  for (const p of phases) {
    if (posInCycle < acc + p.secs) {
      activePhase = p;
      break;
    }
    acc += p.secs;
  }

  const remaining = Math.max(0, targetMin * 60 - elapsedSec);
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const expanded = running && (activePhase.name === 'Inhale' || activePhase.name === 'Hold');
  const logMins = elapsedSec >= 60 ? Math.round(elapsedSec / 60) : targetMin;

  return (
    <article
      className="surface-card bento-tile rounded-[24px] p-5 flex flex-col justify-between gap-3"
      style={{ backgroundColor: 'var(--breathe-card-bg)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-editorial text-lg font-semibold leading-tight">Breathe</h3>
        <div className="flex items-center gap-1 shrink-0">
          {(['box', 'calm'] as PatternId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => {
                setPattern(pid);
                setElapsedSec(0);
              }}
              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
              style={
                pattern === pid
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
              }
            >
              {PATTERNS[pid].label}
            </button>
          ))}
        </div>
      </div>

      {/* Concentric Calming Ripples (SoftHour 00:08 Inspired) */}
      <div className="py-1 flex items-center justify-center relative">
        <div
          className="w-[104px] h-[104px] rounded-full flex items-center justify-center"
          style={{
            background: 'var(--accent-soft)',
            transform: expanded ? 'scale(1.12)' : 'scale(0.95)',
            transition: 'transform 1.4s var(--ease-smooth)',
          }}
        >
          <div
            className="w-[78px] h-[78px] rounded-full flex flex-col items-center justify-center border"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
              boxShadow: '0 4px 16px var(--accent-soft)',
            }}
          >
            <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
              {running ? activePhase.name : 'Ready'}
            </span>
            <span className="text-xs font-mono-num font-bold">{mm}:{ss}</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-center gap-1.5">
          {[1, 5, 10].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setTargetMin(m);
                setElapsedSec(0);
                setRunning(false);
              }}
              className="px-2.5 py-0.5 rounded-full text-[11px] font-medium"
              style={
                targetMin === m
                  ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
              }
            >
              {m}m
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="tactile-btn flex-1 py-2 rounded-full text-xs font-semibold"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {running ? 'Pause' : elapsedSec > 0 ? 'Resume' : 'Begin'}
          </button>
          {!disabled && (
            <button
              type="button"
              aria-label={`Log +${logMins}m to Meditation`}
              onClick={() => {
                onLogMinutes(logMins);
                setRunning(false);
                setElapsedSec(0);
              }}
              className="tactile-btn px-3 py-2 rounded-full text-xs font-medium border whitespace-nowrap"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              +{logMins}m Meditate
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
