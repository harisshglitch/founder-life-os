import { useEffect, useState } from 'react';
import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';

interface BreatheWidgetProps {
  disabled: boolean;
  onLogMinutes: (mins: number) => void;
}

type PatternId = 'box' | 'calm';

const PATTERNS: Record<PatternId, { label: string; phases: Array<{ name: string; secs: number }> }> = {
  box: {
    label: 'Box',
    phases: [
      { name: 'Breathe in', secs: 4 },
      { name: 'Hold', secs: 4 },
      { name: 'Breathe out', secs: 4 },
      { name: 'Hold', secs: 4 },
    ],
  },
  calm: {
    label: '4-7-8',
    phases: [
      { name: 'Breathe in', secs: 4 },
      { name: 'Hold', secs: 7 },
      { name: 'Breathe out', secs: 8 },
    ],
  },
};

const PETAL_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function BreatheWidget({ disabled, onLogMinutes }: BreatheWidgetProps) {
  const [pattern, setPattern] = useState<PatternId>('box');
  const [targetMin, setTargetMin] = useState(5);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= targetMin * 60) {
          setRunning(false);
          return targetMin * 60;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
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
  const expanded = running && (activePhase.name === 'Breathe in' || activePhase.name === 'Hold');
  const logMins = elapsedSec >= 60 ? Math.round(elapsedSec / 60) : targetMin;

  return (
    <article
      onPointerMove={(e) => applyCardTilt3D(e, 4)}
      onPointerLeave={resetCardTilt3D}
      className="surface-card bento-tile card-3d rounded-[24px] p-5 flex flex-col justify-between gap-3 h-full"
      style={{
        backgroundImage:
          'linear-gradient(135deg, color-mix(in srgb, #9bdcc8 24%, var(--breathe-card-bg)) 0%, color-mix(in srgb, #a9b4ee 24%, var(--breathe-card-bg)) 100%)',
      }}
    >
      <div className="flex items-center justify-between gap-2 relative z-10">
        <div>
          <h3 className="font-editorial text-lg leading-tight">Breathe</h3>
          <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {running ? `${mm}:${ss}` : 'A minute is enough'}
          </p>
        </div>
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
                  : { background: 'color-mix(in srgb, var(--bg-surface) 72%, transparent)', color: 'var(--text-muted)' }
              }
            >
              {PATTERNS[pid].label}
            </button>
          ))}
        </div>
      </div>

      {/* Exact SoftHour 8-Petal Pure Translucent Overlapping Rosette (Zero Clunky Inner Ring) */}
      <div className="py-1 flex items-center justify-center relative z-10 depth-3d-mid my-auto">
        <button
          type="button"
          aria-label={running ? 'Pause breathing orb' : 'Start breathing orb'}
          onClick={() => setRunning((r) => !r)}
          className="relative w-[158px] h-[158px] flex items-center justify-center rounded-full focus:outline-none cursor-pointer"
        >
          <svg
            viewBox="0 0 160 160"
            className="w-full h-full overflow-visible"
            style={{
              transform: expanded ? 'scale(1.14) rotate(28deg)' : 'scale(0.84) rotate(0deg)',
              transition: 'transform 3.6s cubic-bezier(0.37, 0, 0.63, 1)',
            }}
            aria-hidden="true"
          >
            {PETAL_ANGLES.map((deg, idx) => (
              <circle
                key={deg}
                cx="80"
                cy={expanded ? 48 : 59}
                r="34"
                transform={`rotate(${deg} 80 80)`}
                fill={idx % 2 === 0 ? '#7fd4b8' : '#a2a7ec'}
                opacity={expanded ? 0.27 : 0.21}
                style={{ transition: 'cy 3.6s cubic-bezier(0.37, 0, 0.63, 1), opacity 1.6s ease' }}
              />
            ))}
          </svg>
          <span
            className="font-editorial absolute text-base tracking-tight pointer-events-none select-none"
            style={{ color: 'var(--text-primary)' }}
          >
            {running ? activePhase.name : 'Begin'}
          </span>
        </button>
      </div>

      <div className="space-y-2 relative z-10">
        <div className="flex items-center justify-center gap-1.5">
          {[1, 3, 5, 10].map((m) => (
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
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'color-mix(in srgb, var(--bg-surface) 65%, transparent)', color: 'var(--text-muted)' }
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
              style={{
                background: 'color-mix(in srgb, var(--bg-surface) 78%, transparent)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              +{logMins}m Meditate
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
