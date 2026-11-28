import { Heart, Sparkles, Check, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { socketClient } from '../../multiplayer/socketClient';
import type { InteractionType } from '../../types';

const ACTIONS: Array<{ type: InteractionType; label: string; emoji: string }> = [
  { type: 'kiss', label: 'Kiss', emoji: '😘' },
  { type: 'hug', label: 'Hug', emoji: '🤗' },
  { type: 'dance', label: 'Dance', emoji: '💃' },
];

export function InteractionMenu() {
  const sceneStage = useAppStore((s) => s.sceneStage);
  const isPartnerNearby = useAppStore((s) => s.isPartnerNearby);
  const bothOnBalcony = useAppStore((s) => s.bothOnBalcony);
  const partner = useAppStore((s) => s.partner);
  const pendingInteraction = useAppStore((s) => s.pendingInteraction);
  const celebrationBanner = useAppStore((s) => s.celebrationBanner);
  const errorToast = useAppStore((s) => s.errorToast);

  if (sceneStage !== 'house') return null;

  return (
    <>
      {/* Special Balcony Together Message */}
      {bothOnBalcony && (
        <div className="pointer-events-none fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 z-20 px-4">
          <div className="bg-[#181016]/88 border border-amber-200/30 rounded-2xl px-6 py-2.5 text-center shadow-lg">
            <p className="font-display text-xl sm:text-2xl italic text-amber-100">
              Anywhere with you feels like home. ❤️
            </p>
          </div>
        </div>
      )}

      {/* Kiss / Hug / Dance Celebration Banner */}
      {celebrationBanner && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 z-30 px-4"
        >
          <div className="bg-rose-950/95 border border-rose-300/40 rounded-2xl px-6 py-3 flex items-center gap-2 shadow-2xl">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="font-display text-xl sm:text-2xl font-semibold text-rose-50">
              {celebrationBanner}
            </span>
          </div>
        </div>
      )}

      {/* Subtle Error Toast */}
      {errorToast && (
        <div
          role="alert"
          className="fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 z-30 px-4"
        >
          <div className="bg-[#23141a]/95 border border-rose-400/35 rounded-xl px-4 py-2 text-xs text-rose-100 shadow-lg">
            {errorToast}
          </div>
        </div>
      )}

      {/* Incoming Couple Interaction Request (Requires partner acceptance!) */}
      {pendingInteraction && (
        <div
          role="dialog"
          aria-label="Couple interaction invitation"
          className="fixed top-24 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-md bg-[#1c1218]/95 border border-rose-300/30 rounded-2xl p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-rose-200/75">Moment Together</p>
              <p className="text-sm font-semibold text-rose-50 mt-0.5">
                {pendingInteraction.initiatorName} wants to{' '}
                {pendingInteraction.interactionType.replace('_', ' ')} with you
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Accept interaction"
                onClick={() => socketClient.respondInteraction(pendingInteraction.eventId, true)}
                className="min-h-[44px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Accept</span>
              </button>
              <button
                type="button"
                aria-label="Decline interaction"
                onClick={() => socketClient.respondInteraction(pendingInteraction.eventId, false)}
                className="min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-rose-100 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Decline</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proximity Couple Interaction Bar: Kiss, Hug, Dance when Boyfriend & Girlfriend come close */}
      {isPartnerNearby && partner && !pendingInteraction && (
        <div
          data-testid="couple-proximity-actions"
          className="fixed bottom-28 left-1/2 -translate-x-1/2 z-20 max-w-[94vw]"
        >
          <div className="bg-[#181016]/92 border border-rose-200/30 rounded-2xl px-3 py-2 flex items-center gap-2 overflow-x-auto shadow-2xl backdrop-blur-md">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-rose-200/85 px-1.5 whitespace-nowrap">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              With {partner.displayName}
            </span>
            {ACTIONS.map((a) => (
              <button
                key={a.type}
                type="button"
                onClick={() => socketClient.requestInteraction(a.type)}
                className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/25 text-xs font-semibold text-rose-50 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span aria-hidden="true">{a.emoji}</span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
