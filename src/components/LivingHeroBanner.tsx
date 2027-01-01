import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Flame,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import {
  CORE_HABITS_META,
  resolveWorldImageFile,
  THEMES_META,
  WORLD_SCENES_META,
} from '../lib/constants';
import {
  formatHeroDate,
  formatLiveClock,
  getAutoGreeting,
  getRoomCustomMode,
  recordSkyModeChoice,
  resolveSkyPhase,
  setRoomCustomMode,
} from '../lib/dates';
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
  xPct: number;
  yPct: number;
  vxPct: number;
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
  alpha: number;
  color: string;
  transient?: boolean;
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
  depth: number;
}

interface Butterfly {
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
  flapSpeed: number;
  color: string;
  size: number;
}

interface StarPoint {
  xPct: number;
  yPct: number;
  r: number;
  phase: number;
  speed: number;
}

const WORLD_SHORT_LABELS: Record<WorldSceneId, string> = {
  fuji: 'Fuji',
  night_sky: 'Stars',
  meadow: 'Meadow',
  koi: 'Koi',
  aurora: 'Aurora',
  rain: 'Rain',
};

const SKY_PHASE_LABEL: Record<ResolvedSkyPhase, string> = {
  sunrise: 'Sunrise',
  daytime: 'Daytime',
  sunset: 'Sunset',
  night: 'Night',
};

/**
 * 11 natural interactive bloom coordinates (percentage x, y) per world.
 * - Fuji: 5 sakura trees rooted on the left grassy shoreline, 6 on the right grassy shoreline (open lake/Torii/bridge clear)
 * - Starry night: curved celestial dome arch sweeping gracefully below the greeting & stats
 */
const WORLD_BLOOM_SLOTS: Record<WorldSceneId, Array<{ x: number; y: number }>> = {
  fuji: [
    { x: 5.5, y: 84 },
    { x: 10.5, y: 88.5 },
    { x: 15.5, y: 83.5 },
    { x: 20.5, y: 88 },
    { x: 25.5, y: 84.5 },
    { x: 74, y: 85 },
    { x: 78.5, y: 89 },
    { x: 83, y: 84 },
    { x: 87.5, y: 88.5 },
    { x: 91.5, y: 84.5 },
    { x: 95.5, y: 88.5 },
  ],
  night_sky: [
    { x: 8, y: 60 },
    { x: 16.5, y: 52 },
    { x: 25, y: 46 },
    { x: 33.5, y: 42 },
    { x: 42, y: 39.5 },
    { x: 50.5, y: 38.5 },
    { x: 59, y: 39.5 },
    { x: 67.5, y: 42 },
    { x: 76, y: 46 },
    { x: 84.5, y: 52 },
    { x: 92.5, y: 60 },
  ],
  meadow: [
    { x: 7, y: 82 },
    { x: 15.5, y: 87 },
    { x: 24, y: 83 },
    { x: 33, y: 88 },
    { x: 41.5, y: 84 },
    { x: 50, y: 88 },
    { x: 58.5, y: 84 },
    { x: 67, y: 88 },
    { x: 75.5, y: 83 },
    { x: 84.5, y: 87 },
    { x: 93, y: 82 },
  ],
  koi: [
    { x: 12, y: 66 },
    { x: 22, y: 54 },
    { x: 31, y: 76 },
    { x: 40, y: 58 },
    { x: 49, y: 74 },
    { x: 58, y: 54 },
    { x: 67, y: 76 },
    { x: 76, y: 59 },
    { x: 86, y: 72 },
    { x: 19, y: 83 },
    { x: 82, y: 45 },
  ],
  aurora: [
    { x: 8, y: 82 },
    { x: 16.5, y: 86 },
    { x: 25, y: 83 },
    { x: 33.5, y: 87 },
    { x: 42, y: 84 },
    { x: 50.5, y: 88 },
    { x: 59, y: 84 },
    { x: 67.5, y: 87 },
    { x: 76, y: 83 },
    { x: 84.5, y: 86 },
    { x: 92.5, y: 82 },
  ],
  rain: [
    { x: 8, y: 80 },
    { x: 17, y: 85 },
    { x: 26, y: 78 },
    { x: 35, y: 84 },
    { x: 44, y: 78 },
    { x: 53, y: 85 },
    { x: 62, y: 78 },
    { x: 71, y: 84 },
    { x: 80, y: 80 },
    { x: 88, y: 85 },
    { x: 48.5, y: 88 },
  ],
};

function getSceneFilterAndVeil(world: WorldSceneId, sky: ResolvedSkyPhase): {
  imgFilter: string;
  veil: string;
  lightText: boolean;
} {
  if (world === 'fuji') {
    if (sky === 'sunrise') {
      return {
        imgFilter: 'saturate(1.05)',
        veil: 'linear-gradient(180deg, rgba(255, 244, 236, 0.14) 0%, rgba(255,255,255,0) 46%, rgba(44, 30, 42, 0.1) 100%)',
        lightText: false,
      };
    }
    if (sky === 'daytime') {
      return {
        imgFilter: 'saturate(1.05)',
        veil: 'linear-gradient(180deg, rgba(236, 248, 255, 0.12) 0%, rgba(255,255,255,0) 46%, rgba(28, 44, 48, 0.08) 100%)',
        lightText: false,
      };
    }
    if (sky === 'sunset') {
      return {
        imgFilter: 'saturate(1.08)',
        veil: 'linear-gradient(180deg, rgba(32, 18, 52, 0.24) 0%, rgba(255,255,255,0) 48%, rgba(22, 14, 36, 0.24) 100%)',
        lightText: true,
      };
    }
    return {
      imgFilter: 'brightness(0.88) contrast(1.06) saturate(1.05)',
      veil: 'linear-gradient(180deg, rgba(14, 20, 48, 0.36) 0%, rgba(24, 32, 70, 0.12) 52%, rgba(10, 14, 34, 0.36) 100%)',
      lightText: true,
    };
  }

  if (world === 'meadow') {
    if (sky === 'night') {
      return {
        imgFilter: 'brightness(0.42) contrast(1.16) saturate(0.86) hue-rotate(192deg)',
        veil: 'linear-gradient(180deg, rgba(16, 20, 48, 0.52) 0%, rgba(28, 30, 68, 0.3) 55%, rgba(14, 18, 36, 0.44) 100%)',
        lightText: true,
      };
    }
    if (sky === 'sunset') {
      return {
        imgFilter: 'brightness(0.9) saturate(1.24) sepia(0.22) hue-rotate(-14deg)',
        veil: 'linear-gradient(180deg, rgba(84, 52, 102, 0.3) 0%, rgba(226, 134, 96, 0.2) 55%, rgba(44, 32, 62, 0.24) 100%)',
        lightText: true,
      };
    }
    if (sky === 'sunrise') {
      return {
        imgFilter: 'brightness(1.04) saturate(1.12) sepia(0.1)',
        veil: 'linear-gradient(180deg, rgba(246, 204, 184, 0.2) 0%, rgba(255, 240, 224, 0.06) 60%, rgba(30, 44, 34, 0.1) 100%)',
        lightText: false,
      };
    }
    return {
      imgFilter: 'brightness(1.03) saturate(1.06)',
      veil: 'linear-gradient(180deg, rgba(235, 246, 255, 0.14) 0%, rgba(255, 255, 255, 0.02) 60%, rgba(24, 42, 32, 0.1) 100%)',
      lightText: false,
    };
  }

  if (world === 'koi') {
    if (sky === 'sunrise' || sky === 'daytime') {
      return {
        imgFilter: 'brightness(1.08) saturate(1.1)',
        veil: 'linear-gradient(180deg, rgba(14, 48, 52, 0.32) 0%, rgba(22, 56, 58, 0.08) 55%, rgba(12, 34, 38, 0.28) 100%)',
        lightText: true,
      };
    }
    return {
      imgFilter: 'brightness(0.78) contrast(1.1) saturate(1.08)',
      veil: 'linear-gradient(180deg, rgba(10, 24, 32, 0.48) 0%, rgba(16, 40, 46, 0.18) 55%, rgba(8, 20, 26, 0.44) 100%)',
      lightText: true,
    };
  }

  if (world === 'rain') {
    if (sky === 'sunrise' || sky === 'daytime') {
      return {
        imgFilter: 'brightness(1.24) contrast(0.95) saturate(0.94)',
        veil: 'linear-gradient(180deg, rgba(210, 224, 236, 0.42) 0%, rgba(188, 206, 222, 0.16) 54%, rgba(30, 44, 58, 0.24) 100%)',
        lightText: false,
      };
    }
    return {
      imgFilter: 'brightness(0.92) contrast(1.06) saturate(1.08)',
      veil: 'linear-gradient(180deg, rgba(10, 16, 32, 0.42) 0%, rgba(16, 24, 44, 0.14) 54%, rgba(10, 14, 26, 0.42) 100%)',
      lightText: true,
    };
  }

  // Starry night & Alpine aurora — distinct atmosphere across all 4 sky phases
  if (sky === 'sunrise') {
    return {
      imgFilter: 'brightness(1.26) contrast(0.96) saturate(1.16) sepia(0.14) hue-rotate(-14deg)',
      veil: 'linear-gradient(180deg, rgba(246, 206, 214, 0.24) 0%, rgba(164, 152, 210, 0.14) 52%, rgba(28, 24, 52, 0.24) 100%)',
      lightText: true,
    };
  }
  if (sky === 'daytime') {
    return {
      imgFilter: 'brightness(1.36) contrast(0.94) saturate(1.1)',
      veil: 'linear-gradient(180deg, rgba(168, 204, 244, 0.22) 0%, rgba(118, 160, 214, 0.1) 52%, rgba(20, 32, 58, 0.26) 100%)',
      lightText: true,
    };
  }
  if (sky === 'sunset') {
    return {
      imgFilter: 'brightness(1.06) contrast(1.04) saturate(1.24) sepia(0.18) hue-rotate(-18deg)',
      veil: 'linear-gradient(180deg, rgba(64, 34, 88, 0.34) 0%, rgba(196, 118, 108, 0.14) 52%, rgba(16, 16, 38, 0.36) 100%)',
      lightText: true,
    };
  }
  return {
    imgFilter: 'brightness(0.92) contrast(1.08) saturate(1.05)',
    veil: 'linear-gradient(180deg, rgba(10, 15, 34, 0.36) 0%, rgba(16, 24, 48, 0.1) 54%, rgba(10, 14, 28, 0.38) 100%)',
    lightText: true,
  };
}

/** Lush painterly 1-to-1 interactive scene bloom sprite */
function HabitBloomSprite({
  world,
  sky,
  met,
  color,
  index,
}: {
  world: WorldSceneId;
  sky: ResolvedSkyPhase;
  met: boolean;
  color: string;
  index: number;
}) {
  if (world === 'night_sky') {
    const glowId = `star-glow-${index}`;
    return (
      <svg viewBox="0 0 56 56" className="w-8 h-8 sm:w-11 sm:h-11 overflow-visible" aria-hidden="true">
        {met && (
          <defs>
            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fffbe6" stopOpacity="0.82" />
              <stop offset="32%" stopColor="#ffe394" stopOpacity="0.34" />
              <stop offset="68%" stopColor="#ffd170" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#ffd170" stopOpacity="0" />
            </radialGradient>
          </defs>
        )}
        {met && (
          <>
            <circle
              cx="28"
              cy="28"
              r="26"
              fill={`url(#${glowId})`}
              className="hero-twinkle"
              style={{ animationDelay: `${index * 0.22}s` }}
            />
            {/* Delicate diagonal diffraction rays */}
            <path
              d="M28 17 L29.2 26.8 L39 28 L29.2 29.2 L28 39 L26.8 29.2 L17 28 L26.8 26.8 Z"
              fill="#ffe9a8"
              opacity="0.58"
              transform="rotate(45 28 28)"
            />
          </>
        )}
        <path
          d={
            met
              ? 'M28 8 L30.2 25.8 L48 28 L30.2 30.2 L28 48 L25.8 30.2 L8 28 L25.8 25.8 Z'
              : 'M28 19 L29.2 26.8 L37 28 L29.2 29.2 L28 37 L26.8 29.2 L19 28 L26.8 26.8 Z'
          }
          fill={met ? '#fffdf2' : 'rgba(214, 228, 255, 0.44)'}
          stroke={met ? 'none' : 'rgba(224, 236, 255, 0.62)'}
          strokeWidth={met ? 0 : 0.7}
          style={met ? { filter: 'drop-shadow(0 0 8px rgba(255, 228, 148, 0.9))' } : undefined}
        />
      </svg>
    );
  }

  if (world === 'fuji') {
    const night = sky === 'night' || sky === 'sunset';
    const gradId = `sakura-puff-${index}`;
    const budGradId = `sakura-bud-${index}`;
    const haloId = `sakura-halo-${index}`;
    const baseGlowId = `sakura-base-glow-${index}`;
    const variant = index % 3;
    const crownShift = variant === 0 ? -1.5 : variant === 1 ? 1.5 : 0;
    return (
      <svg
        viewBox="0 0 76 68"
        className="w-12 h-11 sm:w-[66px] sm:h-[58px] overflow-visible canopy-sway"
        style={{ animationDelay: `${(index % 5) * 0.55}s` }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="36%" cy="26%" r="70%">
            <stop offset="0%" stopColor={night ? '#fff4f8' : '#fffafc'} />
            <stop offset="46%" stopColor={night ? '#f8b4ce' : '#ffc6da'} />
            <stop offset="82%" stopColor={night ? '#d9769d' : '#ec8fb0'} />
            <stop offset="100%" stopColor={night ? '#b3557b' : '#d67498'} />
          </radialGradient>
          <radialGradient id={budGradId} cx="40%" cy="30%" r="68%">
            <stop offset="0%" stopColor={night ? '#e8d8e6' : '#fff5f8'} />
            <stop offset="60%" stopColor={night ? '#b88ca8' : '#f5c2d3'} />
            <stop offset="100%" stopColor={night ? '#7f5e7a' : '#d496ad'} />
          </radialGradient>
          <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffd6e6" stopOpacity={night ? '0.46' : '0.28'} />
            <stop offset="100%" stopColor="#ffd6e6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={baseGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe2a8" stopOpacity="0.28" />
            <stop offset="60%" stopColor="#ffd088" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#ffd088" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft mossy grassy bank grounding the tree naturally onto the shoreline */}
        <ellipse
          cx="38"
          cy="61"
          rx="18"
          ry="4.5"
          fill={night ? 'rgba(18, 28, 36, 0.58)' : 'rgba(56, 94, 62, 0.34)'}
        />
        <ellipse
          cx="38"
          cy="60"
          rx="13"
          ry="3"
          fill={night ? 'rgba(42, 68, 62, 0.48)' : 'rgba(98, 148, 96, 0.46)'}
        />

        {night && met && (
          <ellipse
            cx="38"
            cy="58"
            rx="16"
            ry="6"
            fill={`url(#${baseGlowId})`}
            className="lantern-glow"
          />
        )}

        {/* Organic tapered sakura trunk + flowing curved branches */}
        <path
          d={`M35.2 60.5 C35.5 52 ${36.2 + crownShift * 0.4} 44 ${37.4 + crownShift * 0.5} 33 C${38.6 + crownShift * 0.5} 44 39.6 52 40.8 60.5 Z`}
          fill={night ? '#2c1e2a' : '#5e4238'}
        />
        <path
          d={`M${37.5 + crownShift * 0.3} 44 C31 40 25 36 20 31 M${38.5 + crownShift * 0.3} 41 C45 37 51 33 56 28 M${37.5 + crownShift * 0.4} 36 C33 30 29 25 26 21 M${38.5 + crownShift * 0.4} 35 C43 29 47 25 50 21`}
          stroke={night ? '#2e202c' : '#5e4238'}
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />

        {met ? (
          <g
            style={{
              filter: night
                ? 'drop-shadow(0 2px 10px rgba(250, 178, 210, 0.48))'
                : 'drop-shadow(0 4px 8px rgba(128, 64, 88, 0.22))',
            }}
          >
            <circle cx={38 + crownShift} cy="24" r="25" fill={`url(#${haloId})`} />
            <circle cx={19 + crownShift} cy={29.5 + (variant === 0 ? -1 : 1)} r="10.8" fill={`url(#${gradId})`} opacity="0.92" />
            <circle cx={56.5 + crownShift} cy={27.5 + (variant === 1 ? -1.2 : 0.8)} r="11.2" fill={`url(#${gradId})`} opacity="0.92" />
            <circle cx={28.5 + crownShift} cy="19.5" r="13" fill={`url(#${gradId})`} opacity="0.95" />
            <circle cx={47.5 + crownShift} cy="18.5" r="12.6" fill={`url(#${gradId})`} opacity="0.95" />
            <circle cx={38 + crownShift} cy="14" r="12" fill={`url(#${gradId})`} opacity="0.98" />
            <circle cx={38 + crownShift} cy="26.5" r="11" fill={`url(#${gradId})`} opacity="0.9" />
            {/* Sunlit petal highlights */}
            <circle cx={31 + crownShift} cy="13.5" r="4.4" fill="#ffffff" opacity="0.58" />
            <circle cx={48 + crownShift} cy="17" r="3.4" fill="#ffffff" opacity="0.46" />
            <circle cx={21 + crownShift} cy="26" r="2.8" fill="#ffffff" opacity="0.38" />
          </g>
        ) : (
          /* Soft spring cherry sapling with gentle early blossom buds */
          <g opacity={night ? '0.78' : '0.88'}>
            <circle cx={22 + crownShift} cy="30" r="6" fill={`url(#${budGradId})`} opacity="0.66" />
            <circle cx={54 + crownShift} cy="28" r="6" fill={`url(#${budGradId})`} opacity="0.66" />
            <circle cx={30 + crownShift} cy="21" r="7.2" fill={`url(#${budGradId})`} opacity="0.72" />
            <circle cx={46 + crownShift} cy="21" r="7.2" fill={`url(#${budGradId})`} opacity="0.72" />
            <circle cx={38 + crownShift} cy="18" r="7.5" fill={`url(#${budGradId})`} opacity="0.76" />
            <circle cx={34 + crownShift} cy="17" r="2.2" fill="#ffffff" opacity="0.42" />
          </g>
        )}
      </svg>
    );
  }

  if (world === 'koi') {
    return (
      <svg viewBox="0 0 50 38" className="w-12 h-9 overflow-visible" aria-hidden="true">
        {met && (
          <ellipse
            cx="25"
            cy="21"
            rx="22"
            ry="13"
            fill="none"
            stroke="#ffe09e"
            strokeWidth="1.2"
            opacity="0.52"
            className="hero-twinkle"
          />
        )}
        <path
          d="M25 20 L43 14 A20 12 0 1 1 42 26 Z"
          fill={met ? '#3a916e' : '#26614e'}
          stroke="rgba(168, 238, 212, 0.42)"
          strokeWidth="1"
        />
        {met && (
          <g style={{ filter: 'drop-shadow(0 0 10px rgba(255, 200, 218, 0.8))' }}>
            <ellipse cx="25" cy="17" rx="10" ry="5" fill="#f7a8c2" />
            <ellipse cx="25" cy="14.5" rx="6.5" ry="7" fill="#ffe6ef" />
            <ellipse cx="19.5" cy="16" rx="5" ry="3.5" fill="#f9bfd2" transform="rotate(-18 19.5 16)" />
            <ellipse cx="30.5" cy="16" rx="5" ry="3.5" fill="#f9bfd2" transform="rotate(18 30.5 16)" />
            <circle cx="25" cy="16" r="2.6" fill="#f9da6e" />
          </g>
        )}
      </svg>
    );
  }

  if (world === 'aurora') {
    const auroraGlowId = `aurora-glow-${index}`;
    return (
      <svg viewBox="0 0 38 44" className="w-9 h-10 overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id={auroraGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#8efce2" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#6cf5d4" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#6cf5d4" stopOpacity="0" />
          </radialGradient>
        </defs>
        {met && (
          <circle
            cx="19"
            cy="20"
            r="17"
            fill={`url(#${auroraGlowId})`}
            className="lantern-glow"
          />
        )}
        <polygon
          points="19,6 27,20 19,36 11,20"
          fill={met ? '#8efce2' : 'rgba(166, 216, 232, 0.34)'}
          stroke={met ? '#ffffff' : 'rgba(200, 238, 248, 0.5)'}
          strokeWidth="1"
          style={met ? { filter: 'drop-shadow(0 0 9px rgba(108, 245, 212, 0.85))' } : undefined}
        />
        {met && <polygon points="19,10 23,20 19,30 15,20" fill="#ffffff" opacity="0.6" />}
      </svg>
    );
  }

  if (world === 'rain') {
    const glowId = `rain-lantern-${index}`;
    return (
      <svg viewBox="0 0 46 54" className="w-10 h-11 overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff2c4" stopOpacity="0.88" />
            <stop offset="45%" stopColor="#ffbe62" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#ffbe62" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="23" cy="49" rx="14" ry="3.2" fill="rgba(10, 16, 26, 0.45)" />
        {met && (
          <>
            <ellipse cx="23" cy="48" rx="15" ry="4" fill="#ffcf78" opacity="0.26" />
            <circle cx="23" cy="25" r="21" fill={`url(#${glowId})`} className="lantern-glow" />
          </>
        )}
        {/* Sculpted Kyoto stone pedestal (kiso + sao) */}
        <path d="M13 48 L33 48 L30 42 L16 42 Z" fill="rgba(44, 54, 68, 0.92)" />
        <rect x="19" y="34" width="8" height="8" rx="1" fill="rgba(54, 64, 78, 0.92)" />
        <path d="M13 34 L33 34 L30 31 L16 31 Z" fill="rgba(62, 74, 90, 0.94)" />
        {/* Warm shoji paper firebox (hibukuro) with delicate wooden lattice */}
        <rect
          x="15"
          y="18"
          width="16"
          height="13"
          rx="2.5"
          fill={met ? '#ffe29c' : 'rgba(176, 198, 218, 0.34)'}
          stroke="rgba(48, 56, 70, 0.85)"
          strokeWidth="1.2"
        />
        {met && <circle cx="23" cy="25" r="4" fill="#fff9e2" opacity="0.92" />}
        <line x1="23" y1="18" x2="23" y2="31" stroke="rgba(48, 56, 70, 0.48)" strokeWidth="0.9" />
        <line x1="15" y1="24.5" x2="31" y2="24.5" stroke="rgba(48, 56, 70, 0.4)" strokeWidth="0.8" />
        {/* Upturned curved tiled stone roof (kasa) + finial (hōju) */}
        <path
          d="M7 19 Q15 16 23 9 Q31 16 39 19 Q31 20.5 23 19.5 Q15 20.5 7 19 Z"
          fill="rgba(36, 44, 58, 0.96)"
          stroke="rgba(196, 212, 232, 0.28)"
          strokeWidth="0.8"
        />
        <circle cx="23" cy="8.5" r="2.2" fill="rgba(54, 64, 80, 0.96)" />
      </svg>
    );
  }

  // Meadow lush botanical wildflower
  const flowerPalette = ['#f7b6cc', '#ffd166', '#9ad0f5', '#c8a8f5', '#f9a88c', '#ffe68a'];
  const petalFill = flowerPalette[index % flowerPalette.length] || color;
  return (
    <svg
      viewBox="0 0 40 48"
      className="w-9 h-11 overflow-visible canopy-sway"
      style={{ animationDelay: `${(index % 4) * 0.55}s` }}
      aria-hidden="true"
    >
      <path d="M20 46 Q19 33 20 19" stroke="#3c7d4e" strokeWidth="2.3" strokeLinecap="round" fill="none" />
      <path d="M20 36 Q12 32 10 27 Q16 28 20 33" fill="#4f9662" />
      <path d="M20 33 Q28 29 30 24 Q24 25 20 30" fill="#5da871" />
      {met ? (
        <g style={{ filter: 'drop-shadow(0 2px 6px rgba(42, 74, 50, 0.25))' }}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="20"
              cy="11"
              rx="3.4"
              ry="6"
              fill={petalFill}
              opacity="0.95"
              transform={`rotate(${deg} 20 17)`}
            />
          ))}
          <circle cx="20" cy="17" r="4" fill="#f7cf54" />
          <circle cx="19" cy="16" r="1.4" fill="#fff8d6" />
        </g>
      ) : (
        <circle cx="20" cy="18" r="3.6" fill="#7fc28f" opacity="0.88" />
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
  const butterfliesRef = useRef<Butterfly[]>([]);
  const bgStarsRef = useRef<StarPoint[]>([]);
  const prevMetMapRef = useRef<Record<string, boolean>>({});
  const liveStateRef = useRef({
    metCount: todayEval.metCount,
    totalCore: todayEval.totalCore,
    habitMetFlags: [] as boolean[],
  });

  const [worldPickerOpen, setWorldPickerOpen] = useState(false);
  const [roomCustom, setRoomCustom] = useState(() => getRoomCustomMode());
  const [clockTick, setClockTick] = useState(0);
  const [hoveredHabit, setHoveredHabit] = useState<{
    id: CoreHabitId;
    label: string;
    rule: string;
    met: boolean;
    xPct: number;
    yPct: number;
  } | null>(null);

  // Tick real device clock every 15s + on tab visibility wake so time, greeting & auto sky stay exact all day
  useEffect(() => {
    const bump = () => setClockTick((t) => t + 1);
    const id = window.setInterval(bump, 15_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') bump();
    };
    window.addEventListener('focus', bump);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', bump);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const sky: ResolvedSkyPhase = useMemo(
    () => resolveSkyPhase(skyMode),
    [skyMode, clockTick] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Greeting & live clock ALWAYS follow real local device time
  const greeting = useMemo(
    () => getAutoGreeting(),
    [clockTick] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const liveClockLabel = useMemo(
    () => formatLiveClock(),
    [clockTick] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const xpToday = todayEval.metCount * 15;

  const activeImagePath = useMemo(
    () => `${import.meta.env.BASE_URL}${resolveWorldImageFile(worldScene, sky)}`,
    [worldScene, sky]
  );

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

  liveStateRef.current = {
    metCount: todayEval.metCount,
    totalCore: todayEval.totalCore,
    habitMetFlags: habitStatus.map((h) => h.met),
  };

  const slots = WORLD_BLOOM_SLOTS[worldScene] ?? WORLD_BLOOM_SLOTS.fuji;

  // Spawn an organic petal/star/ripple burst right at the tree/star whenever a habit newly blooms
  useEffect(() => {
    const container = sectionRef.current;
    const prev = prevMetMapRef.current;
    const nextMap: Record<string, boolean> = {};
    habitStatus.forEach((h, idx) => {
      nextMap[h.id] = h.met;
      if (h.met && prev[h.id] === false && container) {
        const w = container.clientWidth || 1000;
        const hPx = container.clientHeight || 290;
        const pos = slots[idx] ?? { x: 50, y: 75 };
        const cx = (pos.x / 100) * w;
        const cy = (pos.y / 100) * hPx;
        const burstColors =
          worldScene === 'fuji'
            ? ['#ffd2e4', '#ffacc8', '#fff5f8']
            : worldScene === 'night_sky'
              ? ['#fff6cf', '#ffd982', '#c8dcff']
              : worldScene === 'aurora'
                ? ['#7ef7d6', '#7ecbff', '#c8a6ff']
                : worldScene === 'koi'
                  ? ['#ffd2e2', '#ffe092', '#8ee6c6']
                  : ['#ffd0e0', '#ffe082', '#9cd8f8'];
        for (let i = 0; i < 16; i++) {
          const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
          const spd = 0.7 + Math.random() * 1.4;
          petalsRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.14,
            size: 2.8 + Math.random() * 2.4,
            alpha: 0.96,
            color: burstColors[i % burstColors.length],
            transient: true,
          });
        }
        if (worldScene !== 'night_sky') {
          ripplesRef.current.push({
            x: cx,
            y: cy,
            r: 6,
            maxR: 46,
            alpha: 0.75,
            color: worldScene === 'fuji' ? '255, 206, 224' : '255, 236, 178',
          });
        }
      }
    });
    prevMetMapRef.current = nextMap;
  }, [habitStatus, slots, worldScene]);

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

  // 60fps World-Specific Living Canvas Engine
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

    if (bgStarsRef.current.length === 0) {
      bgStarsRef.current = Array.from({ length: 68 }, () => ({
        xPct: Math.random(),
        yPct: Math.random() * 0.62,
        r: 0.65 + Math.random() * 1.45,
        phase: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.04,
      }));
    }

    if (petalsRef.current.filter((p) => !p.transient).length === 0) {
      for (let i = 0; i < 28; i++) {
        petalsRef.current.push({
          x: Math.random() * 1250,
          y: Math.random() * 300,
          vx: -0.35 - Math.random() * 0.48,
          vy: 0.24 + Math.random() * 0.34,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.055,
          size: 2.4 + Math.random() * 2.6,
          alpha: 0.72 + Math.random() * 0.24,
          color: i % 3 === 0 ? '#ffe8f0' : '#f9b3ca',
        });
      }
    }

    if (koiRef.current.length === 0) {
      const palette = [
        { color: '#f26536', accent: '#fff7ec' },
        { color: '#f8c554', accent: '#fffbe6' },
        { color: '#faf6ef', accent: '#e3493b' },
        { color: '#ec8842', accent: '#1e2530' },
        { color: '#e65549', accent: '#fff4e6' },
        { color: '#f5d476', accent: '#d66832' },
        { color: '#ffffff', accent: '#ef6a42' },
      ];
      koiRef.current = Array.from({ length: 7 }, (_, idx) => ({
        x: 90 + idx * 155,
        y: 86 + (idx % 3) * 60,
        angle: idx * 0.95,
        speed: 0.65 + (idx % 3) * 0.16,
        turnRate: (idx % 2 === 0 ? 1 : -1) * 0.0085,
        targetX: null,
        targetY: null,
        color: palette[idx % palette.length].color,
        accent: palette[idx % palette.length].accent,
        size: 12.5 + (idx % 3) * 2.4,
        phase: idx * 1.15,
      }));
    }

    if (raindropsRef.current.length === 0) {
      raindropsRef.current = Array.from({ length: 82 }, (_, idx) => {
        const depth = idx % 3 === 0 ? 1.25 : 0.75;
        return {
          x: Math.random() * 1300,
          y: Math.random() * 300,
          len: (9 + Math.random() * 12) * depth,
          speed: (4.2 + Math.random() * 3.2) * depth,
          alpha: (0.14 + Math.random() * 0.24) * depth,
          depth,
        };
      });
    }

    if (butterfliesRef.current.length === 0) {
      const bColors = ['#fff5d2', '#ffd4e6', '#b8e4ff', '#ffe09e'];
      butterfliesRef.current = Array.from({ length: 4 }, (_, idx) => ({
        x: 120 + idx * 260,
        y: 120 + (idx % 2) * 55,
        vx: (idx % 2 === 0 ? 0.52 : -0.46),
        baseY: 115 + (idx % 3) * 38,
        phase: idx * 1.6,
        flapSpeed: 0.22 + idx * 0.03,
        color: bColors[idx % bColors.length],
        size: 5.5 + (idx % 2) * 1.4,
      }));
    }

    if (worldScene === 'fuji' && lanternsRef.current.length < 5) {
      lanternsRef.current = [
        { xPct: 0.2, yPct: 0.65, vxPct: 0.00012, phase: 0.4, alpha: 0.92, size: 5.2 },
        { xPct: 0.35, yPct: 0.7, vxPct: 0.00009, phase: 1.5, alpha: 0.88, size: 4.8 },
        { xPct: 0.56, yPct: 0.67, vxPct: -0.0001, phase: 2.6, alpha: 0.9, size: 5.0 },
        { xPct: 0.68, yPct: 0.71, vxPct: -0.00008, phase: 3.9, alpha: 0.86, size: 4.6 },
        { xPct: 0.81, yPct: 0.66, vxPct: -0.00011, phase: 5.1, alpha: 0.88, size: 4.8 },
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
      const fy = h * (0.14 + Math.random() * 0.26);
      const colors = ['#ffd98a', '#f7b2c4', '#9be2ff', '#ffe8b6', '#c6b4ff'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 28; i++) {
        const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.12;
        const spd = 0.85 + Math.random() * 1.55;
        fireworksRef.current.push({
          x: fx,
          y: fy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          alpha: 1,
          size: 1.6 + Math.random() * 1.5,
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

      // 1. FUJI IN BLOSSOM: drifting watercolor clouds, moon/sun halo, sakura petals, floating lake lanterns
      if (worldScene === 'fuji') {
        if (sky === 'daytime' || sky === 'sunrise') {
          // Soft slow-drifting clouds past Fuji
          for (let c = 0; c < 3; c++) {
            const cx = ((c * 420 + frame * (0.16 + c * 0.04)) % (w + 260)) - 130;
            const cy = h * (0.16 + c * 0.09);
            const cloudGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 86);
            cloudGrad.addColorStop(
              0,
              sky === 'sunrise' ? 'rgba(255, 232, 224, 0.34)' : 'rgba(255, 255, 255, 0.32)'
            );
            cloudGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = cloudGrad;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 86, 22, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (sky === 'night') {
          // Twinkling night sky stars + luminous full moon halo
          for (const st of bgStarsRef.current.slice(0, 42)) {
            const tw = 0.35 + 0.65 * Math.sin(frame * st.speed + st.phase);
            ctx.fillStyle = `rgba(244, 248, 255, ${tw * 0.68})`;
            ctx.beginPath();
            ctx.arc(st.xPct * w, st.yPct * h * 0.72, st.r, 0, Math.PI * 2);
            ctx.fill();
          }
          const moonX = w * 0.79;
          const moonY = h * 0.22;
          const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 54);
          moonHalo.addColorStop(0, 'rgba(255, 248, 224, 0.55)');
          moonHalo.addColorStop(0.45, 'rgba(218, 228, 255, 0.16)');
          moonHalo.addColorStop(1, 'rgba(218, 228, 255, 0)');
          ctx.fillStyle = moonHalo;
          ctx.beginPath();
          ctx.arc(moonX, moonY, 54, 0, Math.PI * 2);
          ctx.fill();
        }

        // Drifting cherry blossom petals + transient bloom burst petals
        for (let i = petalsRef.current.length - 1; i >= 0; i--) {
          const p = petalsRef.current[i];
          p.x += p.vx + Math.sin(frame * 0.025 + p.rot) * 0.28;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.transient) {
            p.vy += 0.015;
            p.alpha *= 0.975;
            if (p.alpha < 0.04) {
              petalsRef.current.splice(i, 1);
              continue;
            }
          } else {
            if (p.x < -14) p.x = w + 12;
            if (p.y > h + 12) {
              p.y = -12;
              p.x = Math.random() * w;
            }
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha * (sky === 'night' ? 0.76 : 0.92);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;

        // Floating traditional Japanese Tōrō paper lanterns on Lake Kawaguchi (responsive coords)
        const lanternVis = sky === 'night' ? 1 : sky === 'sunset' ? 0.94 : 0.62;
        for (const l of lanternsRef.current) {
          l.xPct += l.vxPct;
          l.phase += 0.036;
          if (l.xPct < 0.06) l.xPct = 0.94;
          if (l.xPct > 0.94) l.xPct = 0.06;

          const lx = l.xPct * w;
          const bobY = l.yPct * h + Math.sin(l.phase) * 1.9;
          const flicker = 0.88 + 0.12 * Math.sin(l.phase * 2.1);
          const vis = l.alpha * lanternVis * flicker;
          const bw = l.size * 1.75;
          const bh = l.size * 1.95;

          // Undulating golden water reflection ripples beneath raft
          for (let r = 0; r < 3; r++) {
            const rw = (bw * 0.85 + r * 3.2) * (0.9 + 0.1 * Math.sin(l.phase + r));
            const ry = bobY + bh * 0.5 + 5 + r * 4.2;
            ctx.fillStyle = `rgba(255, 206, 118, ${(0.34 - r * 0.09) * vis})`;
            ctx.beginPath();
            ctx.ellipse(lx + Math.sin(l.phase + r) * 1.5, ry, rw, 1.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Soft ambient lantern halo
          const halo = ctx.createRadialGradient(lx, bobY - 1, 1, lx, bobY - 1, l.size * 4.4);
          halo.addColorStop(0, `rgba(255, 236, 178, ${0.72 * vis})`);
          halo.addColorStop(0.42, `rgba(255, 182, 92, ${0.3 * vis})`);
          halo.addColorStop(1, 'rgba(255, 182, 92, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(lx, bobY - 1, l.size * 4.4, 0, Math.PI * 2);
          ctx.fill();

          // Cedar floating raft base
          ctx.fillStyle = `rgba(68, 42, 28, ${0.88 * vis})`;
          ctx.beginPath();
          ctx.ellipse(lx, bobY + bh * 0.48, bw * 0.88, l.size * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();

          // Warm translucent rice-paper body with softly glowing candle core
          const paperGrad = ctx.createLinearGradient(lx, bobY - bh * 0.55, lx, bobY + bh * 0.42);
          paperGrad.addColorStop(0, `rgba(255, 224, 152, ${0.9 * vis})`);
          paperGrad.addColorStop(0.55, `rgba(255, 248, 220, ${0.98 * vis})`);
          paperGrad.addColorStop(1, `rgba(248, 198, 118, ${0.92 * vis})`);
          ctx.fillStyle = paperGrad;
          ctx.beginPath();
          ctx.roundRect(lx - bw * 0.5, bobY - bh * 0.55, bw, bh, 2.2);
          ctx.fill();

          // Delicate wooden corner frame rim & top cap
          ctx.strokeStyle = `rgba(116, 72, 42, ${0.65 * vis})`;
          ctx.lineWidth = 0.85;
          ctx.strokeRect(lx - bw * 0.5, bobY - bh * 0.55, bw, bh);
          ctx.fillStyle = `rgba(88, 52, 32, ${0.82 * vis})`;
          ctx.fillRect(lx - bw * 0.62, bobY - bh * 0.64, bw * 1.24, 1.5);
        }
      }

      // 2. STARRY NIGHT ("Doming the stars"): 68 twinkling stars + subtle dome arch + glowing gold constellation lines + shooting stars
      if (worldScene === 'night_sky') {
        // Twinkling deep starfield
        for (const st of bgStarsRef.current) {
          const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(frame * st.speed + st.phase));
          ctx.fillStyle = `rgba(232, 240, 255, ${tw * 0.78})`;
          ctx.beginPath();
          ctx.arc(st.xPct * w, st.yPct * h, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle curved celestial dome arc tracing the 11 star positions
        const starSlots = WORLD_BLOOM_SLOTS.night_sky;
        ctx.save();
        ctx.strokeStyle = 'rgba(210, 226, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        starSlots.forEach((pt, idx) => {
          const px = (pt.x / 100) * w;
          const py = (pt.y / 100) * h;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing golden constellation threads between lit dome stars + travelling spark
        const flags = liveStateRef.current.habitMetFlags;
        for (let i = 0; i < starSlots.length - 1; i++) {
          if (flags[i] && flags[i + 1]) {
            const x1 = (starSlots[i].x / 100) * w;
            const y1 = (starSlots[i].y / 100) * h;
            const x2 = (starSlots[i + 1].x / 100) * w;
            const y2 = (starSlots[i + 1].y / 100) * h;

            const lineGrad = ctx.createLinearGradient(x1, y1, x2, y2);
            lineGrad.addColorStop(0, 'rgba(255, 236, 172, 0.62)');
            lineGrad.addColorStop(0.5, 'rgba(255, 248, 220, 0.85)');
            lineGrad.addColorStop(1, 'rgba(255, 236, 172, 0.62)');
            ctx.strokeStyle = lineGrad;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            const pulseT = ((frame * 0.012 + i * 0.27) % 1);
            const sx = x1 + (x2 - x1) * pulseT;
            const sy = y1 + (y2 - y1) * pulseT;
            ctx.fillStyle = 'rgba(255, 250, 224, 0.9)';
            ctx.beginPath();
            ctx.arc(sx, sy, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();

        // Frequent luminous shooting stars
        if (frame % 130 === 35 && shootingStarsRef.current.length < 3) {
          shootingStarsRef.current.push({
            x: w * (0.14 + Math.random() * 0.6),
            y: h * (0.06 + Math.random() * 0.22),
            vx: 4.8 + Math.random() * 2.4,
            vy: 1.5 + Math.random() * 1.1,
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
          const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 10, s.y - s.vy * 10);
          grad.addColorStop(0, `rgba(255, 252, 230, ${t})`);
          grad.addColorStop(1, 'rgba(255, 252, 230, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 10, s.y - s.vy * 10);
          ctx.stroke();
        }
      }

      // 3. KOI POND: shimmering underwater sun caustics + 7 sinuous articulated koi fish
      if (worldScene === 'koi') {
        // Soft sunlit water caustics
        ctx.save();
        for (let c = 0; c < 4; c++) {
          const cx = w * (0.18 + c * 0.22) + Math.sin(frame * 0.012 + c * 1.7) * 26;
          const cy = h * (0.4 + (c % 2) * 0.26) + Math.cos(frame * 0.015 + c) * 14;
          const caust = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
          caust.addColorStop(0, 'rgba(255, 238, 178, 0.14)');
          caust.addColorStop(1, 'rgba(255, 238, 178, 0)');
          ctx.fillStyle = caust;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 58, 30, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        for (const k of koiRef.current) {
          if (k.targetX !== null && k.targetY !== null) {
            const dx = k.targetX - k.x;
            const dy = k.targetY - k.y;
            if (Math.hypot(dx, dy) < 26) {
              k.targetX = null;
              k.targetY = null;
            } else {
              const desired = Math.atan2(dy, dx);
              let diff = desired - k.angle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              k.angle += Math.max(-0.045, Math.min(0.045, diff * 0.085));
            }
          } else {
            k.angle += k.turnRate + Math.sin(frame * 0.016 + k.phase) * 0.009;
          }
          k.x += Math.cos(k.angle) * k.speed;
          k.y += Math.sin(k.angle) * k.speed;
          if (k.x < 35) k.angle = 0.25;
          if (k.x > w - 35) k.angle = Math.PI - 0.25;
          if (k.y < 52) k.angle = Math.PI / 2;
          if (k.y > h - 24) k.angle = -Math.PI / 2;

          const wag = Math.sin(frame * 0.14 + k.phase) * 4.4;
          const midWag = Math.sin(frame * 0.14 + k.phase - 0.7) * 2.1;
          ctx.save();
          ctx.translate(k.x, k.y);
          ctx.rotate(k.angle);

          // Soft underwater shadow
          ctx.fillStyle = 'rgba(4, 18, 22, 0.3)';
          ctx.beginPath();
          ctx.ellipse(3, 7, k.size * 1.12, k.size * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();

          // Flowing sinuous tail fin
          ctx.fillStyle = k.accent;
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.moveTo(-k.size * 0.78, midWag * 0.5);
          ctx.quadraticCurveTo(-k.size * 1.4, wag * 0.85, -k.size * 1.82, wag - 4.8);
          ctx.quadraticCurveTo(-k.size * 1.55, wag, -k.size * 1.82, wag + 4.8);
          ctx.closePath();
          ctx.fill();

          // Translucent side pectoral fins
          ctx.fillStyle = k.accent;
          ctx.globalAlpha = 0.66;
          ctx.beginPath();
          ctx.ellipse(k.size * 0.18, -k.size * 0.45, k.size * 0.36, k.size * 0.17, -0.55, 0, Math.PI * 2);
          ctx.ellipse(k.size * 0.18, k.size * 0.45, k.size * 0.36, k.size * 0.17, 0.55, 0, Math.PI * 2);
          ctx.fill();

          // Sleek body + koi calico spot
          ctx.globalAlpha = 0.97;
          ctx.fillStyle = k.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, k.size, k.size * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = k.accent;
          ctx.beginPath();
          ctx.ellipse(k.size * 0.25, -0.7, k.size * 0.4, k.size * 0.22, 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 4. ALPINE AURORA: volumetric northern lights ribbons + vertical shafts + lake reflection + snow motes
      if (worldScene === 'aurora') {
        for (const st of bgStarsRef.current.slice(0, 46)) {
          const tw = 0.3 + 0.7 * Math.sin(frame * st.speed + st.phase);
          ctx.fillStyle = `rgba(220, 248, 255, ${tw * 0.72})`;
          ctx.beginPath();
          ctx.arc(st.xPct * w, st.yPct * h * 0.65, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let band = 0; band < 3; band++) {
          const baseY = h * (0.12 + band * 0.09);
          const grad = ctx.createLinearGradient(0, baseY - 32, 0, baseY + 64);
          if (band === 0) {
            grad.addColorStop(0, 'rgba(92, 246, 198, 0)');
            grad.addColorStop(0.45, 'rgba(92, 246, 198, 0.22)');
            grad.addColorStop(1, 'rgba(92, 246, 198, 0)');
          } else if (band === 1) {
            grad.addColorStop(0, 'rgba(114, 206, 255, 0)');
            grad.addColorStop(0.5, 'rgba(114, 206, 255, 0.18)');
            grad.addColorStop(1, 'rgba(114, 206, 255, 0)');
          } else {
            grad.addColorStop(0, 'rgba(186, 128, 255, 0)');
            grad.addColorStop(0.5, 'rgba(186, 128, 255, 0.16)');
            grad.addColorStop(1, 'rgba(186, 128, 255, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, baseY + 46);
          for (let x = 0; x <= w; x += 24) {
            const wave =
              Math.sin(x * 0.0085 + frame * 0.02 + band * 1.9) * 16 +
              Math.cos(x * 0.015 - frame * 0.014 + band) * 8;
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, baseY + 66);
          ctx.lineTo(0, baseY + 66);
          ctx.closePath();
          ctx.fill();
        }
        // Soft shimmering reflection in the fjord water
        const reflGrad = ctx.createRadialGradient(w * 0.5, h * 0.84, 14, w * 0.5, h * 0.84, w * 0.34);
        reflGrad.addColorStop(0, 'rgba(92, 242, 202, 0.14)');
        reflGrad.addColorStop(1, 'rgba(92, 242, 202, 0)');
        ctx.fillStyle = reflGrad;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.84, w * 0.34, 28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. KYOTO RAIN: 2-depth diagonal rain streaks + continuous pond splash rings + fluttering maple leaves
      if (worldScene === 'rain') {
        const dayRain = sky === 'daytime' || sky === 'sunrise';
        ctx.save();
        ctx.strokeStyle = dayRain ? 'rgba(92, 126, 158, 0.44)' : 'rgba(208, 228, 252, 0.38)';
        for (const r of raindropsRef.current) {
          r.x -= r.speed * 0.24;
          r.y += r.speed;
          if (r.y > h) {
            if (r.x > w * 0.12 && r.x < w * 0.86 && Math.random() < 0.28 && ripplesRef.current.length < 24) {
              ripplesRef.current.push({
                x: r.x,
                y: h * (0.64 + Math.random() * 0.3),
                r: 2,
                maxR: 18 + Math.random() * 14,
                alpha: 0.46,
                color: dayRain ? '110, 150, 184' : '216, 234, 255',
              });
            }
            r.y = -14;
            r.x = Math.random() * (w + 90);
          }
          ctx.lineWidth = r.depth > 1 ? 1.25 : 0.85;
          ctx.globalAlpha = r.alpha;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
          ctx.stroke();
        }
        ctx.restore();

        // Spinning autumn maple leaves drifting through the rain
        for (let m = 0; m < 8; m++) {
          const mx = ((w + 80 - ((frame * (0.55 + (m % 3) * 0.15) + m * 170) % (w + 120))));
          const my = ((frame * (0.36 + (m % 2) * 0.12) + m * 46) % (h + 20)) - 10;
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(frame * 0.03 + m);
          ctx.fillStyle = m % 2 === 0 ? 'rgba(218, 86, 68, 0.78)' : 'rgba(235, 138, 66, 0.74)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.2, 2.2, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 6. MEADOW GARDEN: sunlit butterflies & dandelion seeds by day, warm fireflies at sunset/night
      if (worldScene === 'meadow') {
        if (sky === 'daytime' || sky === 'sunrise') {
          // Soft diagonal sunbeam glow
          const beam = ctx.createLinearGradient(w * 0.78, 0, w * 0.42, h);
          beam.addColorStop(0, 'rgba(255, 244, 198, 0.22)');
          beam.addColorStop(1, 'rgba(255, 244, 198, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(w * 0.68, 0);
          ctx.lineTo(w * 0.94, 0);
          ctx.lineTo(w * 0.56, h);
          ctx.lineTo(w * 0.34, h);
          ctx.closePath();
          ctx.fill();

          // Fluttering butterflies gliding smoothly across the meadow
          for (const b of butterfliesRef.current) {
            b.x += b.vx;
            b.phase += b.flapSpeed;
            if (b.x > w + 24) b.x = -20;
            if (b.x < -24) b.x = w + 20;
            const by = b.baseY + Math.sin(frame * 0.025 + b.phase * 0.3) * 20;
            const wing = 0.35 + Math.abs(Math.sin(b.phase)) * 0.85;
            ctx.save();
            ctx.translate(b.x, by);
            ctx.fillStyle = b.color;
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            ctx.ellipse(-b.size * 0.5, 0, b.size * wing, b.size * 0.62, -0.35, 0, Math.PI * 2);
            ctx.ellipse(b.size * 0.5, 0, b.size * wing, b.size * 0.62, 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        } else {
          // Glowing golden fireflies at sunset/night
          for (let i = 0; i < 12; i++) {
            const lx = ((i * 115 + frame * (0.18 + (i % 3) * 0.06)) % (w + 60)) - 30;
            const ly = h * 0.34 + Math.sin(frame * 0.025 + i * 1.4) * 26 + (i % 3) * 22;
            const glow = 0.45 + 0.55 * Math.sin(frame * 0.06 + i * 1.9);
            const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
            g.addColorStop(0, `rgba(255, 234, 158, ${glow * 0.92})`);
            g.addColorStop(1, 'rgba(255, 190, 98, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(lx, ly, 14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Transient bloom burst particles across non-Fuji worlds
      if (worldScene !== 'fuji') {
        for (let i = petalsRef.current.length - 1; i >= 0; i--) {
          const p = petalsRef.current[i];
          if (!p.transient) continue;
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.014;
          p.alpha *= 0.965;
          if (p.alpha < 0.04) {
            petalsRef.current.splice(i, 1);
            continue;
          }
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Concentric water & bloom ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.r += 0.68;
        rp.alpha *= 0.964;
        if (rp.alpha < 0.02 || rp.r > rp.maxR) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 100% Completion Fireworks (Video 0 00:27)
      if (
        liveStateRef.current.metCount >= liveStateRef.current.totalCore &&
        liveStateRef.current.totalCore > 0
      ) {
        if (frame % 70 === 10) spawnFirework(w, h);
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
  }, [worldScene, sky]);

  const handleSceneClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (worldScene === 'night_sky' && y < rect.height * 0.6) {
      shootingStarsRef.current.push({
        x,
        y,
        vx: 5.5,
        vy: 1.6,
        life: 0,
        maxLife: 34,
      });
      return;
    }

    if (y > rect.height * 0.4) {
      ripplesRef.current.push({
        x,
        y,
        r: 4,
        maxR: 52,
        alpha: 0.76,
        color: worldScene === 'aurora' ? '156, 245, 224' : '255, 244, 214',
      });
      if (worldScene === 'fuji' && lanternsRef.current.length < 12) {
        lanternsRef.current.push({
          xPct: Math.min(0.9, Math.max(0.1, x / rect.width)),
          yPct: Math.min(0.75, Math.max(0.58, y / rect.height)),
          vxPct: (Math.random() - 0.5) * 0.0002,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.94,
          size: 4.9,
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

  const handleSelectWorld = (nextWorld: WorldSceneId) => {
    setRoomCustomMode(false);
    setRoomCustom(false);
    onChangeWorld?.(nextWorld);
  };

  const handleSelectSkyMode = (nextMode: SkyMode) => {
    setRoomCustomMode(false);
    setRoomCustom(false);
    recordSkyModeChoice(nextMode);
    onChangeSkyMode?.(nextMode);
  };

  const handleSelectRoomTheme = (nextTheme: ThemeId) => {
    setRoomCustomMode(true);
    setRoomCustom(true);
    onChangeTheme?.(nextTheme);
    setWorldPickerOpen(false);
  };

  const titleColor = lightText ? '#f8f5ff' : '#1b2432';
  const subColor = lightText ? 'rgba(232, 238, 255, 0.86)' : 'rgba(30, 42, 58, 0.76)';

  return (
    <div className="space-y-2.5">
      {/* CLEAN TOP MODE BAR — OUTSIDE THE HERO PAINTING SO ARTWORK STAYS 100% UNCLUTTERED */}
      <div
        data-testid="world-mode-bar"
        className="flex flex-wrap items-center justify-between gap-2"
      >
        {/* Left: 1-Tap Living World Mode Pills */}
        {onChangeWorld && (
          <div
            role="group"
            aria-label="Living world modes"
            className="flex flex-wrap items-center gap-1 p-1 rounded-full border"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {WORLD_SCENES_META.map((w) => {
              const active = worldScene === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  aria-label={w.name}
                  aria-pressed={active}
                  title={`${w.name} — ${w.subtitle}`}
                  onClick={() => handleSelectWorld(w.id)}
                  className="tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition"
                  style={
                    active
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      background: w.badgeColor,
                      boxShadow: active ? '0 0 0 1.5px rgba(255,255,255,0.65)' : undefined,
                    }}
                  />
                  <span>{WORLD_SHORT_LABELS[w.id]}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Right: Auto Live Clock + Sky Preview + Rooms Palette + 60s Check-In */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onChangeSkyMode && (
            <div
              role="group"
              aria-label="Sky phase"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-full border"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                aria-label="Auto live sky"
                aria-pressed={skyMode === 'auto'}
                title={`Auto live time (${SKY_PHASE_LABEL[sky]})`}
                onClick={() => handleSelectSkyMode('auto')}
                className="tactile-btn h-7 px-2.5 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1"
                style={
                  skyMode === 'auto'
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                <Clock className="w-3 h-3" />
                <span>{skyMode === 'auto' ? `Auto · ${liveClockLabel}` : 'Auto'}</span>
              </button>

              {(
                [
                  { id: 'sunrise', label: 'Sunrise sky', icon: Sunrise },
                  { id: 'daytime', label: 'Daytime sky', icon: Sun },
                  { id: 'sunset', label: 'Sunset sky', icon: Sunset },
                  { id: 'night', label: 'Night sky', icon: Moon },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = skyMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={active}
                    title={`Preview ${item.label}`}
                    onClick={() => handleSelectSkyMode(skyMode === item.id ? 'auto' : item.id)}
                    className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center"
                    style={
                      active
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Worlds & Rooms Popover Trigger */}
          {(onChangeWorld || onChangeTheme) && (
            <div ref={pickerRef} className="relative" data-world-popover>
              <button
                type="button"
                aria-label="Choose living world"
                aria-expanded={worldPickerOpen}
                onClick={() => setWorldPickerOpen((v) => !v)}
                className="tactile-btn h-8 px-3 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: worldPickerOpen ? 'var(--accent)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Rooms</span>
              </button>

              <AnimatePresence>
                {worldPickerOpen && (
                  <motion.div
                    data-testid="world-picker-popover"
                    initial={{ opacity: 0, scale: 0.94, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -6 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="absolute right-0 mt-2 w-[308px] sm:w-[356px] rounded-2xl border p-3.5 shadow-2xl space-y-3 z-50 backdrop-blur-xl"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-editorial text-sm">Room Palettes</span>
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

                    {onChangeTheme && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            Works on every world.
                          </p>
                          {roomCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                setRoomCustomMode(false);
                                setRoomCustom(false);
                                setWorldPickerOpen(false);
                              }}
                              className="text-[10.5px] font-semibold hover:underline"
                              style={{ color: 'var(--accent)' }}
                            >
                              Match world sky
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {THEMES_META.map((t) => {
                            const active = roomCustom && theme === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => handleSelectRoomTheme(t.id)}
                                className="tactile-btn inline-flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-medium text-left"
                                style={{
                                  background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <span
                                  className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                                  style={{
                                    background: `conic-gradient(from 210deg, ${t.swatches[0]} 0% 40%, ${t.swatches[1]} 40% 70%, ${t.swatches[2]} 70% 100%)`,
                                  }}
                                />
                                <span className="truncate">{t.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="tactile-btn h-8 px-3 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>60s Check-In</span>
            </button>
          )}
        </div>
      </div>

      {/* PURE, UNSCRAMBLED PANORAMIC LIVING HERO (ONLY GREETING + CLEAN DATE ON THE ARTWORK) */}
      <section
        ref={sectionRef}
        data-testid="living-hero-banner"
        data-world-scene={worldScene}
        onClick={handleSceneClick}
        onPointerMove={(e) => applyHeroParallax(e)}
        onPointerLeave={resetHeroParallax}
        className="hero-3d-stage relative rounded-[26px] border select-none overflow-hidden min-h-[264px] sm:min-h-[304px] cursor-pointer"
        style={{
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {/* True Painterly Backdrop with Smooth Framer-Motion Crossfade */}
        <div className="absolute inset-0 pointer-events-none">
          <AnimatePresence mode="sync">
            <motion.img
              key={activeImagePath}
              src={activeImagePath}
              alt=""
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
              className="hero-layer-far absolute inset-0 w-full h-full object-cover scale-[1.06]"
              style={{
                filter: imgFilter,
                objectPosition:
                  worldScene === 'fuji'
                    ? '50% 56%'
                    : worldScene === 'night_sky'
                      ? '50% 72%'
                      : '50% 50%',
              }}
            />
          </AnimatePresence>

          {/* Atmospheric Veil */}
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{ background: veil }}
          />

          {/* Subtle top legibility wash strictly behind greeting */}
          <div
            className="absolute inset-x-0 top-0 h-28"
            style={{
              background: lightText
                ? 'linear-gradient(180deg, rgba(10, 14, 30, 0.5) 0%, rgba(10, 14, 30, 0) 100%)'
                : 'linear-gradient(180deg, rgba(255, 253, 248, 0.44) 0%, rgba(255, 253, 248, 0) 100%)',
            }}
          />

          {/* 60fps World Physics Canvas (Midground 3D Parallax Plane) */}
          <canvas
            ref={canvasRef}
            className="hero-layer-mid absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          />
        </div>

        {/* 11 Interactive Habit Blooms Overlay (Midground 3D Parallax Plane) */}
        <div className="hero-layer-mid absolute inset-0 z-10 pointer-events-none">
          {habitStatus.map((h, idx) => {
            const pos = slots[idx] ?? { x: 10 + idx * 8, y: 82 };
            return (
              <motion.button
                key={`hotspot-${h.id}`}
                type="button"
                aria-label={`Scene bloom: ${h.label} (${h.met ? 'met' : 'not yet'})`}
                disabled={isReadOnly || !onTapHabit}
                whileHover={isReadOnly ? undefined : { scale: 1.16 }}
                whileTap={isReadOnly ? undefined : { scale: 0.9 }}
                animate={{ scale: h.met ? 1.02 : 0.92 }}
                transition={{ type: 'spring', stiffness: 340, damping: 20 }}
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
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full focus-visible:outline-2 disabled:cursor-default"
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              >
                <HabitBloomSprite world={worldScene} sky={sky} met={h.met} color={h.color} index={idx} />
              </motion.button>
            );
          })}

          <AnimatePresence>
            {hoveredHabit && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.95 }}
                transition={{ duration: 0.16 }}
                className="absolute -translate-x-1/2 -translate-y-[150%] px-2.5 py-1 rounded-xl border text-[11px] shadow-lg backdrop-blur-md whitespace-nowrap pointer-events-none z-20"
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
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Clean Two-Corner Hero Header: Greeting + Live Time on Left, Quiet Single-Row Stats on Right */}
        <div className="relative z-20 px-5 pt-4 sm:px-7 sm:pt-6 flex flex-wrap items-start justify-between gap-x-3 gap-y-2 pointer-events-none">
          <div className="min-w-0">
            <h1
              className="font-editorial text-2xl sm:text-[38px] leading-[1.12] tracking-tight"
              style={{
                color: titleColor,
                textShadow: lightText
                  ? '0 2px 14px rgba(8, 12, 26, 0.45)'
                  : '0 1px 10px rgba(255, 255, 255, 0.5)',
              }}
            >
              {greeting}, {displayName}
            </h1>
            <p className="text-xs sm:text-[13px] font-medium mt-1 tabular-nums" style={{ color: subColor }}>
              {formatHeroDate(selectedDate)} · {liveClockLabel} · {SKY_PHASE_LABEL[sky]}
            </p>
          </div>

          <div
            data-testid="hero-quiet-stats"
            className="inline-flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 backdrop-blur-md"
            style={{
              background: lightText ? 'rgba(14, 18, 38, 0.56)' : 'rgba(255, 255, 255, 0.8)',
              color: titleColor,
              border: `1px solid ${lightText ? 'rgba(255,255,255,0.16)' : 'rgba(28,44,56,0.1)'}`,
            }}
          >
            <span>
              {todayEval.metCount}/{todayEval.totalCore} done
            </span>
            {strongStreak > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Flame className="w-3 h-3" style={{ color: '#f29e52' }} />
                {strongStreak}d
              </span>
            )}
            <span className="inline-flex items-center gap-0.5">
              <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
              {xpToday} XP
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
