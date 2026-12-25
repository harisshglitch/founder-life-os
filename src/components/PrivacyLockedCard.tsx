import { Lock } from 'lucide-react';
import { SurfaceCard } from './SurfaceCard';

interface PrivacyLockedCardProps {
  ownerName: string;
  moduleName: 'Journal' | 'Money';
}

export function PrivacyLockedCard({ ownerName, moduleName }: PrivacyLockedCardProps) {
  return (
    <SurfaceCard className="p-10 text-center max-w-lg mx-auto my-8 space-y-3">
      <div
        className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
      >
        <Lock className="w-5 h-5" />
      </div>
      <h2 className="font-editorial text-2xl font-semibold">
        {ownerName} keeps {moduleName} private
      </h2>
      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Enforced at the database level via Row-Level Security. Only {ownerName} can read these
        entries unless they enable read-only squad sharing in Settings.
      </p>
    </SurfaceCard>
  );
}
