import type { PointerEvent } from 'react';

/**
 * Lightweight, zero-rerender 3D pointer tilt helper.
 * Updates CSS custom properties (--rx, --ry, --gx, --gy, --mx, --my) directly
 * on the hovered card so 3D perspective + specular gloss run at 60fps on the GPU
 * without triggering React re-renders.
 */
export function applyCardTilt3D(
  e: PointerEvent<HTMLElement>,
  maxTiltDeg = 6
): void {
  if (e.pointerType === 'touch') return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

  // Tilt gently toward the pointer (top leans forward, left leans forward)
  const rx = ((0.5 - py) * 2 * maxTiltDeg).toFixed(2);
  const ry = ((px - 0.5) * 2 * maxTiltDeg).toFixed(2);

  el.style.setProperty('--rx', `${rx}deg`);
  el.style.setProperty('--ry', `${ry}deg`);
  el.style.setProperty('--gx', `${Math.round(px * 100)}%`);
  el.style.setProperty('--gy', `${Math.round(py * 100)}%`);
  el.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
  el.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
}

export function resetCardTilt3D(e: PointerEvent<HTMLElement>): void {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
  el.style.setProperty('--gx', '50%');
  el.style.setProperty('--gy', '50%');
}

export function applyHeroParallax(e: PointerEvent<HTMLElement>): void {
  if (e.pointerType === 'touch') return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
  const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  el.style.setProperty('--hx', nx.toFixed(3));
  el.style.setProperty('--hy', ny.toFixed(3));
}

export function resetHeroParallax(e: PointerEvent<HTMLElement>): void {
  const el = e.currentTarget;
  el.style.setProperty('--hx', '0');
  el.style.setProperty('--hy', '0');
}
