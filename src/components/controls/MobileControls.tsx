import { useRef, useState } from 'react';
import { Hand } from 'lucide-react';
import type { WorldEngine } from '../../three/WorldEngine';
import { useAppStore } from '../../stores/useAppStore';

interface MobileControlsProps {
  engineRef: React.RefObject<WorldEngine | null>;
}

export function MobileControls({ engineRef }: MobileControlsProps) {
  const sceneStage = useAppStore((s) => s.sceneStage);
  const nearbyMemorySlot = useAppStore((s) => s.nearbyMemorySlot);
  const nearbySeat = useAppStore((s) => s.nearbySeat);
  const nearbyGift = useAppStore((s) => s.nearbyGift);
  const isSitting = useAppStore((s) => s.isSitting);
  const activeModal = useAppStore((s) => s.activeModal);
  const selectedMemoryId = useAppStore((s) => s.selectedMemoryId);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);

  if (sceneStage !== 'house' || activeModal || selectedMemoryId) return null;

  const interactLabel = isSitting
    ? 'Stand Up'
    : nearbyMemorySlot !== null
    ? `Explore Memory #${nearbyMemorySlot}`
    : nearbyGift
    ? 'Open Surprise Gift'
    : nearbySeat
    ? nearbySeat.label
    : null;

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    if (!joyOrigin.current) return;
    const maxR = 40;
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? (Math.cos(angle) * clamped) / maxR : 0;
    const ny = dist > 0 ? (Math.sin(angle) * clamped) / maxR : 0;
    setKnob({ x: nx * maxR, y: ny * maxR });
    if (engineRef.current) {
      engineRef.current.mobileInput.joyX = nx;
      engineRef.current.mobileInput.joyY = ny;
    }
  };

  const handleJoyEnd = () => {
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0 });
    if (engineRef.current) {
      engineRef.current.mobileInput.joyX = 0;
      engineRef.current.mobileInput.joyY = 0;
    }
  };

  return (
    <>
      {/* Right-side invisible camera look touch area on mobile */}
      <div
        aria-hidden="true"
        className="fixed right-0 top-16 bottom-28 w-1/2 z-10 md:hidden touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          lookLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!lookLast.current) return;
          const dx = e.clientX - lookLast.current.x;
          const dy = e.clientY - lookLast.current.y;
          lookLast.current = { x: e.clientX, y: e.clientY };
          engineRef.current?.adjustCameraLook(dx, dy);
        }}
        onPointerUp={() => {
          lookLast.current = null;
        }}
      />

      {/* Left-side virtual joystick */}
      <div className="fixed bottom-24 left-4 sm:left-6 z-20 select-none">
        <div
          role="application"
          aria-label="Movement Joystick"
          onPointerDown={handleJoyStart}
          onPointerMove={(e) => {
            if (joyOrigin.current) updateJoy(e.clientX, e.clientY);
          }}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          className="relative w-24 h-24 rounded-full bg-[#1a1116]/75 border border-rose-200/25 flex items-center justify-center touch-none cursor-grab"
        >
          <div
            className="w-11 h-11 rounded-full bg-rose-400/85 border border-rose-100/70 shadow-lg"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      </div>

      {/* Right-side contextual interact button */}
      {interactLabel && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-20 flex flex-col items-end gap-2.5">
          <button
            type="button"
            onClick={() => engineRef.current?.triggerContextualInteract()}
            className="min-h-[44px] px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-[#1b1008] text-xs font-bold flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Hand className="w-4 h-4" />
            <span>{interactLabel}</span>
          </button>
        </div>
      )}
    </>
  );
}
