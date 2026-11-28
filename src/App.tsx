import { useEffect, useRef, useState } from 'react';
import { useAppStore } from './stores/useAppStore';
import { api } from './services/api';
import { socketClient } from './multiplayer/socketClient';
import { WorldEngine } from './three/WorldEngine';
import { AuthScreen } from './components/auth/AuthScreen';
import { WaitingInviteScreen } from './components/auth/WaitingInviteScreen';
import { SceneOverlay } from './components/cinematic/SceneOverlay';
import { MobileControls } from './components/controls/MobileControls';
import { InteractionMenu } from './components/interactions/InteractionMenu';
import { MemoryModal } from './components/memories/MemoryModal';
import { LoveLettersModal } from './components/features/LoveLettersModal';
import { VoiceMessagesModal } from './components/features/VoiceMessagesModal';
import { AnniversaryModal } from './components/features/AnniversaryModal';
import { CustomizeAvatarModal } from './components/features/CustomizeAvatarModal';
import { SettingsModal } from './components/features/SettingsModal';
import { SurpriseGiftModal } from './components/features/SurpriseGiftModal';
import { HudOverlay } from './components/ui/HudOverlay';

export default function App() {
  const user = useAppStore((s) => s.user);
  const partner = useAppStore((s) => s.partner);
  const sceneStage = useAppStore((s) => s.sceneStage);
  const currentRoomZone = useAppStore((s) => s.currentRoomZone);
  const isPartnerNearby = useAppStore((s) => s.isPartnerNearby);
  const setAuthSession = useAppStore((s) => s.setAuthSession);
  const setRoomData = useAppStore((s) => s.setRoomData);
  const setSceneStage = useAppStore((s) => s.setSceneStage);

  const [booting, setBooting] = useState(true);
  const [inviteParam, setInviteParam] = useState<string | undefined>(undefined);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);

  // Restore session from HttpOnly cookie OR handle ?autostart=1 / ?invite=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('invite') || undefined;
    const autostart = params.get('autostart') === '1';
    const roleParam = params.get('role') === 'girlfriend' ? 'girlfriend' : 'boyfriend';
    if (invite) setInviteParam(invite);

    let cancelled = false;
    (async () => {
      try {
        const res = await api.restoreSession();
        if (cancelled) return;
        setAuthSession(res);
        const roomData = await api.fetchRoomState();
        if (cancelled) return;
        setRoomData(roomData);
        socketClient.connect(res.token);
        if (autostart && roomData.partner) {
          setSceneStage('house');
        }
      } catch {
        if (autostart && !invite) {
          try {
            const res = await api.enterDemo(roleParam);
            if (cancelled) return;
            setAuthSession(res);
            const roomData = await api.fetchRoomState();
            if (cancelled) return;
            setRoomData(roomData);
            socketClient.connect(res.token);
            setSceneStage('house');
          } catch {
            // Fall back to AuthScreen
          }
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [setAuthSession, setRoomData, setSceneStage]);

  // Clear consumed ?invite= query parameter once authenticated
  useEffect(() => {
    if (!user) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('invite')) {
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      setInviteParam(undefined);
    }
  }, [user]);

  const hasPartner = Boolean(partner);

  // Mount Three.js WebGLRenderer once both members are present
  useEffect(() => {
    if (booting || !user || !hasPartner || !canvasMountRef.current) return;
    const engine = new WorldEngine(canvasMountRef.current);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [user?.id, hasPartner, booting]);

  // Expose state on body for testability
  useEffect(() => {
    document.body.dataset.stage = !user ? 'auth' : !hasPartner ? 'waiting' : sceneStage;
    document.body.dataset.room = currentRoomZone;
    document.body.dataset.partnerNearby = isPartnerNearby ? 'true' : 'false';
  }, [user, hasPartner, sceneStage, currentRoomZone, isPartnerNearby]);

  if (booting) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#120b10] text-rose-100">
        <p className="font-display text-2xl italic">Preparing Our Forever Home...</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e0a0d]">
      {!user ? (
        <AuthScreen initialInviteCode={inviteParam} />
      ) : !hasPartner ? (
        <WaitingInviteScreen />
      ) : (
        <>
          <div
            ref={canvasMountRef}
            data-testid="three-canvas-container"
            className="fixed inset-0 w-full h-full"
          />

          <SceneOverlay
            onTapFlower={() => engineRef.current?.triggerBloomGardenFlower()}
            onOpenDoors={() => engineRef.current?.triggerOpenLoveDoors()}
          />

          <HudOverlay engineRef={engineRef} />
          <MobileControls engineRef={engineRef} />
          <InteractionMenu />

          <MemoryModal />
          <LoveLettersModal />
          <VoiceMessagesModal />
          <AnniversaryModal />
          <CustomizeAvatarModal />
          <SettingsModal />
          <SurpriseGiftModal />
        </>
      )}
    </div>
  );
}
