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
    label: '4-4-4-4 Box',
    phases: [
      { name: 'Inhale', secs: 4 },
      { name: 'Hold', secs: 4 },
      { name: 'Exhale', secs: 4 },
      { name: 'Hold', secs: 4 },
    ],
  },
  calm: {
    label: '4-7-8 Calm',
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

  return (
    <SurfaceCard className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Wind className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
            Breathe
          </p>
        </div>
        <div className="flex gap-1">
          {(['box', 'calm'] as PatternId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => {
                setPattern(pid);
                setElapsedSec(0);
              }}
              className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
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

      {/* Animated Circle */}
      <div className="py-2 flex flex-col items-center gap-2">
        <div
          className="w-24 h-24 rounded-full flex flex-col items-center justify-center transition-transform duration-1000 border-2"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            transform: expanded ? 'scale(1.12)' : 'scale(0.92)',
          }}
        >
          <span className="text-xs font-bold">{running ? activePhase.name : 'Ready'}</span>
          <span className="text-sm font-mono-num font-bold">{mm}:{ss}</span>
        </div>
      </div>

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
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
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

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex-1 py-2 rounded-xl text-xs font-bold"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          {running ? 'Pause' : elapsedSec > 0 ? 'Resume' : 'Begin'}
        </button>
        {!disabled && (
          <button
            type="button"
            onClick={() => {
              const logged = elapsedSec >= 60 ? Math.round(elapsedSec / 60) : targetMin;
              onLogMinutes(logged);
              setRunning(false);
              setElapsedSec(0);
            }}
            className="px-3 py-2 rounded-xl text-xs font-semibold border"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            Log +{elapsedSec >= 60 ? Math.round(elapsedSec / 60) : targetMin}m to Meditation
          </button>
        )}
      </div>
    </SurfaceCard>
  );
}
