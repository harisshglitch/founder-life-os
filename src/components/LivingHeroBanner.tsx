import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  Flame,
  Globe,
  Moon,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { CORE_HABITS_META, THEMES_META, WORLD_SCENES_META } from '../lib/constants';
import { formatHumanDate, resolveSkyPhase } from '../lib/dates';
import { isCoreHabitMet, type DayEvaluation, type DeltaResult } from '../lib/scoring';
import { applyHeroParallax, resetHeroParallax } from '../lib/tilt3d';
import type {
  CoreHabitId,
  DailyLog,
  ResolvedSkyPhase,
  SkyMode,
  ThemeId,
  WorldSceneId,
} from '../types/domain';

interface LivingHeroBannerProps {
  displayName: string;
  selectedDate: string;
  theme: ThemeId;
  worldScene?: WorldSceneId;
  skyMode?: SkyMode;
  todayLog?: DailyLog;
  todayEval: DayEvaluation;
  dayOverDayDelta: DeltaResult;
  strongStreak?: number;
  isReadOnly: boolean;
  onOpenCheckIn: () => void;
  onChangeWorld?: (world: WorldSceneId) => void;
  onChangeTheme?: (theme: ThemeId) => void;
  onChangeSkyMode?: (mode: SkyMode) => void;
  onTapHabit?: (habitId: CoreHabitId) => void;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface Lantern {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  size: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  size: number;
}

interface KoiFish {
  x: number;
  y: number;
  angle: number;
  speed: number;
  turnRate: number;
  targetX: number | null;
  targetY: number | null;
  color: string;
  accent: string;
  size: number;
  phase: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface Raindrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

/** 11 aligned shoreline / sky / pond interactive bloom coordinates (percentage x, y) per world */
const WORLD_BLOOM_SLOTS: Record<WorldSceneId, Array<{ x: number; y: number }>> = {
  fuji: [
    { x: 7, y: 74 },
    { x: 14, y: 78 },
    { x: 21, y: 76 },
    { x: 29, y: 80 },
    { x: 36, y: 82 },
    { x: 64, y: 82 },
    { x: 71, y: 80 },
    { x: 78, y: 76 },
    { x: 85, y: 78 },
    { x: 92, y: 74 },
    { x: 50, y: 86 },
  ],
  night_sky: [
    { x: 12, y: 34 },
    { x: 20, y: 24 },
    { x: 28, y: 36 },
    { x: 36, y: 22 },
    { x: 44, y: 32 },
    { x: 52, y: 20 },
    { x: 60, y: 31 },
    { x: 67, y: 22 },
    { x: 84, y: 26 },
    { x: 91, y: 35 },
    { x: 48, y: 44 },
  ],
  meadow: [
    { x: 8, y: 83 },
    { x: 16, y: 87 },
    { x: 24, y: 84 },
    { x: 32, y: 88 },
    { x: 41, y: 86 },
    { x: 50, y: 89 },
    { x: 58, y: 85 },
    { x: 66, y: 88 },
    { x: 74, y: 84 },
    { x: 84, y: 87 },
    { x: 92, y: 83 },
  ],
  koi: [
    { x: 12, y: 66 },
    { x: 22, y: 54 },
    { x: 31, y: 75 },
    { x: 40, y: 58 },
    { x: 49, y: 72 },
    { x: 58, y: 55 },
    { x: 67, y: 76 },
    { x: 76, y: 60 },
    { x: 86, y: 72 },
    { x: 19, y: 81 },
    { x: 81, y: 46 },
  ],
  aurora: [
    { x: 8, y: 82 },
    { x: 16, y: 86 },
    { x: 25, y: 83 },
    { x: 34, y: 87 },
    { x: 43, y: 85 },
    { x: 52, y: 88 },
    { x: 61, y: 85 },
    { x: 70, y: 87 },
    { x: 78, y: 83 },
    { x: 86, y: 86 },
    { x: 93, y: 82 },
  ],
  rain: [
    { x: 9, y: 80 },
    { x: 18, y: 85 },
    { x: 27, y: 78 },
    { x: 36, y: 84 },
    { x: 45, y: 77 },
    { x: 54, y: 85 },
    { x: 62, y: 78 },
    { x: 71, y: 84 },
    { x: 79, y: 80 },
    { x: 87, y: 85 },
    { x: 49, y: 88 },
  ],
};

function getSceneFilterAndVeil(world: WorldSceneId, sky: ResolvedSkyPhase): {
  imgFilter: string;
  veil: string;
  lightText: boolean;
} {
  if (world === 'meadow') {
    if (sky === 'night') {
      return {
        imgFilter: 'brightness(0.42) contrast(1.16) saturate(0.85) hue-rotate(192deg)',
        veil: 'linear-gradient(180deg, rgba(16, 20, 48, 0.56) 0%, rgba(28, 30, 68, 0.34) 55%, rgba(14, 18, 36, 0.48) 100%)',
        lightText: true,
      };
    }
    if (sky === 'sunset') {
      return {
        imgFilter: 'brightness(0.88) saturate(1.24) sepia(0.24) hue-rotate(-14deg)',
        veil: 'linear-gradient(180deg, rgba(84, 52, 102, 0.34) 0%, rgba(226, 134, 96, 0.24) 55%, rgba(44, 32, 62, 0.28) 100%)',
        lightText: true,
      };
    }
    if (sky === 'sunrise') {
      return {
        imgFilter: 'brightness(1.03) saturate(1.12) sepia(0.12)',
        veil: 'linear-gradient(180deg, rgba(246, 204, 184, 0.22) 0%, rgba(255, 240, 224, 0.08) 60%, rgba(30, 44, 34, 0.12) 100%)',
        lightText: false,
      };
    }
    return {
      imgFilter: 'brightness(1.02) saturate(1.04)',
      veil: 'linear-gradient(180deg, rgba(235, 246, 255, 0.14) 0%, rgba(255, 255, 255, 0.02) 60%, rgba(24, 42, 32, 0.14) 100%)',
      lightText: false,
    };
  }

  if (world === 'fuji') {
    if (sky === 'sunrise') {
      return {
        imgFilter: 'brightness(1.14) saturate(1.16) sepia(0.14) hue-rotate(-6deg)',
        veil: 'linear-gradient(180deg, rgba(252, 214, 202, 0.34) 0%, rgba(248, 198, 210, 0.18) 55%, rgba(42, 28, 48, 0.22) 100%)',
        lightText: false,
      };
    }
    if (sky === 'daytime') {
      return {
        imgFilter: 'brightness(1.22) contrast(0.95) saturate(0.94) hue-rotate(8deg)',
        veil: 'linear-gradient(180deg, rgba(212, 232, 248, 0.42) 0%, rgba(246, 236, 240, 0.16) 55%, rgba(30, 44, 58, 0.18) 100%)',
        lightText: false,
      };
    }
    if (sky === 'sunset') {
      return {
        imgFilter: 'brightness(0.96) saturate(1.26) contrast(1.05) hue-rotate(-10deg)',
        veil: 'linear-gradient(180deg, rgba(44, 24, 64, 0.34) 0%, rgba(214, 114, 118, 0.22) 52%, rgba(22, 16, 40, 0.42) 100%)',
        lightText: true,
      };
    }
    return {
      imgFilter: 'brightness(0.84) contrast(1.08) saturate(1.04)',
      veil: 'linear-gradient(180deg, rgba(16, 22, 52, 0.48) 0%, rgba(28, 36, 78, 0.18) 52%, rgba(12, 16, 36, 0.48) 100%)',
      lightText: true,
    };
  }

  if (world === 'koi') {
    if (sky === 'sunrise' || sky === 'daytime') {
      return {
        imgFilter: 'brightness(1.06) saturate(1.08)',
        veil: 'linear-gradient(180deg, rgba(16, 44, 48, 0.38) 0%, rgba(22, 56, 58, 0.1) 55%, rgba(12, 34, 38, 0.34) 100%)',
        lightText: true,
      };
    }
    return {
      imgFilter: 'brightness(0.76) contrast(1.1) saturate(1.08)',
      veil: 'linear-gradient(180deg, rgba(10, 24, 32, 0.54) 0%, rgba(16, 40, 46, 0.2) 55%, rgba(8, 20, 26, 0.48) 100%)',
      lightText: true,
    };
  }

  // Nocturnal worlds: night_sky, aurora, rain
  return {
    imgFilter:
      sky === 'sunrise' || sky === 'daytime'
        ? 'brightness(1.06) saturate(1.06)'
        : sky === 'sunset'
          ? 'brightness(0.95) saturate(1.18)'
          : 'brightness(0.9) contrast(1.06)',
    veil: 'linear-gradient(180deg, rgba(10, 15, 34, 0.44) 0%, rgba(16, 24, 48, 0.12) 54%, rgba(10, 14, 28, 0.46) 100%)',
    lightText: true,
  };
}

/** Crisp 1-to-1 interactive scene bloom sprite rendered over the painterly world backdrop */
function HabitBloomSprite({
  world,
  met,
  color,
  index,
}: {
  world: WorldSceneId;
  met: boolean;
  color: string;
  index: number;
}) {
  if (world === 'night_sky') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8 overflow-visible" aria-hidden="true">
        {met && (
          <circle
            cx="18"
            cy="18"
            r="14"
            fill="#ffe599"
            opacity="0.22"
            className="hero-twinkle"
            style={{ animationDelay: `${index * 0.25}s` }}
          />
        )}
        <path
          d={
            met
              ? 'M18 4 L20.4 15.6 L32 18 L20.4 20.4 L18 32 L15.6 20.4 L4 18 L15.6 15.6 Z'
              : 'M18 11 L19.2 16.8 L25 18 L19.2 19.2 L18 25 L16.8 19.2 L11 18 L16.8 16.8 Z'
          }
          fill={met ? '#fff6d6' : 'rgba(206, 222, 255, 0.48)'}
          className={met ? 'flower-bloom' : undefined}
          style={met ? { filter: 'drop-shadow(0 0 7px rgba(255, 228, 148, 0.92))' } : undefined}
        />
      </svg>
    );
  }

  if (world === 'fuji') {
    return (
      <svg viewBox="0 0 46 46" className="w-10 h-10 overflow-visible" aria-hidden="true">
        {/* Graceful dark trunk */}
        <path
          d="M23 43 Q23 32 23 22 M23 31 Q15 26 11 21 M23 29 Q31 24 35 19"
          stroke="#2f2027"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        {met ? (
          <g className="flower-bloom" style={{ filter: 'drop-shadow(0 2px 6px rgba(246, 174, 198, 0.45))' }}>
            <circle cx="23" cy="14" r="10" fill="#f7b2c8" opacity="0.94" />
            <circle cx="13" cy="19" r="7.8" fill="#f09bb7" opacity="0.92" />
            <circle cx="33" cy="18.5" r="8" fill="#f9c2d4" opacity="0.92" />
            <circle cx="23" cy="11" r="4.5" fill="#fff0f5" opacity="0.88" />
            <circle cx="17" cy="17" r="3.4" fill="#ffe4ee" opacity="0.8" />
          </g>
        ) : (
          <g opacity="0.72">
            <circle cx="11" cy="21" r="2.2" fill="#e6a6ba" />
            <circle cx="23" cy="20" r="2.4" fill="#e6a6ba" />
            <circle cx="35" cy="19" r="2.2" fill="#e6a6ba" />
          </g>
        )}
      </svg>
    );
  }

  if (world === 'koi') {
    return (
      <svg viewBox="0 0 42 30" className="w-10 h-7 overflow-visible" aria-hidden="true">
        <path
          d="M21 15 L36 10 A17 11 0 1 1 35 19 Z"
          fill={met ? '#3a8668' : '#265c4b'}
          stroke="rgba(168, 232, 206, 0.36)"
          strokeWidth="1"
        />
        {met && (
          <g className="flower-bloom" style={{ filter: 'drop-shadow(0 0 8px rgba(252, 192, 210, 0.7))' }}>
            <ellipse cx="21" cy="12" rx="7" ry="4" fill="#f7b2c8" />
            <ellipse cx="21" cy="10.5" rx="4.5" ry="5.5" fill="#fde3ec" />
            <circle cx="21" cy="12" r="2" fill="#f6d56a" />
          </g>
        )}
      </svg>
    );
  }

  if (world === 'aurora' || world === 'rain') {
    const glow = world === 'aurora' ? '#7cf0d0' : '#f7c873';
    return (
      <svg viewBox="0 0 34 38" className="w-8 h-9 overflow-visible" aria-hidden="true">
        {met && (
          <circle cx="17" cy="18" r="13" fill={glow} opacity="0.24" className="lantern-glow" />
        )}
        <rect x="12" y="25" width="10" height="5" rx="1.5" fill="rgba(26, 36, 52, 0.85)" />
        <rect
          x="11"
          y="13"
          width="12"
          height="12"
          rx="3"
          fill={met ? glow : 'rgba(180, 205, 228, 0.28)'}
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1"
          className={met ? 'flower-bloom' : undefined}
        />
        <path d="M8 14 L17 7 L26 14 Z" fill="rgba(26, 36, 52, 0.9)" />
      </svg>
    );
  }

  // Meadow wildflowers
  return (
    <svg viewBox="0 0 32 42" className="w-8 h-10 overflow-visible" aria-hidden="true">
      <path d="M16 40 Q16 28 16 17" stroke="#3c754d" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16 32 Q10 29 9 25 Q14 26 16 30" fill="#4f8f61" />
      <path d="M16 30 Q22 27 23 23 Q18 24 16 28" fill="#5aa06d" />
      {met ? (
        <g className="flower-bloom">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="16"
              cy="10"
              rx="3.2"
              ry="5.2"
              fill={index % 2 === 0 ? '#f6d5e0' : color}
              opacity="0.95"
              transform={`rotate(${deg} 16 15)`}
            />
          ))}
          <circle cx="16" cy="15" r="3" fill="#f7d26a" />
        </g>
      ) : (
        <circle cx="16" cy="16" r="3" fill="#82b88f" opacity="0.85" />
      )}
    </svg>
  );
}

export function LivingHeroBanner({
  displayName,
  selectedDate,
  theme,
  worldScene = 'fuji',
  skyMode = 'auto',
  todayLog,
  todayEval,
  dayOverDayDelta,
  strongStreak = 0,
  isReadOnly,
  onOpenCheckIn,
  onChangeWorld,
  onChangeTheme,
  onChangeSkyMode,
  onTapHabit,
}: LivingHeroBannerProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const ripplesRef = useRef<Ripple[]>([]);
  const lanternsRef = useRef<Lantern[]>([]);
  const petalsRef = useRef<Petal[]>([]);
  const fireworksRef = useRef<FireworkParticle[]>([]);
  const koiRef = useRef<KoiFish[]>([]);
  const shootingStarsRef = useRef<ShootingStar[]>([]);
  const raindropsRef = useRef<Raindrop[]>([]);

  const [worldPickerOpen, setWorldPickerOpen] = useState(false);
  const [hoveredHabit, setHoveredHabit] = useState<{
    id: CoreHabitId;
    label: string;
    rule: string;
    met: boolean;
    xPct: number;
    yPct: number;
  } | null>(null);

  const sky: ResolvedSkyPhase = useMemo(() => resolveSkyPhase(skyMode), [skyMode]);
  const worldMeta = useMemo(
    () => WORLD_SCENES_META.find((w) => w.id === worldScene) ?? WORLD_SCENES_META[0],
    [worldScene]
  );

  const greeting = useMemo(() => {
    if (sky === 'sunrise') return 'Good morning';
    if (sky === 'daytime') {
      const h = new Date().getHours();
      return h < 12 ? 'Good morning' : 'Good afternoon';
    }
    return 'Good evening';
  }, [sky]);

  const { imgFilter, veil, lightText } = useMemo(
    () => getSceneFilterAndVeil(worldScene, sky),
    [worldScene, sky]
  );

  const habitStatus = useMemo(
    () =>
      CORE_HABITS_META.map((h) => ({
        ...h,
        met: todayLog ? isCoreHabitMet(todayLog, h.id) : false,
      })),
    [todayLog]
  );

  const deltaLabel =
    dayOverDayDelta.status === 'up'
      ? `Up ${Math.abs(dayOverDayDelta.pct)}% vs yesterday`
      : dayOverDayDelta.status === 'down'
        ? `Down ${Math.abs(dayOverDayDelta.pct)}% vs yesterday`
        : '';

  const sceneHint =
    todayEval.metCount === todayEval.totalCore
      ? 'Every habit is in full bloom.'
      : worldScene === 'fuji'
        ? 'Tap the lake for lanterns · Tap a bud to bloom it'
        : worldScene === 'night_sky'
          ? 'Tap a star to light it · Tap sky for a shooting star'
          : worldScene === 'koi'
            ? 'Tap the pond to call the koi · Tap a pad to bloom it'
            : worldScene === 'aurora'
              ? 'Tap the fjord for ripples · Light all 11 aurora beacons'
              : worldScene === 'rain'
                ? 'Tap the pond for rain ripples · Glow each temple lantern'
                : 'Tap the lake for ripples · Tap a sprout to bloom it';

  const xpToday = todayEval.metCount * 15;
  const slots = WORLD_BLOOM_SLOTS[worldScene] ?? WORLD_BLOOM_SLOTS.fuji;

  useEffect(() => {
    if (!worldPickerOpen) return;
    const onDown = (e: globalThis.MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setWorldPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWorldPickerOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [worldPickerOpen]);

  // 60fps World-Specific Interactive Physics Canvas (paused offscreen & under reduced-motion / jsdom)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = sectionRef.current;
    if (!canvas || !container || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return;
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    if (petalsRef.current.length === 0) {
      petalsRef.current = Array.from({ length: 22 }, () => ({
        x: Math.random() * 1200,
        y: Math.random() * 280,
        vx: -0.32 - Math.random() * 0.4,
        vy: 0.24 + Math.random() * 0.32,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.045,
        size: 2.5 + Math.random() * 2.5,
      }));
    }

    if (koiRef.current.length === 0) {
      const palette = [
        { color: '#f26d3d', accent: '#fff6ea' },
        { color: '#f7c152', accent: '#fff9e6' },
        { color: '#f8f5ef', accent: '#e04f3e' },
        { color: '#eb8846', accent: '#202630' },
        { color: '#e65a4c', accent: '#fff4e6' },
        { color: '#f4d378', accent: '#d66d34' },
      ];
      koiRef.current = Array.from({ length: 6 }, (_, idx) => ({
        x: 110 + idx * 165,
        y: 90 + (idx % 3) * 58,
        angle: idx * 1.05,
        speed: 0.62 + (idx % 3) * 0.16,
        turnRate: (idx % 2 === 0 ? 1 : -1) * 0.008,
        targetX: null,
        targetY: null,
        color: palette[idx % palette.length].color,
        accent: palette[idx % palette.length].accent,
        size: 12 + (idx % 3) * 2.5,
        phase: idx * 1.2,
      }));
    }

    if (raindropsRef.current.length === 0) {
      raindropsRef.current = Array.from({ length: 65 }, () => ({
        x: Math.random() * 1300,
        y: Math.random() * 300,
        len: 10 + Math.random() * 12,
        speed: 4.5 + Math.random() * 3.5,
        alpha: 0.16 + Math.random() * 0.24,
      }));
    }

    // Seed gentle default water lanterns on Fuji dusk/night
    if (worldScene === 'fuji' && lanternsRef.current.length < 3) {
      lanternsRef.current = [
        { x: 260, y: 175, vx: 0.14, vy: 0, phase: 0.4, alpha: 0.88, size: 4.5 },
        { x: 640, y: 185, vx: -0.12, vy: 0, phase: 2.1, alpha: 0.84, size: 4 },
        { x: 820, y: 170, vx: -0.1, vy: 0, phase: 4.0, alpha: 0.86, size: 4.2 },
      ];
    }

    let visible = true;
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          visible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.05 }
      );
      observer.observe(container);
    }

    let rafId = 0;
    let frame = 0;

    const spawnFirework = (w: number, h: number) => {
      const fx = w * (0.2 + Math.random() * 0.6);
      const fy = h * (0.14 + Math.random() * 0.3);
      const colors = ['#ffd98a', '#f7b2c4', '#9be2ff', '#ffe8b6', '#c6b4ff'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.12;
        const spd = 0.8 + Math.random() * 1.5;
        fireworksRef.current.push({
          x: fx,
          y: fy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          alpha: 1,
          size: 1.6 + Math.random() * 1.4,
        });
      }
    };

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      if (!visible || !ctx) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;

      frame += 1;
      ctx.clearRect(0, 0, w, h);

      // 1. FUJI: Drifting pink sakura petals + floating water lanterns with reflections
      if (worldScene === 'fuji') {
        for (const p of petalsRef.current) {
          p.x += p.vx + Math.sin(frame * 0.02 + p.rot) * 0.25;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.x < -12) p.x = w + 10;
          if (p.y > h + 10) {
            p.y = -10;
            p.x = Math.random() * w;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = sky === 'night' ? 'rgba(248, 186, 208, 0.62)' : 'rgba(249, 178, 202, 0.85)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        for (let i = lanternsRef.current.length - 1; i >= 0; i--) {
          const l = lanternsRef.current[i];
          l.x += l.vx;
          l.phase += 0.04;
          const bobY = l.y + Math.sin(l.phase) * 1.6;
          if (l.x < -15) l.x = w + 12;
          if (l.x > w + 15) l.x = -12;

          // Warm golden reflection on lake below lantern
          const refl = ctx.createRadialGradient(l.x, bobY + 12, 1, l.x, bobY + 14, 16);
          refl.addColorStop(0, `rgba(255, 208, 118, ${l.alpha * 0.32})`);
          refl.addColorStop(1, 'rgba(255, 208, 118, 0)');
          ctx.fillStyle = refl;
          ctx.beginPath();
          ctx.ellipse(l.x, bobY + 12, 10, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Glowing lantern halo
          const grad = ctx.createRadialGradient(l.x, bobY, 1, l.x, bobY, 15);
          grad.addColorStop(0, `rgba(255, 232, 168, ${l.alpha * 0.95})`);
          grad.addColorStop(0.45, `rgba(255, 186, 98, ${l.alpha * 0.42})`);
          grad.addColorStop(1, 'rgba(255, 186, 98, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(l.x, bobY, 15, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 244, 212, ${l.alpha})`;
          ctx.fillRect(l.x - l.size * 0.6, bobY - l.size * 0.8, l.size * 1.2, l.size * 1.45);
        }
      }

      // 2. NIGHT SKY: Golden constellation lines + periodic shooting stars + warm tent fireflies
      if (worldScene === 'night_sky') {
        const starSlots = WORLD_BLOOM_SLOTS.night_sky;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 232, 168, 0.32)';
        ctx.lineWidth = 1;
        for (let i = 0; i < starSlots.length - 1; i++) {
          if (habitStatus[i]?.met && habitStatus[i + 1]?.met) {
            ctx.beginPath();
            ctx.moveTo((starSlots[i].x / 100) * w, (starSlots[i].y / 100) * h);
            ctx.lineTo((starSlots[i + 1].x / 100) * w, (starSlots[i + 1].y / 100) * h);
            ctx.stroke();
          }
        }
        ctx.restore();

        if (frame % 175 === 40 && shootingStarsRef.current.length < 2) {
          shootingStarsRef.current.push({
            x: w * (0.18 + Math.random() * 0.55),
            y: h * (0.08 + Math.random() * 0.22),
            vx: 4.2 + Math.random() * 2.2,
            vy: 1.5 + Math.random() * 1.0,
            life: 0,
            maxLife: 34,
          });
        }
        for (let i = shootingStarsRef.current.length - 1; i >= 0; i--) {
          const s = shootingStarsRef.current[i];
          s.x += s.vx;
          s.y += s.vy;
          s.life += 1;
          const t = 1 - s.life / s.maxLife;
          if (t <= 0) {
            shootingStarsRef.current.splice(i, 1);
            continue;
          }
          const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 8, s.y - s.vy * 8);
          grad.addColorStop(0, `rgba(255, 250, 224, ${t * 0.95})`);
          grad.addColorStop(1, 'rgba(255, 250, 224, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 8, s.y - s.vy * 8);
          ctx.stroke();
        }
      }

      // 3. KOI POND: 6 sinuous swimming Koi fish with tails & bottom shadows
      if (worldScene === 'koi') {
        for (const k of koiRef.current) {
          if (k.targetX !== null && k.targetY !== null) {
            const dx = k.targetX - k.x;
            const dy = k.targetY - k.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 24) {
              k.targetX = null;
              k.targetY = null;
            } else {
              const desired = Math.atan2(dy, dx);
              let diff = desired - k.angle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              k.angle += Math.max(-0.04, Math.min(0.04, diff * 0.08));
            }
          } else {
            k.angle += k.turnRate + Math.sin(frame * 0.015 + k.phase) * 0.008;
          }
          k.x += Math.cos(k.angle) * k.speed;
          k.y += Math.sin(k.angle) * k.speed;
          if (k.x < 35) k.angle = 0.2;
          if (k.x > w - 35) k.angle = Math.PI - 0.2;
          if (k.y < 52) k.angle = Math.PI / 2;
          if (k.y > h - 26) k.angle = -Math.PI / 2;

          const wag = Math.sin(frame * 0.13 + k.phase) * 3.8;
          ctx.save();
          ctx.translate(k.x, k.y);
          ctx.rotate(k.angle);

          // Soft pond shadow
          ctx.fillStyle = 'rgba(6, 22, 24, 0.28)';
          ctx.beginPath();
          ctx.ellipse(2, 6, k.size * 1.05, k.size * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();

          // Undulating tail fin
          ctx.fillStyle = k.accent;
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.moveTo(-k.size * 0.85, 0);
          ctx.quadraticCurveTo(-k.size * 1.45, wag * 0.8, -k.size * 1.75, wag - 4.2);
          ctx.lineTo(-k.size * 1.75, wag + 4.2);
          ctx.closePath();
          ctx.fill();

          // Pectoral fins
          ctx.fillStyle = k.accent;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.ellipse(k.size * 0.15, -k.size * 0.42, k.size * 0.34, k.size * 0.16, -0.5, 0, Math.PI * 2);
          ctx.ellipse(k.size * 0.15, k.size * 0.42, k.size * 0.34, k.size * 0.16, 0.5, 0, Math.PI * 2);
          ctx.fill();

          // Body
          ctx.globalAlpha = 0.96;
          ctx.fillStyle = k.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, k.size, k.size * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();

          // Calico dorsal spot
          ctx.fillStyle = k.accent;
          ctx.beginPath();
          ctx.ellipse(k.size * 0.22, -0.8, k.size * 0.38, k.size * 0.22, 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 4. ALPINE AURORA: Live undulating Northern Lights curtains
      if (worldScene === 'aurora') {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let band = 0; band < 3; band++) {
          const baseY = h * (0.14 + band * 0.09);
          const grad = ctx.createLinearGradient(0, baseY - 26, 0, baseY + 56);
          if (band === 0) {
            grad.addColorStop(0, 'rgba(92, 238, 192, 0)');
            grad.addColorStop(0.45, 'rgba(92, 238, 192, 0.16)');
            grad.addColorStop(1, 'rgba(92, 238, 192, 0)');
          } else if (band === 1) {
            grad.addColorStop(0, 'rgba(132, 196, 255, 0)');
            grad.addColorStop(0.5, 'rgba(132, 196, 255, 0.14)');
            grad.addColorStop(1, 'rgba(132, 196, 255, 0)');
          } else {
            grad.addColorStop(0, 'rgba(186, 128, 255, 0)');
            grad.addColorStop(0.5, 'rgba(186, 128, 255, 0.12)');
            grad.addColorStop(1, 'rgba(186, 128, 255, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, baseY + 40);
          for (let x = 0; x <= w; x += 28) {
            const wave =
              Math.sin(x * 0.008 + frame * 0.018 + band * 1.9) * 14 +
              Math.cos(x * 0.014 - frame * 0.012 + band) * 7;
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, baseY + 58);
          ctx.lineTo(0, baseY + 58);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. KYOTO RAIN: Real-time angled rainfall + automatic pond ripples
      if (worldScene === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(204, 224, 248, 0.34)';
        ctx.lineWidth = 1;
        for (const r of raindropsRef.current) {
          r.x -= r.speed * 0.24;
          r.y += r.speed;
          if (r.y > h) {
            if (r.x > w * 0.15 && r.x < w * 0.78 && Math.random() < 0.22 && ripplesRef.current.length < 18) {
              ripplesRef.current.push({
                x: r.x,
                y: h * (0.64 + Math.random() * 0.3),
                r: 2,
                maxR: 18 + Math.random() * 14,
                alpha: 0.42,
                color: '214, 232, 255',
              });
            }
            r.y = -12;
            r.x = Math.random() * (w + 80);
          }
          ctx.globalAlpha = r.alpha;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. MEADOW (Night/Sunset): Floating warm glowing sky lanterns
      if (worldScene === 'meadow' && (sky === 'night' || sky === 'sunset')) {
        for (let i = 0; i < 6; i++) {
          const lx = ((i * 190 + frame * 0.18) % (w + 60)) - 30;
          const ly = h * 0.24 + Math.sin(frame * 0.02 + i * 1.6) * 14 + (i % 3) * 20;
          const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 13);
          g.addColorStop(0, 'rgba(255, 224, 152, 0.85)');
          g.addColorStop(1, 'rgba(255, 186, 98, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, ly, 13, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. Interactive expanding water ripples across ALL worlds
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.r += 0.65;
        rp.alpha *= 0.965;
        if (rp.alpha < 0.02 || rp.r > rp.maxR) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 8. 11/11 All Habits Complete: Celebration Fireworks behind the skyline!
      if (todayEval.metCount >= todayEval.totalCore && todayEval.totalCore > 0) {
        if (frame % 75 === 10) spawnFirework(w, h);
      }
      for (let i = fireworksRef.current.length - 1; i >= 0; i--) {
        const fp = fireworksRef.current[i];
        fp.x += fp.vx;
        fp.y += fp.vy;
        fp.vy += 0.024;
        fp.alpha *= 0.97;
        if (fp.alpha < 0.03) {
          fireworksRef.current.splice(i, 1);
          continue;
        }
        ctx.fillStyle = fp.color;
        ctx.globalAlpha = fp.alpha;
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, fp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      observer?.disconnect();
    };
  }, [worldScene, sky, todayEval.metCount, todayEval.totalCore, habitStatus]);

  const handleSceneClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('[data-world-popover]')) return;
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (worldScene === 'night_sky' && y < rect.height * 0.55) {
      shootingStarsRef.current.push({
        x,
        y,
        vx: 5.2,
        vy: 1.6,
        life: 0,
        maxLife: 32,
      });
      return;
    }

    if (y > rect.height * 0.42) {
      ripplesRef.current.push({
        x,
        y,
        r: 4,
        maxR: 48,
        alpha: 0.72,
        color: worldScene === 'aurora' ? '156, 245, 224' : '255, 244, 214',
      });
      if (worldScene === 'fuji' && lanternsRef.current.length < 14) {
        lanternsRef.current.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 0.24,
          vy: 0,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.94,
          size: 4.2,
        });
      }
      if (worldScene === 'koi') {
        koiRef.current.slice(0, 3).forEach((k) => {
          k.targetX = x + (Math.random() - 0.5) * 28;
          k.targetY = y + (Math.random() - 0.5) * 22;
        });
      }
    }
  };

  const titleColor = lightText ? '#f8f5ff' : '#1b2432';
  const subColor = lightText ? 'rgba(232, 236, 255, 0.86)' : 'rgba(30, 42, 58, 0.76)';

  return (
    <section
      ref={sectionRef}
      data-testid="living-hero-banner"
      data-world-scene={worldScene}
      onClick={handleSceneClick}
      onPointerMove={(e) => applyHeroParallax(e)}
      onPointerLeave={resetHeroParallax}
      className="hero-3d-stage relative rounded-[26px] border select-none flex flex-col justify-between min-h-[250px] sm:min-h-[276px] cursor-pointer"
      style={{
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
        overflow: worldPickerOpen ? 'visible' : 'hidden',
      }}
    >
      {/* Clipped Painterly Backdrop + Atmospheric Sky Grading + 60fps Canvas */}
      <div className="absolute inset-0 rounded-[26px] overflow-hidden pointer-events-none">
        <img
          key={worldMeta.id}
          src={`${import.meta.env.BASE_URL}${worldMeta.imageFile}`}
          alt=""
          className="hero-layer-far absolute inset-0 w-full h-full object-cover scale-[1.03] transition-all duration-700"
          style={{
            filter: imgFilter,
            objectPosition:
              worldScene === 'fuji'
                ? '50% 34%'
                : worldScene === 'night_sky'
                  ? '50% 42%'
                  : '50% 50%',
          }}
        />

        {/* Dynamic Sky-Phase Atmospheric Veil */}
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{ background: veil }}
        />

        {/* Subtle legibility gradient behind top greeting & HUD */}
        <div
          className="absolute inset-x-0 top-0 h-28"
          style={{
            background: lightText
              ? 'linear-gradient(180deg, rgba(10, 14, 30, 0.56) 0%, rgba(10, 14, 30, 0) 100%)'
              : 'linear-gradient(180deg, rgba(255, 252, 246, 0.58) 0%, rgba(255, 252, 246, 0) 100%)',
          }}
        />

        {/* Live 60fps Interactive Canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        />
      </div>

      {/* Interactive 1-to-1 Habit Bloom Sprites Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none rounded-[26px] overflow-hidden">
        {habitStatus.map((h, idx) => {
          const pos = slots[idx] ?? { x: 10 + idx * 8, y: 80 };
          return (
            <button
              key={`hotspot-${h.id}`}
              type="button"
              aria-label={`Scene bloom: ${h.label} (${h.met ? 'met' : 'not yet'})`}
              disabled={isReadOnly || !onTapHabit}
              onMouseEnter={() =>
                setHoveredHabit({
                  id: h.id,
                  label: h.label,
                  rule: h.rule,
                  met: h.met,
                  xPct: pos.x,
                  yPct: pos.y,
                })
              }
              onMouseLeave={() => setHoveredHabit(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (!isReadOnly && onTapHabit) onTapHabit(h.id);
              }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full transition-transform duration-200 hover:scale-125 focus-visible:outline-2 disabled:cursor-default"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            >
              <HabitBloomSprite world={worldScene} met={h.met} color={h.color} index={idx} />
            </button>
          );
        })}

        {hoveredHabit && (
          <div
            className="absolute -translate-x-1/2 -translate-y-[145%] px-2.5 py-1 rounded-xl border text-[11px] shadow-lg backdrop-blur-md whitespace-nowrap pointer-events-none z-20"
            style={{
              left: `${Math.min(86, Math.max(14, hoveredHabit.xPct))}%`,
              top: `${hoveredHabit.yPct}%`,
              background: 'rgba(16, 20, 38, 0.88)',
              borderColor: 'rgba(255, 255, 255, 0.18)',
              color: '#f5f7ff',
            }}
          >
            <span className="font-semibold">{hoveredHabit.label}</span>
            <span className="opacity-75"> · {hoveredHabit.met ? 'In bloom' : hoveredHabit.rule}</span>
          </div>
        )}
      </div>

      {/* Top HUD Row: Editorial Greeting (Left) + Streak/XP, Sky Switcher & Worlds/Rooms Picker (Right) */}
      <div className="relative z-20 px-5 pt-4 pb-6 sm:px-7 sm:pt-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 max-w-xl">
          <h1
            className="font-editorial text-2xl sm:text-[38px] leading-[1.12] tracking-tight"
            style={{
              color: titleColor,
              textShadow: lightText ? '0 2px 14px rgba(8, 12, 26, 0.45)' : '0 1px 10px rgba(255,255,255,0.45)',
            }}
          >
            {greeting}, {displayName}
          </h1>
          <p className="text-xs sm:text-[13px] font-medium" style={{ color: subColor }}>
            {formatHumanDate(selectedDate)} · {sceneHint}
            {deltaLabel ? ` · ${deltaLabel}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {strongStreak > 0 && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums backdrop-blur-md"
              style={{
                background: lightText ? 'rgba(16, 20, 42, 0.58)' : 'rgba(255, 255, 255, 0.78)',
                color: titleColor,
                border: `1px solid ${lightText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
              }}
            >
              <Flame className="w-3 h-3" style={{ color: '#f29e52' }} />
              {strongStreak} {strongStreak === 1 ? 'day' : 'days'}
            </span>
          )}

          <span
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums backdrop-blur-md"
            style={{
              background: lightText ? 'rgba(16, 20, 42, 0.58)' : 'rgba(255, 255, 255, 0.78)',
              color: titleColor,
              border: `1px solid ${lightText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
            }}
          >
            <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {xpToday} XP today
          </span>

          {/* 4-State Live Sky Switcher */}
          {onChangeSkyMode && (
            <div
              role="group"
              aria-label="Sky phase"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-full backdrop-blur-md"
              style={{
                background: lightText ? 'rgba(16, 20, 42, 0.6)' : 'rgba(255, 255, 255, 0.8)',
                border: `1px solid ${lightText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
              }}
            >
              {(
                [
                  { id: 'sunrise', label: 'Sunrise sky', icon: Sunrise },
                  { id: 'daytime', label: 'Daytime sky', icon: Sun },
                  { id: 'sunset', label: 'Sunset sky', icon: Sunset },
                  { id: 'night', label: 'Night sky', icon: Moon },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = skyMode === item.id || (skyMode === 'auto' && sky === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={active}
                    title={item.label}
                    onClick={() => onChangeSkyMode(skyMode === item.id ? 'auto' : item.id)}
                    className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center"
                    style={
                      active
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { color: titleColor, opacity: 0.78 }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          )}

          {/* 6 Living Worlds + 6 Room Themes Picker Popover */}
          {onChangeWorld && (
            <div ref={pickerRef} className="relative" data-world-popover>
              <button
                type="button"
                aria-label="Choose living world"
                aria-expanded={worldPickerOpen}
                onClick={() => setWorldPickerOpen((v) => !v)}
                className="tactile-btn px-3 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 backdrop-blur-md"
                style={{
                  background: lightText ? 'rgba(16, 20, 42, 0.64)' : 'rgba(255, 255, 255, 0.84)',
                  color: titleColor,
                  border: `1px solid ${lightText ? 'rgba(255,255,255,0.2)' : 'rgba(28,44,56,0.12)'}`,
                }}
              >
                <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span className="hidden md:inline">{worldMeta.name}</span>
              </button>

              {worldPickerOpen && (
                <div
                  data-testid="world-picker-popover"
                  className="drawer-reveal absolute right-0 mt-2 w-[310px] sm:w-[360px] rounded-2xl border p-3.5 shadow-2xl space-y-3 z-50 backdrop-blur-xl"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-sm">Living Worlds</span>
                    <button
                      type="button"
                      aria-label="Close world picker"
                      onClick={() => setWorldPickerOpen(false)}
                      className="p-1 rounded-full"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 6 Switchable Painterly World Modes (3 x 2 grid with live WebP previews) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {WORLD_SCENES_META.map((w) => {
                      const active = worldScene === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            onChangeWorld(w.id);
                            setWorldPickerOpen(false);
                          }}
                          className="tactile-btn rounded-xl overflow-hidden border text-left transition"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            boxShadow: active ? '0 0 0 1.5px var(--accent)' : 'none',
                          }}
                        >
                          <div className="h-12 w-full relative overflow-hidden">
                            <img
                              src={`${import.meta.env.BASE_URL}${w.imageFile}`}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                            <span
                              className="absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full shadow"
                              style={{ background: w.badgeColor }}
                            />
                          </div>
                          <div className="px-2 py-1.5" style={{ background: 'var(--bg-elevated)' }}>
                            <p className="text-[11px] font-semibold leading-tight truncate">{w.name}</p>
                            <p className="text-[9px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                              {w.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* 6 SoftHour Room Color Swatches (conic-gradient) */}
                  {onChangeTheme && (
                    <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                      <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        Room palette (Meadow &amp; accent)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {THEMES_META.map((t) => {
                          const active = theme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onChangeTheme(t.id)}
                              className="tactile-btn inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10.5px] font-medium"
                              style={{
                                background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                                style={{
                                  background: `conic-gradient(from 210deg, ${t.swatches[0]} 0% 40%, ${t.swatches[1]} 40% 70%, ${t.swatches[2]} 70% 100%)`,
                                }}
                              />
                              <span>{t.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {onChangeSkyMode && (
                    <div className="pt-2 border-t flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Sky follows local clock</span>
                      <button
                        type="button"
                        onClick={() => onChangeSkyMode(skyMode === 'auto' ? 'night' : 'auto')}
                        className="px-2.5 py-0.5 rounded-full font-semibold"
                        style={
                          skyMode === 'auto'
                            ? { background: 'var(--success-soft)', color: 'var(--success)' }
                            : { background: 'var(--bg-elevated)', color: 'var(--text-muted)' }
                        }
                      >
                        {skyMode === 'auto' ? 'Auto ON' : 'Manual'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="tactile-btn px-3 py-1.5 rounded-full text-[11px] font-semibold shadow-sm inline-flex items-center gap-1.5 backdrop-blur-md"
              style={{
                background: lightText ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.86)',
                color: titleColor,
                border: `1px solid ${lightText ? 'rgba(255,255,255,0.22)' : 'rgba(30,50,42,0.1)'}`,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              60s Check-In
            </button>
          )}
        </div>
      </div>

      {/* Bottom Subtle Status Pill Inside Hero */}
      <div className="relative z-20 px-5 pb-3.5 sm:px-7 flex items-center justify-between pointer-events-none">
        <span
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold tabular-nums backdrop-blur-md"
          style={{
            background: lightText ? 'rgba(12, 16, 36, 0.6)' : 'rgba(255, 255, 255, 0.78)',
            color: titleColor,
            border: `1px solid ${lightText ? 'rgba(255,255,255,0.15)' : 'rgba(28,44,56,0.1)'}`,
          }}
        >
          <span>
            {todayEval.metCount} of {todayEval.totalCore} habits in bloom ({todayEval.corePct}%)
          </span>
          {todayEval.volumeScore > 0 && <span className="opacity-75">· Vol {todayEval.volumeScore}</span>}
        </span>
      </div>
    </section>
  );
}
