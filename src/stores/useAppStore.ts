import { create } from 'zustand';
import type {
  CompletedInteractionEvent,
  CoupleRoom,
  LoveLetter,
  MemoryItem,
  PartnerInfo,
  PendingInteractionRequest,
  PlayerTransform,
  RelationshipStats,
  RoomSettings,
  RoomZone,
  SceneStage,
  UserProfile,
  VoiceMessage,
} from '../types';
import type { SeatAnchor } from '../utils/houseLogic';

export type ActiveModalType =
  | 'memories'
  | 'letters'
  | 'voice'
  | 'anniversary'
  | 'avatar'
  | 'settings'
  | 'gift'
  | null;

interface AppState {
  authToken: string | null;
  user: UserProfile | null;
  room: CoupleRoom | null;
  partner: PartnerInfo | null;
  stats: RelationshipStats | null;
  memories: MemoryItem[];
  letters: LoveLetter[];
  voiceMessages: VoiceMessage[];
  settings: RoomSettings | null;

  sceneStage: SceneStage;
  currentRoomZone: RoomZone;
  partnerTransform: PlayerTransform | null;
  wsStatus: 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

  isPartnerNearby: boolean;
  bothOnBalcony: boolean;
  nearbyMemorySlot: number | null;
  nearbySeat: SeatAnchor | null;
  nearbyGift: boolean;
  isSitting: boolean;

  pendingInteraction: PendingInteractionRequest | null;
  lastCompletedInteraction: CompletedInteractionEvent | null;
  celebrationBanner: string | null;
  errorToast: string | null;

  selectedMemoryId: string | null;
  activeModal: ActiveModalType;
  lowGraphicsMode: boolean;
  hudCollapsed: boolean;

  // Actions
  setAuthSession: (payload: {
    token: string;
    user: UserProfile;
    room: CoupleRoom;
    partner: PartnerInfo | null;
  }) => void;
  clearSession: () => void;
  setRoomData: (payload: {
    memories: MemoryItem[];
    stats: RelationshipStats;
    letters: LoveLetter[];
    voiceMessages: VoiceMessage[];
    settings: RoomSettings;
    partner: PartnerInfo | null;
  }) => void;
  setUser: (user: UserProfile) => void;
  setRoom: (room: CoupleRoom) => void;
  setPartner: (partner: PartnerInfo | null) => void;
  setPartnerOnline: (online: boolean, transform?: PlayerTransform | null) => void;
  setPartnerTransform: (transform: PlayerTransform | null) => void;
  setStats: (stats: RelationshipStats) => void;
  setMemories: (memories: MemoryItem[]) => void;
  setLetters: (letters: LoveLetter[]) => void;
  setVoiceMessages: (voiceMessages: VoiceMessage[]) => void;
  setSettings: (settings: RoomSettings) => void;

  setSceneStage: (stage: SceneStage) => void;
  setCurrentRoomZone: (zone: RoomZone) => void;
  setWsStatus: (status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting') => void;
  setProximityState: (patch: {
    isPartnerNearby?: boolean;
    bothOnBalcony?: boolean;
    nearbyMemorySlot?: number | null;
    nearbySeat?: SeatAnchor | null;
    nearbyGift?: boolean;
    isSitting?: boolean;
  }) => void;

  setPendingInteraction: (req: PendingInteractionRequest | null) => void;
  setLastCompletedInteraction: (evt: CompletedInteractionEvent | null) => void;
  showCelebrationBanner: (text: string) => void;
  showErrorToast: (text: string) => void;

  openMemoryPopup: (memoryId: string) => void;
  closeMemoryPopup: () => void;
  setActiveModal: (modal: ActiveModalType) => void;
  setLowGraphicsMode: (low: boolean) => void;
  setHudCollapsed: (collapsed: boolean) => void;
}

let bannerTimeout: ReturnType<typeof setTimeout> | null = null;
let errorTimeout: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set) => ({
  authToken: null,
  user: null,
  room: null,
  partner: null,
  stats: null,
  memories: [],
  letters: [],
  voiceMessages: [],
  settings: null,

  sceneStage: 'garden',
  currentRoomZone: 'Living Room',
  partnerTransform: null,
  wsStatus: 'disconnected',

  isPartnerNearby: false,
  bothOnBalcony: false,
  nearbyMemorySlot: null,
  nearbySeat: null,
  nearbyGift: false,
  isSitting: false,

  pendingInteraction: null,
  lastCompletedInteraction: null,
  celebrationBanner: null,
  errorToast: null,

  selectedMemoryId: null,
  activeModal: null,
  lowGraphicsMode: false,
  hudCollapsed: false,

  setAuthSession: ({ token, user, room, partner }) =>
    set({ authToken: token, user, room, partner }),

  clearSession: () =>
    set({
      authToken: null,
      user: null,
      room: null,
      partner: null,
      stats: null,
      memories: [],
      letters: [],
      voiceMessages: [],
      settings: null,
      partnerTransform: null,
      pendingInteraction: null,
      selectedMemoryId: null,
      activeModal: null,
      sceneStage: 'garden',
    }),

  setRoomData: ({ memories, stats, letters, voiceMessages, settings, partner }) =>
    set({ memories, stats, letters, voiceMessages, settings, partner }),

  setUser: (user) => set({ user }),
  setRoom: (room) => set({ room }),
  setPartner: (partner) => set({ partner }),
  setPartnerOnline: (online, transform) =>
    set((s) => ({
      partner: s.partner ? { ...s.partner, online } : s.partner,
      partnerTransform: transform !== undefined ? transform : s.partnerTransform,
    })),
  setPartnerTransform: (partnerTransform) => set({ partnerTransform }),
  setStats: (stats) => set({ stats }),
  setMemories: (memories) => set({ memories }),
  setLetters: (letters) => set({ letters }),
  setVoiceMessages: (voiceMessages) => set({ voiceMessages }),
  setSettings: (settings) => set({ settings }),

  setSceneStage: (sceneStage) => set({ sceneStage }),
  setCurrentRoomZone: (currentRoomZone) => set({ currentRoomZone }),
  setWsStatus: (wsStatus) => set({ wsStatus }),
  setProximityState: (patch) => set((s) => ({ ...s, ...patch })),

  setPendingInteraction: (pendingInteraction) => set({ pendingInteraction }),
  setLastCompletedInteraction: (lastCompletedInteraction) => set({ lastCompletedInteraction }),

  showCelebrationBanner: (text) => {
    if (bannerTimeout) clearTimeout(bannerTimeout);
    set({ celebrationBanner: text });
    bannerTimeout = setTimeout(() => {
      set({ celebrationBanner: null });
    }, 4200);
  },

  showErrorToast: (text) => {
    if (errorTimeout) clearTimeout(errorTimeout);
    set({ errorToast: text });
    errorTimeout = setTimeout(() => {
      set({ errorToast: null });
    }, 4000);
  },

  openMemoryPopup: (selectedMemoryId) => set({ selectedMemoryId }),
  closeMemoryPopup: () => set({ selectedMemoryId: null }),
  setActiveModal: (activeModal) => set({ activeModal }),
  setLowGraphicsMode: (lowGraphicsMode) => set({ lowGraphicsMode }),
  setHudCollapsed: (hudCollapsed) => set({ hudCollapsed }),
}));
