import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type Router } from 'express';
import multer from 'multer';
import {
  letterCreateSchema,
  loginSchema,
  memoryUpdateSchema,
  registerSchema,
  type AvatarConfig,
  type EnvironmentMode,
} from '../src/types';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  type AuthedRequest,
} from './auth';
import type { CoupleStore } from './db';
import type { RealtimeHub } from './ws';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_ROOT)) {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
]);

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

function sanitizeRoomMediaPath(roomId: string, subDir: 'photos' | 'voice', fileName: string): string {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '');
  const roomBase = path.resolve(UPLOAD_ROOT, safeRoom, subDir);
  if (!fs.existsSync(roomBase)) {
    fs.mkdirSync(roomBase, { recursive: true });
  }
  const target = path.resolve(roomBase, safeName);
  if (!target.startsWith(roomBase + path.sep)) {
    throw new Error('INVALID_MEDIA_PATH');
  }
  return target;
}

export function createApiRouter(store: CoupleStore, hub: RealtimeHub): Router {
  const router = express.Router();

  // Public invite preview (only exposes room name and Boyfriend name if unclaimed; never leaks private couple data)
  router.get('/auth/invite/:code', (req, res) => {
    const preview = store.getInvitePreview(req.params.code || '');
    if (!preview) {
      res.status(404).json({ error: 'This private invitation link was not found.' });
      return;
    }
    if (preview.status === 'used') {
      res.status(410).json({
        error: 'This invitation link has already been used. Only two members are allowed per home.',
        status: 'used',
      });
      return;
    }
    res.json(preview);
  });

  // Register & create (Boyfriend) or join via single-use invite (Girlfriend)
  router.post('/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
      return;
    }

    const data = parsed.data;
    try {
      const result =
        data.mode === 'create'
          ? store.createCoupleRoomAndUser({
              username: data.username,
              password: data.password,
              displayName: data.displayName,
              role: 'boyfriend',
              roomName: data.roomName || 'Our Forever Home',
            })
          : store.joinCoupleRoomAndCreateUser({
              username: data.username,
              password: data.password,
              displayName: data.displayName,
              role: 'girlfriend',
              inviteCode: data.inviteCode || '',
            });

      const token = signSessionToken({
        userId: result.user.id,
        roomId: result.room.id,
        role: result.user.role,
      });
      setSessionCookie(req, res, token);

      if (data.mode === 'join') {
        hub.notifyPartnerJoined(result.room.id, result.user);
      }

      const onlineIds = hub.getOnlineUserIds(result.room.id);
      const partner = store.getPartner(result.room.id, result.user.id, onlineIds);
      res.status(201).json({
        token,
        user: result.user,
        room: result.room,
        partner,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      if (msg === 'USERNAME_EXISTS') {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      if (msg === 'CREATOR_MUST_BE_BOYFRIEND') {
        res.status(400).json({ error: 'Only the Boyfriend can create a new private home.' });
        return;
      }
      if (msg === 'JOINER_MUST_BE_GIRLFRIEND') {
        res.status(400).json({ error: 'Private invitation links are exclusively for the Girlfriend to join.' });
        return;
      }
      if (msg === 'INVALID_INVITE') {
        res.status(404).json({ error: 'Invitation link or code is invalid.' });
        return;
      }
      if (msg === 'INVITE_ALREADY_USED') {
        res.status(410).json({ error: 'This invitation link has already been used and cannot be reused.' });
        return;
      }
      if (msg === 'ROOM_FULL') {
        res.status(403).json({ error: 'This private couple home already has both members.' });
        return;
      }
      if (msg === 'ROLE_TAKEN') {
        res.status(409).json({ error: 'The Girlfriend seat in this private home is already taken.' });
        return;
      }
      res.status(500).json({ error: 'Could not complete registration.' });
    }
  });

  // Login to existing private couple account
  router.post('/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid username and password.' });
      return;
    }
    const authed = store.authenticateUser(parsed.data.username, parsed.data.password);
    if (!authed) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = signSessionToken({
      userId: authed.user.id,
      roomId: authed.room.id,
      role: authed.user.role,
    });
    setSessionCookie(req, res, token);
    const onlineIds = hub.getOnlineUserIds(authed.room.id);
    const partner = store.getPartner(authed.room.id, authed.user.id, onlineIds);

    res.json({
      token,
      user: authed.user,
      room: authed.room,
      partner,
    });
  });

  // Explicit Demo Sanctuary entry (for ?autostart=1 or "Explore Demo Sanctuary" button)
  router.post('/auth/demo', (req, res) => {
    const requestedRole = req.body?.role === 'girlfriend' ? 'girlfriend' : 'boyfriend';
    const authed = store.getOrCreateDemoCouple(requestedRole);
    const token = signSessionToken({
      userId: authed.user.id,
      roomId: authed.room.id,
      role: authed.user.role,
    });
    setSessionCookie(req, res, token);
    const onlineIds = hub.getOnlineUserIds(authed.room.id);
    const partner = store.getPartner(authed.room.id, authed.user.id, onlineIds);
    res.json({
      token,
      user: authed.user,
      room: authed.room,
      partner,
    });
  });

  router.post('/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Silent boot session probe (returns 200 authenticated:false when no cookie is present)
  router.get('/auth/session', (req, res) => {
    const token =
      req.headers.cookie
        ?.split(';')
        .map((c) => c.trim())
        .find((c) => c.startsWith('fh_session='))
        ?.slice('fh_session='.length) ?? null;
    if (!token) {
      res.json({ authenticated: false });
      return;
    }
    res.redirect(307, '/api/auth/me');
  });

  // Current authenticated session restore
  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const data = store.getUserAndRoom(session.userId, session.roomId);
    if (!data) {
      res.status(401).json({ error: 'Session no longer valid' });
      return;
    }
    const token = signSessionToken({
      userId: data.user.id,
      roomId: data.room.id,
      role: data.user.role,
    });
    const onlineIds = hub.getOnlineUserIds(data.room.id);
    const partner = store.getPartner(data.room.id, data.user.id, onlineIds);

    res.json({
      token,
      user: data.user,
      room: data.room,
      partner,
    });
  });

  // Update avatar & display name
  router.put('/profile', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const displayName = String(req.body?.displayName ?? '').trim();
    const avatarConfig = req.body?.avatarConfig as AvatarConfig | undefined;
    if (!displayName || displayName.length > 40 || !avatarConfig) {
      res.status(400).json({ error: 'Display name and avatar config are required.' });
      return;
    }
    const updated = store.updateProfile(session.userId, displayName, avatarConfig);
    hub.broadcastToRoom(
      session.roomId,
      {
        type: 'partner:updated',
        payload: {
          id: updated.id,
          displayName: updated.displayName,
          role: updated.role,
          avatarConfig: updated.avatarConfig,
        },
      },
      session.userId,
    );
    res.json({ user: updated });
  });

  // Get full private room state
  router.get('/room/state', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const memories = store.getMemories(session.roomId);
    const stats = store.getStats(session.roomId);
    const letters = store.getLoveLetters(session.roomId);
    const voiceMessages = store.getVoiceMessages(session.roomId);
    const settings = store.getSettings(session.roomId);
    const onlineIds = hub.getOnlineUserIds(session.roomId);
    const partner = store.getPartner(session.roomId, session.userId, onlineIds);
    res.json({
      memories,
      stats,
      letters,
      voiceMessages,
      settings,
      partner,
    });
  });

  // Memories (all 20 slots)
  router.get('/memories', requireAuth, (req: AuthedRequest, res) => {
    res.json({ memories: store.getMemories(req.session!.roomId) });
  });

  router.put('/memories/:id', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const parsed = memoryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid memory data' });
      return;
    }
    const updated = store.updateMemory(session.roomId, req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Memory slot not found' });
      return;
    }
    const memories = store.getMemories(session.roomId);
    hub.broadcastToRoom(session.roomId, { type: 'memories:update', payload: memories });
    res.json({ memory: updated, memories });
  });

  router.post('/memories/swap', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const idA = String(req.body?.idA ?? '');
    const idB = String(req.body?.idB ?? '');
    if (!idA || !idB) {
      res.status(400).json({ error: 'Both memory IDs are required.' });
      return;
    }
    try {
      const memories = store.swapMemoryOrder(session.roomId, idA, idB);
      hub.broadcastToRoom(session.roomId, { type: 'memories:update', payload: memories });
      res.json({ memories });
    } catch {
      res.status(404).json({ error: 'Memory slot not found.' });
    }
  });

  router.post(
    '/memories/:id/photo',
    requireAuth,
    uploadMemory.single('photo'),
    (req: AuthedRequest, res) => {
      const session = req.session!;
      const file = req.file;
      if (!file || !IMAGE_MIME_TYPES.has(file.mimetype)) {
        res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
        return;
      }

      const existing = store.getMemoryById(session.roomId, req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Memory slot not found.' });
        return;
      }

      const ext =
        file.mimetype === 'image/png'
          ? 'png'
          : file.mimetype === 'image/webp'
          ? 'webp'
          : file.mimetype === 'image/gif'
          ? 'gif'
          : 'jpg';
      const fileName = `mem-${existing.slotIndex}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
      const absPath = sanitizeRoomMediaPath(session.roomId, 'photos', fileName);
      fs.writeFileSync(absPath, file.buffer);

      const imagePath = `/api/media/${session.roomId}/photos/${fileName}`;
      const updated = store.updateMemory(session.roomId, existing.id, { imagePath });
      const memories = store.getMemories(session.roomId);
      hub.broadcastToRoom(session.roomId, { type: 'memories:update', payload: memories });
      res.json({ memory: updated, memories });
    },
  );

  router.delete('/memories/:id/photo', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const existing = store.getMemoryById(session.roomId, req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Memory slot not found.' });
      return;
    }
    const updated = store.updateMemory(session.roomId, existing.id, { imagePath: null });
    const memories = store.getMemories(session.roomId);
    hub.broadcastToRoom(session.roomId, { type: 'memories:update', payload: memories });
    res.json({ memory: updated, memories });
  });

  // Love Letters
  router.get('/letters', requireAuth, (req: AuthedRequest, res) => {
    res.json({ letters: store.getLoveLetters(req.session!.roomId) });
  });

  router.post('/letters', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const parsed = letterCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid letter' });
      return;
    }
    const letter = store.createLoveLetter({
      roomId: session.roomId,
      senderId: session.userId,
      title: parsed.data.title,
      content: parsed.data.content,
    });
    const letters = store.getLoveLetters(session.roomId);
    hub.broadcastToRoom(session.roomId, { type: 'letters:update', payload: letters });
    res.status(201).json({ letter, letters });
  });

  router.patch('/letters/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    store.markLetterRead(session.roomId, req.params.id);
    const letters = store.getLoveLetters(session.roomId);
    hub.broadcastToRoom(session.roomId, { type: 'letters:update', payload: letters });
    res.json({ letters });
  });

  // Voice Messages
  router.get('/voice', requireAuth, (req: AuthedRequest, res) => {
    res.json({ voiceMessages: store.getVoiceMessages(req.session!.roomId) });
  });

  router.post(
    '/voice',
    requireAuth,
    uploadMemory.single('audio'),
    (req: AuthedRequest, res) => {
      const session = req.session!;
      const file = req.file;
      if (!file || !AUDIO_MIME_TYPES.has(file.mimetype.split(';')[0])) {
        res.status(400).json({ error: 'Unsupported audio recording format.' });
        return;
      }
      const durationSec = Math.min(180, Math.max(1, Number(req.body?.durationSec ?? 5) || 5));
      const fileName = `voice-${crypto.randomUUID().slice(0, 10)}.webm`;
      const absPath = sanitizeRoomMediaPath(session.roomId, 'voice', fileName);
      fs.writeFileSync(absPath, file.buffer);

      const storagePath = `/api/media/${session.roomId}/voice/${fileName}`;
      const voice = store.createVoiceMessage({
        roomId: session.roomId,
        senderId: session.userId,
        storagePath,
        durationSec,
      });
      const voiceMessages = store.getVoiceMessages(session.roomId);
      hub.broadcastToRoom(session.roomId, { type: 'voice:update', payload: voiceMessages });
      res.status(201).json({ voice, voiceMessages });
    },
  );

  // Room Settings (Weather, Anniversary, Music, Gift Discovery)
  router.patch('/settings', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const body = req.body ?? {};
    const validModes: EnvironmentMode[] = [
      'sunset',
      'rain',
      'snowfall',
      'starry_night',
      'morning_sunlight',
    ];
    const patch: Record<string, unknown> = {};
    if (typeof body.anniversaryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.anniversaryDate)) {
      patch.anniversaryDate = body.anniversaryDate;
    }
    if (typeof body.relationshipStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.relationshipStartDate)) {
      patch.relationshipStartDate = body.relationshipStartDate;
    }
    if (typeof body.backgroundMusic === 'boolean') {
      patch.backgroundMusic = body.backgroundMusic;
    }
    if (typeof body.environmentMode === 'string' && validModes.includes(body.environmentMode as EnvironmentMode)) {
      patch.environmentMode = body.environmentMode;
    }
    if (typeof body.giftDiscovered === 'boolean') {
      patch.giftDiscovered = body.giftDiscovered;
    }
    if (typeof body.giftMessage === 'string' && body.giftMessage.trim().length > 0) {
      patch.giftMessage = body.giftMessage.trim().slice(0, 500);
    }

    const settings = store.updateSettings(session.roomId, patch);
    hub.broadcastToRoom(session.roomId, { type: 'settings:update', payload: settings });
    res.json({ settings });
  });

  // Private Media Serving — Strictly restricted to the two authorized members of that room!
  router.get('/media/:roomId/:type/:filename', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const { roomId, type, filename } = req.params;
    if (session.roomId !== roomId) {
      res.status(403).json({ error: 'Forbidden: Private couple room media' });
      return;
    }
    if (type !== 'photos' && type !== 'voice') {
      res.status(400).json({ error: 'Invalid media category' });
      return;
    }
    try {
      const absPath = sanitizeRoomMediaPath(roomId, type, filename);
      if (!fs.existsSync(absPath)) {
        res.status(404).json({ error: 'Media not found' });
        return;
      }
      res.sendFile(absPath);
    } catch {
      res.status(400).json({ error: 'Invalid media path' });
    }
  });

  return router;
}
