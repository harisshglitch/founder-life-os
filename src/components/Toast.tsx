import { CheckCircle2 } from 'lucide-react';

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-5 right-5 z-50 px-4 py-2.5 rounded-full text-xs font-bold shadow-xl flex items-center gap-2"
      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
    >
      <CheckCircle2 className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
