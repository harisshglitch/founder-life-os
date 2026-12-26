import { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';

interface FocusTimerCardProps {
  disabled: boolean;
  onLogExtra: (mins: number) => void;
  onLogCollege: (mins: number) => void;
}

const PRESETS = [15, 25, 45, 60];

/**
 * Interactive 3D circular Pomodoro focus timer inspired by Cobalt 3D OS Work view (00:15-00:16).
 * Logs completed or preset minutes directly into Today's Extra Learning or College Study habits.
 */
export function FocusTimerCard({ disabled, onLogExtra, onLogCollege }: FocusTimerCardProps) {
  const [targetMin, setTargetMin] = useState(25);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(false);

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

  const totalSec = targetMin * 60;
  const remaining = Math.max(0, totalSec - elapsedSec);
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const pct = totalSec > 0 ? Math.min(1, elapsedSec / totalSec) : 0;

  const r = 68;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);
  const logMins = elapsedSec >= 60 ? Math.round(elapsedSec / 60) : targetMin;

  return (
    <SurfaceCard bento tilt3d tileIndex={2} className="p-5 rounded-[24px] flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2 relative z-10">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight">Focus timer</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {running ? 'Stay with it' : 'Deep work sprint'}
          </p>
        </div>
        <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
          {targetMin}m
        </span>
      </div>

      {/* Glowing 3D Circular Ring */}
      <div className="flex items-center justify-center relative z-10 depth-3d-mid">
        <svg viewBox="0 0 176 176" className="w-[162px] h-[162px] select-none" aria-hidden="true">
          <circle
            cx="88"
            cy="88"
            r={r}
            fill="none"
            stroke="var(--tile-track-bg)"
            strokeWidth="8"
          />
          <circle
            cx="88"
            cy="88"
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            transform="rotate(-90 88 88)"
            style={{
              transition: 'stroke-dashoffset 0.5s ease',
              filter: 'drop-shadow(0 0 8px color-mix(in srgb, var(--accent) 45%, transparent))',
            }}
          />
          <text
            x="88"
            y="88"
            textAnchor="middle"
            fontSize="30"
            fontWeight="700"
            fill="var(--text-primary)"
            className="font-mono-num"
          >
            {mm}:{ss}
          </text>
          <text
            x="88"
            y="108"
            textAnchor="middle"
            fontSize="10"
            fill="var(--text-muted)"
          >
            {running ? 'Stay with it' : 'Focus session'}
          </text>
        </svg>
      </div>

      {/* Presets 15 / 25 / 45 / 60 */}
      <div className="flex items-center justify-center gap-1.5 relative z-10">
        {PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setTargetMin(m);
              setElapsedSec(0);
              setRunning(false);
            }}
            className="tactile-btn px-3 py-1 rounded-full text-xs font-semibold border"
            style={
              targetMin === m
                ? { background: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }
                : { background: 'var(--bg-elevated)', borderColor: 'transparent', color: 'var(--text-muted)' }
            }
          >
            {m}m
          </button>
        ))}
      </div>

      {/* Start / Pause + Reset */}
      <div className="flex items-center gap-2 relative z-10">
        <button
          type="button"
          onClick={() => setRunning((r0) => !r0)}
          className="tactile-btn flex-1 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Pause' : elapsedSec > 0 ? 'Resume' : 'Start'}
        </button>
        <button
          type="button"
          aria-label="Reset focus timer"
          onClick={() => {
            setRunning(false);
            setElapsedSec(0);
          }}
          className="tactile-btn px-3.5 py-2.5 rounded-full text-xs font-medium border flex items-center gap-1"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* 1-Tap Log Directly Into Study / Extra Learning */}
      {!disabled && (
        <div className="grid grid-cols-2 gap-2 pt-2 border-t relative z-10" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => {
              onLogExtra(logMins);
              setRunning(false);
              setElapsedSec(0);
            }}
            className="tactile-btn py-1.5 px-2.5 rounded-xl text-[11px] font-semibold border"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            +{logMins}m Extra
          </button>
          <button
            type="button"
            onClick={() => {
              onLogCollege(logMins);
              setRunning(false);
              setElapsedSec(0);
            }}
            className="tactile-btn py-1.5 px-2.5 rounded-xl text-[11px] font-semibold border"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            +{logMins}m College
          </button>
        </div>
      )}
    </SurfaceCard>
  );
}
