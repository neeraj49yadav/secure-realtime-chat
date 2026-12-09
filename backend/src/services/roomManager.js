/**
 * Ephemeral In-Memory Room Manager
 * 
 * Guarantees:
 * 1. Zero Persistence: All room records reside strictly in volatile RAM.
 * 2. Zero Knowledge: Never stores messages, ciphertexts, or encryption keys.
 * 3. 5-Minute Grace Reconnection: Keeps rooms active for 5 minutes after last exit before eviction.
 * 4. Creator Ownership & 5-Minute Handover: If host leaves, host has 5 minutes to return.
 *    If host does not return within 5 minutes, host privileges transfer to the 2nd member who joined.
 */

const dailyLogger = require('./dailyLogger');

class EphemeralRoomManager {
  constructor() {
    // Map<roomId, RoomData>
    this.rooms = new Map();
    // Map<socketId, Set<roomId>>
    this.socketToRooms = new Map();
    // Map<userHash, Set<roomId>> - Tracks active rooms per user identity across multiple devices
    this.userToRooms = new Map();
  }

  /**
   * Explicitly creates a new room with a registered creator socket.
   */
  createRoom(roomId, socketId, userHash = '') {
    const creatorIdentifier = userHash || socketId;
    const socketUserMap = new Map();
    socketUserMap.set(socketId, creatorIdentifier);

    this.rooms.set(roomId, {
      participants: new Set([socketId]),
      socketUserMap,
      creatorSocketId: socketId,
      creatorUserHash: creatorIdentifier,
      hostDisconnectedAt: null,
      hostTransferTimer: null,
      // Track chronological join order to know who joined 2nd
      participantOrder: [{ socketId, userHash: creatorIdentifier, joinedAt: Date.now() }],
      createdAt: Date.now(),
      lastActive: Date.now(),
      graceExpiresAt: null
    });

    if (userHash) {
      if (!this.userToRooms.has(userHash)) this.userToRooms.set(userHash, new Set());
      this.userToRooms.get(userHash).add(roomId);
    }

    if (!this.socketToRooms.has(socketId)) {
      this.socketToRooms.set(socketId, new Set([roomId]));
    } else {
      this.socketToRooms.get(socketId).add(roomId);
    }

    return {
      success: true,
      participantCount: 1,
      isCreator: true
    };
  }

  /**
   * Joins an existing room. Fails if room does not exist.
   */
  joinRoom(roomId, socketId, userHash = '') {
    if (!this.rooms.has(roomId)) {
      return {
        success: false,
        error: 'ROOM_NOT_FOUND'
      };
    }

    const room = this.rooms.get(roomId);
    // If room was in 5-minute grace period after exit, reactivate it
    room.graceExpiresAt = null;
    room.participants.add(socketId);
    room.lastActive = Date.now();

    const joinerIdentifier = userHash || socketId;
    if (!room.socketUserMap) room.socketUserMap = new Map();
    room.socketUserMap.set(socketId, joinerIdentifier);

    if (userHash) {
      if (!this.userToRooms.has(userHash)) this.userToRooms.set(userHash, new Set());
      this.userToRooms.get(userHash).add(roomId);
    }

    // Check if the joining user is the host (creatorUserHash match OR creatorSocketId match)
    const isHost =
      (room.creatorUserHash && userHash && room.creatorUserHash === userHash) ||
      room.creatorSocketId === socketId;

    if (isHost) {
      // Original host is active! Cancel any 5-minute handover timer
      if (room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }
      room.hostDisconnectedAt = null;
      room.creatorSocketId = socketId;
    }

    // Maintain chronological joiner order
    const alreadyInOrder = room.participantOrder.some(
      (p) => (userHash && p.userHash === userHash) || p.socketId === socketId
    );
    if (!alreadyInOrder) {
      room.participantOrder.push({
        socketId,
        userHash: joinerIdentifier,
        joinedAt: Date.now()
      });
    } else {
      // Update socketId for this userHash in case of reconnect
      const entry = room.participantOrder.find(
        (p) => (userHash && p.userHash === userHash) || p.socketId === socketId
      );
      if (entry) entry.socketId = socketId;
    }

    if (!this.socketToRooms.has(socketId)) {
      this.socketToRooms.set(socketId, new Set([roomId]));
    } else {
      this.socketToRooms.get(socketId).add(roomId);
    }

    return {
      success: true,
      participantCount: this.getParticipantCount(roomId),
      isCreator: isHost
    };
  }

  /**
   * Legacy wrapper for backward compatibility
   */
  createOrJoinRoom(roomId, socketId, userHash = '') {
    if (!this.rooms.has(roomId)) {
      this.createRoom(roomId, socketId, userHash);
      return 1;
    }
    const res = this.joinRoom(roomId, socketId, userHash);
    return res.participantCount || 1;
  }

  leaveRoom(roomId, socketId, io = null) {
    let distinctCount = 0;
    if (this.rooms.has(roomId)) {
      const room = this.rooms.get(roomId);
      const departingUserHash = room.socketUserMap?.get(socketId);
      room.participants.delete(socketId);
      if (room.socketUserMap) room.socketUserMap.delete(socketId);
      room.lastActive = Date.now();
      distinctCount = this.getParticipantCount(roomId);

      // Check if the departing socket was the host
      const wasHost =
        (departingUserHash && room.creatorUserHash && departingUserHash === room.creatorUserHash) ||
        socketId === room.creatorSocketId;

      if (wasHost) {
        // Check if this same host still has another device/socket active in the room
        const hostStillPresentOnOtherDevice = Array.from(room.participants).some(
          (s) => room.socketUserMap?.get(s) === room.creatorUserHash
        );

        if (hostStillPresentOnOtherDevice) {
          // Host is still connected via their other device! Handover not needed.
          const otherHostSocket = Array.from(room.participants).find(
            (s) => room.socketUserMap?.get(s) === room.creatorUserHash
          );
          if (otherHostSocket) room.creatorSocketId = otherHostSocket;
          room.hostDisconnectedAt = null;
        } else {
          // Host is disconnected from all devices
          room.hostDisconnectedAt = Date.now();

          // If there are still other members in the room, start the 5-minute handover timer
          if (distinctCount > 0) {
            if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);

            console.log(`[RoomManager] Host left ${roomId}. Starting 5-minute host-handover timer.`);
            room.hostTransferTimer = setTimeout(() => {
              this.transferHostToNextMember(roomId, io);
            }, 5 * 60 * 1000); // 5 minutes
          }
        }
      }

      // 5-minute grace window for re-connection after entire room is empty
      if (distinctCount === 0) {
        room.graceExpiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
      }
    }

    if (this.socketToRooms.has(socketId)) {
      const userRooms = this.socketToRooms.get(socketId);
      userRooms.delete(roomId);
      if (userRooms.size === 0) {
        this.socketToRooms.delete(socketId);
      }
    }

    return distinctCount;
  }

  /**
   * Transfers Host to the 2nd member who joined after the host
   * (only called if host did not rejoin within 5 minutes)
   */
  transferHostToNextMember(roomId, io) {
    if (!this.rooms.has(roomId)) return;

    const room = this.rooms.get(roomId);

    // If host has already returned, cancel
    if (room.hostDisconnectedAt === null) return;

    // If no one is currently in the room, nothing to transfer to
    if (room.participants.size === 0) return;

    // Find the next member in chronological join order who is still active in room
    const nextMember = room.participantOrder.find(
      (p) => p.socketId !== room.creatorSocketId && room.participants.has(p.socketId)
    );

    if (nextMember) {
      const previousHost = room.creatorUserHash || room.creatorSocketId;
      room.creatorSocketId = nextMember.socketId;
      room.creatorUserHash = nextMember.userHash;
      room.hostDisconnectedAt = null;
      room.hostTransferTimer = null;

      console.log(`[RoomManager] Host transferred for ${roomId} to ${nextMember.socketId} (${nextMember.userHash})`);

      dailyLogger.logHostTransferred(roomId, nextMember.userHash || nextMember.socketId, previousHost);

      if (io) {
        // Notify the new host of their promotion
        io.to(nextMember.socketId).emit('host-promoted', {
          roomId,
          isCreator: true,
          message: 'You are now the Host of this room (previous host did not rejoin within 5 minutes).'
        });

        // Broadcast to the whole room
        io.to(roomId).emit('room-status', {
          roomId,
          participantCount: this.getParticipantCount(roomId),
          event: 'host-transferred',
          newHostSocketId: nextMember.socketId,
          timestamp: Date.now()
        });
      }
    }
  }

  destroyRoom(roomId) {
    if (!this.rooms.has(roomId)) return false;
    const room = this.rooms.get(roomId);
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.creatorUserHash && this.userToRooms.has(room.creatorUserHash)) {
      this.userToRooms.get(room.creatorUserHash).delete(roomId);
    }
    for (const socketId of room.participants) {
      const uHash = room.socketUserMap?.get(socketId);
      if (uHash && this.userToRooms.has(uHash)) {
        this.userToRooms.get(uHash).delete(roomId);
      }
      if (this.socketToRooms.has(socketId)) {
        this.socketToRooms.get(socketId).delete(roomId);
      }
    }
    this.rooms.delete(roomId);
    return true;
  }

  isCreator(roomId, socketId) {
    if (!this.rooms.has(roomId)) return false;
    const room = this.rooms.get(roomId);
    const uHash = room.socketUserMap?.get(socketId);
    if (uHash && room.creatorUserHash && uHash === room.creatorUserHash) {
      return true;
    }
    return room.creatorSocketId === socketId;
  }

  getRoomsForSocket(socketId) {
    if (!this.socketToRooms.has(socketId)) return [];
    return Array.from(this.socketToRooms.get(socketId));
  }

  /**
   * Returns distinct human participants in room (multiple devices of the same user count as 1)
   */
  getParticipantCount(roomId) {
    if (!this.rooms.has(roomId)) return 0;
    const room = this.rooms.get(roomId);
    const distinctUsers = new Set();
    for (const socketId of room.participants) {
      const uHash = room.socketUserMap?.get(socketId);
      distinctUsers.add(uHash || socketId);
    }
    return distinctUsers.size;
  }

  /**
   * Returns active rooms belonging to a userHash across any of their devices
   */
  getActiveRoomsForUser(userHash) {
    if (!userHash || !this.userToRooms.has(userHash)) return [];
    const roomIds = Array.from(this.userToRooms.get(userHash));
    const activeList = [];
    for (const rId of roomIds) {
      if (this.hasRoom(rId)) {
        const room = this.rooms.get(rId);
        activeList.push({
          roomId: rId,
          isCreator: room.creatorUserHash === userHash,
          participantCount: this.getParticipantCount(rId),
          createdAt: room.createdAt
        });
      }
    }
    return activeList;
  }

  hasRoom(roomId) {
    if (!this.rooms.has(roomId)) return false;
    const room = this.rooms.get(roomId);
    // If expired past grace period and empty, evict and return false
    if (room.graceExpiresAt && Date.now() > room.graceExpiresAt && room.participants.size === 0) {
      this.destroyRoom(roomId);
      return false;
    }
    return true;
  }

  getStats() {
    return {
      activeRooms: this.rooms.size,
      connectedSockets: this.socketToRooms.size
    };
  }

  cleanupStaleRooms(maxInactivityMs = 3600000) {
    const now = Date.now();
    let evictedCount = 0;
    for (const [roomId, room] of this.rooms.entries()) {
      const isPastGrace = room.graceExpiresAt && now > room.graceExpiresAt && room.participants.size === 0;
      const isInactive = now - room.lastActive > maxInactivityMs;

      if (isPastGrace || isInactive) {
        this.destroyRoom(roomId);
        evictedCount++;
      }
    }
    return evictedCount;
  }
}

module.exports = new EphemeralRoomManager();
