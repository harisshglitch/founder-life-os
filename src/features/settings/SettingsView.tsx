import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, Globe, KeyRound, Moon, ShieldCheck, Sun, Sunrise, Sunset, Upload } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { exportV4Backup, parseBackupJson, type ParsedBackupResult } from '../../lib/backup';
import { CURRENCIES, THEMES_META } from '../../lib/constants';
import { todayDateStr } from '../../lib/dates';
import type { SkyMode, WorldSceneId } from '../../types/domain';

const WORLD_OPTIONS: Array<{ id: WorldSceneId; name: string; desc: string; swatch: string }> = [
  { id: 'fuji', name: 'Fuji in blossom', desc: 'Lantern lake & blooming sakura', swatch: 'linear-gradient(135deg, #212c5e, #665896)' },
  { id: 'koi', name: 'Koi pond', desc: 'Swimming koi & lotus pads', swatch: 'linear-gradient(135deg, #163d42, #367872)' },
  { id: 'night_sky', name: 'Night sky', desc: 'Campfire ridge & constellations', swatch: 'linear-gradient(135deg, #101833, #334a84)' },
  { id: 'meadow', name: 'Meadow', desc: 'Rolling hills & classic themes', swatch: 'linear-gradient(135deg, #7da8cf, #6a9d78)' },
];

const SKY_OPTIONS: Array<{ id: SkyMode; label: string; icon: typeof Sun }> = [
  { id: 'auto', label: 'Auto clock', icon: Globe },
  { id: 'sunrise', label: 'Sunrise', icon: Sunrise },
  { id: 'daytime', label: 'Daytime', icon: Sun },
  { id: 'sunset', label: 'Sunset', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
];

const MAX_IMPORT_BYTES = 8 * 1024 * 1024; // 8 MB guard against freezing the tab on huge files

interface SettingsViewProps {
  /** Provided by the authenticated app shell; omitted in local preview / tests. */
  onChangePassword?: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
}

function ChangePasswordCard({
  onChangePassword,
  onDone,
}: {
  onChangePassword: NonNullable<SettingsViewProps['onChangePassword']>;
  onDone: (msg: string) => void;
}) {
  const [pwd, setPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pwd.length < 6) return setError('Use at least 6 characters.');
    if (pwd.length > 128) return setError('Use at most 128 characters.');
    if (pwd !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const res = await onChangePassword(pwd);
      if (!res.ok) {
        setError(res.error || 'Could not update password.');
        return;
      }
      setPwd('');
      setConfirm('');
      onDone('Password updated. Use it next time you sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SurfaceCard className="p-5 space-y-3">
      <div className="flex items-center gap-2">
        <KeyRound className="w-5 h-5" style={{ color: 'var(--accent)' }} />
        <h2 className="font-editorial text-xl font-semibold">Change password</h2>
      </div>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end" noValidate>
        <div>
          <label htmlFor="settings-new-password" className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            New password
          </label>
          <input
            id="settings-new-password"
            type="password"
            autoComplete="new-password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          />
        </div>
        <div>
          <label htmlFor="settings-confirm-password" className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            Confirm new password
          </label>
          <input
            id="settings-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          {busy ? 'Updating...' : 'Update password'}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      )}
    </SurfaceCard>
  );
}

export function SettingsView({ onChangePassword }: SettingsViewProps = {}) {
  const { myProfile, myData, syncStatus, updateProfile, importBackupData, showToast } = useWorkspace();
  const [nameDraft, setNameDraft] = useState(myProfile.displayName);
  const [nameDirty, setNameDirty] = useState(false);
  const [pendingImport, setPendingImport] = useState<Extract<ParsedBackupResult, { ok: true }> | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!nameDirty) {
      setNameDraft(myProfile.displayName);
    }
  }, [myProfile.displayName, nameDirty]);

  const handleExport = () => {
    const payload = exportV4Backup(myData);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (myProfile.displayName || 'backup')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'backup';
    a.download = `founder-life-os-${safeName}-${todayDateStr()}.json`;
    a.click();
    // Revoking synchronously can cancel the download in some browsers
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Full v4 JSON backup downloaded.');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError('Backup file is larger than 8 MB. Choose a Founder Life OS .json backup.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseBackupJson(String(reader.result || ''));
      if (!res.ok) {
        setImportError(res.error);
      } else {
        setPendingImport(res);
      }
    };
    reader.onerror = () => setImportError('Could not read that file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
          Personalize, Privacy &amp; Durability
        </p>
        <h1 className="font-editorial text-3xl font-semibold">Settings &amp; Backup</h1>
      </div>

      {/* Living Worlds & Sky Phase (SoftHour) */}
      <SurfaceCard className="p-5 space-y-4">
        <div>
          <h2 className="font-editorial text-xl font-semibold">Living World &amp; Sky</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Choose your illustrated world and live sky phase. Auto clock shifts sunrise, daytime, sunset, and night across the whole app.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {WORLD_OPTIONS.map((w) => {
            const active = (myProfile.worldScene ?? 'fuji') === w.id;
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={active}
                onClick={() => updateProfile({ worldScene: w.id })}
                className="p-3.5 rounded-2xl border-2 text-left space-y-2 transition"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="h-9 rounded-xl w-full" style={{ background: w.swatch }} />
                <div>
                  <p className="font-editorial text-base font-semibold leading-tight">{w.name}</p>
                  <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {w.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>
            Sky phase:
          </span>
          {SKY_OPTIONS.map((s) => {
            const Icon = s.icon;
            const active = (myProfile.skyMode ?? 'auto') === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={active}
                onClick={() => updateProfile({ skyMode: s.id })}
                className="tactile-btn px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5"
                style={
                  active
                    ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {s.label}
              </button>
            );
          })}
        </div>
      </SurfaceCard>

      {/* 4 Classic Palette Themes (used with Meadow world) */}
      <SurfaceCard className="p-5 space-y-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold">How it looks</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Each friend picks their own palette—used directly when the Meadow world is active.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THEMES_META.map((t) => {
            const active = myProfile.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateProfile({ theme: t.id })}
                className="p-4 rounded-2xl border-2 text-left space-y-2.5 transition"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-1.5">
                  {t.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-5 h-5 rounded-full border"
                      style={{ background: hex, borderColor: 'rgba(128,128,128,0.28)' }}
                    />
                  ))}
                </div>
                <div>
                  <p className="font-editorial text-lg font-semibold">{t.name}</p>
                  <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {t.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </SurfaceCard>

      {/* Squad Privacy Switches (Postgres RLS) */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5" style={{ color: 'var(--success)' }} />
          <div>
            <h2 className="font-editorial text-xl font-semibold">Squad Privacy Controls</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Habits, Skills, Progress, Library, Calendar, Goals, and Sunday Reset are shared read-only with your 2 squadmates. Journal and Money default to private and are enforced by Postgres Row-Level Security.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <label
            className="flex items-center justify-between gap-4 p-3.5 rounded-xl border cursor-pointer"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <p className="text-xs font-bold">Share Journal read-only with squad</p>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                When off, Postgres blocks squadmates from reading any Journal entry.
              </p>
            </div>
            <input
              type="checkbox"
              checked={myProfile.shareJournal}
              onChange={(e) => updateProfile({ shareJournal: e.target.checked })}
              className="w-4 h-4"
            />
          </label>

          <label
            className="flex items-center justify-between gap-4 p-3.5 rounded-xl border cursor-pointer"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <p className="text-xs font-bold">Share Money read-only with squad</p>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Controls squad visibility for spending entries, savings jars, and no-spend days.
              </p>
            </div>
            <input
              type="checkbox"
              checked={myProfile.shareMoney}
              onChange={(e) => updateProfile({ shareMoney: e.target.checked })}
              className="w-4 h-4"
            />
          </label>
        </div>
      </SurfaceCard>

      {/* Profile & Preferences */}
      <SurfaceCard className="p-5 space-y-4">
        <h2 className="font-editorial text-xl font-semibold">Profile &amp; Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="settings-display-name" className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              Display Name
            </label>
            <input
              id="settings-display-name"
              maxLength={40}
              value={nameDraft}
              onChange={(e) => {
                setNameDirty(true);
                setNameDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
              }}
              onBlur={() => {
                setNameDirty(false);
                if (nameDraft.trim() && nameDraft.trim() !== myProfile.displayName) {
                  updateProfile({ displayName: nameDraft.trim() });
                  showToast('Display name saved.');
                }
              }}
              className="w-full px-3.5 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              Currency Symbol
            </label>
            <select
              value={myProfile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <label
            className="flex items-center justify-between px-3.5 py-2 rounded-xl border cursor-pointer"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <span className="text-xs font-semibold">Mute completion chimes</span>
            <input
              type="checkbox"
              checked={myProfile.soundMuted}
              onChange={(e) => updateProfile({ soundMuted: e.target.checked })}
            />
          </label>
        </div>
      </SurfaceCard>

      {onChangePassword && <ChangePasswordCard onChangePassword={onChangePassword} onDone={showToast} />}

      {/* Multi-Year Backup & Gemini v3 Migration */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl font-semibold">Backup &amp; Gemini v3 Migration</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Sync state: <strong>{syncStatus}</strong> · Export full JSON anytime or restore a v4 or Gemini v3 backup file.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Download className="w-3.5 h-3.5" /> Download Full Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <Upload className="w-3.5 h-3.5" /> Restore v4 or Gemini v3 Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importError && (
          <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>
            {importError}
          </p>
        )}
      </SurfaceCard>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title={pendingImport ? `Import v${pendingImport.sourceVersion} backup?` : 'Import backup'}
        description="Matching dates will be updated with imported records; all non-overlapping dates remain preserved."
        confirmLabel="Import & Sync"
        onConfirm={async () => {
          if (pendingImport) {
            const res = await importBackupData(pendingImport.data);
            if (!res.ok) {
              setImportError(res.error || 'Backup restore failed.');
            }
          }
        }}
        onClose={() => setPendingImport(null)}
      >
        {pendingImport && (
          <div
            className="p-3 rounded-xl text-xs grid grid-cols-2 gap-1.5 tabular-nums"
            style={{ background: 'var(--bg-elevated)' }}
          >
            <span>Daily Logs: {pendingImport.summary.dailyLogs}</span>
            <span>Skills: {pendingImport.summary.skills}</span>
            <span>Books: {pendingImport.summary.books}</span>
            <span>Journal Entries: {pendingImport.summary.journalEntries}</span>
            <span>Weekly Tasks: {pendingImport.summary.weeklyTasks}</span>
            <span>Goals / Stamps: {pendingImport.summary.goals + pendingImport.summary.bucketListItems}</span>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
