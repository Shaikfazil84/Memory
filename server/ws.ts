import crypto from 'node:crypto';
import type { Server as HttpServer, IncomingMessage } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { CoupleStore } from './db';
import { extractTokenFromRequest, verifySessionToken, type SessionPayload } from './auth';
import { arePlayersInInteractionRange, getDefaultPartnerSpot } from '../src/utils/houseLogic';
import type {
  AvatarAnimationState,
  CoupleRole,
  InteractionType,
  PlayerTransform,
  UserProfile,
} from '../src/types';

interface ClientConn {
  ws: WebSocket;
  userId: string;
  roomId: string;
  role: CoupleRole;
  displayName: string;
}

interface PendingReqRecord {
  eventId: string;
  roomId: string;
  initiatorId: string;
  initiatorName: string;
  initiatorRole: CoupleRole;
  receiverId: string;
  interactionType: InteractionType;
  createdAt: number;
}

export class RealtimeHub {
  private wss: WebSocketServer;
  // roomId -> userId -> ClientConn
  private rooms = new Map<string, Map<string, ClientConn>>();
  // roomId -> userId -> PlayerTransform
  private transforms = new Map<string, Map<string, PlayerTransform>>();
  // eventId -> PendingReqRecord
  private pendingRequests = new Map<string, PendingReqRecord>();
  private timeTogetherTimer: NodeJS.Timeout;

  constructor(httpServer: HttpServer, private readonly store: CoupleStore) {
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' });
    this.wss.on('connection', (ws, req) => this.handleConnection(ws, req));

    // Track real time spent together when both members are online in the same room
    this.timeTogetherTimer = setInterval(() => {
      for (const [roomId, members] of this.rooms.entries()) {
        if (members.size >= 2) {
          const stats = this.store.addTimeTogetherSeconds(roomId, 10);
          this.broadcastToRoom(roomId, {
            type: 'stats:update',
            payload: stats,
          });
        }
      }
    }, 10_000);
  }

  public getOnlineUserIds(roomId: string): Set<string> {
    const members = this.rooms.get(roomId);
    if (!members) return new Set();
    return new Set(members.keys());
  }

  public broadcastToRoom(roomId: string, message: unknown, excludeUserId?: string): void {
    const members = this.rooms.get(roomId);
    if (!members) return;
    const raw = JSON.stringify(message);
    for (const [uid, conn] of members.entries()) {
      if (excludeUserId && uid === excludeUserId) continue;
      if (conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.send(raw);
      }
    }
  }

  public notifyPartnerJoined(roomId: string, partnerUser: UserProfile): void {
    this.broadcastToRoom(
      roomId,
      {
        type: 'partner:joined',
        payload: {
          partner: {
            id: partnerUser.id,
            displayName: partnerUser.displayName,
            role: partnerUser.role,
            avatarConfig: partnerUser.avatarConfig,
            online: true,
          },
          inviteUsed: true,
        },
      },
      partnerUser.id,
    );
  }

  private authenticateWs(req: IncomingMessage): SessionPayload | null {
    try {
      const host = req.headers.host || 'localhost:3000';
      const url = new URL(req.url || '/ws', `http://${host}`);
      const queryToken = url.searchParams.get('token');
      if (queryToken) {
        const verified = verifySessionToken(queryToken);
        if (verified) return verified;
      }
    } catch {
      // ignore URL parse issues
    }
    // Fallback to cookie header
    const token = extractTokenFromRequest(req as unknown as import('express').Request);
    return verifySessionToken(token);
  }

  private handleConnection(ws: WebSocket, req: IncomingMessage): void {
    const session = this.authenticateWs(req);
    if (!session || !this.store.isMemberOfRoom(session.userId, session.roomId)) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const userAndRoom = this.store.getUserAndRoom(session.userId, session.roomId);
    if (!userAndRoom) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const { user, room } = userAndRoom;
    let roomMap = this.rooms.get(room.id);
    if (!roomMap) {
      roomMap = new Map();
      this.rooms.set(room.id, roomMap);
    }

    // Replace existing stale connection if user reconnected from same account
    const prev = roomMap.get(user.id);
    if (prev && prev.ws !== ws && prev.ws.readyState === WebSocket.OPEN) {
      prev.ws.close(4000, 'Replaced by newer connection');
    }

    const conn: ClientConn = {
      ws,
      userId: user.id,
      roomId: room.id,
      role: user.role,
      displayName: user.displayName,
    };
    roomMap.set(user.id, conn);

    let roomTransforms = this.transforms.get(room.id);
    if (!roomTransforms) {
      roomTransforms = new Map();
      this.transforms.set(room.id, roomTransforms);
    }

    // Default entrance transform if none exists yet
    if (!roomTransforms.has(user.id)) {
      roomTransforms.set(user.id, {
        userId: user.id,
        role: user.role,
        displayName: user.displayName,
        x: user.role === 'boyfriend' ? -1.1 : 1.1,
        y: 0,
        z: 3.6,
        rotY: Math.PI,
        anim: 'idle',
        sittingTarget: null,
        updatedAt: Date.now(),
      });
    }

    // Send initial authoritative room snapshot to connecting client
    const onlineIds = this.getOnlineUserIds(room.id);
    const partner = this.store.getPartner(room.id, user.id, onlineIds);
    const partnerTransform = partner ? roomTransforms.get(partner.id) ?? null : null;
    const stats = this.store.getStats(room.id);

    ws.send(
      JSON.stringify({
        type: 'session:init',
        payload: {
          onlineUserIds: Array.from(onlineIds),
          partner,
          partnerTransform,
          stats,
        },
      }),
    );

    // Notify partner that this user is now online
    this.broadcastToRoom(
      room.id,
      {
        type: 'presence:update',
        payload: {
          userId: user.id,
          displayName: user.displayName,
          role: user.role,
          avatarConfig: user.avatarConfig,
          online: true,
          transform: roomTransforms.get(user.id),
        },
      },
      user.id,
    );

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data)) as { type: string; payload?: Record<string, unknown> };
        this.handleMessage(conn, msg);
      } catch {
        // ignore malformed packets
      }
    });

    ws.on('close', () => {
      const currentMap = this.rooms.get(room.id);
      if (currentMap && currentMap.get(user.id) === conn) {
        currentMap.delete(user.id);
        const tMap = this.transforms.get(room.id);
        const lastT = tMap?.get(user.id);
        if (lastT) {
          lastT.anim = 'idle';
          lastT.updatedAt = Date.now();
        }
        this.broadcastToRoom(room.id, {
          type: 'presence:update',
          payload: {
            userId: user.id,
            displayName: user.displayName,
            role: user.role,
            online: false,
            transform: lastT ?? null,
          },
        });
      }
    });
  }

  private handleMessage(
    conn: ClientConn,
    msg: { type: string; payload?: Record<string, unknown> },
  ): void {
    const payload = msg.payload ?? {};

    if (msg.type === 'player:move') {
      const x = Number(payload.x);
      const y = Number(payload.y ?? 0);
      const z = Number(payload.z);
      const rotY = Number(payload.rotY ?? 0);
      const anim = String(payload.anim ?? 'idle') as AvatarAnimationState;
      const sittingTarget =
        typeof payload.sittingTarget === 'string' ? payload.sittingTarget : null;

      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(rotY)) return;

      const transform: PlayerTransform = {
        userId: conn.userId,
        role: conn.role,
        displayName: conn.displayName,
        x,
        y: Number.isFinite(y) ? y : 0,
        z,
        rotY,
        anim,
        sittingTarget,
        updatedAt: Date.now(),
      };

      let tMap = this.transforms.get(conn.roomId);
      if (!tMap) {
        tMap = new Map();
        this.transforms.set(conn.roomId, tMap);
      }
      tMap.set(conn.userId, transform);

      this.broadcastToRoom(
        conn.roomId,
        {
          type: 'player:moved',
          payload: transform,
        },
        conn.userId,
      );
      return;
    }

    if (msg.type === 'interaction:request') {
      const interactionType = String(payload.interactionType) as InteractionType;
      if (!['hold_hands', 'hug', 'kiss', 'dance', 'wave'].includes(interactionType)) {
        return;
      }

      const roomMap = this.rooms.get(conn.roomId);
      const tMap = this.transforms.get(conn.roomId);
      if (!roomMap || !tMap) return;

      const myT = tMap.get(conn.userId);
      const partnerConn = Array.from(roomMap.values()).find((c) => c.userId !== conn.userId);
      const eventId =
        typeof payload.eventId === 'string' && payload.eventId.length >= 8
          ? payload.eventId
          : crypto.randomUUID();

      // Case 1: Both Boyfriend & Girlfriend are connected live -> two-player confirmation flow
      if (partnerConn && partnerConn.ws.readyState === WebSocket.OPEN) {
        const partnerT = tMap.get(partnerConn.userId);
        if (!myT || !partnerT || !arePlayersInInteractionRange(myT, partnerT)) {
          conn.ws.send(
            JSON.stringify({
              type: 'interaction:error',
              payload: { message: 'Walk a little closer to each other first.' },
            }),
          );
          return;
        }

        const reqRecord: PendingReqRecord = {
          eventId,
          roomId: conn.roomId,
          initiatorId: conn.userId,
          initiatorName: conn.displayName,
          initiatorRole: conn.role,
          receiverId: partnerConn.userId,
          interactionType,
          createdAt: Date.now(),
        };
        this.pendingRequests.set(eventId, reqRecord);

        partnerConn.ws.send(
          JSON.stringify({
            type: 'interaction:incoming',
            payload: {
              eventId,
              interactionType,
              initiatorId: conn.userId,
              initiatorName: conn.displayName,
              initiatorRole: conn.role,
              createdAt: reqRecord.createdAt,
            },
          }),
        );
        return;
      }

      // Case 2: Partner avatar is present in the house while partner client is offline
      const offlinePartner = this.store.getPartner(conn.roomId, conn.userId, new Set());
      if (!offlinePartner) {
        conn.ws.send(
          JSON.stringify({
            type: 'interaction:error',
            payload: { message: 'Invite your partner into your home first.' },
          }),
        );
        return;
      }

      const partnerRefPos =
        tMap.get(offlinePartner.id) ?? getDefaultPartnerSpot(offlinePartner.role);
      if (!myT || !arePlayersInInteractionRange(myT, partnerRefPos)) {
        conn.ws.send(
          JSON.stringify({
            type: 'interaction:error',
            payload: { message: 'Walk a little closer to each other first.' },
          }),
        );
        return;
      }

      const result = this.store.completeInteractionTransactional({
        eventId,
        roomId: conn.roomId,
        initiatorId: conn.userId,
        receiverId: offlinePartner.id,
        interactionType,
      });

      this.broadcastToRoom(conn.roomId, {
        type: 'interaction:completed',
        payload: {
          eventId,
          interactionType,
          initiatorId: conn.userId,
          initiatorName: conn.displayName,
          initiatorRole: conn.role,
          receiverId: offlinePartner.id,
          stats: result.stats,
          bannerText: result.bannerText,
        },
      });
      return;
    }

    if (msg.type === 'interaction:respond') {
      const eventId = String(payload.eventId ?? '');
      const accepted = Boolean(payload.accepted);
      const pending = this.pendingRequests.get(eventId);
      if (!pending || pending.roomId !== conn.roomId || pending.receiverId !== conn.userId) {
        return;
      }

      this.pendingRequests.delete(eventId);

      if (!accepted) {
        this.broadcastToRoom(conn.roomId, {
          type: 'interaction:declined',
          payload: {
            eventId,
            interactionType: pending.interactionType,
            declinedBy: conn.displayName,
          },
        });
        return;
      }

      // Server-authoritative proximity re-check & transactional stat recording
      const tMap = this.transforms.get(conn.roomId);
      const initT = tMap?.get(pending.initiatorId);
      const recT = tMap?.get(pending.receiverId);
      if (initT && recT && !arePlayersInInteractionRange(initT, recT)) {
        conn.ws.send(
          JSON.stringify({
            type: 'interaction:error',
            payload: { message: 'You moved too far apart before completing the moment.' },
          }),
        );
        return;
      }

      const result = this.store.completeInteractionTransactional({
        eventId: pending.eventId,
        roomId: pending.roomId,
        initiatorId: pending.initiatorId,
        receiverId: pending.receiverId,
        interactionType: pending.interactionType,
      });

      this.broadcastToRoom(conn.roomId, {
        type: 'interaction:completed',
        payload: {
          eventId: pending.eventId,
          interactionType: pending.interactionType,
          initiatorId: pending.initiatorId,
          initiatorName: pending.initiatorName,
          initiatorRole: pending.initiatorRole,
          receiverId: pending.receiverId,
          stats: result.stats,
          bannerText: result.bannerText,
        },
      });
    }
  }

  public dispose(): void {
    clearInterval(this.timeTogetherTimer);
    this.wss.close();
  }
}
