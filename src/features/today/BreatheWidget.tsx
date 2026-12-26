import { useEffect, useState } from 'react';
import { Wind } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';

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
    <SurfaceCard bento tileIndex={11} className="p-3.5 flex flex-col justify-between gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          <Wind className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <p className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
            Breathe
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
              className="px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap"
              style={
                pattern === pid
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-elevated)', color: 'var(--text-muted)' }
              }
            >
              {PATTERNS[pid].label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Breathing Orb with Halo */}
      <div className="py-1 flex flex-col items-center justify-center relative">
        <div
          className="w-[74px] h-[74px] rounded-full flex flex-col items-center justify-center border-2"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            transform: expanded ? 'scale(1.1)' : 'scale(0.94)',
            transition: 'transform 1.1s var(--ease-smooth)',
            boxShadow: expanded ? '0 0 22px var(--accent-soft)' : 'none',
          }}
        >
          <span className="text-[10px] font-bold">{running ? activePhase.name : 'Ready'}</span>
          <span className="text-xs font-mono-num font-bold">{mm}:{ss}</span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-center gap-1">
          {[1, 5, 10].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setTargetMin(m);
                setElapsedSec(0);
                setRunning(false);
              }}
              className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
              style={
                targetMin === m
                  ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { background: 'var(--bg-elevated)', color: 'var(--text-muted)' }
              }
            >
              {m}m
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="tactile-btn flex-1 py-1.5 rounded-lg text-[11px] font-bold"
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
              className="tactile-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold border"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              +{logMins}m
            </button>
          )}
        </div>
      </div>
    </SurfaceCard>
  );
}
