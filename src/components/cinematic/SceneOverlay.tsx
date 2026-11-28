import { useEffect, useState } from 'react';
import { Sparkles, DoorOpen } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';

interface SceneOverlayProps {
  onTapFlower: () => void;
  onOpenDoors: () => void;
}

export function SceneOverlay({ onTapFlower, onOpenDoors }: SceneOverlayProps) {
  const sceneStage = useAppStore((s) => s.sceneStage);
  const user = useAppStore((s) => s.user);
  const partner = useAppStore((s) => s.partner);
  const [showEntranceGreeting, setShowEntranceGreeting] = useState(false);

  useEffect(() => {
    if (sceneStage === 'house') {
      setShowEntranceGreeting(true);
      const t = setTimeout(() => setShowEntranceGreeting(false), 5500);
      return () => clearTimeout(t);
    }
  }, [sceneStage]);

  const boyfriendName =
    user?.role === 'boyfriend'
      ? user.displayName
      : partner?.role === 'boyfriend'
      ? partner.displayName
      : 'My Love';
  const girlfriendName =
    user?.role === 'girlfriend'
      ? user.displayName
      : partner?.role === 'girlfriend'
      ? partner.displayName
      : 'Sweetheart';

  if (sceneStage === 'garden') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between py-8 sm:py-10 px-4">
        <div className="text-center max-w-xl bg-[#160e14]/75 border border-rose-200/15 rounded-2xl px-6 py-3.5">
          <p className="font-display text-2xl sm:text-3xl italic text-rose-50 text-balance">
            Every love story begins with a little magic...
          </p>
          <p className="mt-1 text-xs sm:text-sm text-rose-200/85">
            Click the glowing flower in the center to walk toward our doors
          </p>
        </div>

        <button
          type="button"
          onClick={onTapFlower}
          className="pointer-events-auto min-h-[48px] px-7 py-3 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold flex items-center gap-2 shadow-xl transition-transform active:scale-95 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Tap the Blooming Rose</span>
        </button>
      </div>
    );
  }

  if (sceneStage === 'doors') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between py-10 px-4">
        <div className="text-center max-w-xl bg-[#160e14]/80 border border-amber-200/20 rounded-2xl px-7 py-4">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-amber-50 text-balance">
            Welcome to Our Little World ❤️
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenDoors}
          className="pointer-events-auto min-h-[50px] px-8 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-[#1b1008] text-sm font-bold tracking-wide flex items-center gap-2 shadow-xl transition-transform active:scale-95 cursor-pointer"
        >
          <DoorOpen className="w-4 h-4" />
          <span>OPEN LOVE DOORS</span>
        </button>
      </div>
    );
  }

  if (showEntranceGreeting) {
    return (
      <div className="pointer-events-none fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 z-20 px-4 w-full max-w-lg text-center">
        <div className="bg-[#181016]/90 border border-rose-200/20 rounded-2xl px-6 py-3.5 shadow-xl">
          <p className="font-display text-xl sm:text-3xl font-semibold text-rose-50 text-balance">
            Welcome home, {boyfriendName} &amp; {girlfriendName} ❤️
          </p>
        </div>
      </div>
    );
  }

  return null;
}
