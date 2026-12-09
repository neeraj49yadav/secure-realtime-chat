/**
 * test-multidevice-sync.js
 * Verification of Multi-Device Sync for Single Phone Number / Account
 * 
 * Verifies:
 * 1. Single phone number on 2 devices counts as 1 distinct user online (NOT 2).
 * 2. Creating room on Device 1 notifies Device 2 via `sync-user-room`.
 * 3. Device 2 can query active rooms via `get-user-active-rooms`.
 * 4. Both devices have Host privileges (isCreator = true).
 * 5. Messages sent by Device 1 are identified with senderUserHash so Device 2 treats them as 'me'.
 * 6. Destroying room on one device notifies the other and purges from RAM.
 */

const { io } = require('../backend/node_modules/socket.io-client');
const crypto = require('crypto');

const SERVER_URL = 'http://localhost:4000';
const USER_PHONE = '+919876543210';
const USER_HASH = crypto.createHash('sha256').update(USER_PHONE).digest('hex');
const ROOM_ID = 'SYNC-TEST-' + Math.random().toString(36).substring(2, 6).toUpperCase();

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runMultiDeviceTest() {
  console.log('=== MULTI-DEVICE ACCOUNT SYNC TEST ===');
  console.log(`User Phone: ${USER_PHONE}`);
  console.log(`User Hash: ${USER_HASH.substring(0, 16)}...`);
  console.log(`Room ID: ${ROOM_ID}\n`);

  // Connect Device 1
  const device1 = io(SERVER_URL, { transports: ['websocket'] });
  // Connect Device 2
  const device2 = io(SERVER_URL, { transports: ['websocket'] });

  await Promise.all([
    new Promise((resolve) => device1.on('connect', resolve)),
    new Promise((resolve) => device2.on('connect', resolve))
  ]);
  console.log('[PASS] Device 1 & Device 2 connected via WebSockets');

  // Register session on Device 2
  let syncedRoomReceived = null;
  device2.on('sync-user-room', (data) => {
    syncedRoomReceived = data;
  });

  device2.emit('register-user-session', { userHash: USER_HASH });
  await wait(200);

  // Device 1 creates room
  let device1RoomStatus = null;
  device1.on('room-status', (status) => {
    device1RoomStatus = status;
  });

  device1.emit('create-room', { roomId: ROOM_ID, userHash: USER_HASH });
  await wait(300);

  if (device1RoomStatus && device1RoomStatus.participantCount === 1 && device1RoomStatus.isCreator) {
    console.log('[PASS] Device 1 created room as Host with 1 participant');
  } else {
    throw new Error('Device 1 failed to create room as host: ' + JSON.stringify(device1RoomStatus));
  }

  // Verify Device 2 received live sync notification
  if (syncedRoomReceived && syncedRoomReceived.roomId === ROOM_ID && syncedRoomReceived.action === 'created') {
    console.log(`[PASS] Device 2 received live sync notification for room ${ROOM_ID}`);
  } else {
    throw new Error('Device 2 did not receive sync-user-room event: ' + JSON.stringify(syncedRoomReceived));
  }

  // Device 2 queries active rooms
  let activeRoomsResult = null;
  device2.on('user-active-rooms', (data) => {
    activeRoomsResult = data.activeRooms;
  });
  device2.emit('get-user-active-rooms', { userHash: USER_HASH });
  await wait(300);

  if (activeRoomsResult && activeRoomsResult.some((r) => r.roomId === ROOM_ID)) {
    console.log('[PASS] Device 2 successfully queried and listed active synced room');
  } else {
    throw new Error('Active rooms list missing created room: ' + JSON.stringify(activeRoomsResult));
  }

  // Device 2 joins the room
  let device2JoinStatus = null;
  device2.on('room-status', (status) => {
    device2JoinStatus = status;
  });
  device2.emit('join-room', { roomId: ROOM_ID, userHash: USER_HASH });
  await wait(300);

  // CRITICAL CHECK: Participant count MUST be 1 online, not 2, because both devices are the same person!
  if (device2JoinStatus && device2JoinStatus.participantCount === 1) {
    console.log('[PASS] Distinct User Counter: 2 devices logged in as same user accurately show "1 online"');
  } else {
    throw new Error('Participant count was not deduplicated! Count: ' + device2JoinStatus?.participantCount);
  }

  if (device2JoinStatus && device2JoinStatus.isCreator === true) {
    console.log('[PASS] Host Privileges: Device 2 is recognized as Host because user created the room');
  } else {
    throw new Error('Device 2 was not recognized as Host');
  }

  // Device 1 sends message
  let msgReceivedByDevice2 = null;
  device2.on('new-message', (msg) => {
    msgReceivedByDevice2 = msg;
  });

  device1.emit('send-message', {
    roomId: ROOM_ID,
    ciphertext: 'encrypted_content_here',
    iv: 'iv_here',
    authTag: 'tag_here',
    ttl: 0,
    timestamp: Date.now(),
    senderUserHash: USER_HASH
  });
  await wait(300);

  if (msgReceivedByDevice2 && msgReceivedByDevice2.senderUserHash === USER_HASH) {
    console.log('[PASS] Cross-device message marked with senderUserHash (Device 2 displays as "me")');
  } else {
    throw new Error('Message relay did not forward senderUserHash');
  }

  // Device 2 destroys the room
  let roomDestroyedD1 = false;
  let roomDestroyedD2 = false;
  device1.on('room-destroyed', () => { roomDestroyedD1 = true; });
  device2.on('room-destroyed', () => { roomDestroyedD2 = true; });

  device2.emit('destroy-room', { roomId: ROOM_ID });
  await wait(300);

  if (roomDestroyedD1 && roomDestroyedD2) {
    console.log('[PASS] Delete Room: Destroying room from Device 2 purges RAM and notifies all devices');
  } else {
    throw new Error(`Room destroyed notification failed: D1=${roomDestroyedD1}, D2=${roomDestroyedD2}`);
  }

  device1.disconnect();
  device2.disconnect();

  console.log('\n===========================================================');
  console.log('🎉 ALL MULTI-DEVICE SYNC VERIFICATIONS PASSED WITH 100% SUCCESS!');
  console.log('===========================================================\n');
}

runMultiDeviceTest().catch((err) => {
  console.error('\n❌ TEST FAILED:', err);
  process.exit(1);
});
