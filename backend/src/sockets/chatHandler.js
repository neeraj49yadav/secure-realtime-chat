const roomManager = require('../services/roomManager');
const auditLogger = require('../services/auditLogger');
const deviceTracker = require('../services/deviceTracker');
const dailyLogger = require('../services/dailyLogger');

// Rate Limiting Protection (Prevent socket flooding)
const messageRateLimits = new Map();
const MAX_MESSAGES_PER_SEC = 10;
const RATE_LIMIT_WINDOW_MS = 1000;

module.exports = function registerChatHandlers(io) {
  io.on('connection', (socket) => {
    // Record device connection in deviceTracker & daily date-separated log
    deviceTracker.logDeviceEvent(socket, 'DEVICE_CONNECTED');
    dailyLogger.logUserConnected(socket);

    // 0. Multi-Device User Account Session Synchronization
    socket.on('register-user-session', ({ userHash }) => {
      if (!userHash) return;
      socket.join(`user:${userHash}`);
      const activeRooms = roomManager.getActiveRoomsForUser(userHash);
      socket.emit('user-active-rooms', { activeRooms });
    });

    socket.on('get-user-active-rooms', ({ userHash }) => {
      if (!userHash) return;
      const activeRooms = roomManager.getActiveRoomsForUser(userHash);
      socket.emit('user-active-rooms', { activeRooms });
    });

    // 1A. Explicit Create Ephemeral Room (Registers Creator)
    socket.on('create-room', ({ roomId, userHash }) => {
      if (!roomId || typeof roomId !== 'string') {
        socket.emit('room-error', { code: 'INVALID_ROOM_ID', message: 'Invalid room ID provided.' });
        return;
      }

      socket.join(roomId);
      if (userHash) {
        socket.join(`user:${userHash}`);
      }
      const res = roomManager.createRoom(roomId, socket.id, userHash);

      auditLogger.logSecurityEvent('PEER_CREATED_EPHEMERAL_ROOM', { roomId, socketId: socket.id });
      deviceTracker.logDeviceEvent(socket, 'ROOM_CREATED', { roomId });
      dailyLogger.logRoomJoined(socket, roomId, 1);

      socket.emit('room-status', {
        roomId,
        participantCount: 1,
        isCreator: true,
        event: 'room-created',
        timestamp: Date.now()
      });

      // Synchronize with any other device logged in with the same user account
      if (userHash) {
        socket.to(`user:${userHash}`).emit('sync-user-room', {
          roomId,
          isCreator: true,
          action: 'created',
          timestamp: Date.now()
        });
      }
    });

    // 1B. Join Existing Ephemeral Room (Verifies Existence)
    socket.on('join-room', ({ roomId, userHash }) => {
      if (!roomId || typeof roomId !== 'string') {
        socket.emit('room-error', { code: 'INVALID_ROOM_ID', message: 'Invalid room ID provided.' });
        return;
      }

      if (!roomManager.hasRoom(roomId)) {
        auditLogger.logSecurityEvent('JOIN_NONEXISTENT_ROOM_ATTEMPT', { roomId, socketId: socket.id });
        socket.emit('room-error', {
          code: 'ROOM_NOT_FOUND',
          message: `Room "${roomId}" does not exist or has expired. Ask host to create it first.`
        });
        return;
      }

      socket.join(roomId);
      if (userHash) {
        socket.join(`user:${userHash}`);
      }
      const res = roomManager.joinRoom(roomId, socket.id, userHash);

      auditLogger.logSecurityEvent('PEER_JOINED_EPHEMERAL_ROOM', {
        roomId,
        participantCount: res.participantCount
      });

      deviceTracker.logDeviceEvent(socket, 'ROOM_JOINED', {
        roomId,
        participantCount: res.participantCount
      });

      dailyLogger.logRoomJoined(socket, roomId, res.participantCount);

      // Notify joining socket
      socket.emit('room-status', {
        roomId,
        participantCount: res.participantCount,
        isCreator: res.isCreator,
        event: 'joined-success',
        timestamp: Date.now()
      });

      // Notify all other sockets in the room with distinct participant count
      socket.to(roomId).emit('room-status', {
        roomId,
        participantCount: res.participantCount,
        event: 'peer-joined',
        timestamp: Date.now()
      });
    });

    // 2. Blind Relay: Encrypted Message Dispatch
    socket.on('send-message', (payload) => {
      const { roomId, ciphertext, iv, authTag, ttl, timestamp, messageText, text, sender, senderMasked, senderUserHash } = payload || {};

      if (!roomId || !ciphertext) {
        return;
      }

      // Payload sanity limits (Max 8MB per payload for encrypted photos & audio)
      if (ciphertext.length > 8388608) {
        socket.emit('error-message', { message: 'Payload size exceeds 8MB limit.' });
        return;
      }

      // Rate limit check per socket
      const now = Date.now();
      const userTimes = messageRateLimits.get(socket.id) || [];
      const socketMsgTimes = userTimes.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      messageRateLimits.set(socket.id, socketMsgTimes);

      if (socketMsgTimes.length >= MAX_MESSAGES_PER_SEC) {
        auditLogger.logSecurityEvent('RATE_LIMIT_BREACH', {
          socketId: socket.id,
          msgRate: socketMsgTimes.length
        });
        socket.emit('error-message', { message: 'Rate limit exceeded. Slow down.' });
        return;
      }
      socketMsgTimes.push(now);

      const msgTimestamp = timestamp || Date.now();

      // Log device IP with message packet for forensic tracking
      deviceTracker.logDeviceEvent(socket, 'MESSAGE_DISPATCHED', {
        roomId,
        packet: {
          ciphertext,
          iv,
          authTag,
          ttl: ttl || 0,
          timestamp: msgTimestamp
        }
      });

      // Daily date-separated log entry with visible message content & sender
      const loggedMessage = messageText || text || '';
      const loggedSender = sender || senderMasked || '';
      dailyLogger.logMessageSent(socket, roomId, ttl || 0, ciphertext.length, loggedMessage, loggedSender);

      // Forward to room participants (including senderUserHash for multi-device sync)
      socket.to(roomId).emit('new-message', {
        ciphertext,
        iv,
        authTag,
        ttl: ttl || 0,
        timestamp: msgTimestamp,
        senderSocketId: socket.id,
        senderUserHash: senderUserHash || ''
      });
    });

    // 3. Blind Relay: Ephemeral Typing Indicator
    socket.on('typing-status', ({ roomId, isTyping }) => {
      if (!roomId) return;
      socket.to(roomId).emit('peer-typing', {
        isTyping: Boolean(isTyping),
        senderSocketId: socket.id
      });
    });

    // 3B. Blind Relay: Ephemeral Scratchpad Diff
    socket.on('scratchpad-update', (payload) => {
      const { roomId } = payload || {};
      if (!roomId) return;
      socket.to(roomId).emit('scratchpad-update', payload);
    });

    // 4. Explicit Leave Room
    socket.on('leave-room', ({ roomId }) => {
      if (!roomId) return;
      socket.leave(roomId);
      const remainingCount = roomManager.leaveRoom(roomId, socket.id, io);

      deviceTracker.logDeviceEvent(socket, 'ROOM_LEFT', { roomId, remainingCount });
      dailyLogger.logRoomLeft(socket, roomId, remainingCount);

      if (remainingCount > 0) {
        io.to(roomId).emit('room-status', {
          roomId,
          participantCount: remainingCount,
          event: 'peer-left',
          timestamp: Date.now()
        });
      } else {
        auditLogger.logSecurityEvent('ROOM_AUTO_EVICTED_RAM_CLEARED', { roomId });
      }
    });

    // 5. Emergency Data Erasure & Room Destruction
    socket.on('destroy-room', ({ roomId }) => {
      if (!roomId) return;
      auditLogger.logSecurityEvent('DPDP_SECTION_12_EMERGENCY_ERASURE_TRIGGERED', { roomId });
      deviceTracker.logDeviceEvent(socket, 'ROOM_ERASED', { roomId });
      dailyLogger.logRoomDestroyed(roomId, 'host-room-deletion');

      const room = roomManager.rooms?.get(roomId);
      const userHash = room?.creatorUserHash || room?.socketUserMap?.get(socket.id);

      io.to(roomId).emit('room-destroyed', {
        roomId,
        reason: 'Room was deleted and securely wiped by the host.',
        timestamp: Date.now()
      });

      if (userHash) {
        socket.to(`user:${userHash}`).emit('sync-user-room', {
          roomId,
          action: 'destroyed',
          timestamp: Date.now()
        });
      }

      roomManager.destroyRoom(roomId);
    });

    // 6. Handle Disconnection & Room Eviction
    socket.on('disconnecting', () => {
      const rooms = roomManager.getRoomsForSocket(socket.id);
      for (const roomId of rooms) {
        const remaining = roomManager.leaveRoom(roomId, socket.id, io);
        deviceTracker.logDeviceEvent(socket, 'DEVICE_DISCONNECTED', { roomId, remaining });
        dailyLogger.logRoomLeft(socket, roomId, remaining);

        if (remaining > 0) {
          socket.to(roomId).emit('room-status', {
            roomId,
            participantCount: remaining,
            event: 'peer-disconnected',
            timestamp: Date.now()
          });
        } else {
          auditLogger.logSecurityEvent('ROOM_AUTO_EVICTED_RAM_CLEARED', { roomId });
        }
      }
      dailyLogger.logUserDisconnected(socket);
    });
  });
};
