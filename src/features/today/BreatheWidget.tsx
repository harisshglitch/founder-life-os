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
      onPointerMove={(e) => applyCardTilt3D(e, 4.5)}
      onPointerLeave={resetCardTilt3D}
      className="surface-card bento-tile card-3d rounded-[24px] p-5 flex flex-col justify-between gap-3 h-full"
      style={{ backgroundColor: 'var(--breathe-card-bg)' }}
    >
      <div className="flex items-center justify-between gap-2 relative z-10">
        <div>
          <h3 className="font-editorial text-lg font-semibold leading-tight">Breathe</h3>
          <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {mm}:{ss} · {running ? activePhase.name : 'Tap orb to start'}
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
                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
              }
            >
              {PATTERNS[pid].label}
            </button>
          ))}
        </div>
      </div>

      {/* SoftHour Multi-Petal Concentric Flower Orb (00:18–00:19) */}
      <div className="py-1 flex items-center justify-center relative z-10 depth-3d-mid my-auto">
        <button
          type="button"
          aria-label={running ? 'Pause breathing orb' : 'Start breathing orb'}
          onClick={() => setRunning((r) => !r)}
          className="relative w-[132px] h-[132px] flex items-center justify-center rounded-full focus:outline-none cursor-pointer"
        >
          <svg
            viewBox="0 0 140 140"
            className="w-full h-full overflow-visible"
            style={{
              transform: expanded ? 'scale(1.13) rotate(22deg)' : 'scale(0.84) rotate(0deg)',
              transition: 'transform 3.2s cubic-bezier(0.37, 0, 0.63, 1)',
            }}
            aria-hidden="true"
          >
            {PETAL_ANGLES.map((deg, idx) => (
              <circle
                key={deg}
                cx="70"
                cy={expanded ? 42 : 52}
                r="26"
                transform={`rotate(${deg} 70 70)`}
                fill={idx % 2 === 0 ? 'var(--accent)' : '#7cc4cf'}
                opacity={expanded ? 0.28 : 0.2}
                style={{ transition: 'cy 3.2s cubic-bezier(0.37, 0, 0.63, 1), opacity 1.5s ease' }}
              />
            ))}
            <circle
              cx="70"
              cy="70"
              r="29"
              fill="var(--bg-surface)"
              stroke="var(--accent)"
              strokeWidth="1.4"
              opacity="0.94"
            />
          </svg>
          <span
            className="absolute text-[10.5px] font-semibold tracking-wide pointer-events-none"
            style={{ color: 'var(--accent)' }}
          >
            {running ? activePhase.name : 'Breathe'}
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
