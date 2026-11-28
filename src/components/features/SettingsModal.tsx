import { useState } from 'react';
import { Check, Copy, LogOut, Music, Sliders, Sun, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';
import { soundEngine } from '../../services/audio';
import { socketClient } from '../../multiplayer/socketClient';
import type { EnvironmentMode } from '../../types';

const WEATHER_OPTIONS: Array<{ mode: EnvironmentMode; label: string }> = [
  { mode: 'sunset', label: 'Golden Sunset' },
  { mode: 'morning_sunlight', label: 'Morning Sunlight' },
  { mode: 'rain', label: 'Cozy Rain' },
  { mode: 'snowfall', label: 'Soft Snowfall' },
  { mode: 'starry_night', label: 'Starry Night' },
];

export function SettingsModal() {
  const activeModal = useAppStore((s) => s.activeModal);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const room = useAppStore((s) => s.room);
  const partner = useAppStore((s) => s.partner);
  const lowGraphicsMode = useAppStore((s) => s.lowGraphicsMode);
  const setLowGraphicsMode = useAppStore((s) => s.setLowGraphicsMode);
  const clearSession = useAppStore((s) => s.clearSession);

  const [copied, setCopied] = useState(false);

  if (activeModal !== 'settings' || !settings) return null;

  const inviteLocked = Boolean(room?.inviteUsed || partner || !room?.inviteCode);
  const inviteUrl =
    room && !inviteLocked && room.inviteCode
      ? `${window.location.origin}/?invite=${encodeURIComponent(room.inviteCode)}`
      : '';

  const copyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const changeEnvironment = async (mode: EnvironmentMode) => {
    const res = await api.updateSettings({ environmentMode: mode });
    setSettings(res.settings);
  };

  const toggleMusic = async () => {
    const next = !settings.backgroundMusic;
    soundEngine.setMusicEnabled(next);
    const res = await api.updateSettings({ backgroundMusic: next });
    setSettings(res.settings);
  };

  const handleLogout = async () => {
    socketClient.disconnect();
    await api.logout().catch(() => {});
    clearSession();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Atmosphere and Settings"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto custom-scroll rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-300" />
            <h2 className="font-display text-2xl font-semibold text-rose-50">
              Atmosphere &amp; Home Settings
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={() => setActiveModal(null)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Private Invite Link or Locked Home Status */}
          {room && (
            inviteLocked ? (
              <div className="p-4 rounded-2xl bg-[#24161f] border border-rose-200/15 flex items-center justify-between gap-3">
                <div className="text-xs text-rose-100/85">
                  <p className="font-semibold text-amber-200">
                    Private Home Complete (2/2 Members) — Invitation Link Locked
                  </p>
                  <p className="text-rose-200/65 mt-0.5">
                    This private home is exclusively shared between the two of you.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#24161f] border border-rose-200/15 space-y-2">
                <p className="text-xs text-rose-200/75">
                  Private Invitation Code: <strong className="text-amber-200">{room.inviteCode}</strong>
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    aria-label="Private invitation link"
                    value={inviteUrl}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#120b10] border border-rose-200/15 text-xs text-rose-100"
                  />
                  <button
                    type="button"
                    onClick={copyInvite}
                    className="min-h-[40px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            )
          )}

          {/* Weather & Day/Night Cycle */}
          <div>
            <span className="flex items-center gap-1.5 text-xs font-medium text-rose-200/80 mb-2.5">
              <Sun className="w-4 h-4 text-amber-300" />
              <span>House Weather &amp; Lighting</span>
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {WEATHER_OPTIONS.map((w) => {
                const active = settings.environmentMode === w.mode;
                return (
                  <button
                    key={w.mode}
                    type="button"
                    onClick={() => changeEnvironment(w.mode)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                        : 'bg-[#120b10] border-rose-200/15 text-rose-100/75 hover:border-rose-200/30'
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={toggleMusic}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#24161f] border border-rose-200/15 flex items-center justify-between text-sm text-rose-50 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Music className="w-4 h-4 text-rose-300" />
                <span>Romantic Background Music</span>
              </span>
              <span className="text-xs font-semibold text-amber-200">
                {settings.backgroundMusic ? 'On' : 'Muted'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLowGraphicsMode(!lowGraphicsMode)}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#24161f] border border-rose-200/15 flex items-center justify-between text-sm text-rose-50 cursor-pointer"
            >
              <span>Low-Graphics Performance Mode</span>
              <span className="text-xs font-semibold text-amber-200">
                {lowGraphicsMode ? 'Enabled' : 'Standard'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[44px] rounded-xl bg-white/5 hover:bg-rose-950/60 border border-rose-200/15 text-xs font-medium text-rose-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave Home &amp; Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
