import test from 'node:test';
import assert from 'node:assert/strict';
import { CoupleStore, createDatabase } from './db';

test('couple room creation, single-use invite join, strict roles, 2-member limit, and 20 seeded memories', () => {
  const db = createDatabase(':memory:');
  const store = new CoupleStore(db);

  // Only Boyfriend can create a new home
  assert.throws(() => {
    store.createCoupleRoomAndUser({
      username: 'gf_creator',
      password: 'password123',
      displayName: 'Aria',
      role: 'girlfriend',
      roomName: 'Blocked',
    });
  }, /CREATOR_MUST_BE_BOYFRIEND/);

  const bf = store.createCoupleRoomAndUser({
    username: 'bf_user',
    password: 'password123',
    displayName: 'Liam',
    role: 'boyfriend',
    roomName: 'Secret Haven',
  });

  assert.equal(bf.room.inviteCode.length, 16);
  assert.equal(bf.room.inviteUsed, false);

  const previewOpen = store.getInvitePreview(bf.room.inviteCode);
  assert.deepEqual(previewOpen, {
    status: 'available',
    roomName: 'Secret Haven',
    boyfriendName: 'Liam',
    availableRoles: ['girlfriend'],
  });

  const memories = store.getMemories(bf.room.id);
  assert.equal(memories.length, 20);
  assert.equal(memories[0].title, 'Our First Meeting');
  assert.equal(memories[19].title, 'Our Future Together');

  // Joining with boyfriend role via invite link must fail
  assert.throws(() => {
    store.joinCoupleRoomAndCreateUser({
      username: 'other_bf',
      password: 'password123',
      displayName: 'Noah',
      role: 'boyfriend',
      inviteCode: bf.room.inviteCode,
    });
  }, /JOINER_MUST_BE_GIRLFRIEND/);

  // Duplicate username must fail even when joining
  assert.throws(() => {
    store.joinCoupleRoomAndCreateUser({
      username: 'BF_USER',
      password: 'password123',
      displayName: 'Aria',
      role: 'girlfriend',
      inviteCode: bf.room.inviteCode,
    });
  }, /USERNAME_EXISTS/);

  // Girlfriend joins via private invite link/code
  const gf = store.joinCoupleRoomAndCreateUser({
    username: 'gf_user',
    password: 'password123',
    displayName: 'Aria',
    role: 'girlfriend',
    inviteCode: `https://ourforeverhome.app/?invite=${bf.room.inviteCode}`,
  });
  assert.equal(gf.room.id, bf.room.id);
  assert.equal(gf.room.inviteUsed, true);
  assert.equal(gf.room.inviteCode, '');

  // Invite preview now reports 'used' without leaking room details
  const previewUsed = store.getInvitePreview(bf.room.inviteCode);
  assert.deepEqual(previewUsed, {
    status: 'used',
    availableRoles: [],
  });

  // Third person trying to reuse the invite link is rejected
  assert.throws(() => {
    store.joinCoupleRoomAndCreateUser({
      username: 'intruder',
      password: 'password123',
      displayName: 'Eve',
      role: 'girlfriend',
      inviteCode: bf.room.inviteCode,
    });
  }, /INVITE_ALREADY_USED/);
});

test('transactional interaction prevents duplicate kiss counting on retry/reconnect', () => {
  const db = createDatabase(':memory:');
  const store = new CoupleStore(db);

  const bf = store.createCoupleRoomAndUser({
    username: 'bf_user',
    password: 'password123',
    displayName: 'Liam',
    role: 'boyfriend',
    roomName: 'Haven',
  });
  const gf = store.joinCoupleRoomAndCreateUser({
    username: 'gf_user',
    password: 'password123',
    displayName: 'Aria',
    role: 'girlfriend',
    inviteCode: bf.room.inviteCode,
  });

  const first = store.completeInteractionTransactional({
    eventId: 'kiss-evt-1',
    roomId: bf.room.id,
    initiatorId: gf.user.id,
    receiverId: bf.user.id,
    interactionType: 'kiss',
  });
  assert.equal(first.alreadyRecorded, false);
  assert.equal(first.stats.girlfriendKisses, 1);
  assert.equal(first.stats.boyfriendKisses, 0);
  assert.equal(first.stats.totalKisses, 1);
  assert.equal(first.bannerText, 'She stole a kiss! ❤️');

  // Duplicate eventId retry must NOT double increment
  const retry = store.completeInteractionTransactional({
    eventId: 'kiss-evt-1',
    roomId: bf.room.id,
    initiatorId: gf.user.id,
    receiverId: bf.user.id,
    interactionType: 'kiss',
  });
  assert.equal(retry.alreadyRecorded, true);
  assert.equal(retry.stats.girlfriendKisses, 1);
  assert.equal(retry.stats.totalKisses, 1);

  // Boyfriend initiates kiss
  const second = store.completeInteractionTransactional({
    eventId: 'kiss-evt-2',
    roomId: bf.room.id,
    initiatorId: bf.user.id,
    receiverId: gf.user.id,
    interactionType: 'kiss',
  });
  assert.equal(second.stats.boyfriendKisses, 1);
  assert.equal(second.stats.girlfriendKisses, 1);
  assert.equal(second.stats.totalKisses, 2);
  assert.equal(second.bannerText, 'He stole a kiss! ❤️');
});
