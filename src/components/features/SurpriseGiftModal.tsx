import { useEffect, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';

export function SurpriseGiftModal() {
  const activeModal = useAppStore((s) => s.activeModal);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const [message, setMessage] = useState(settings?.giftMessage || '');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (activeModal === 'gift' && settings && !settings.giftDiscovered) {
      api
        .updateSettings({ giftDiscovered: true })
        .then((res) => setSettings(res.settings))
        .catch(() => {});
    }
    if (settings) setMessage(settings.giftMessage);
  }, [activeModal, settings?.giftDiscovered]);

  if (activeModal !== 'gift' || !settings) return null;

  const saveGiftNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const res = await api.updateSettings({ giftMessage: message.trim() });
    setSettings(res.settings);
    setEditing(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Surprise Gift Revealed"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#21131b] border border-amber-300/35 p-7 text-center shadow-2xl relative">
        <button
          type="button"
          aria-label="Close surprise gift"
          onClick={() => setActiveModal(null)}
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center mx-auto mb-4">
          <Gift className="w-8 h-8 text-amber-300" />
        </div>

        <p className="text-xs uppercase tracking-widest text-amber-200/80 flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Hidden Garden Keepsake</span>
        </p>

        <h2 className="font-display text-3xl font-semibold text-rose-50 mt-2">
          A Secret Gift For You
        </h2>

        {!editing ? (
          <>
            <p className="mt-4 font-display text-xl italic text-rose-100 leading-relaxed">
              "{settings.giftMessage}"
            </p>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-6 min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-amber-100 cursor-pointer"
            >
              Customize Gift Note for Partner
            </button>
          </>
        ) : (
          <form onSubmit={saveGiftNote} className="mt-4 space-y-3 text-left">
            <label htmlFor="gift-note" className="block text-xs text-rose-200/80">
              Your Surprise Note
            </label>
            <textarea
              id="gift-note"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
            />
            <button
              type="submit"
              className="w-full min-h-[42px] rounded-xl bg-amber-400 text-[#1b1008] text-xs font-bold cursor-pointer"
            >
              Save Gift Note
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
