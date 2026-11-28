import { useAppStore } from '../stores/useAppStore';
import type {
  AvatarAnimationState,
  CompletedInteractionEvent,
  InteractionType,
  LoveLetter,
  MemoryItem,
  PartnerInfo,
  PendingInteractionRequest,
  PlayerTransform,
  RelationshipStats,
  RoomSettings,
  VoiceMessage,
} from '../types';
import { soundEngine } from '../services/audio';

class MultiplayerSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private intentionalClose = false;
  private lastSendAt = 0;
  private lastAnim: AvatarAnimationState = 'idle';

  public connect(token: string): void {
    this.intentionalClose = false;
    this.cleanupSocket();

    const store = useAppStore.getState();
    store.setWsStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      useAppStore.getState().setWsStatus('connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as { type: string; payload?: unknown };
        this.handleMessage(msg.type, msg.payload);
      } catch {
        // ignore invalid frames
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      if (!this.intentionalClose && useAppStore.getState().authToken) {
        useAppStore.getState().setWsStatus('reconnecting');
        const delay = Math.min(8000, 1000 * Math.pow(1.5, this.reconnectAttempt));
        this.reconnectAttempt += 1;
        this.reconnectTimer = setTimeout(() => {
          const freshToken = useAppStore.getState().authToken;
          if (freshToken) this.connect(freshToken);
        }, delay);
      } else {
        useAppStore.getState().setWsStatus('disconnected');
      }
    };
  }

  private handleMessage(type: string, payload: unknown): void {
    const store = useAppStore.getState();

    switch (type) {
      case 'session:init': {
        const data = payload as {
          partner: PartnerInfo | null;
          partnerTransform: PlayerTransform | null;
          stats: RelationshipStats;
        };
        if (data.partner) store.setPartner(data.partner);
        if (data.partnerTransform) store.setPartnerTransform(data.partnerTransform);
        if (data.stats) store.setStats(data.stats);
        break;
      }
      case 'presence:update': {
        const data = payload as {
          userId: string;
          displayName: string;
          role: 'boyfriend' | 'girlfriend';
          avatarConfig?: PartnerInfo['avatarConfig'];
          online: boolean;
          transform?: PlayerTransform | null;
        };
        const currentPartner = store.partner;
        if (!currentPartner && data.avatarConfig) {
          store.setPartner({
            id: data.userId,
            displayName: data.displayName,
            role: data.role,
            avatarConfig: data.avatarConfig,
            online: data.online,
          });
        } else {
          store.setPartnerOnline(data.online, data.transform);
        }
        break;
      }
      case 'partner:joined': {
        const data = payload as { partner: PartnerInfo; inviteUsed?: boolean };
        if (data.partner) {
          store.setPartner(data.partner);
          if (store.room) {
            store.setRoom({ ...store.room, inviteCode: '', inviteUsed: true });
          }
          store.showCelebrationBanner(`${data.partner.displayName} joined your Forever Home! ❤️`);
          soundEngine.playRomanceSparkle();
        }
        break;
      }
      case 'partner:updated': {
        const p = payload as Omit<PartnerInfo, 'online'>;
        store.setPartner({ ...p, online: store.partner?.online ?? true });
        break;
      }
      case 'player:moved': {
        const t = payload as PlayerTransform;
        store.setPartnerTransform(t);
        break;
      }
      case 'stats:update': {
        store.setStats(payload as RelationshipStats);
        break;
      }
      case 'memories:update': {
        store.setMemories(payload as MemoryItem[]);
        break;
      }
      case 'letters:update': {
        store.setLetters(payload as LoveLetter[]);
        break;
      }
      case 'voice:update': {
        store.setVoiceMessages(payload as VoiceMessage[]);
        break;
      }
      case 'settings:update': {
        store.setSettings(payload as RoomSettings);
        break;
      }
      case 'interaction:incoming': {
        store.setPendingInteraction(payload as PendingInteractionRequest);
        soundEngine.playChime();
        break;
      }
      case 'interaction:completed': {
        const evt = payload as CompletedInteractionEvent;
        store.setStats(evt.stats);
        store.setPendingInteraction(null);
        store.setLastCompletedInteraction(evt);
        store.showCelebrationBanner(evt.bannerText);
        soundEngine.playRomanceSparkle();
        break;
      }
      case 'interaction:declined': {
        const data = payload as { declinedBy: string };
        store.setPendingInteraction(null);
        store.showErrorToast(`${data.declinedBy} is taking a quiet moment right now.`);
        break;
      }
      case 'interaction:error': {
        const data = payload as { message: string };
        store.showErrorToast(data.message);
        break;
      }
    }
  }

  public sendMove(transform: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    anim: AvatarAnimationState;
    sittingTarget?: string | null;
  }): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    const animChanged = transform.anim !== this.lastAnim;
    // Throttle continuous movement updates (~16Hz) while sending animation transitions immediately
    if (!animChanged && now - this.lastSendAt < 60) return;
    this.lastSendAt = now;
    this.lastAnim = transform.anim;
    this.ws.send(JSON.stringify({ type: 'player:move', payload: transform }));
  }

  public requestInteraction(interactionType: InteractionType): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      useAppStore.getState().showErrorToast('Connecting to your home...');
      return;
    }
    const eventId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    this.ws.send(
      JSON.stringify({
        type: 'interaction:request',
        payload: { interactionType, eventId },
      }),
    );
  }

  public respondInteraction(eventId: string, accepted: boolean): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'interaction:respond',
        payload: { eventId, accepted },
      }),
    );
    useAppStore.getState().setPendingInteraction(null);
  }

  private cleanupSocket(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.cleanupSocket();
    useAppStore.getState().setWsStatus('disconnected');
  }
}

export const socketClient = new MultiplayerSocketClient();
