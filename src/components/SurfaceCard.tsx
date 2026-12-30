import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { applyCardTilt3D, resetCardTilt3D } from '../lib/tilt3d';

interface SurfaceCardProps {
  children: ReactNode;
  className?: string;
  met?: boolean;
  tileIndex?: number;
  bento?: boolean;
  tilt3d?: boolean;
  'data-testid'?: string;
}

export function SurfaceCard({
  children,
  className = '',
  met,
  tileIndex,
  bento = false,
  tilt3d = false,
  'data-testid': testId,
}: SurfaceCardProps) {
  const enable3d = tilt3d || bento;

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (enable3d) {
      applyCardTilt3D(e, 4.5);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      e.currentTarget.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
      e.currentTarget.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
    }
  };

  const handlePointerLeave = (e: PointerEvent<HTMLElement>) => {
    if (enable3d) resetCardTilt3D(e);
  };

  const style: CSSProperties | undefined =
    tileIndex !== undefined ? ({ '--tile-i': tileIndex } as CSSProperties) : undefined;

  return (
    <article
      data-testid={testId}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-met={met !== undefined ? String(met) : undefined}
      style={style}
      className={`surface-card rounded-[20px] ${bento ? 'bento-tile' : ''} ${enable3d ? 'card-3d' : ''} ${className}`}
    >
      {children}
    </article>
  );
}
