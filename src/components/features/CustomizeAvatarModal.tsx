import { useState } from 'react';
import { Palette, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';
import type { AvatarConfig } from '../../types';

const SKIN_TONES = ['#f5d0bc', '#f1c6ad', '#d6a182', '#c98e6b', '#8d593e', '#5d3a28'];
const HAIR_COLORS = ['#1d1512', '#2e1d14', '#6b4228', '#c68e53', '#8c2d3b', '#e6d8cc'];
const OUTFIT_COLORS = ['#cbc5bc', '#243045', '#9f3b58', '#2d4a3e', '#4c324a', '#8c6239', '#1f1d24'];

export function CustomizeAvatarModal() {
  const activeModal = useAppStore((s) => s.activeModal);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const showErrorToast = useAppStore((s) => s.showErrorToast);

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [config, setConfig] = useState<AvatarConfig>(
    user?.avatarConfig || {
      skinTone: '#d6a182',
      hairStyle: 'wavy',
      hairColor: '#2e1d14',
      outfitStyle: 'casual',
      outfitPrimary: '#cbc5bc',
      outfitSecondary: '#6883a0',
    },
  );
  const [busy, setBusy] = useState(false);

  if (activeModal !== 'avatar' || !user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setBusy(true);
    try {
      const res = await api.updateProfile(displayName.trim(), config);
      setUser(res.user);
      setActiveModal(null);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Could not update character');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Character"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto custom-scroll rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-rose-400" />
            <h2 className="font-display text-2xl font-semibold text-rose-50">
              Customize Character
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close character customizer"
            onClick={() => setActiveModal(null)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          <div>
            <label htmlFor="avatar-name" className="block text-xs text-rose-200/80 mb-1.5">
              Display Name
            </label>
            <input
              id="avatar-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
            />
          </div>

          <div>
            <span className="block text-xs text-rose-200/80 mb-2">Skin Tone</span>
            <div className="flex flex-wrap gap-2.5">
              {SKIN_TONES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Select skin tone ${c}`}
                  onClick={() => setConfig({ ...config, skinTone: c })}
                  className={`w-10 h-10 rounded-full border-2 cursor-pointer ${
                    config.skinTone === c ? 'border-amber-300 scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-rose-200/80 mb-2">Hairstyle</span>
            <div className="grid grid-cols-5 gap-2">
              {(['short', 'fade', 'wavy', 'long', 'bun'] as const).map((hs) => (
                <button
                  key={hs}
                  type="button"
                  onClick={() => setConfig({ ...config, hairStyle: hs })}
                  className={`min-h-[40px] rounded-xl border text-xs capitalize cursor-pointer ${
                    config.hairStyle === hs
                      ? 'bg-rose-500/25 border-rose-400 text-rose-50'
                      : 'bg-[#120b10] border-rose-200/15 text-rose-200/75'
                  }`}
                >
                  {hs}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-rose-200/80 mb-2">Hair Color</span>
            <div className="flex flex-wrap gap-2.5">
              {HAIR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Select hair color ${c}`}
                  onClick={() => setConfig({ ...config, hairColor: c })}
                  className={`w-10 h-10 rounded-full border-2 cursor-pointer ${
                    config.hairColor === c ? 'border-amber-300 scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-rose-200/80 mb-2">Outfit Style</span>
            <div className="grid grid-cols-3 gap-2">
              {(['evening', 'casual', 'cozy'] as const).map((os) => (
                <button
                  key={os}
                  type="button"
                  onClick={() => setConfig({ ...config, outfitStyle: os })}
                  className={`min-h-[40px] rounded-xl border text-xs capitalize cursor-pointer ${
                    config.outfitStyle === os
                      ? 'bg-rose-500/25 border-rose-400 text-rose-50'
                      : 'bg-[#120b10] border-rose-200/15 text-rose-200/75'
                  }`}
                >
                  {os}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-rose-200/80 mb-2">Outfit Color</span>
            <div className="flex flex-wrap gap-2.5">
              {OUTFIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Select outfit color ${c}`}
                  onClick={() => setConfig({ ...config, outfitPrimary: c })}
                  className={`w-10 h-10 rounded-full border-2 cursor-pointer ${
                    config.outfitPrimary === c ? 'border-amber-300 scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold cursor-pointer"
          >
            {busy ? 'Saving Look...' : 'Save Appearance'}
          </button>
        </form>
      </div>
    </div>
  );
}
