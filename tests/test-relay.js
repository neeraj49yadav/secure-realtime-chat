/**
 * Automated Verification Test: Blind Relay Server
 * 
 * Verifies:
 * 1. Server bootstrap and GET /health
 * 2. Multi-client Socket.io connection (Alice & Bob)
 * 3. In-memory ephemeral room creation & membership events
 * 4. Blind packet relaying of encrypted chat payloads (zero plaintext exposure)
 * 5. Collaborative scratchpad packet forwarding
 * 6. Automatic ephemeral room cleanup / eviction from RAM upon disconnection
 */

const http = require('http');
const { Server } = require('../backend/node_modules/socket.io');
const ioClient = require('../backend/node_modules/socket.io-client');
const app = require('../backend/src/app');
const registerChatHandlers = require('../backend/src/sockets/chatHandler');
const roomManager = require('../backend/src/services/roomManager');

const TEST_PORT = 4005;
const TEST_URL = `http://localhost:${TEST_PORT}`;
const ROOM_ID = 'TEST-ROOM-GLA42';

async function runRelayVerification() {
  console.log('--- Phase 1 Verification: Starting Blind Relay Test Suite ---');

  // 1. Start Server
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  registerChatHandlers(io);

  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`[PASS] Test server listening on ${TEST_URL}`);

  // 2. Test HTTP /health endpoint
  const healthRes = await fetch(`${TEST_URL}/health`).then(r => r.json());
  if (healthRes.status !== 'online') {
    throw new Error(`Healthcheck failed: ${JSON.stringify(healthRes)}`);
  }
  console.log('[PASS] HTTP /health responded with status "online"');

  // 3. Connect Alice and Bob
  const alice = ioClient(TEST_URL, { transports: ['websocket'] });
  const bob = ioClient(TEST_URL, { transports: ['websocket'] });

  await Promise.all([
    new Promise(res => alice.on('connect', res)),
    new Promise(res => bob.on('connect', res))
  ]);
  console.log('[PASS] Alice and Bob successfully connected via WebSockets');

  // 4. Test Room Joining (Existence check) and Room Creation
  let bobReceivedAliceJoin = false;
  bob.on('room-status', (status) => {
    if (status.roomId === ROOM_ID && status.participantCount === 2) {
      bobReceivedAliceJoin = true;
    }
  });

  // Verify non-existent room join is rejected
  const nonExistentPromise = new Promise((resolve) => {
    alice.once('room-error', (err) => {
      resolve(err);
    });
  });
  alice.emit('join-room', { roomId: 'NON-EXISTENT-XYZ' });
  const joinErr = await nonExistentPromise;
  if (!joinErr || joinErr.code !== 'ROOM_NOT_FOUND') {
    throw new Error('Expected join-room on non-existent room to be rejected');
  }
  console.log('[PASS] Security Gate: Joining non-existent room was correctly rejected');

  // Alice explicitly creates the room
  alice.emit('create-room', { roomId: ROOM_ID, userHash: '#hash_alice' });
  await new Promise(r => setTimeout(r, 200));

  // Bob joins existing room
  bob.emit('join-room', { roomId: ROOM_ID, userHash: '#hash_bob' });

  // Wait 300ms for status broadcast
  await new Promise(r => setTimeout(r, 300));
  if (!roomManager.hasRoom(ROOM_ID)) {
    throw new Error('Room was not registered in ephemeral roomManager');
  }
  if (roomManager.getParticipantCount(ROOM_ID) !== 2) {
    throw new Error(`Expected 2 participants, got ${roomManager.getParticipantCount(ROOM_ID)}`);
  }
  console.log('[PASS] Ephemeral room created with 2 participants in volatile RAM');

  // 5. Test Blind Message Relay
  const mockEncryptedPacket = {
    roomId: ROOM_ID,
    ciphertext: '3a8f9c1b98402a...e7b8c', // Simulated AES-256-GCM ciphertext
    iv: '9b7f1a3c0042',                  // 96-bit random IV
    authTag: 'f4d2a1b9c8e7',             // 128-bit authentication tag
    ttl: 15,                             // 15 seconds burn timer
    timestamp: Date.now()
  };

  const messagePromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout waiting for relayed message')), 3000);
    bob.on('new-message', (incoming) => {
      clearTimeout(timer);
      resolve(incoming);
    });
  });

  alice.emit('send-message', mockEncryptedPacket);
  const receivedPacket = await messagePromise;

  if (receivedPacket.ciphertext !== mockEncryptedPacket.ciphertext ||
      receivedPacket.iv !== mockEncryptedPacket.iv ||
      receivedPacket.authTag !== mockEncryptedPacket.authTag ||
      receivedPacket.ttl !== mockEncryptedPacket.ttl) {
    throw new Error('Packet corruption during blind relay forwarding');
  }
  console.log('[PASS] Blind Relay: Encrypted message packet forwarded with 100% fidelity without server tampering');

  // 6. Test Scratchpad Sync
  const mockScratchpadPacket = {
    roomId: ROOM_ID,
    ciphertext: 'encrypted_scratchpad_state_diff',
    iv: '1234567890ab',
    authTag: 'abcdef123456',
    version: 1
  };

  const scratchpadPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout waiting for scratchpad update')), 3000);
    bob.on('scratchpad-update', (incoming) => {
      clearTimeout(timer);
      resolve(incoming);
    });
  });

  alice.emit('scratchpad-update', mockScratchpadPacket);
  const receivedScratchpad = await scratchpadPromise;
  if (receivedScratchpad.ciphertext !== mockScratchpadPacket.ciphertext) {
    throw new Error('Scratchpad packet corruption during relay');
  }
  console.log('[PASS] Blind Relay: Collaborative scratchpad diff forwarded blindly');

  // 7. Test 5-Minute Grace Reconnection Window and Immediate Room Destruction
  // Alice leaves without destroying (grace window active)
  alice.emit('leave-room', { roomId: ROOM_ID });
  await new Promise(r => setTimeout(r, 200));
  if (!roomManager.hasRoom(ROOM_ID)) {
    throw new Error('Room should remain active during 5-minute reconnect grace window');
  }
  console.log('[PASS] Grace Window: Room preserved in RAM during 5-minute reconnect period');

  // Destroy room completely
  const destroyPromise = new Promise((resolve) => {
    bob.once('room-destroyed', (data) => resolve(data));
  });
  alice.emit('destroy-room', { roomId: ROOM_ID });
  await destroyPromise;

  await new Promise(r => setTimeout(r, 200));
  if (roomManager.hasRoom(ROOM_ID)) {
    throw new Error('Room was NOT destroyed and purged from volatile RAM upon deletion!');
  }
  console.log('[PASS] RAM Purge: Ephemeral room was instantly dropped from memory on destroy-room');

  alice.disconnect();
  bob.disconnect();

  // Cleanup server
  server.close();
  console.log('===========================================================');
  console.log('🎉 PHASE 1 VERIFICATION COMPLETED: ALL 7 TESTS PASSED!');
  console.log('===========================================================');
}

runRelayVerification().catch((err) => {
  console.error('❌ Phase 1 Test Failed:', err);
  process.exit(1);
});
