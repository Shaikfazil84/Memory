import { z } from 'zod';

export type CoupleRole = 'boyfriend' | 'girlfriend';

export type SceneStage = 'garden' | 'doors' | 'house';

export type EnvironmentMode =
  | 'sunset'
  | 'rain'
  | 'snowfall'
  | 'starry_night'
  | 'morning_sunlight';

export type AvatarAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'wave'
  | 'hold_hands'
  | 'hug'
  | 'kiss'
  | 'dance';

export type InteractionType =
  | 'hold_hands'
  | 'hug'
  | 'kiss'
  | 'dance'
  | 'wave';

export type RoomZone =
  | 'Living Room'
  | 'Memory Gallery'
  | 'Bedroom'
  | 'Balcony'
  | 'Romantic Garden'
  | 'Dance Corner';

export interface AvatarConfig {
  skinTone: string;
  hairStyle: 'short' | 'wavy' | 'long' | 'bun' | 'fade';
  hairColor: string;
  outfitStyle: 'casual' | 'evening' | 'cozy';
  outfitPrimary: string;
  outfitSecondary: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  role: CoupleRole;
  avatarConfig: AvatarConfig;
  createdAt: string;
}

export interface CoupleRoom {
  id: string;
  roomName: string;
  inviteCode: string;
  inviteUsed?: boolean;
  createdAt: string;
}

export interface InvitePreview {
  status: 'available' | 'used';
  roomName?: string;
  boyfriendName?: string;
  availableRoles: CoupleRole[];
}

export interface PartnerInfo {
  id: string;
  displayName: string;
  role: CoupleRole;
  avatarConfig: AvatarConfig;
  online: boolean;
}

export interface RelationshipStats {
  roomId: string;
  boyfriendKisses: number;
  girlfriendKisses: number;
  totalKisses: number;
  totalHugs: number;
  totalDances: number;
  totalTimeSeconds: number;
  updatedAt: string;
}

export interface MemoryItem {
  id: string;
  roomId: string;
  slotIndex: number; // 1..20
  imagePath: string | null;
  title: string;
  caption: string;
  quote: string;
  memoryDate: string;
  displayOrder: number;
}

export interface LoveLetter {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole: CoupleRole;
  receiverId: string | null;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface VoiceMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole: CoupleRole;
  storagePath: string;
  durationSec: number;
  createdAt: string;
}

export interface RoomSettings {
  roomId: string;
  anniversaryDate: string;
  relationshipStartDate: string;
  backgroundMusic: boolean;
  environmentMode: EnvironmentMode;
  giftDiscovered: boolean;
  giftMessage: string;
}

export interface PlayerTransform {
  userId: string;
  role: CoupleRole;
  displayName: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AvatarAnimationState;
  sittingTarget?: string | null;
  updatedAt: number;
}

export interface PendingInteractionRequest {
  eventId: string;
  interactionType: InteractionType;
  initiatorId: string;
  initiatorName: string;
  initiatorRole: CoupleRole;
  createdAt: number;
}

export interface CompletedInteractionEvent {
  eventId: string;
  interactionType: InteractionType;
  initiatorId: string;
  initiatorName: string;
  initiatorRole: CoupleRole;
  receiverId: string;
  stats: RelationshipStats;
  bannerText: string;
}

export const registerSchema = z
  .object({
    username: z.string().trim().min(2, 'Username must be at least 2 characters').max(40),
    password: z.string().min(4, 'Password must be at least 4 characters').max(100),
    displayName: z.string().trim().min(1, 'Please enter your name').max(40),
    role: z.enum(['boyfriend', 'girlfriend']),
    mode: z.enum(['create', 'join']),
    roomName: z.string().trim().min(2).max(60).optional(),
    inviteCode: z.string().trim().max(256).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'create' && data.role !== 'boyfriend') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['role'],
        message: 'Only the Boyfriend can create a new private home.',
      });
    }
    if (data.mode === 'join' && data.role !== 'girlfriend') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['role'],
        message: 'Private invitation links are exclusively for the Girlfriend to join.',
      });
    }
    if (data.mode === 'join') {
      const raw = (data.inviteCode || '').trim();
      let extracted = raw;
      const match = raw.match(/[?&]invite=([A-Za-z0-9_-]+)/i);
      if (match) extracted = match[1];
      if (!extracted || extracted.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['inviteCode'],
          message: 'Please provide a valid invitation link or code.',
        });
      }
    }
  });

export const loginSchema = z.object({
  username: z.string().trim().min(2),
  password: z.string().min(4),
});

export const memoryUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(80),
  caption: z.string().trim().max(500).default(''),
  quote: z.string().trim().max(260).default(''),
  memoryDate: z.string().trim().max(40).default(''),
  displayOrder: z.number().int().min(1).max(20).optional(),
});

export const letterCreateSchema = z.object({
  title: z.string().trim().min(1, 'Letter title is required').max(100),
  content: z.string().trim().min(1, 'Write something from the heart').max(4000),
});
