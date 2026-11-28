import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areBothOnBalcony,
  arePlayersInInteractionRange,
  computeAnniversaryCountdown,
  computeUpdatedStats,
  detectRoomZone,
  formatInteractionBanner,
  getDefaultPartnerSpot,
  isPointInsideWalkableWorld,
  MEMORY_FRAME_PLACEMENTS,
  resolveAvatarMovement,
  ROOM_TELEPORT_POINTS,
  SEAT_ANCHORS,
} from './houseLogic';
import { registerSchema, type RelationshipStats } from '../types';

test('all 20 memory frames are defined with unique slot indexes 1..20', () => {
  assert.equal(MEMORY_FRAME_PLACEMENTS.length, 20);
  const slots = new Set(MEMORY_FRAME_PLACEMENTS.map((m) => m.slotIndex));
  assert.equal(slots.size, 20);
  for (let i = 1; i <= 20; i++) {
    assert.ok(slots.has(i), `Missing memory slot ${i}`);
  }
});

test('all room teleport points are walkable and resolve to their respective room zone', () => {
  for (const [room, pt] of Object.entries(ROOM_TELEPORT_POINTS)) {
    assert.equal(isPointInsideWalkableWorld(pt.x, pt.z), true, `${room} spawn not walkable`);
    assert.equal(detectRoomZone(pt.x, pt.z), room);
  }
});

test('open-concept Grand Hall allows continuous walking across Lounge, Memory Wall, Bedroom Suite, Balcony, Garden, and Dance Floor', () => {
  // Walk north into Memory Wall anywhere across wide open threshold
  assert.equal(isPointInsideWalkableWorld(0, -5.8), true);
  assert.equal(isPointInsideWalkableWorld(5.0, -5.8), true);
  // Walk north-west onto Balcony through French door x=-4.8
  assert.equal(isPointInsideWalkableWorld(-4.8, -5.8), true);
  // Walk east directly into Bedroom Suite or Dance Floor without interior walls
  assert.equal(isPointInsideWalkableWorld(7.7, -4.5), true);
  assert.equal(isPointInsideWalkableWorld(7.7, -2.2), true);
  assert.equal(isPointInsideWalkableWorld(7.7, 3.4), true);
  // Walk seamlessly between Bedroom Suite and Dance Floor (z=0.5)
  assert.equal(isPointInsideWalkableWorld(10.5, 0.5), true);
  // Walk west into Romantic Garden through z=3.4
  assert.equal(isPointInsideWalkableWorld(-7.7, 3.4), true);
});

test('wall sliding prevents clipping into obstacles while allowing orthogonal motion', () => {
  const moved = resolveAvatarMovement(0, 4.5, 0, 12.0);
  assert.equal(moved.z, 4.5);
});

test('couple kiss counters increment separately for boyfriend and girlfriend and format accurate banners', () => {
  const base: RelationshipStats = {
    roomId: 'r1',
    boyfriendKisses: 0,
    girlfriendKisses: 0,
    totalKisses: 0,
    totalHugs: 0,
    totalDances: 0,
    totalTimeSeconds: 0,
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const afterGf = computeUpdatedStats(base, 'kiss', 'girlfriend');
  assert.equal(afterGf.girlfriendKisses, 1);
  assert.equal(afterGf.boyfriendKisses, 0);
  assert.equal(afterGf.totalKisses, 1);
  assert.equal(formatInteractionBanner('kiss', 'girlfriend', 'Aria'), 'She stole a kiss! ❤️');

  const afterBf = computeUpdatedStats(afterGf, 'kiss', 'boyfriend');
  assert.equal(afterBf.boyfriendKisses, 1);
  assert.equal(afterBf.girlfriendKisses, 1);
  assert.equal(afterBf.totalKisses, 2);
  assert.equal(formatInteractionBanner('kiss', 'boyfriend', 'Liam'), 'He stole a kiss! ❤️');

  const afterHug = computeUpdatedStats(afterBf, 'hug', 'boyfriend');
  assert.equal(afterHug.totalHugs, 1);
  const afterDance = computeUpdatedStats(afterHug, 'dance', 'girlfriend');
  assert.equal(afterDance.totalDances, 1);
});

test('proximity checks and balcony together detection work accurately', () => {
  assert.equal(arePlayersInInteractionRange({ x: 0, z: 0 }, { x: 1.5, z: 1.5 }), true);
  assert.equal(arePlayersInInteractionRange({ x: 0, z: 0 }, { x: 5, z: 0 }), false);

  assert.equal(areBothOnBalcony({ x: -7, z: -9 }, { x: -8.5, z: -10 }), true);
  assert.equal(areBothOnBalcony({ x: -7, z: -9 }, { x: 0, z: 0 }), false);
});


test('registerSchema enforces Boyfriend-create, Girlfriend-join, and supports full invite URLs', () => {
  const createValid = registerSchema.safeParse({
    username: 'noah_test',
    password: 'password123',
    displayName: 'Noah',
    role: 'boyfriend',
    mode: 'create',
    roomName: 'Our Forever Home',
    inviteCode: '',
  });
  assert.equal(createValid.success, true);

  const createAsGirlfriend = registerSchema.safeParse({
    username: 'mia_test',
    password: 'password123',
    displayName: 'Mia',
    role: 'girlfriend',
    mode: 'create',
    roomName: 'Our Forever Home',
  });
  assert.equal(createAsGirlfriend.success, false);

  const joinInvalid = registerSchema.safeParse({
    username: 'mia_test',
    password: 'password123',
    displayName: 'Mia',
    role: 'girlfriend',
    mode: 'join',
    inviteCode: '',
  });
  assert.equal(joinInvalid.success, false);

  const joinAsBoyfriend = registerSchema.safeParse({
    username: 'other_bf',
    password: 'password123',
    displayName: 'Leo',
    role: 'boyfriend',
    mode: 'join',
    inviteCode: 'ABCD1234EFGH5678',
  });
  assert.equal(joinAsBoyfriend.success, false);

  const joinWithUrl = registerSchema.safeParse({
    username: 'mia_test',
    password: 'password123',
    displayName: 'Mia',
    role: 'girlfriend',
    mode: 'join',
    inviteCode: 'https://example.com/?invite=ABCD1234EFGH5678',
  });
  assert.equal(joinWithUrl.success, true);
});

test('anniversary countdown computes days together and next anniversary properly', () => {
  const now = new Date('2026-11-27T12:00:00Z');
  const res = computeAnniversaryCountdown('2024-11-27', '2024-12-07', now);
  assert.equal(res.daysTogether, 730);
  assert.equal(res.daysUntilNextAnniversary, 10);
  assert.equal(res.nextAnniversaryYearCount, 2);
});

test('seat anchors exclude sofa and bed while preserving balcony and garden bench', () => {
  assert.equal(
    SEAT_ANCHORS.some((s) => s.id.startsWith('sofa') || s.id.startsWith('bed')),
    false,
  );
  assert.equal(
    SEAT_ANCHORS.some((s) => s.room === 'Balcony'),
    true,
  );
  assert.equal(
    SEAT_ANCHORS.some((s) => s.room === 'Romantic Garden'),
    true,
  );
});

test('default partner idle spots sit on clear walkable lounge floor until partners walk close', () => {
  const gfSpot = getDefaultPartnerSpot('girlfriend');
  const bfSpot = getDefaultPartnerSpot('boyfriend');
  assert.equal(isPointInsideWalkableWorld(gfSpot.x, gfSpot.z), true);
  assert.equal(isPointInsideWalkableWorld(bfSpot.x, bfSpot.z), true);

  const bfSpawn = { x: -1.1, z: 3.6 };
  const gfSpawn = { x: 1.1, z: 3.6 };
  assert.equal(arePlayersInInteractionRange(bfSpawn, gfSpot), false);
  assert.equal(arePlayersInInteractionRange(gfSpawn, bfSpot), false);
  assert.equal(arePlayersInInteractionRange({ x: 0.6, z: 1.0 }, gfSpot), true);
});

