import { useEffect, useId, useRef, useState } from 'react';
import {
  BookMarked,
  Brain,
  Cpu,
  Droplets,
  Dumbbell,
  GraduationCap,
  Languages,
  Moon,
  Smartphone,
  Snowflake,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { ProgressRing } from '../../components/ProgressRing';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { SLIP_REASONS } from '../../lib/constants';
import { formatHumanDate } from '../../lib/dates';
import { evaluateDay, formatMinsToHm, getDayLogSafe } from '../../lib/scoring';

interface NightCheckInModalProps {
  open: boolean;
  onClose: () => void;
}

const TOTAL_STEPS = 12;

export function NightCheckInModal({ open, onClose }: NightCheckInModalProps) {
  const { activeData, selectedDate, isReadOnly, myProfile, updateDayLog } = useWorkspace();
  const [step, setStep] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !isReadOnly) {
      setStep(0);
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open, isReadOnly]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInteractiveTarget =
        tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'ArrowRight' || (e.key === 'Enter' && !isInteractiveTarget)) {
        e.preventDefault();
        setStep((s) => Math.min(TOTAL_STEPS, s + 1));
      } else if (e.key === 'ArrowLeft' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (isReadOnly) return null;

  const log = getDayLogSafe(activeData.logsByDate, selectedDate);
  const ev = evaluateDay(log);

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="surface-card rounded-[26px] p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              60S NIGHT CHECK-IN · STEP {Math.min(step + 1, TOTAL_STEPS)} OF {TOTAL_STEPS}
            </p>
            <h1 id={titleId} className="font-editorial text-2xl font-semibold mt-0.5">
              {step >= TOTAL_STEPS ? 'Day Closed' : formatHumanDate(selectedDate)}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close check-in"
            className="p-1.5 rounded-full"
            style={{ background: 'var(--bg-elevated)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${Math.min(100, ((step + 1) / TOTAL_STEPS) * 100)}%`, background: 'var(--accent)' }}
          />
        </div>

        <div className="min-h-[168px] flex flex-col justify-center items-center text-center space-y-4">
          {step === 0 && (
            <>
              <Droplets className="w-8 h-8" style={{ color: '#4c9ad4' }} />
              <h2 className="font-editorial text-xl">Water Intake (Min 3.0 L)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { waterL: Math.max(0, Number((log.waterL - 0.5).toFixed(1))) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -0.5 L
                </button>
                <span className="font-editorial text-3xl tabular-nums w-24">{log.waterL} L</span>
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { waterL: Math.min(99.5, Number((log.waterL + 0.5).toFixed(1))) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +0.5 L
                </button>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <Utensils className="w-8 h-8" style={{ color: 'var(--success)' }} />
              <h2 className="font-editorial text-xl">Proper Nutritional Food Intake?</h2>
              <button
                type="button"
                onClick={() => {
                  updateDayLog(selectedDate, { nutritionDone: !log.nutritionDone });
                  playChime('tick', myProfile.soundMuted);
                }}
                className="px-6 py-3 rounded-xl text-sm font-bold border"
                style={
                  log.nutritionDone
                    ? { background: 'var(--success)', color: '#fff', borderColor: 'var(--success)' }
                    : { background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }
                }
              >
                {log.nutritionDone ? 'Done Today' : 'Mark Proper Nutrition Done'}
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <Dumbbell className="w-8 h-8" style={{ color: '#c9974c' }} />
              <h2 className="font-editorial text-xl">Daily Fitness Completed?</h2>
              <button
                type="button"
                onClick={() => {
                  updateDayLog(selectedDate, { gymDone: !log.gymDone });
                  playChime('tick', myProfile.soundMuted);
                }}
                className="px-6 py-3 rounded-xl text-sm font-bold border"
                style={
                  log.gymDone
                    ? { background: 'var(--success)', color: '#fff', borderColor: 'var(--success)' }
                    : { background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }
                }
              >
                {log.gymDone ? 'Fitness Done' : 'Mark Fitness Done'}
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <Snowflake className="w-8 h-8" style={{ color: '#1497b8' }} />
              <h2 className="font-editorial text-xl">Cold Shower Completed?</h2>
              <button
                type="button"
                onClick={() => {
                  updateDayLog(selectedDate, { coldShowerDone: !log.coldShowerDone });
                  playChime('tick', myProfile.soundMuted);
                }}
                className="px-6 py-3 rounded-xl text-sm font-bold border"
                style={
                  log.coldShowerDone
                    ? { background: 'var(--success)', color: '#fff', borderColor: 'var(--success)' }
                    : { background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }
                }
              >
                {log.coldShowerDone ? 'Cold Shower Done' : 'Mark Cold Shower Done'}
              </button>
            </>
          )}

          {step === 4 && (
            <>
              <Moon className="w-8 h-8" style={{ color: '#8f72d4' }} />
              <h2 className="font-editorial text-xl">Sleep Hours (Min 6.0 h)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { sleepHours: Math.max(0, log.sleepHours - 0.5) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -0.5h
                </button>
                <span className="font-editorial text-3xl tabular-nums w-24">{log.sleepHours}h</span>
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { sleepHours: Math.min(24, log.sleepHours + 0.5) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +0.5h
                </button>
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <BookMarked className="w-8 h-8" style={{ color: '#d48d3f' }} />
              <h2 className="font-editorial text-xl">Pages Read Today (Min 10 pg)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { readingPages: Math.max(0, log.readingPages - 5) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -5
                </button>
                <span className="font-editorial text-3xl tabular-nums w-24">{log.readingPages} pg</span>
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { readingPages: log.readingPages + 5 })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +5
                </button>
              </div>
            </>
          )}

          {step === 6 && (
            <>
              <GraduationCap className="w-8 h-8" style={{ color: '#449e93' }} />
              <h2 className="font-editorial text-xl">College Study (Min 1h)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { collegeMin: Math.max(0, log.collegeMin - 15) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -15m
                </button>
                <span className="font-editorial text-3xl tabular-nums w-28">{formatMinsToHm(log.collegeMin)}</span>
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { collegeMin: Math.min(1440, log.collegeMin + 15) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +15m
                </button>
              </div>
            </>
          )}

          {step === 7 && (
            <>
              <Cpu className="w-8 h-8" style={{ color: '#d9a43d' }} />
              <h2 className="font-editorial text-xl">Extra Learning / Startup Skills (Min 3h)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { extraMin: Math.max(0, log.extraMin - 15) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -15m
                </button>
                <span className="font-editorial text-3xl tabular-nums w-28">{formatMinsToHm(log.extraMin)}</span>
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { extraMin: Math.min(1440, log.extraMin + 15) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +15m
                </button>
              </div>
            </>
          )}

          {step === 8 && (
            <>
              <Languages className="w-8 h-8" style={{ color: '#d95fa8' }} />
              <h2 className="font-editorial text-xl">New Language Practice (Min 15m)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { languageMin: Math.max(0, (log.languageMin || 0) - 5) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -5m
                </button>
                <span className="font-editorial text-3xl tabular-nums w-24">
                  {formatMinsToHm(log.languageMin || 0)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateDayLog(selectedDate, { languageMin: Math.min(1440, (log.languageMin || 0) + 5) })
                  }
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +5m
                </button>
              </div>
            </>
          )}

          {step === 9 && (
            <>
              <Brain className="w-8 h-8" style={{ color: '#b56bb5' }} />
              <h2 className="font-editorial text-xl">Meditation (Min 10m)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { meditationMin: Math.max(0, log.meditationMin - 5) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -5m
                </button>
                <span className="font-editorial text-3xl tabular-nums w-24">{log.meditationMin}m</span>
                <button
                  type="button"
                  onClick={() => updateDayLog(selectedDate, { meditationMin: Math.min(1440, log.meditationMin + 5) })}
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +5m
                </button>
              </div>
            </>
          )}

          {step === 10 && (
            <>
              <Smartphone className="w-8 h-8" style={{ color: 'var(--danger)' }} />
              <h2 className="font-editorial text-xl">Phone Usage (Max 1h)</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    updateDayLog(selectedDate, { phoneLogged: true, phoneMin: Math.max(0, log.phoneMin - 15) })
                  }
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -15m
                </button>
                <span className="font-editorial text-3xl tabular-nums w-28">{formatMinsToHm(log.phoneMin)}</span>
                <button
                  type="button"
                  onClick={() =>
                    updateDayLog(selectedDate, { phoneLogged: true, phoneMin: Math.min(1440, log.phoneMin + 15) })
                  }
                  className="px-4 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +15m
                </button>
              </div>
              <button
                type="button"
                onClick={() => updateDayLog(selectedDate, { phoneLogged: true, phoneMin: 0 })}
                className="text-xs font-semibold underline"
                style={{ color: 'var(--success)' }}
              >
                Confirm Under 1h (0m)
              </button>
            </>
          )}

          {step === 11 && (
            <>
              <Star className="w-8 h-8" style={{ color: 'var(--accent)' }} />
              <h2 className="font-editorial text-xl">Rate Your Entire Day</h2>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Rate ${n} stars`}
                    onClick={() => {
                      updateDayLog(selectedDate, { dayRating: n });
                      playChime('tick', myProfile.soundMuted);
                    }}
                    className="p-1.5"
                  >
                    <Star
                      className="w-8 h-8"
                      style={{
                        fill: n <= log.dayRating ? 'var(--accent)' : 'none',
                        color: n <= log.dayRating ? 'var(--accent)' : 'var(--border-strong)',
                      }}
                    />
                  </button>
                ))}
              </div>
            </>
          )}

          {step >= TOTAL_STEPS && (
            <>
              <ProgressRing pct={ev.corePct} size={92} stroke={8} color="var(--success)" />
              <p className="text-sm">
                <strong>{ev.metCount} / {ev.totalCore}</strong> core habits met · Volume Score{' '}
                <strong style={{ color: 'var(--accent)' }}>{ev.volumeScore}</strong>
              </p>
              {ev.metCount < ev.totalCore && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Main friction today? (optional)
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {SLIP_REASONS.map((r) => {
                      const active = (log.slipReason || '') === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => updateDayLog(selectedDate, { slipReason: active ? '' : r.id })}
                          className="px-2.5 py-1 rounded-full text-[11px] font-medium border"
                          style={
                            active
                              ? { background: 'color-mix(in srgb, var(--warning) 18%, var(--bg-elevated))', borderColor: 'var(--warning)' }
                              : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                          }
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Use arrow keys or Esc anytime. Rest well and build again tomorrow.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-35"
            style={{ background: 'var(--bg-elevated)' }}
          >
            Back
          </button>
          {step < TOTAL_STEPS ? (
            <button
              type="button"
              onClick={() => {
                if (step === TOTAL_STEPS - 1) playChime('celebrate', myProfile.soundMuted);
                setStep((s) => s + 1);
              }}
              className="px-5 py-2 rounded-xl text-xs font-bold"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              {step === TOTAL_STEPS - 1 ? 'Finish Check-In' : 'Next'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-xs font-bold"
              style={{ background: 'var(--success)', color: '#fff' }}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
