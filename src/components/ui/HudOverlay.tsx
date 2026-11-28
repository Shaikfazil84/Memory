import {
  CalendarHeart,
  ChevronDown,
  ChevronUp,
  Images,
  Mail,
  Mic,
  Palette,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';
import { soundEngine } from '../../services/audio';
import type { WorldEngine } from '../../three/WorldEngine';
import type { RoomZone } from '../../types';

interface HudOverlayProps {
  engineRef: React.RefObject<WorldEngine | null>;
}

const ROOMS: RoomZone[] = [
  'Living Room',
  'Memory Gallery',
  'Bedroom',
  'Dance Corner',
  'Balcony',
  'Romantic Garden',
];

const AREA_LABELS: Record<RoomZone, { hud: string; jump: string }> = {
  'Living Room': { hud: 'Grand Hall · Lounge', jump: 'Hall: Lounge' },
  'Memory Gallery': { hud: 'Grand Hall · Memory Wall', jump: 'Hall: Memory Wall' },
  'Bedroom': { hud: 'Grand Hall · Bedroom Suite', jump: 'Hall: Bedroom Suite' },
  'Dance Corner': { hud: 'Grand Hall · Dance Floor', jump: 'Hall: Dance Floor' },
  'Balcony': { hud: 'Balcony Terrace', jump: 'Open: Balcony Terrace' },
  'Romantic Garden': { hud: 'Romantic Garden', jump: 'Open: Romantic Garden' },
};

export function HudOverlay({ engineRef }: HudOverlayProps) {
  const sceneStage = useAppStore((s) => s.sceneStage);
  const currentRoomZone = useAppStore((s) => s.currentRoomZone);
  const partner = useAppStore((s) => s.partner);
  const stats = useAppStore((s) => s.stats);
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const hudCollapsed = useAppStore((s) => s.hudCollapsed);
  const setHudCollapsed = useAppStore((s) => s.setHudCollapsed);
  const setActiveModal = useAppStore((s) => s.setActiveModal);

  if (sceneStage !== 'house') return null;

  const toggleMusic = async () => {
    if (!settings) return;
    const next = !settings.backgroundMusic;
    soundEngine.setMusicEnabled(next);
    try {
      const res = await api.updateSettings({ backgroundMusic: next });
      setSettings(res.settings);
    } catch {
      // ignore network glitches
    }
  };

  return (
    <>
      {/* Top Bar: Unified Grand Hall Zone + Partner Presence + Floating Relationship Statistics Bar */}
      <header className="fixed top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-[#160e14]/88 border border-rose-300/20 rounded-2xl px-3.5 py-2 flex items-center gap-2.5 shadow-lg">
          <span className="font-display text-base sm:text-lg font-semibold text-rose-50 whitespace-nowrap">
            {AREA_LABELS[currentRoomZone]?.hud ?? currentRoomZone}
          </span>
          <span aria-hidden="true" className="text-rose-300/40">·</span>
          <span className="text-xs text-rose-100/80 whitespace-nowrap">
            {partner
              ? `${partner.displayName} (${partner.online ? 'Online' : 'Offline'})`
              : 'Waiting for partner'}
          </span>
        </div>

        {stats && (
          <div
            data-testid="relationship-stats-bar"
            className="pointer-events-auto bg-[#160e14]/88 border border-rose-300/25 rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-center sm:justify-end gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-rose-100/90 tabular-nums shadow-lg max-w-full"
          >
            <span className="whitespace-nowrap">
              <span className="text-rose-200/85">Boyfriend Kisses:</span>{' '}
              <strong className="text-rose-50 font-semibold">{stats.boyfriendKisses}</strong>
            </span>
            <span aria-hidden="true" className="text-rose-300/40">·</span>
            <span className="whitespace-nowrap">
              <span className="text-rose-200/85">Girlfriend Kisses:</span>{' '}
              <strong className="text-rose-50 font-semibold">{stats.girlfriendKisses}</strong>
            </span>
            <span aria-hidden="true" className="text-rose-300/40">·</span>
            <span className="whitespace-nowrap">
              <span className="text-rose-200/85">Total Kisses:</span>{' '}
              <strong className="text-amber-200 font-semibold">{stats.totalKisses}</strong>
            </span>
            <span aria-hidden="true" className="text-rose-300/40">·</span>
            <span className="whitespace-nowrap">
              <span className="text-rose-200/85">Hugs:</span>{' '}
              <strong className="text-rose-50 font-semibold">{stats.totalHugs}</strong>
            </span>
            <span aria-hidden="true" className="text-rose-300/40">·</span>
            <span className="whitespace-nowrap">
              <span className="text-rose-200/85">Dances:</span>{' '}
              <strong className="text-rose-50 font-semibold">{stats.totalDances}</strong>
            </span>
          </div>
        )}
      </header>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[96vw] max-w-4xl flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setHudCollapsed(!hudCollapsed)}
          aria-expanded={!hudCollapsed}
          className="pointer-events-auto mb-1.5 min-h-[32px] px-3.5 py-1 rounded-full bg-[#160e14]/90 border border-rose-200/20 text-[11px] font-medium text-rose-100/85 flex items-center gap-1 cursor-pointer"
        >
          {hudCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{hudCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!hudCollapsed && (
          <nav
            aria-label="Home Navigation and Features"
            className="pointer-events-auto w-full bg-[#160e14]/92 border border-rose-200/20 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto shadow-2xl"
          >
            {/* Grand Hall Area Switcher */}
            <div className="flex items-center gap-1 shrink-0">
              <label htmlFor="room-jump" className="sr-only">
                Walk or jump to area
              </label>
              <select
                id="room-jump"
                value={currentRoomZone}
                onChange={(e) => engineRef.current?.teleportToRoom(e.target.value as RoomZone)}
                className="min-h-[40px] px-2.5 rounded-xl bg-[#24161f] border border-rose-200/20 text-xs font-medium text-rose-50 cursor-pointer"
              >
                {ROOMS.map((r) => (
                  <option key={r} value={r}>
                    {AREA_LABELS[r].jump}
                  </option>
                ))}
              </select>
            </div>

            {/* Feature Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveModal('memories')}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/25 text-xs font-medium text-rose-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Images className="w-4 h-4 text-rose-300" />
                <span>Memories (20)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('letters')}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/25 text-xs font-medium text-rose-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Mail className="w-4 h-4 text-amber-200" />
                <span>Letters</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('voice')}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/25 text-xs font-medium text-rose-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Mic className="w-4 h-4 text-rose-300" />
                <span>Voice</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('anniversary')}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/25 text-xs font-medium text-rose-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CalendarHeart className="w-4 h-4 text-rose-300" />
                <span>Anniversary</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('avatar')}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/25 text-xs font-medium text-rose-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Palette className="w-4 h-4 text-amber-200" />
                <span>Avatar</span>
              </button>

              <button
                type="button"
                aria-label={settings?.backgroundMusic ? 'Mute music' : 'Play music'}
                onClick={toggleMusic}
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white/5 hover:bg-rose-500/25 text-rose-50 flex items-center justify-center cursor-pointer"
              >
                {settings?.backgroundMusic ? (
                  <Volume2 className="w-4 h-4 text-amber-200" />
                ) : (
                  <VolumeX className="w-4 h-4 text-rose-200/60" />
                )}
              </button>

              <button
                type="button"
                aria-label="Atmosphere and Settings"
                onClick={() => setActiveModal('settings')}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/25 text-xs font-medium text-rose-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-amber-200" />
                <span>Settings</span>
              </button>
            </div>
          </nav>
        )}
      </div>
    </>
  );
}
