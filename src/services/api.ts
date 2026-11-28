import { useAppStore } from '../stores/useAppStore';
import type {
  AvatarConfig,
  CoupleRole,
  CoupleRoom,
  InvitePreview,
  LoveLetter,
  MemoryItem,
  PartnerInfo,
  RelationshipStats,
  RoomSettings,
  UserProfile,
  VoiceMessage,
} from '../types';

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = useAppStore.getState().authToken;
  const headers = new Headers(init.headers || {});
  headers.set('X-Requested-With', 'ForeverHome');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  room: CoupleRoom;
  partner: PartnerInfo | null;
}

export interface RoomStateResponse {
  memories: MemoryItem[];
  stats: RelationshipStats;
  letters: LoveLetter[];
  voiceMessages: VoiceMessage[];
  settings: RoomSettings;
  partner: PartnerInfo | null;
}

export const api = {
  previewInvite(rawCode: string) {
    const trimmed = rawCode.trim();
    const match = trimmed.match(/[?&]invite=([A-Za-z0-9_-]+)/i);
    const code = match && match[1] ? match[1] : trimmed;
    return apiFetch<InvitePreview>(
      `/api/auth/invite/${encodeURIComponent(code)}`,
    );
  },

  register(body: {
    username: string;
    password: string;
    displayName: string;
    role: CoupleRole;
    mode: 'create' | 'join';
    roomName?: string;
    inviteCode?: string;
  }) {
    return apiFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  login(body: { username: string; password: string }) {
    return apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  enterDemo(role: CoupleRole = 'boyfriend') {
    return apiFetch<AuthResponse>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  async restoreSession(): Promise<AuthResponse> {
    const res = await apiFetch<AuthResponse & { authenticated?: boolean }>('/api/auth/session');
    if (res.authenticated === false || !res.token) {
      throw new Error('NO_ACTIVE_SESSION');
    }
    return res;
  },

  fetchRoomState() {
    return apiFetch<RoomStateResponse>('/api/room/state');
  },

  updateProfile(displayName: string, avatarConfig: AvatarConfig) {
    return apiFetch<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName, avatarConfig }),
    });
  },

  updateMemory(
    id: string,
    body: { title: string; caption: string; quote: string; memoryDate: string },
  ) {
    return apiFetch<{ memory: MemoryItem; memories: MemoryItem[] }>(`/api/memories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },

  uploadMemoryPhoto(id: string, file: File) {
    const fd = new FormData();
    fd.append('photo', file);
    return apiFetch<{ memory: MemoryItem; memories: MemoryItem[] }>(`/api/memories/${id}/photo`, {
      method: 'POST',
      body: fd,
    });
  },

  deleteMemoryPhoto(id: string) {
    return apiFetch<{ memory: MemoryItem; memories: MemoryItem[] }>(`/api/memories/${id}/photo`, {
      method: 'DELETE',
    });
  },

  swapMemories(idA: string, idB: string) {
    return apiFetch<{ memories: MemoryItem[] }>('/api/memories/swap', {
      method: 'POST',
      body: JSON.stringify({ idA, idB }),
    });
  },

  createLetter(title: string, content: string) {
    return apiFetch<{ letter: LoveLetter; letters: LoveLetter[] }>('/api/letters', {
      method: 'POST',
      body: JSON.stringify({ title, content }),
    });
  },

  markLetterRead(id: string) {
    return apiFetch<{ letters: LoveLetter[] }>(`/api/letters/${id}/read`, {
      method: 'PATCH',
    });
  },

  uploadVoiceMessage(blob: Blob, durationSec: number) {
    const fd = new FormData();
    fd.append('audio', blob, 'voice-note.webm');
    fd.append('durationSec', String(Math.round(durationSec)));
    return apiFetch<{ voice: VoiceMessage; voiceMessages: VoiceMessage[] }>('/api/voice', {
      method: 'POST',
      body: fd,
    });
  },

  updateSettings(patch: Partial<RoomSettings>) {
    return apiFetch<{ settings: RoomSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};
