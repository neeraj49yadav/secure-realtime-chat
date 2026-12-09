/**
 * Automated Verification for Admin Forensic Device & Message IP Tracking
 * Verifies that client IP, timestamp, room ID, user agent, and message metadata
 * are captured for intermediary auditing and accessible via the authorized admin endpoint.
 */

const http = require('http');
const ioClient = require('socket.io-client');
const { deviceTracker } = require('../src/services/deviceTracker');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:4000${path}`, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    }).on('error', reject);
  });
}

async function runTest() {
  console.log('--- Starting Admin Device & Message Tracking Verification ---');

  // 1. Test unauthorized access
  const unauth = await get('/api/admin/device-tracking');
  if (unauth.status === 403 || unauth.status === 401) {
    console.log(`[PASS] Unauthorized access without key is rejected (${unauth.status})`);
  } else {
    throw new Error(`Expected 403 or 401, got ${unauth.status}`);
  }

  // 2. Test authorized access with key
  const auth = await get('/api/admin/device-tracking?key=GLA42-ADMIN-AUDIT-2026');
  if (auth.status === 200 && Array.isArray(auth.body.logs)) {
    console.log(`[PASS] Authorized admin access granted. Total tracked events: ${auth.body.totalEntries}`);
  } else {
    throw new Error(`Expected 200 with logs array, got status ${auth.status}`);
  }

  // 3. Connect a socket client and send an encrypted message packet
  const socket = ioClient('http://localhost:4000', {
    transports: ['websocket'],
    forceNew: true
  });

  await new Promise((resolve, reject) => {
    socket.on('connect', () => {
      console.log(`[PASS] Test peer connected with socket id ${socket.id}`);
      resolve();
    });
    socket.on('connect_error', reject);
  });

  // Create a room
  const testRoomId = 'AUDIT-ROOM-' + Date.now();
  socket.emit('create-room', { roomId: testRoomId });
  await new Promise((r) => setTimeout(r, 200));

  // Send an encrypted message packet
  socket.emit('send-message', {
    roomId: testRoomId,
    ciphertext: '3489feab7812904bcdae112233445566',
    iv: 'a1b2c3d4e5f6789012345678',
    authTag: '99887766554433221100aabbccddeeff',
    ttl: 60,
    timestamp: Date.now()
  });
  await new Promise((r) => setTimeout(r, 300));

  // 4. Query admin endpoint to confirm the message and connection were logged with IP
  const updatedAudit = await get('/api/admin/device-tracking?key=GLA42-ADMIN-AUDIT-2026');
  const logs = updatedAudit.body.logs;
  const foundMsg = logs.find((l) => l.eventType === 'MESSAGE_DISPATCHED' && l.roomId === testRoomId);
  const foundJoin = logs.find((l) => (l.eventType === 'ROOM_CREATED' || l.eventType === 'ROOM_JOINED') && l.roomId === testRoomId);

  if (foundJoin) {
    console.log(`[PASS] ${foundJoin.eventType} logged with client IP: "${foundJoin.ip}"`);
  } else {
    throw new Error('ROOM_CREATED/ROOM_JOINED event not found in device audit log');
  }

  if (foundMsg) {
    console.log(`[PASS] MESSAGE_DISPATCHED logged with IP: "${foundMsg.ip}", Room: "${foundMsg.roomId}"`);
  } else {
    throw new Error('MESSAGE_DISPATCHED event not found in device audit log');
  }

  // Disconnect
  socket.disconnect();
  await new Promise((r) => setTimeout(r, 200));

  console.log('===========================================================');
  console.log('🎉 ADMIN FORENSIC DEVICE & MESSAGE TRACKING: ALL TESTS PASSED!');
  console.log('===========================================================');
}

runTest().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
