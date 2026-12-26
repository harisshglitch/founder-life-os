import type { CSSProperties, PointerEvent, ReactNode } from 'react';

interface SurfaceCardProps {
  children: ReactNode;
  className?: string;
  met?: boolean;
  tileIndex?: number;
  bento?: boolean;
}

export function SurfaceCard({
  children,
  className = '',
  met,
  tileIndex,
  bento = false,
}: SurfaceCardProps) {
  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    e.currentTarget.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
    e.currentTarget.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
  };

  const style: CSSProperties | undefined =
    tileIndex !== undefined ? ({ '--tile-i': tileIndex } as CSSProperties) : undefined;

  return (
    <article
      onPointerMove={handlePointerMove}
      data-met={met !== undefined ? String(met) : undefined}
      style={style}
      className={`surface-card rounded-[20px] ${bento ? 'bento-tile' : ''} ${className}`}
    >
      {children}
    </article>
  );
}
