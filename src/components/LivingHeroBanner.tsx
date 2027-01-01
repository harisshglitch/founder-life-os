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
import { CORE_HABITS_META } from '../lib/constants';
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
  onChangeSkyMode?: (mode: SkyMode) => void;
  onTapHabit?: (habitId: CoreHabitId) => void;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

interface Lantern {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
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
  color: string;
  accent: string;
  size: number;
  phase: number;
}

const WORLDS_META: Array<{
  id: WorldSceneId;
  name: string;
  subtitle: string;
  previewBg: string;
  badgeColor: string;
}> = [
  {
    id: 'fuji',
    name: 'Fuji in blossom',
    subtitle: 'Lantern lake & blooming sakura',
    previewBg: 'linear-gradient(180deg, #1d2754 0%, #3a3f78 52%, #23304f 100%)',
    badgeColor: '#f5b7c8',
  },
  {
    id: 'koi',
    name: 'Koi pond',
    subtitle: 'Swimming koi & glowing lotuses',
    previewBg: 'linear-gradient(145deg, #143339 0%, #1c4c52 55%, #112a30 100%)',
    badgeColor: '#f2a460',
  },
  {
    id: 'night_sky',
    name: 'Night sky',
    subtitle: 'Campfire ridge & constellation stars',
    previewBg: 'linear-gradient(180deg, #0d1530 0%, #1c2c56 58%, #121c33 100%)',
    badgeColor: '#f5d98e',
  },
  {
    id: 'meadow',
    name: 'Meadow',
    subtitle: 'Rolling hills & wildflowers',
    previewBg: 'linear-gradient(180deg, #98cde9 0%, #d4ecf6 54%, #6da876 100%)',
    badgeColor: '#5da670',
  },
];

// 11 deterministic anchor slots across the 1040x240 panoramic SVG — 1 per core habit
const FUJI_TREE_SLOTS = [
  { x: 56, y: 186, s: 0.9 },
  { x: 132, y: 174, s: 0.85 },
  { x: 204, y: 188, s: 0.98 },
  { x: 282, y: 176, s: 0.88 },
  { x: 356, y: 192, s: 0.95 },
  { x: 432, y: 178, s: 0.82 },
  { x: 612, y: 178, s: 0.82 },
  { x: 690, y: 190, s: 0.96 },
  { x: 768, y: 176, s: 0.88 },
  { x: 846, y: 188, s: 0.95 },
  { x: 924, y: 176, s: 0.86 },
];

const KOI_PAD_SLOTS = [
  { x: 98, y: 112, r: 22 },
  { x: 188, y: 176, r: 25 },
  { x: 282, y: 96, r: 20 },
  { x: 365, y: 184, r: 23 },
  { x: 454, y: 120, r: 24 },
  { x: 540, y: 188, r: 22 },
  { x: 632, y: 110, r: 25 },
  { x: 718, y: 182, r: 21 },
  { x: 804, y: 118, r: 24 },
  { x: 888, y: 174, r: 22 },
  { x: 962, y: 106, r: 20 },
];

const NIGHT_STAR_SLOTS = [
  { x: 118, y: 112 },
  { x: 205, y: 84 },
  { x: 294, y: 118 },
  { x: 382, y: 74 },
  { x: 468, y: 106 },
  { x: 556, y: 66 },
  { x: 642, y: 104 },
  { x: 726, y: 78 },
  { x: 814, y: 114 },
  { x: 896, y: 82 },
  { x: 964, y: 118 },
];

const MEADOW_FLOWER_SLOTS = [
  { cx: 64, cy: 196, color: '#e97d85' },
  { cx: 152, cy: 204, color: '#f4c85b' },
  { cx: 242, cy: 192, color: '#7db4e8' },
  { cx: 332, cy: 202, color: '#d58ccf' },
  { cx: 422, cy: 194, color: '#f39e6d' },
  { cx: 514, cy: 202, color: '#e97d85' },
  { cx: 604, cy: 193, color: '#f4c85b' },
  { cx: 694, cy: 204, color: '#7db4e8' },
  { cx: 784, cy: 195, color: '#d58ccf' },
  { cx: 874, cy: 202, color: '#f39e6d' },
  { cx: 962, cy: 196, color: '#78d4a2' },
];

function getHeroSkyGradient(world: WorldSceneId, sky: ResolvedSkyPhase, theme: ThemeId): string {
  if (world === 'koi') {
    if (sky === 'sunrise') return 'linear-gradient(180deg, #3c6b70 0%, #244e54 55%, #16363c 100%)';
    if (sky === 'daytime') return 'linear-gradient(180deg, #275c63 0%, #1c474e 55%, #14353c 100%)';
    if (sky === 'sunset') return 'linear-gradient(180deg, #2d384f 0%, #1b3b44 55%, #112830 100%)';
    return 'linear-gradient(180deg, #10262d 0%, #14333b 55%, #0c2026 100%)';
  }
  if (world === 'night_sky') {
    if (sky === 'sunrise') return 'linear-gradient(180deg, #253459 0%, #4b527a 58%, #343652 100%)';
    if (sky === 'daytime') return 'linear-gradient(180deg, #1c2c52 0%, #31487a 58%, #1e2d4d 100%)';
    if (sky === 'sunset') return 'linear-gradient(180deg, #182042 0%, #3e315c 58%, #221f3d 100%)';
    return 'linear-gradient(180deg, #0b1126 0%, #172347 58%, #101933 100%)';
  }
  if (world === 'meadow') {
    if (theme === 'summit') return 'linear-gradient(180deg, #0f1829 0%, #17253e 62%, #1f3350 100%)';
    if (theme === 'plum-gold') return 'linear-gradient(145deg, #271823 0%, #1a1118 62%, #291c22 100%)';
    if (theme === 'blush') return 'linear-gradient(180deg, #f6e4e6 0%, #fbf0ee 56%, #f0dede 100%)';
    if (sky === 'sunrise') return 'linear-gradient(180deg, #f2ccb8 0%, #f9e4d0 54%, #dfeedd 100%)';
    if (sky === 'daytime') return 'linear-gradient(180deg, #9acde8 0%, #cfe8f6 52%, #dff1e4 100%)';
    if (sky === 'sunset') return 'linear-gradient(180deg, #6b5e87 0%, #d8968a 52%, #475d52 100%)';
    return 'linear-gradient(180deg, #18243d 0%, #273c5c 58%, #1f3632 100%)';
  }
  // Fuji in Blossom (4 distinct atmospheric skies from video 00:20-00:24)
  if (sky === 'sunrise') {
    return 'linear-gradient(180deg, #9eb0cf 0%, #d9b6bf 44%, #f4d3bc 74%, #c6c8d8 100%)';
  }
  if (sky === 'daytime') {
    return 'linear-gradient(180deg, #9cc2df 0%, #cde0ee 48%, #e4eff3 76%, #b6d0d6 100%)';
  }
  if (sky === 'sunset') {
    return 'linear-gradient(180deg, #2d2650 0%, #6c466d 42%, #c97d72 72%, #3a3052 100%)';
  }
  return 'linear-gradient(180deg, #131b3c 0%, #263161 48%, #343d6b 72%, #1a2342 100%)';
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
  onChangeSkyMode,
  onTapHabit,
}: LivingHeroBannerProps) {
  const [worldPickerOpen, setWorldPickerOpen] = useState(false);
  const [hoveredHabit, setHoveredHabit] = useState<{
    id: CoreHabitId;
    label: string;
    rule: string;
    met: boolean;
    xPct: number;
    yPct: number;
  } | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const ripplesRef = useRef<Ripple[]>([]);
  const lanternsRef = useRef<Lantern[]>([]);
  const petalsRef = useRef<Petal[]>([]);
  const fireworksRef = useRef<FireworkParticle[]>([]);
  const koiRef = useRef<KoiFish[]>([]);

  const sky = resolveSkyPhase(skyMode);
  const greeting =
    sky === 'sunrise'
      ? 'Good morning'
      : sky === 'daytime'
        ? 'Good afternoon'
        : sky === 'sunset'
          ? 'Good evening'
          : 'Good evening';

  const allDone = todayEval.metCount >= todayEval.totalCore && todayEval.totalCore > 0;
  const xpToday = todayEval.metCount * 15;

  const habitStatus = useMemo(() => {
    return CORE_HABITS_META.map((h, idx) => ({
      ...h,
      met: todayLog ? isCoreHabitMet(todayLog, h.id) : idx < todayEval.metCount,
    }));
  }, [todayLog, todayEval.metCount]);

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

  // Lightweight 60fps interactive particle canvas (paused offscreen & under reduced-motion)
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

    // Seed ambient drifting petals for Fuji and swimming koi for Koi Pond
    if (petalsRef.current.length === 0) {
      petalsRef.current = Array.from({ length: 18 }, () => ({
        x: Math.random() * 1000,
        y: Math.random() * 240,
        vx: -0.25 - Math.random() * 0.35,
        vy: 0.25 + Math.random() * 0.3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.04,
        size: 2.2 + Math.random() * 2.4,
      }));
    }
    if (koiRef.current.length === 0) {
      const palette = [
        { color: '#f2784b', accent: '#fff4e6' },
        { color: '#f7c15c', accent: '#fff8e0' },
        { color: '#f5f2eb', accent: '#e85d4a' },
        { color: '#ec8c52', accent: '#232830' },
      ];
      koiRef.current = Array.from({ length: 5 }, (_, idx) => ({
        x: 140 + idx * 170,
        y: 95 + (idx % 2) * 70,
        angle: idx * 1.1,
        speed: 0.55 + (idx % 3) * 0.16,
        turnRate: (idx % 2 === 0 ? 1 : -1) * 0.008,
        color: palette[idx % palette.length].color,
        accent: palette[idx % palette.length].accent,
        size: 11 + (idx % 3) * 2.5,
        phase: idx * 1.3,
      }));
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
      const fy = h * (0.16 + Math.random() * 0.28);
      const colors = ['#ffd98a', '#f7b2c4', '#9be2ff', '#ffe8b6'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 20; i++) {
        const ang = (Math.PI * 2 * i) / 20 + Math.random() * 0.14;
        const spd = 0.7 + Math.random() * 1.4;
        fireworksRef.current.push({
          x: fx,
          y: fy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          alpha: 0.95,
          size: 1.5 + Math.random() * 1.2,
        });
      }
    };

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      if (!visible || !ctx) return;
      frame += 1;
      const rect = container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (!w || !h) return;

      ctx.clearRect(0, 0, w, h);

      // 1. Koi fish (only in Koi Pond world)
      if (worldScene === 'koi') {
        for (const k of koiRef.current) {
          k.phase += 0.08;
          k.angle += Math.sin(k.phase * 0.25) * 0.014 + k.turnRate;
          k.x += Math.cos(k.angle) * k.speed;
          k.y += Math.sin(k.angle) * k.speed;
          if (k.x < 30 || k.x > w - 30) k.angle = Math.PI - k.angle;
          if (k.y < 52 || k.y > h - 24) k.angle = -k.angle;
          k.x = Math.max(20, Math.min(w - 20, k.x));
          k.y = Math.max(48, Math.min(h - 20, k.y));

          ctx.save();
          ctx.translate(k.x, k.y);
          ctx.rotate(k.angle);
          const wag = Math.sin(k.phase) * 3;
          // Subtle shadow
          ctx.fillStyle = 'rgba(0, 12, 16, 0.24)';
          ctx.beginPath();
          ctx.ellipse(2, 4, k.size, k.size * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
          // Tail
          ctx.fillStyle = k.accent;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.moveTo(-k.size * 0.8, 0);
          ctx.lineTo(-k.size * 1.45, wag - 4.5);
          ctx.lineTo(-k.size * 1.45, wag + 4.5);
          ctx.closePath();
          ctx.fill();
          // Body
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = k.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, k.size, k.size * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = k.accent;
          ctx.beginPath();
          ctx.ellipse(-k.size * 0.25, -0.5, k.size * 0.35, k.size * 0.2, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2. Drifting cherry petals in Fuji when at least 1 habit is bloomed
      if (worldScene === 'fuji' && todayEval.metCount > 0) {
        const count = Math.min(petalsRef.current.length, 4 + todayEval.metCount * 2);
        for (let i = 0; i < count; i++) {
          const p = petalsRef.current[i];
          p.x += p.vx;
          p.y += p.vy + Math.sin(frame * 0.02 + i) * 0.12;
          p.rot += p.vrot;
          if (p.x < -10) p.x = w + 10;
          if (p.y > h + 10) {
            p.y = -8;
            p.x = Math.random() * w;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = sky === 'night' || sky === 'sunset' ? 'rgba(255, 206, 222, 0.72)' : 'rgba(244, 166, 188, 0.78)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 3. Click-spawned glowing water ripples
      ripplesRef.current = ripplesRef.current.filter((rp) => rp.alpha > 0.02);
      for (const rp of ripplesRef.current) {
        rp.r += 0.75;
        rp.alpha *= 0.965;
        ctx.save();
        ctx.strokeStyle =
          worldScene === 'koi'
            ? `rgba(255, 226, 166, ${rp.alpha})`
            : `rgba(255, 232, 188, ${rp.alpha})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Floating glowing lake lanterns
      lanternsRef.current = lanternsRef.current.filter((lt) => lt.alpha > 0.04);
      for (const lt of lanternsRef.current) {
        lt.phase += 0.04;
        lt.x += lt.vx;
        lt.y += lt.vy + Math.sin(lt.phase) * 0.08;
        lt.alpha *= 0.996;
        // Soft warm water halo
        const grad = ctx.createRadialGradient(lt.x, lt.y, 1, lt.x, lt.y, 18);
        grad.addColorStop(0, `rgba(255, 214, 130, ${lt.alpha * 0.85})`);
        grad.addColorStop(1, 'rgba(255, 194, 102, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lt.x, lt.y, 18, 0, Math.PI * 2);
        ctx.fill();
        // Tiny lantern body
        ctx.fillStyle = `rgba(255, 240, 196, ${lt.alpha})`;
        ctx.fillRect(lt.x - 3, lt.y - 4.5, 6, 7);
        ctx.fillStyle = `rgba(184, 102, 54, ${lt.alpha * 0.8})`;
        ctx.fillRect(lt.x - 4, lt.y + 2.5, 8, 1.8);
      }

      // 5. Celebration fireworks at 100% habits completed (Fuji / Night Sky)
      if (allDone && (worldScene === 'fuji' || worldScene === 'night_sky') && frame % 95 === 10) {
        spawnFirework(w, h);
      }
      fireworksRef.current = fireworksRef.current.filter((fp) => fp.alpha > 0.03);
      for (const fp of fireworksRef.current) {
        fp.x += fp.vx;
        fp.y += fp.vy;
        fp.vy += 0.015;
        fp.alpha *= 0.972;
        ctx.fillStyle = fp.color;
        ctx.globalAlpha = fp.alpha;
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, fp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    window.addEventListener('resize', resize);
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [worldScene, sky, todayEval.metCount, allDone]);

  const handleSceneClick = (e: MouseEvent<HTMLElement>) => {
    // Ignore clicks on buttons/controls inside the hero
    if ((e.target as HTMLElement).closest('button, [data-world-popover]')) return;
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Spawn water ripple & glowing floating lantern on Fuji lake / Koi pond / Night lake
    ripplesRef.current.push({ x, y, r: 4, alpha: 0.85 });
    if (y > rect.height * 0.42 || worldScene === 'koi') {
      lanternsRef.current = [
        ...lanternsRef.current.slice(-14),
        {
          x,
          y,
          vx: (Math.random() - 0.5) * 0.16,
          vy: -0.04 - Math.random() * 0.04,
          phase: Math.random() * 6,
          alpha: 0.95,
        },
      ];
    }
  };

  const darkHeroText =
    worldScene === 'koi' ||
    worldScene === 'night_sky' ||
    (worldScene === 'fuji' && (sky === 'night' || sky === 'sunset')) ||
    (worldScene === 'meadow' && (theme === 'summit' || theme === 'plum-gold' || sky === 'night' || sky === 'sunset'));

  const titleColor = darkHeroText ? '#f5f2eb' : '#1b2733';
  const subColor = darkHeroText ? 'rgba(235, 238, 250, 0.78)' : 'rgba(27, 42, 54, 0.74)';
  const heroBg = getHeroSkyGradient(worldScene, sky, theme);

  const sceneHint = allDone
    ? worldScene === 'fuji'
      ? 'Every blossom is open. The petals are flying.'
      : worldScene === 'koi'
        ? 'Every lotus is blooming across the pond.'
        : 'All habits lit up for today.'
    : worldScene === 'fuji'
      ? 'Tap the lake for lanterns · Tap a bud to bloom it'
      : worldScene === 'koi'
        ? 'Tap the pond to ripple · Tap a lily pad to bloom'
        : worldScene === 'night_sky'
          ? 'Tap a star to light it up'
          : `${todayEval.metCount} of ${todayEval.totalCore} habits done`;

  const deltaLabel =
    dayOverDayDelta.pct > 0
      ? `+${dayOverDayDelta.pct}% vs yesterday`
      : dayOverDayDelta.pct < 0
        ? `${dayOverDayDelta.pct}% vs yesterday`
        : '';

  const showStars =
    worldScene === 'night_sky' ||
    ((worldScene === 'fuji' || worldScene === 'meadow') && (sky === 'night' || sky === 'sunset'));

  return (
    <section
      ref={sectionRef}
      onClick={handleSceneClick}
      onPointerMove={applyHeroParallax}
      onPointerLeave={resetHeroParallax}
      data-testid="living-hero-banner"
      data-world-scene={worldScene}
      className="hero-3d-stage relative overflow-visible rounded-[26px] border min-h-[208px] sm:min-h-[240px] flex flex-col justify-between cursor-pointer select-none"
      style={{
        background: heroBg,
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
        transition: 'background 0.65s ease',
      }}
    >
      {/* Clipped inner visual stage (keeps world popover unclipped outside overflow-hidden!) */}
      <div className="absolute inset-0 rounded-[26px] overflow-hidden pointer-events-none">
        <svg
          viewBox="0 0 1040 240"
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* ================= WORLD 1: FUJI IN BLOSSOM ================= */}
          {worldScene === 'fuji' && (
            <>
              <defs>
                <linearGradient id="fuji-lake-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={
                      sky === 'daytime'
                        ? '#90bcd1'
                        : sky === 'sunrise'
                          ? '#cda8b8'
                          : sky === 'sunset'
                            ? '#59426c'
                            : '#1e2c59'
                    }
                  />
                  <stop
                    offset="100%"
                    stopColor={
                      sky === 'daytime'
                        ? '#679bb4'
                        : sky === 'sunrise'
                          ? '#9088a8'
                          : sky === 'sunset'
                            ? '#2d2448'
                            : '#121a38'
                    }
                  />
                </linearGradient>
                <linearGradient id="fuji-mountain-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={sky === 'daytime' ? '#6e8bb0' : sky === 'sunrise' ? '#8c7ea6' : '#3d4c85'}
                  />
                  <stop
                    offset="100%"
                    stopColor={sky === 'daytime' ? '#516c90' : sky === 'sunrise' ? '#655c82' : '#242e5c'}
                  />
                </linearGradient>
              </defs>

              {/* Stars + Celestial Sun/Moon */}
              <g className="hero-layer-far">
                {showStars &&
                  [58, 128, 198, 286, 368, 434, 622, 704, 790, 888, 968, 324, 672].map((x, idx) => (
                    <circle
                      key={`fs-${x}`}
                      cx={x}
                      cy={18 + (idx % 4) * 18}
                      r={idx % 3 === 0 ? 1.5 : 1}
                      fill="#f2f5ff"
                      className="hero-twinkle"
                      style={{ animationDelay: `${idx * 0.45}s` }}
                    />
                  ))}

                {/* Celestial body shifts arc across Sunrise -> Daytime -> Sunset -> Night */}
                <circle
                  cx={sky === 'sunrise' ? 248 : sky === 'daytime' ? 740 : sky === 'sunset' ? 812 : 764}
                  cy={sky === 'sunrise' ? 116 : sky === 'daytime' ? 46 : sky === 'sunset' ? 98 : 52}
                  r="34"
                  fill={sky === 'night' ? '#fff7dc' : '#ffd899'}
                  opacity="0.22"
                />
                <circle
                  cx={sky === 'sunrise' ? 248 : sky === 'daytime' ? 740 : sky === 'sunset' ? 812 : 764}
                  cy={sky === 'sunrise' ? 116 : sky === 'daytime' ? 46 : sky === 'sunset' ? 98 : 52}
                  r="17"
                  fill={sky === 'night' ? '#fbf2d4' : '#ffe3a8'}
                  opacity="0.96"
                />
              </g>

              {/* Mount Fuji + Snow Cap + Distant Shore */}
              <g className="hero-layer-mid">
                <path
                  d="M275 152 Q430 112 492 38 L548 38 Q610 112 768 152 Z"
                  fill="url(#fuji-mountain-grad)"
                />
                {/* Crisp snow cap ridges */}
                <path
                  d="M492 38 L548 38 Q572 68 604 92 L582 84 L568 98 L546 82 L528 96 L508 81 L486 96 L468 83 L440 91 Q468 68 492 38 Z"
                  fill={sky === 'sunset' ? '#f7d5cf' : '#eef3fc'}
                  opacity="0.95"
                />
                {/* Soft mist bank */}
                <path
                  d="M0 144 Q260 128 520 142 T1040 138 L1040 162 L0 162 Z"
                  fill={sky === 'night' ? '#25315e' : sky === 'sunset' ? '#573c64' : '#9eb8c8'}
                  opacity="0.58"
                />
                {/* Five-story illuminated Pagoda on right horizon */}
                <g transform="translate(948, 86)">
                  <rect x="11" y="10" width="8" height="58" fill="#23223b" />
                  {[0, 11, 22, 33, 44].map((ry) => (
                    <g key={ry} transform={`translate(0, ${ry})`}>
                      <path d="M1 12 Q15 6 29 12 L25 14 L5 14 Z" fill="#2d2b49" />
                      {(sky === 'night' || sky === 'sunset') && (
                        <rect x="12" y="14" width="6" height="3.5" rx="0.8" fill="#ffd98a" opacity="0.88" />
                      )}
                    </g>
                  ))}
                  <line x1="15" y1="0" x2="15" y2="11" stroke="#3c3a5e" strokeWidth="1.4" />
                </g>
              </g>

              {/* Tranquil Lake + Torii Gate + Arched Wooden Bridge + Teahouse */}
              <g className="hero-layer-near">
                <rect x="0" y="150" width="1040" height="90" fill="url(#fuji-lake-grad)" />
                {/* Soft lake shimmer lines */}
                <line x1="470" y1="168" x2="572" y2="168" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.5" />
                <line x1="490" y1="180" x2="554" y2="180" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.2" />

                {/* Vermilion Torii Gate standing in the lake */}
                <g transform="translate(490, 128)">
                  <path d="M-4 6 Q30 -1 64 6 L61 11 Q30 6 -1 11 Z" fill="#b44348" />
                  <rect x="5" y="14" width="50" height="3.5" fill="#c75254" />
                  <rect x="12" y="8" width="4.5" height="34" fill="#a83b40" />
                  <rect x="43.5" y="8" width="4.5" height="34" fill="#a83b40" />
                  <rect x="28" y="8" width="4" height="8" fill="#8f2f35" />
                </g>

                {/* Left & Right Grassy Shorelines */}
                <path
                  d="M0 176 Q170 164 388 202 L388 240 L0 240 Z"
                  fill={sky === 'night' ? '#1c2b3b' : sky === 'sunset' ? '#2c2b44' : '#587c68'}
                />
                <path
                  d="M652 202 Q860 164 1040 176 L1040 240 L652 240 Z"
                  fill={sky === 'night' ? '#1c2b3b' : sky === 'sunset' ? '#2c2b44' : '#587c68'}
                />

                {/* Teahouse on far right bank */}
                <g transform="translate(946, 178)">
                  <rect x="8" y="14" width="44" height="24" rx="1" fill="#2a273e" />
                  <path d="M0 16 Q30 2 60 16 Z" fill="#3a3352" />
                  <rect
                    x="15"
                    y="20"
                    width="12"
                    height="12"
                    rx="1"
                    fill={sky === 'night' || sky === 'sunset' ? '#ffda8c' : '#d5e4ee'}
                    opacity="0.92"
                  />
                  <rect
                    x="33"
                    y="20"
                    width="12"
                    height="12"
                    rx="1"
                    fill={sky === 'night' || sky === 'sunset' ? '#ffda8c' : '#d5e4ee'}
                    opacity="0.88"
                  />
                </g>

                {/* Arched Foreground Bridge with Warm Lantern Posts */}
                <g transform="translate(362, 196)">
                  <path
                    d="M0 32 Q158 -12 316 32 L316 44 Q158 2 0 44 Z"
                    fill={sky === 'night' ? '#4a3040' : '#73444c'}
                  />
                  <path
                    d="M6 26 Q158 -18 310 26"
                    fill="none"
                    stroke={sky === 'night' ? '#8f525a' : '#b25d62'}
                    strokeWidth="3"
                  />
                  {[16, 300].map((lx) => (
                    <g key={lx} transform={`translate(${lx}, 14)`}>
                      <circle cx="0" cy="0" r="12" fill="#ffd98a" opacity={sky === 'night' || sky === 'sunset' ? '0.28' : '0.12'} />
                      <circle cx="0" cy="0" r="3.5" fill="#ffe9b0" />
                    </g>
                  ))}
                </g>

                {/* 11 Cherry Blossom Trees — 1 per core habit (bare buds -> blooming pink sakura) */}
                {habitStatus.map((h, idx) => {
                  const slot = FUJI_TREE_SLOTS[idx % FUJI_TREE_SLOTS.length];
                  return (
                    <g
                      key={h.id}
                      transform={`translate(${slot.x}, ${slot.y}) scale(${slot.s})`}
                    >
                      <path
                        d="M0 28 Q-1 14 0 0 M0 12 Q-12 4 -18 -2 M0 10 Q12 2 18 -4"
                        stroke={sky === 'night' ? '#3d3048' : '#57414a'}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        fill="none"
                      />
                      {h.met ? (
                        <g className="flower-bloom">
                          <circle cx="-13" cy="-4" r="12" fill="#f7b8cc" opacity="0.92" />
                          <circle cx="13" cy="-5" r="12" fill="#f4a8c0" opacity="0.92" />
                          <circle cx="0" cy="-13" r="14" fill="#fcd3e0" opacity="0.95" />
                          <circle cx="0" cy="-2" r="11" fill="#f8bfd2" opacity="0.88" />
                          <circle cx="-4" cy="-14" r="5" fill="#fff4f7" opacity="0.7" />
                        </g>
                      ) : (
                        <g opacity="0.75">
                          <circle cx="-14" cy="-3" r="3" fill="#c98aa0" />
                          <circle cx="14" cy="-4" r="3" fill="#c98aa0" />
                          <circle cx="0" cy="-8" r="3.2" fill="#d9a1b4" />
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            </>
          )}

          {/* ================= WORLD 2: KOI POND ================= */}
          {worldScene === 'koi' && (
            <>
              <g className="hero-layer-far">
                <ellipse cx="300" cy="110" rx="180" ry="60" fill="rgba(116, 212, 198, 0.08)" />
                <ellipse cx="760" cy="140" rx="210" ry="68" fill="rgba(246, 196, 114, 0.09)" />
              </g>
              <g className="hero-layer-near">
                {habitStatus.map((h, idx) => {
                  const pad = KOI_PAD_SLOTS[idx % KOI_PAD_SLOTS.length];
                  return (
                    <g key={h.id} transform={`translate(${pad.x}, ${pad.y})`}>
                      {/* Lily pad with notch */}
                      <path
                        d={`M0 0 L${pad.r} -5 A${pad.r} ${pad.r * 0.85} 0 1 1 ${pad.r * 0.82} 10 Z`}
                        fill={h.met ? '#3a846b' : '#265c52'}
                        stroke="rgba(182, 240, 218, 0.24)"
                        strokeWidth="1.2"
                      />
                      {h.met && (
                        <g className="flower-bloom">
                          <circle cx="0" cy="-2" r="14" fill="#ffd9a0" opacity="0.22" />
                          {[-6, 0, 6].map((dx) => (
                            <ellipse key={dx} cx={dx} cy="-2" rx="4.5" ry="7.5" fill="#fbd2dc" opacity="0.92" />
                          ))}
                          <circle cx="0" cy="-2" r="3.4" fill="#ffe18c" />
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            </>
          )}

          {/* ================= WORLD 3: NIGHT SKY ================= */}
          {worldScene === 'night_sky' && (
            <>
              <g className="hero-layer-far">
                <circle cx="720" cy="48" r="28" fill="#fff4d2" opacity="0.2" />
                <circle cx="720" cy="48" r="15" fill="#faf0cf" opacity="0.95" />
                {habitStatus.map((h, idx) => {
                  const st = NIGHT_STAR_SLOTS[idx % NIGHT_STAR_SLOTS.length];
                  return (
                    <g key={h.id} transform={`translate(${st.x}, ${st.y})`}>
                      {h.met && <circle cx="0" cy="0" r="16" fill="#ffe19c" opacity="0.22" className="flower-bloom" />}
                      <path
                        d={
                          h.met
                            ? 'M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z'
                            : 'M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z'
                        }
                        fill={h.met ? '#fff2c4' : 'none'}
                        stroke={h.met ? '#ffe29c' : 'rgba(196, 212, 255, 0.42)'}
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}
              </g>
              <g className="hero-layer-mid">
                <path d="M0 190 Q240 144 480 174 T1040 162 L1040 240 L0 240 Z" fill="#172445" />
              </g>
              <g className="hero-layer-near">
                <rect x="0" y="196" width="1040" height="44" fill="#101a35" />
                <path d="M0 184 Q180 174 340 218 L0 218 Z" fill="#0d1629" />
                {/* Glowing tent & campfire on left shore */}
                <g transform="translate(106, 174)">
                  <path d="M0 24 L20 0 L40 24 Z" fill="#d98c4a" opacity="0.9" />
                  <path d="M14 24 L20 8 L26 24 Z" fill="#ffdf9e" opacity="0.92" />
                  <circle cx="56" cy="20" r="10" fill="#ff9f43" opacity="0.28" className="candle-flame" />
                  <circle cx="56" cy="21" r="3.5" fill="#ffd97d" />
                </g>
              </g>
            </>
          )}

          {/* ================= WORLD 4: MEADOW ================= */}
          {worldScene === 'meadow' && (
            <>
              <g className="hero-layer-far">
                <g className="cloud-drift" opacity={sky === 'night' ? '0.18' : '0.72'}>
                  <ellipse cx="420" cy="48" rx="40" ry="12" fill="#ffffff" />
                  <ellipse cx="448" cy="44" rx="26" ry="11" fill="#ffffff" />
                  <ellipse cx="770" cy="56" rx="32" ry="10" fill="#ffffff" />
                </g>
                <circle cx="848" cy="50" r="30" fill={sky === 'night' ? '#fff7dc' : '#fff0b3'} opacity="0.28" />
                <circle cx="848" cy="50" r="17" fill={sky === 'night' ? '#faf3d6' : '#ffe38c'} opacity="0.95" />
              </g>
              <g className="hero-layer-mid">
                <g className="hero-float">
                  <g transform="translate(680, 66)">
                    <ellipse cx="0" cy="0" rx="13" ry="16" fill="#e6846a" />
                    <ellipse cx="0" cy="0" rx="6.5" ry="16" fill="#f7e3c8" opacity="0.88" />
                    <rect x="-4" y="20" width="8" height="6" rx="1.5" fill="#8b6246" />
                  </g>
                </g>
                <path
                  d="M-30 166 Q240 120 515 154 T1070 140 L1070 240 L-30 240 Z"
                  fill={sky === 'night' ? '#244035' : '#96c79a'}
                />
                <g transform="translate(518, 128)">
                  <rect x="0" y="10" width="24" height="16" rx="1.5" fill="#faf4e8" />
                  <path d="M-3 11 L12 0 L27 11 Z" fill="#c96556" />
                  <rect x="5" y="15" width="5" height="5" fill={sky === 'night' ? '#ffd978' : '#7ea8c4'} />
                  <rect x="13" y="16" width="5" height="10" fill="#8c6248" />
                </g>
              </g>
              <g className="hero-layer-near">
                <path
                  d="M-30 186 Q300 156 635 182 T1070 172 L1070 240 L-30 240 Z"
                  fill={sky === 'night' ? '#1c352b' : '#73b07c'}
                />
                <path
                  d="M-30 210 Q340 194 700 209 T1070 202 L1070 240 L-30 240 Z"
                  fill={sky === 'night' ? '#162b23' : '#5e9c68'}
                />
                {habitStatus.map((h, idx) => {
                  const f = MEADOW_FLOWER_SLOTS[idx % MEADOW_FLOWER_SLOTS.length];
                  return (
                    <g key={h.id} transform={`translate(${f.cx}, ${f.cy})`}>
                      <path
                        d={h.met ? 'M0 24 Q2 12 0 0' : 'M0 24 Q1 17 0 12'}
                        stroke={sky === 'night' ? '#6cb07e' : '#2d5c3b'}
                        strokeWidth="2"
                        fill="none"
                      />
                      {h.met ? (
                        <g className="flower-bloom">
                          <circle cx="-4" cy="-2" r="3.8" fill={f.color} />
                          <circle cx="4" cy="-2" r="3.8" fill={f.color} />
                          <circle cx="0" cy="-6" r="3.8" fill={f.color} />
                          <circle cx="0" cy="2" r="3.8" fill={f.color} />
                          <circle cx="0" cy="-2" r="2.2" fill="#fff8d6" />
                        </g>
                      ) : (
                        <circle cx="0" cy="11" r="2.6" fill="#3f6e4d" opacity="0.65" />
                      )}
                    </g>
                  );
                })}
              </g>
            </>
          )}
        </svg>

        {/* Interactive 60fps Particle Canvas (Lanterns, Ripples, Petals, Koi, 11/11 Fireworks) */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />
      </div>

      {/* Interactive 1-to-1 Habit Hotspots Overlay (Hover for Tooltip, Click to Bloom/Toggle!) */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {habitStatus.map((h, idx) => {
          const pos =
            worldScene === 'fuji'
              ? { xPct: (FUJI_TREE_SLOTS[idx].x / 1040) * 100, yPct: (FUJI_TREE_SLOTS[idx].y / 240) * 100 }
              : worldScene === 'koi'
                ? { xPct: (KOI_PAD_SLOTS[idx].x / 1040) * 100, yPct: (KOI_PAD_SLOTS[idx].y / 240) * 100 }
                : worldScene === 'night_sky'
                  ? { xPct: (NIGHT_STAR_SLOTS[idx].x / 1040) * 100, yPct: (NIGHT_STAR_SLOTS[idx].y / 240) * 100 }
                  : { xPct: (MEADOW_FLOWER_SLOTS[idx].cx / 1040) * 100, yPct: (MEADOW_FLOWER_SLOTS[idx].cy / 240) * 100 };

          return (
            <button
              key={`hotspot-${h.id}`}
              type="button"
              aria-label={`Scene bloom: ${h.label} (${h.met ? 'met' : 'not yet'})`}
              disabled={isReadOnly || !onTapHabit}
              onMouseEnter={() =>
                setHoveredHabit({ id: h.id, label: h.label, rule: h.rule, met: h.met, xPct: pos.xPct, yPct: pos.yPct })
              }
              onMouseLeave={() => setHoveredHabit(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (!isReadOnly && onTapHabit) onTapHabit(h.id);
              }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full focus-visible:outline-2 disabled:cursor-default"
              style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
            />
          );
        })}

        {hoveredHabit && (
          <div
            className="absolute -translate-x-1/2 -translate-y-[125%] px-2.5 py-1 rounded-xl border text-[11px] shadow-lg backdrop-blur-md whitespace-nowrap pointer-events-none z-20"
            style={{
              left: `${Math.min(88, Math.max(12, hoveredHabit.xPct))}%`,
              top: `${hoveredHabit.yPct}%`,
              background: 'rgba(18, 22, 42, 0.86)',
              borderColor: 'rgba(255, 255, 255, 0.18)',
              color: '#f5f7ff',
            }}
          >
            <span className="font-semibold">{hoveredHabit.label}</span>
            <span className="opacity-75"> · {hoveredHabit.met ? 'Goal met' : hoveredHabit.rule}</span>
          </div>
        )}
      </div>

      {/* Top HUD Row: Editorial Greeting (Left) + Streak/XP, Sky Switcher & World Picker (Right) */}
      <div className="relative z-20 px-5 pt-4 pb-6 sm:px-7 sm:pt-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 max-w-xl">
          <h1
            className="font-editorial text-2xl sm:text-[36px] leading-tight font-medium tracking-tight"
            style={{ color: titleColor }}
          >
            {greeting}, {displayName}
          </h1>
          <p className="text-xs sm:text-[13px] font-medium" style={{ color: subColor }}>
            {formatHumanDate(selectedDate)} · {sceneHint}
            {deltaLabel ? ` · ${deltaLabel}` : ''}
          </p>
        </div>

        {/* Top-Right SoftHour Controls: Streak, Today XP, 4 Sky-Phase Icons, World Picker */}
        <div className="flex flex-wrap items-center gap-1.5">
          {strongStreak > 0 && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums backdrop-blur-md"
              style={{
                background: darkHeroText ? 'rgba(18, 24, 48, 0.56)' : 'rgba(255, 255, 255, 0.72)',
                color: titleColor,
                border: `1px solid ${darkHeroText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
              }}
            >
              <Flame className="w-3 h-3" style={{ color: '#f29e52' }} />
              {strongStreak} days
            </span>
          )}

          <span
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums backdrop-blur-md"
            style={{
              background: darkHeroText ? 'rgba(18, 24, 48, 0.56)' : 'rgba(255, 255, 255, 0.72)',
              color: titleColor,
              border: `1px solid ${darkHeroText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
            }}
          >
            <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {xpToday} XP today
          </span>

          {/* Live Sky Switcher (Auto / Sunrise / Daytime / Sunset / Night) */}
          {onChangeSkyMode && (
            <div
              role="group"
              aria-label="Sky phase"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-full backdrop-blur-md"
              style={{
                background: darkHeroText ? 'rgba(18, 24, 48, 0.58)' : 'rgba(255, 255, 255, 0.74)',
                border: `1px solid ${darkHeroText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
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
                        : { color: titleColor, opacity: 0.72 }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          )}

          {/* World Scene Picker Button + Floating Popover (00:00) */}
          {onChangeWorld && (
            <div ref={pickerRef} className="relative" data-world-popover>
              <button
                type="button"
                aria-label="Choose living world"
                aria-expanded={worldPickerOpen}
                onClick={() => setWorldPickerOpen((v) => !v)}
                className="tactile-btn px-3 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 backdrop-blur-md"
                style={{
                  background: darkHeroText ? 'rgba(18, 24, 48, 0.62)' : 'rgba(255, 255, 255, 0.8)',
                  color: titleColor,
                  border: `1px solid ${darkHeroText ? 'rgba(255,255,255,0.2)' : 'rgba(28,44,56,0.12)'}`,
                }}
              >
                <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span className="hidden md:inline">
                  {WORLDS_META.find((w) => w.id === worldScene)?.name ?? 'Worlds'}
                </span>
              </button>

              {worldPickerOpen && (
                <div
                  data-testid="world-picker-popover"
                  className="drawer-reveal absolute right-0 mt-2 w-[272px] sm:w-[300px] rounded-2xl border p-3 shadow-2xl space-y-2.5 z-50"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Living Worlds</span>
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

                  <div className="grid grid-cols-2 gap-2">
                    {WORLDS_META.map((w) => {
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
                          <div
                            className="h-14 w-full relative flex items-end p-2"
                            style={{ background: w.previewBg }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shadow"
                              style={{ background: w.badgeColor }}
                            />
                          </div>
                          <div className="p-2" style={{ background: 'var(--bg-elevated)' }}>
                            <p className="text-[11px] font-semibold leading-tight">{w.name}</p>
                            <p className="text-[9.5px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                              {w.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {onChangeSkyMode && (
                    <div className="pt-2 border-t flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Sky follows local time</span>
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
                background: darkHeroText ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.84)',
                color: titleColor,
                border: `1px solid ${darkHeroText ? 'rgba(255,255,255,0.2)' : 'rgba(30,50,42,0.1)'}`,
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
          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums backdrop-blur-md"
          style={{
            background: darkHeroText ? 'rgba(14, 19, 38, 0.56)' : 'rgba(255, 255, 255, 0.72)',
            color: titleColor,
            border: `1px solid ${darkHeroText ? 'rgba(255,255,255,0.14)' : 'rgba(28,44,56,0.1)'}`,
          }}
        >
          <span>
            {todayEval.metCount} of {todayEval.totalCore} habits done ({todayEval.corePct}%)
          </span>
          {todayEval.volumeScore > 0 && <span className="opacity-75">· Vol {todayEval.volumeScore}</span>}
        </span>
      </div>
    </section>
  );
}
