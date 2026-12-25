import type { ReactNode } from 'react';

interface SurfaceCardProps {
  children: ReactNode;
  className?: string;
}

export function SurfaceCard({ children, className = '' }: SurfaceCardProps) {
  return (
    <div className={`surface-card rounded-[22px] transition-shadow duration-200 ${className}`}>
      {children}
    </div>
  );
}
