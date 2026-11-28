import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  AvatarConfig,
  CoupleRole,
  CoupleRoom,
  EnvironmentMode,
  InteractionType,
  InvitePreview,
  LoveLetter,
  MemoryItem,
  PartnerInfo,
  RelationshipStats,
  RoomSettings,
  UserProfile,
  VoiceMessage,
} from '../src/types';
import {
  computeUpdatedStats,
  formatInteractionBanner,
} from '../src/utils/houseLogic';
import {
  generateInviteCode,
  hashInviteCode,
  hashPassword,
  verifyPassword,
} from './auth';

export const DEFAULT_AVATAR_BOYFRIEND: AvatarConfig = {
  skinTone: '#d6a182',
  hairStyle: 'wavy',
  hairColor: '#2e1d14',
  outfitStyle: 'casual',
  outfitPrimary: '#cbc5bc',
  outfitSecondary: '#6883a0',
};

const LEGACY_BOYFRIEND_AVATAR_JSONS = [
  JSON.stringify({
    skinTone: '#e8b89a',
    hairStyle: 'short',
    hairColor: '#2c1e18',
    outfitStyle: 'evening',
    outfitPrimary: '#243045',
    outfitSecondary: '#d8c9b8',
  }),
  JSON.stringify({
    skinTone: '#e8b89d',
    hairStyle: 'wavy',
    hairColor: '#332118',
    outfitStyle: 'casual',
    outfitPrimary: '#dbd7d0',
    outfitSecondary: '#738ea9',
  }),
  JSON.stringify({
    skinTone: '#dba88a',
    hairStyle: 'wavy',
    hairColor: '#2e1d14',
    outfitStyle: 'casual',
    outfitPrimary: '#d5d0c7',
    outfitSecondary: '#6883a0',
  }),
];

export const DEFAULT_AVATAR_GIRLFRIEND: AvatarConfig = {
  skinTone: '#f1c6ad',
  hairStyle: 'long',
  hairColor: '#3b2419',
  outfitStyle: 'evening',
  outfitPrimary: '#9f3b58',
  outfitSecondary: '#f3d5de',
};

export const SEEDED_MEMORIES: Array<{
  slotIndex: number;
  title: string;
  memoryDate: string;
  caption: string;
  quote: string;
}> = [
  {
    slotIndex: 1,
    title: 'Our First Meeting',
    memoryDate: 'Chapter 01',
    caption: 'The moment the room quieted and our story began.',
    quote: '"In all the world, there is no heart for me like yours."',
  },
  {
    slotIndex: 2,
    title: 'Our First Conversation',
    memoryDate: 'Chapter 02',
    caption: 'Hours felt like minutes when we could not stop talking.',
    quote: '"We talked until midnight and still had everything left to say."',
  },
  {
    slotIndex: 3,
    title: 'Our First Photograph',
    memoryDate: 'Chapter 03',
    caption: 'A single frame holding a thousand unspoken smiles.',
    quote: '"Some moments are too luminous to let fade."',
  },
  {
    slotIndex: 4,
    title: 'Our First Date',
    memoryDate: 'Chapter 04',
    caption: 'Warm light, nervous laughter, and knowing this was different.',
    quote: '"You are my today and all of my tomorrows."',
  },
  {
    slotIndex: 5,
    title: 'The Day We Became Special',
    memoryDate: 'Chapter 05',
    caption: 'When "you and me" quietly turned into "us."',
    quote: '"Whatever our souls are made of, yours and mine are the same."',
  },
  {
    slotIndex: 6,
    title: 'My Favourite Smile',
    memoryDate: 'Chapter 06',
    caption: 'The expression that makes every heavy day feel weightless.',
    quote: '"Your smile is the sunrise I wait for."',
  },
  {
    slotIndex: 7,
    title: 'Our Little Adventure',
    memoryDate: 'Chapter 07',
    caption: 'Wrong turns, open roads, and laughing through every detour.',
    quote: '"With you, getting lost is my favorite destination."',
  },
  {
    slotIndex: 8,
    title: 'Our Happiest Day',
    memoryDate: 'Chapter 08',
    caption: 'Pure joy wrapped in golden afternoon light.',
    quote: '"Happiness is holding your hand and forgetting the clock."',
  },
  {
    slotIndex: 9,
    title: 'Our First Trip',
    memoryDate: 'Chapter 09',
    caption: 'New horizons, shared playlists, and memories packed for life.',
    quote: '"Take my hand, take my whole life too."',
  },
  {
    slotIndex: 10,
    title: 'The Day You Surprised Me',
    memoryDate: 'Chapter 10',
    caption: 'Little gestures that proved how deeply you listen.',
    quote: '"The smallest thought from you means the whole world to me."',
  },
  {
    slotIndex: 11,
    title: 'Our Favourite Moment',
    memoryDate: 'Chapter 11',
    caption: 'Quiet stillness where simply being close was enough.',
    quote: '"I found my home in the warmth of your arms."',
  },
  {
    slotIndex: 12,
    title: 'Your Beautiful Smile',
    memoryDate: 'Chapter 12',
    caption: 'Caught mid-laugh in the softest evening glow.',
    quote: '"Every love song suddenly makes sense because of you."',
  },
  {
    slotIndex: 13,
    title: 'Our Special Celebration',
    memoryDate: 'Chapter 13',
    caption: 'Toasting to milestones won side by side.',
    quote: '"Here is to every chapter we have yet to write."',
  },
  {
    slotIndex: 14,
    title: 'Our Unforgettable Day',
    memoryDate: 'Chapter 14',
    caption: 'A day etched into memory in gold and rose.',
    quote: '"If I had my life to live over, I would find you sooner."',
  },
  {
    slotIndex: 15,
    title: 'My Favourite Person',
    memoryDate: 'Chapter 15',
    caption: 'My best friend, my safe harbor, my greatest blessing.',
    quote: '"Out of eight billion people, my heart chose only you."',
  },
  {
    slotIndex: 16,
    title: 'A Moment to Remember',
    memoryDate: 'Chapter 16',
    caption: 'Frozen in time just as the sunset painted the sky.',
    quote: '"Time stands still whenever you look at me like that."',
  },
  {
    slotIndex: 17,
    title: 'Our Beautiful Journey',
    memoryDate: 'Chapter 17',
    caption: 'Every season has been richer because we walked it together.',
    quote: '"Grow old along with me, the best is yet to be."',
  },
  {
    slotIndex: 18,
    title: 'Forever Memories',
    memoryDate: 'Chapter 18',
    caption: 'Collected keepsakes from our favorite days.',
    quote: '"Love does not consist in gazing at each other, but in looking outward together."',
  },
  {
    slotIndex: 19,
    title: 'My Happy Place',
    memoryDate: 'Chapter 19',
    caption: 'Wherever you are, my shoulders finally drop.',
    quote: '"Anywhere with you feels like home."',
  },
  {
    slotIndex: 20,
    title: 'Our Future Together',
    memoryDate: 'Chapter 20',
    caption: 'A frame reserved for every dream waiting ahead of us.',
    quote: '"Every love story is beautiful, but ours is my favorite."',
  },
];

export function createDatabase(dbPath: string): DatabaseSync {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('boyfriend', 'girlfriend')),
      avatar_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS couple_rooms (
      id TEXT PRIMARY KEY,
      room_name TEXT NOT NULL,
      invite_code_hash TEXT NOT NULL UNIQUE,
      invite_code_plain TEXT NOT NULL,
      invite_used_at TEXT,
      invite_used_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS couple_members (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('boyfriend', 'girlfriend')),
      joined_at TEXT NOT NULL,
      UNIQUE(room_id, role),
      UNIQUE(room_id, user_id),
      UNIQUE(user_id)
    );

    CREATE TABLE IF NOT EXISTS memories (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
      slot_index INTEGER NOT NULL CHECK(slot_index BETWEEN 1 AND 20),
      image_path TEXT,
      title TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      quote TEXT NOT NULL DEFAULT '',
      memory_date TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL,
      UNIQUE(room_id, slot_index)
    );

    CREATE TABLE IF NOT EXISTS interaction_events (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
      initiator_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      receiver_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      interaction_type TEXT NOT NULL CHECK(interaction_type IN ('hold_hands', 'hug', 'kiss', 'dance', 'wave')),
      status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'declined')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS relationship_stats (
      room_id TEXT PRIMARY KEY REFERENCES couple_rooms(id) ON DELETE CASCADE,
      boyfriend_kisses INTEGER NOT NULL DEFAULT 0,
      girlfriend_kisses INTEGER NOT NULL DEFAULT 0,
      total_hugs INTEGER NOT NULL DEFAULT 0,
      total_dances INTEGER NOT NULL DEFAULT 0,
      total_time_seconds INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS love_letters (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      receiver_id TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voice_messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      storage_path TEXT NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_settings (
      room_id TEXT PRIMARY KEY REFERENCES couple_rooms(id) ON DELETE CASCADE,
      anniversary_date TEXT NOT NULL,
      relationship_start_date TEXT NOT NULL,
      background_music INTEGER NOT NULL DEFAULT 1,
      environment_mode TEXT NOT NULL DEFAULT 'sunset',
      gift_discovered INTEGER NOT NULL DEFAULT 0,
      gift_message TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_memories_room ON memories(room_id, display_order);
    CREATE INDEX IF NOT EXISTS idx_letters_room ON love_letters(room_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_voice_room ON voice_messages(room_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_members_room ON couple_members(room_id);

    CREATE TRIGGER IF NOT EXISTS enforce_two_members_max
    BEFORE INSERT ON couple_members
    BEGIN
      SELECT CASE
        WHEN (SELECT COUNT(*) FROM couple_members WHERE room_id = NEW.room_id) >= 2
        THEN RAISE(ABORT, 'ROOM_FULL')
      END;
    END;
  `);

  // Safe idempotent migration for pre-existing databases
  const roomCols = db.prepare('PRAGMA table_info(couple_rooms)').all() as Array<{ name: string }>;
  const colNames = new Set(roomCols.map((c) => c.name));
  if (!colNames.has('invite_used_at')) {
    db.exec('ALTER TABLE couple_rooms ADD COLUMN invite_used_at TEXT;');
  }
  if (!colNames.has('invite_used_by')) {
    db.exec('ALTER TABLE couple_rooms ADD COLUMN invite_used_by TEXT;');
  }
  db.exec(`
    UPDATE couple_rooms
    SET invite_used_at = COALESCE(invite_used_at, created_at)
    WHERE invite_used_at IS NULL
      AND (SELECT COUNT(*) FROM couple_members cm WHERE cm.room_id = couple_rooms.id) >= 2;
  `);

  const bfDefaultJson = JSON.stringify(DEFAULT_AVATAR_BOYFRIEND);
  const migrateStmt = db.prepare(
    'UPDATE profiles SET avatar_id = ? WHERE role = ? AND avatar_id = ?',
  );
  for (const legacyJson of LEGACY_BOYFRIEND_AVATAR_JSONS) {
    migrateStmt.run(bfDefaultJson, 'boyfriend', legacyJson);
  }

  return db;
}

export class CoupleStore {
  constructor(public readonly db: DatabaseSync) {}

  private seedRoomDefaults(roomId: string): void {
    const now = new Date().toISOString();
    const todayDate = now.slice(0, 10);
    const oneYearAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    this.db
      .prepare(
        `INSERT OR IGNORE INTO relationship_stats
         (room_id, boyfriend_kisses, girlfriend_kisses, total_hugs, total_dances, total_time_seconds, updated_at)
         VALUES (?, 0, 0, 0, 0, 0, ?)`,
      )
      .run(roomId, now);

    this.db
      .prepare(
        `INSERT OR IGNORE INTO room_settings
         (room_id, anniversary_date, relationship_start_date, background_music, environment_mode, gift_discovered, gift_message)
         VALUES (?, ?, ?, 1, 'sunset', 0, ?)`,
      )
      .run(
        roomId,
        todayDate,
        oneYearAgo,
        'No matter where life carries us, my favorite place in the universe will always be right beside you. Happy Forever Home. ❤️',
      );

    const insertMem = this.db.prepare(
      `INSERT OR IGNORE INTO memories
       (id, room_id, slot_index, image_path, title, caption, quote, memory_date, display_order)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
    );
    for (const mem of SEEDED_MEMORIES) {
      insertMem.run(
        crypto.randomUUID(),
        roomId,
        mem.slotIndex,
        mem.title,
        mem.caption,
        mem.quote,
        mem.memoryDate,
        mem.slotIndex,
      );
    }
  }

  public createCoupleRoomAndUser(input: {
    username: string;
    password: string;
    displayName: string;
    role: CoupleRole;
    roomName: string;
    forcedInviteCode?: string;
  }): { user: UserProfile; room: CoupleRoom } {
    if (input.role !== 'boyfriend') {
      throw new Error('CREATOR_MUST_BE_BOYFRIEND');
    }

    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const roomId = crypto.randomUUID();
    const inviteCode = (input.forcedInviteCode || generateInviteCode()).toUpperCase();
    const inviteHash = hashInviteCode(inviteCode);
    const avatar = DEFAULT_AVATAR_BOYFRIEND;
    const normalizedUsername = input.username.trim().toLowerCase();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare('SELECT id FROM profiles WHERE lower(username) = lower(?)')
        .get(normalizedUsername);
      if (existing) {
        throw new Error('USERNAME_EXISTS');
      }

      this.db
        .prepare(
          `INSERT INTO profiles (id, username, password_hash, display_name, role, avatar_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          userId,
          normalizedUsername,
          hashPassword(input.password),
          input.displayName.trim(),
          'boyfriend',
          JSON.stringify(avatar),
          now,
        );

      this.db
        .prepare(
          `INSERT INTO couple_rooms (id, room_name, invite_code_hash, invite_code_plain, invite_used_at, invite_used_by, created_at)
           VALUES (?, ?, ?, ?, NULL, NULL, ?)`,
        )
        .run(roomId, input.roomName.trim(), inviteHash, inviteCode, now);

      this.db
        .prepare(
          `INSERT INTO couple_members (id, room_id, user_id, role, joined_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(crypto.randomUUID(), roomId, userId, 'boyfriend', now);

      this.seedRoomDefaults(roomId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      user: {
        id: userId,
        username: normalizedUsername,
        displayName: input.displayName.trim(),
        role: 'boyfriend',
        avatarConfig: avatar,
        createdAt: now,
      },
      room: {
        id: roomId,
        roomName: input.roomName.trim(),
        inviteCode,
        inviteUsed: false,
        createdAt: now,
      },
    };
  }

  public joinCoupleRoomAndCreateUser(input: {
    username: string;
    password: string;
    displayName: string;
    role: CoupleRole;
    inviteCode: string;
  }): { user: UserProfile; room: CoupleRoom } {
    if (input.role !== 'girlfriend') {
      throw new Error('JOINER_MUST_BE_GIRLFRIEND');
    }

    const inviteHash = hashInviteCode(input.inviteCode);
    const normalizedUsername = input.username.trim().toLowerCase();
    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const avatar = DEFAULT_AVATAR_GIRLFRIEND;

    let roomRow:
      | {
          id: string;
          room_name: string;
          invite_used_at: string | null;
          created_at: string;
        }
      | undefined;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingUser = this.db
        .prepare('SELECT id FROM profiles WHERE lower(username) = lower(?)')
        .get(normalizedUsername);
      if (existingUser) {
        throw new Error('USERNAME_EXISTS');
      }

      roomRow = this.db
        .prepare(
          'SELECT id, room_name, invite_used_at, created_at FROM couple_rooms WHERE invite_code_hash = ?',
        )
        .get(inviteHash) as
        | {
            id: string;
            room_name: string;
            invite_used_at: string | null;
            created_at: string;
          }
        | undefined;

      if (!roomRow) {
        throw new Error('INVALID_INVITE');
      }
      if (roomRow.invite_used_at) {
        throw new Error('INVITE_ALREADY_USED');
      }

      const members = this.db
        .prepare('SELECT role FROM couple_members WHERE room_id = ?')
        .all(roomRow.id) as Array<{ role: CoupleRole }>;

      if (members.length >= 2) {
        throw new Error('ROOM_FULL');
      }
      if (members.some((m) => m.role === 'girlfriend')) {
        throw new Error('ROLE_TAKEN');
      }

      this.db
        .prepare(
          `INSERT INTO profiles (id, username, password_hash, display_name, role, avatar_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          userId,
          normalizedUsername,
          hashPassword(input.password),
          input.displayName.trim(),
          'girlfriend',
          JSON.stringify(avatar),
          now,
        );

      this.db
        .prepare(
          `INSERT INTO couple_members (id, room_id, user_id, role, joined_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(crypto.randomUUID(), roomRow.id, userId, 'girlfriend', now);

      const consumeRes = this.db
        .prepare(
          `UPDATE couple_rooms
           SET invite_used_at = ?, invite_used_by = ?
           WHERE id = ? AND invite_used_at IS NULL`,
        )
        .run(now, userId, roomRow.id);

      if (consumeRes.changes !== 1) {
        throw new Error('INVITE_ALREADY_USED');
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      user: {
        id: userId,
        username: normalizedUsername,
        displayName: input.displayName.trim(),
        role: 'girlfriend',
        avatarConfig: avatar,
        createdAt: now,
      },
      room: {
        id: roomRow.id,
        roomName: roomRow.room_name,
        inviteCode: '',
        inviteUsed: true,
        createdAt: roomRow.created_at,
      },
    };
  }

  public authenticateUser(username: string, password: string): { user: UserProfile; room: CoupleRoom } | null {
    const row = this.db
      .prepare(
        `SELECT p.id, p.username, p.password_hash, p.display_name, p.role, p.avatar_id, p.created_at,
                r.id AS room_id, r.room_name, r.invite_code_plain, r.invite_used_at, r.created_at AS room_created_at
         FROM profiles p
         JOIN couple_members cm ON cm.user_id = p.id
         JOIN couple_rooms r ON r.id = cm.room_id
         WHERE lower(p.username) = lower(?)`,
      )
      .get(username.trim()) as
      | {
          id: string;
          username: string;
          password_hash: string;
          display_name: string;
          role: CoupleRole;
          avatar_id: string;
          created_at: string;
          room_id: string;
          room_name: string;
          invite_code_plain: string;
          invite_used_at: string | null;
          room_created_at: string;
        }
      | undefined;

    if (!row) return null;
    if (!verifyPassword(password, row.password_hash)) return null;

    const inviteUsed = Boolean(row.invite_used_at);
    return {
      user: {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        role: row.role,
        avatarConfig: JSON.parse(row.avatar_id) as AvatarConfig,
        createdAt: row.created_at,
      },
      room: {
        id: row.room_id,
        roomName: row.room_name,
        inviteCode: inviteUsed ? '' : row.invite_code_plain,
        inviteUsed,
        createdAt: row.room_created_at,
      },
    };
  }

  public getUserAndRoom(userId: string, roomId: string): { user: UserProfile; room: CoupleRoom } | null {
    const row = this.db
      .prepare(
        `SELECT p.id, p.username, p.display_name, p.role, p.avatar_id, p.created_at,
                r.id AS room_id, r.room_name, r.invite_code_plain, r.invite_used_at, r.created_at AS room_created_at
         FROM profiles p
         JOIN couple_members cm ON cm.user_id = p.id
         JOIN couple_rooms r ON r.id = cm.room_id
         WHERE p.id = ? AND r.id = ?`,
      )
      .get(userId, roomId) as
      | {
          id: string;
          username: string;
          display_name: string;
          role: CoupleRole;
          avatar_id: string;
          created_at: string;
          room_id: string;
          room_name: string;
          invite_code_plain: string;
          invite_used_at: string | null;
          room_created_at: string;
        }
      | undefined;
    if (!row) return null;

    const inviteUsed = Boolean(row.invite_used_at);
    return {
      user: {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        role: row.role,
        avatarConfig: JSON.parse(row.avatar_id) as AvatarConfig,
        createdAt: row.created_at,
      },
      room: {
        id: row.room_id,
        roomName: row.room_name,
        inviteCode: inviteUsed ? '' : row.invite_code_plain,
        inviteUsed,
        createdAt: row.room_created_at,
      },
    };
  }

  public getOrCreateDemoCouple(role: CoupleRole): { user: UserProfile; room: CoupleRoom } {
    const demoRoomInvite = 'FOREVER1';
    const inviteHash = hashInviteCode(demoRoomInvite);
    let roomRow = this.db
      .prepare('SELECT id FROM couple_rooms WHERE invite_code_hash = ?')
      .get(inviteHash) as { id: string } | undefined;

    if (!roomRow) {
      const created = this.createCoupleRoomAndUser({
        username: 'demo_liam',
        password: 'demo-couple-pass',
        displayName: 'Liam',
        role: 'boyfriend',
        roomName: 'Our Forever Home',
        forcedInviteCode: demoRoomInvite,
      });
      this.joinCoupleRoomAndCreateUser({
        username: 'demo_aria',
        password: 'demo-couple-pass',
        displayName: 'Aria',
        role: 'girlfriend',
        inviteCode: demoRoomInvite,
      });
      // Seed one heartfelt demo letter
      this.createLoveLetter({
        roomId: created.room.id,
        senderId: created.user.id,
        title: 'To My Favorite Person',
        content:
          'Every quiet evening with you feels like magic. Step into our gallery, walk out onto the balcony, and dance with me under the stars.',
      });
      roomRow = { id: created.room.id };
    }

    // Upgrade unmodified legacy default demo Boyfriend look cleanly to the new realistic preset
    const bfDefaultJson = JSON.stringify(DEFAULT_AVATAR_BOYFRIEND);
    const migrateDemo = this.db.prepare(
      'UPDATE profiles SET avatar_id = ? WHERE role = ? AND avatar_id = ?',
    );
    for (const legacyJson of LEGACY_BOYFRIEND_AVATAR_JSONS) {
      migrateDemo.run(bfDefaultJson, 'boyfriend', legacyJson);
    }

    const username = role === 'boyfriend' ? 'demo_liam' : 'demo_aria';
    const authed = this.authenticateUser(username, 'demo-couple-pass');
    if (!authed) {
      throw new Error('DEMO_INIT_FAILED');
    }
    return authed;
  }

  public getInvitePreview(inviteCode: string): InvitePreview | null {
    const inviteHash = hashInviteCode(inviteCode);
    const roomRow = this.db
      .prepare('SELECT id, room_name, invite_used_at FROM couple_rooms WHERE invite_code_hash = ?')
      .get(inviteHash) as { id: string; room_name: string; invite_used_at: string | null } | undefined;
    if (!roomRow) return null;

    const members = this.db
      .prepare(
        `SELECT cm.role, p.display_name
         FROM couple_members cm
         JOIN profiles p ON p.id = cm.user_id
         WHERE cm.room_id = ?`,
      )
      .all(roomRow.id) as Array<{ role: CoupleRole; display_name: string }>;

    const takenSet = new Set(members.map((t) => t.role));
    if (roomRow.invite_used_at || members.length >= 2 || takenSet.has('girlfriend')) {
      return {
        status: 'used',
        availableRoles: [],
      };
    }

    const boyfriend = members.find((m) => m.role === 'boyfriend');
    return {
      status: 'available',
      roomName: roomRow.room_name,
      boyfriendName: boyfriend?.display_name ?? 'Your Boyfriend',
      availableRoles: ['girlfriend'],
    };
  }

  public isMemberOfRoom(userId: string, roomId: string): boolean {
    const row = this.db
      .prepare('SELECT id FROM couple_members WHERE user_id = ? AND room_id = ?')
      .get(userId, roomId);
    return Boolean(row);
  }

  public getPartner(roomId: string, selfUserId: string, onlineUserIds: Set<string>): PartnerInfo | null {
    const row = this.db
      .prepare(
        `SELECT p.id, p.display_name, p.role, p.avatar_id
         FROM couple_members cm
         JOIN profiles p ON p.id = cm.user_id
         WHERE cm.room_id = ? AND p.id != ?`,
      )
      .get(roomId, selfUserId) as
      | { id: string; display_name: string; role: CoupleRole; avatar_id: string }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      displayName: row.display_name,
      role: row.role,
      avatarConfig: JSON.parse(row.avatar_id) as AvatarConfig,
      online: onlineUserIds.has(row.id),
    };
  }

  public updateProfile(
    userId: string,
    displayName: string,
    avatarConfig: AvatarConfig,
  ): UserProfile {
    this.db
      .prepare('UPDATE profiles SET display_name = ?, avatar_id = ? WHERE id = ?')
      .run(displayName, JSON.stringify(avatarConfig), userId);

    const row = this.db
      .prepare('SELECT id, username, display_name, role, avatar_id, created_at FROM profiles WHERE id = ?')
      .get(userId) as {
      id: string;
      username: string;
      display_name: string;
      role: CoupleRole;
      avatar_id: string;
      created_at: string;
    };

    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      role: row.role,
      avatarConfig: JSON.parse(row.avatar_id) as AvatarConfig,
      createdAt: row.created_at,
    };
  }

  public getStats(roomId: string): RelationshipStats {
    const row = this.db
      .prepare('SELECT * FROM relationship_stats WHERE room_id = ?')
      .get(roomId) as {
      room_id: string;
      boyfriend_kisses: number;
      girlfriend_kisses: number;
      total_hugs: number;
      total_dances: number;
      total_time_seconds: number;
      updated_at: string;
    };
    return {
      roomId: row.room_id,
      boyfriendKisses: row.boyfriend_kisses,
      girlfriendKisses: row.girlfriend_kisses,
      totalKisses: row.boyfriend_kisses + row.girlfriend_kisses,
      totalHugs: row.total_hugs,
      totalDances: row.total_dances,
      totalTimeSeconds: row.total_time_seconds,
      updatedAt: row.updated_at,
    };
  }

  public addTimeTogetherSeconds(roomId: string, seconds: number): RelationshipStats {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE relationship_stats
         SET total_time_seconds = total_time_seconds + ?, updated_at = ?
         WHERE room_id = ?`,
      )
      .run(Math.max(0, Math.floor(seconds)), now, roomId);
    return this.getStats(roomId);
  }

  // Server-authoritative transactional interaction completion (idempotent via unique eventId!)
  public completeInteractionTransactional(input: {
    eventId: string;
    roomId: string;
    initiatorId: string;
    receiverId: string;
    interactionType: InteractionType;
  }): { alreadyRecorded: boolean; stats: RelationshipStats; bannerText: string } {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare('SELECT id, status FROM interaction_events WHERE id = ?')
        .get(input.eventId) as { id: string; status: string } | undefined;

      const initiator = this.db
        .prepare('SELECT display_name, role FROM profiles WHERE id = ?')
        .get(input.initiatorId) as { display_name: string; role: CoupleRole } | undefined;

      if (!initiator) {
        throw new Error('INITIATOR_NOT_FOUND');
      }

      if (existing && existing.status === 'accepted') {
        this.db.exec('COMMIT');
        return {
          alreadyRecorded: true,
          stats: this.getStats(input.roomId),
          bannerText: formatInteractionBanner(
            input.interactionType,
            initiator.role,
            initiator.display_name,
          ),
        };
      }

      const now = new Date().toISOString();
      if (existing) {
        this.db
          .prepare('UPDATE interaction_events SET status = ? WHERE id = ?')
          .run('accepted', input.eventId);
      } else {
        this.db
          .prepare(
            `INSERT INTO interaction_events
             (id, room_id, initiator_id, receiver_id, interaction_type, status, created_at)
             VALUES (?, ?, ?, ?, ?, 'accepted', ?)`,
          )
          .run(
            input.eventId,
            input.roomId,
            input.initiatorId,
            input.receiverId,
            input.interactionType,
            now,
          );
      }

      const currentStats = this.getStats(input.roomId);
      const nextStats = computeUpdatedStats(currentStats, input.interactionType, initiator.role);

      this.db
        .prepare(
          `UPDATE relationship_stats
           SET boyfriend_kisses = ?, girlfriend_kisses = ?, total_hugs = ?, total_dances = ?, updated_at = ?
           WHERE room_id = ?`,
        )
        .run(
          nextStats.boyfriendKisses,
          nextStats.girlfriendKisses,
          nextStats.totalHugs,
          nextStats.totalDances,
          nextStats.updatedAt,
          input.roomId,
        );

      this.db.exec('COMMIT');
      return {
        alreadyRecorded: false,
        stats: nextStats,
        bannerText: formatInteractionBanner(
          input.interactionType,
          initiator.role,
          initiator.display_name,
        ),
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public getMemories(roomId: string): MemoryItem[] {
    const rows = this.db
      .prepare('SELECT * FROM memories WHERE room_id = ? ORDER BY display_order ASC, slot_index ASC')
      .all(roomId) as Array<{
      id: string;
      room_id: string;
      slot_index: number;
      image_path: string | null;
      title: string;
      caption: string;
      quote: string;
      memory_date: string;
      display_order: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      roomId: r.room_id,
      slotIndex: r.slot_index,
      imagePath: r.image_path,
      title: r.title,
      caption: r.caption,
      quote: r.quote,
      memoryDate: r.memory_date,
      displayOrder: r.display_order,
    }));
  }

  public getMemoryById(roomId: string, memoryId: string): MemoryItem | null {
    const r = this.db
      .prepare('SELECT * FROM memories WHERE id = ? AND room_id = ?')
      .get(memoryId, roomId) as
      | {
          id: string;
          room_id: string;
          slot_index: number;
          image_path: string | null;
          title: string;
          caption: string;
          quote: string;
          memory_date: string;
          display_order: number;
        }
      | undefined;
    if (!r) return null;
    return {
      id: r.id,
      roomId: r.room_id,
      slotIndex: r.slot_index,
      imagePath: r.image_path,
      title: r.title,
      caption: r.caption,
      quote: r.quote,
      memoryDate: r.memory_date,
      displayOrder: r.display_order,
    };
  }

  public updateMemory(
    roomId: string,
    memoryId: string,
    patch: {
      title?: string;
      caption?: string;
      quote?: string;
      memoryDate?: string;
      imagePath?: string | null;
      displayOrder?: number;
    },
  ): MemoryItem | null {
    const existing = this.getMemoryById(roomId, memoryId);
    if (!existing) return null;

    this.db
      .prepare(
        `UPDATE memories
         SET title = ?, caption = ?, quote = ?, memory_date = ?, image_path = ?, display_order = ?
         WHERE id = ? AND room_id = ?`,
      )
      .run(
        patch.title ?? existing.title,
        patch.caption ?? existing.caption,
        patch.quote ?? existing.quote,
        patch.memoryDate ?? existing.memoryDate,
        patch.imagePath !== undefined ? patch.imagePath : existing.imagePath,
        patch.displayOrder ?? existing.displayOrder,
        memoryId,
        roomId,
      );

    return this.getMemoryById(roomId, memoryId);
  }

  public swapMemoryOrder(roomId: string, idA: string, idB: string): MemoryItem[] {
    const a = this.getMemoryById(roomId, idA);
    const b = this.getMemoryById(roomId, idB);
    if (!a || !b) throw new Error('MEMORY_NOT_FOUND');

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('UPDATE memories SET display_order = ? WHERE id = ? AND room_id = ?')
        .run(b.displayOrder, a.id, roomId);
      this.db
        .prepare('UPDATE memories SET display_order = ? WHERE id = ? AND room_id = ?')
        .run(a.displayOrder, b.id, roomId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return this.getMemories(roomId);
  }

  public getLoveLetters(roomId: string): LoveLetter[] {
    const rows = this.db
      .prepare(
        `SELECT l.*, p.display_name AS sender_name, p.role AS sender_role
         FROM love_letters l
         JOIN profiles p ON p.id = l.sender_id
         WHERE l.room_id = ?
         ORDER BY l.created_at DESC`,
      )
      .all(roomId) as Array<{
      id: string;
      room_id: string;
      sender_id: string;
      sender_name: string;
      sender_role: CoupleRole;
      receiver_id: string | null;
      title: string;
      content: string;
      is_read: number;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      roomId: r.room_id,
      senderId: r.sender_id,
      senderName: r.sender_name,
      senderRole: r.sender_role,
      receiverId: r.receiver_id,
      title: r.title,
      content: r.content,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    }));
  }

  public createLoveLetter(input: {
    roomId: string;
    senderId: string;
    title: string;
    content: string;
  }): LoveLetter {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const partner = this.db
      .prepare('SELECT user_id FROM couple_members WHERE room_id = ? AND user_id != ?')
      .get(input.roomId, input.senderId) as { user_id: string } | undefined;

    this.db
      .prepare(
        `INSERT INTO love_letters (id, room_id, sender_id, receiver_id, title, content, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      )
      .run(id, input.roomId, input.senderId, partner?.user_id ?? null, input.title, input.content, now);

    const sender = this.db
      .prepare('SELECT display_name, role FROM profiles WHERE id = ?')
      .get(input.senderId) as { display_name: string; role: CoupleRole };

    return {
      id,
      roomId: input.roomId,
      senderId: input.senderId,
      senderName: sender.display_name,
      senderRole: sender.role,
      receiverId: partner?.user_id ?? null,
      title: input.title,
      content: input.content,
      isRead: false,
      createdAt: now,
    };
  }

  public markLetterRead(roomId: string, letterId: string): void {
    this.db
      .prepare('UPDATE love_letters SET is_read = 1 WHERE id = ? AND room_id = ?')
      .run(letterId, roomId);
  }

  public getVoiceMessages(roomId: string): VoiceMessage[] {
    const rows = this.db
      .prepare(
        `SELECT v.*, p.display_name AS sender_name, p.role AS sender_role
         FROM voice_messages v
         JOIN profiles p ON p.id = v.sender_id
         WHERE v.room_id = ?
         ORDER BY v.created_at DESC`,
      )
      .all(roomId) as Array<{
      id: string;
      room_id: string;
      sender_id: string;
      sender_name: string;
      sender_role: CoupleRole;
      storage_path: string;
      duration_sec: number;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      roomId: r.room_id,
      senderId: r.sender_id,
      senderName: r.sender_name,
      senderRole: r.sender_role,
      storagePath: r.storage_path,
      durationSec: r.duration_sec,
      createdAt: r.created_at,
    }));
  }

  public createVoiceMessage(input: {
    roomId: string;
    senderId: string;
    storagePath: string;
    durationSec: number;
  }): VoiceMessage {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO voice_messages (id, room_id, sender_id, storage_path, duration_sec, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, input.roomId, input.senderId, input.storagePath, input.durationSec, now);

    const sender = this.db
      .prepare('SELECT display_name, role FROM profiles WHERE id = ?')
      .get(input.senderId) as { display_name: string; role: CoupleRole };

    return {
      id,
      roomId: input.roomId,
      senderId: input.senderId,
      senderName: sender.display_name,
      senderRole: sender.role,
      storagePath: input.storagePath,
      durationSec: input.durationSec,
      createdAt: now,
    };
  }

  public getSettings(roomId: string): RoomSettings {
    const row = this.db
      .prepare('SELECT * FROM room_settings WHERE room_id = ?')
      .get(roomId) as {
      room_id: string;
      anniversary_date: string;
      relationship_start_date: string;
      background_music: number;
      environment_mode: EnvironmentMode;
      gift_discovered: number;
      gift_message: string;
    };

    return {
      roomId: row.room_id,
      anniversaryDate: row.anniversary_date,
      relationshipStartDate: row.relationship_start_date,
      backgroundMusic: Boolean(row.background_music),
      environmentMode: row.environment_mode,
      giftDiscovered: Boolean(row.gift_discovered),
      giftMessage: row.gift_message,
    };
  }

  public updateSettings(
    roomId: string,
    patch: Partial<{
      anniversaryDate: string;
      relationshipStartDate: string;
      backgroundMusic: boolean;
      environmentMode: EnvironmentMode;
      giftDiscovered: boolean;
      giftMessage: string;
    }>,
  ): RoomSettings {
    const cur = this.getSettings(roomId);
    this.db
      .prepare(
        `UPDATE room_settings
         SET anniversary_date = ?, relationship_start_date = ?, background_music = ?,
             environment_mode = ?, gift_discovered = ?, gift_message = ?
         WHERE room_id = ?`,
      )
      .run(
        patch.anniversaryDate ?? cur.anniversaryDate,
        patch.relationshipStartDate ?? cur.relationshipStartDate,
        patch.backgroundMusic !== undefined ? (patch.backgroundMusic ? 1 : 0) : cur.backgroundMusic ? 1 : 0,
        patch.environmentMode ?? cur.environmentMode,
        patch.giftDiscovered !== undefined ? (patch.giftDiscovered ? 1 : 0) : cur.giftDiscovered ? 1 : 0,
        patch.giftMessage ?? cur.giftMessage,
        roomId,
      );
    return this.getSettings(roomId);
  }
}
