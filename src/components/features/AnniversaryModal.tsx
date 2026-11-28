import { useState } from 'react';
import { CalendarHeart, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';
import { computeAnniversaryCountdown } from '../../utils/houseLogic';

export function AnniversaryModal() {
  const activeModal = useAppStore((s) => s.activeModal);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const showErrorToast = useAppStore((s) => s.showErrorToast);

  const [startDate, setStartDate] = useState(settings?.relationshipStartDate || '2024-06-01');
  const [annivDate, setAnnivDate] = useState(settings?.anniversaryDate || '2024-06-01');
  const [busy, setBusy] = useState(false);

  if (activeModal !== 'anniversary' || !settings) return null;

  const info = computeAnniversaryCountdown(
    settings.relationshipStartDate,
    settings.anniversaryDate,
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.updateSettings({
        relationshipStartDate: startDate,
        anniversaryDate: annivDate,
      });
      setSettings(res.settings);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Could not update dates');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Anniversary Countdown"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
          <div className="flex items-center gap-2">
            <CalendarHeart className="w-5 h-5 text-rose-400" />
            <h2 className="font-display text-2xl font-semibold text-rose-50">
              Our Timeline &amp; Anniversary
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close anniversary"
            onClick={() => setActiveModal(null)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-4 rounded-2xl bg-[#24161f] border border-rose-200/10">
              <p className="text-xs text-rose-200/70">Days Together</p>
              <p className="font-display text-4xl font-semibold text-rose-50 mt-1 tabular-nums">
                {info.daysTogether}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#24161f] border border-amber-200/15">
              <p className="text-xs text-amber-200/80">Anniversary Countdown</p>
              <p className="font-display text-4xl font-semibold text-amber-100 mt-1 tabular-nums">
                {info.daysUntilNextAnniversary}d
              </p>
            </div>
          </div>

          <p className="text-xs text-center text-rose-200/75">
            Next celebration: <span className="text-rose-50 font-medium">{info.nextAnniversaryFormatted}</span> (Year {info.nextAnniversaryYearCount})
          </p>

          <form onSubmit={handleSave} className="space-y-3 pt-3 border-t border-rose-200/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="rel-start" className="block text-xs text-rose-200/75 mb-1">
                  Relationship Start Date
                </label>
                <input
                  id="rel-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
                />
              </div>
              <div>
                <label htmlFor="rel-anniv" className="block text-xs text-rose-200/75 mb-1">
                  Anniversary Date
                </label>
                <input
                  id="rel-anniv"
                  type="date"
                  value={annivDate}
                  onChange={(e) => setAnnivDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold cursor-pointer"
            >
              {busy ? 'Updating...' : 'Update Dates'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
