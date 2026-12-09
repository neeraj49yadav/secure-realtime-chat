import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { socketService } from '../services/socket';
import {
  encryptPayload,
  decryptPayload,
  deriveKeyFromRoomCode,
  computeSafetyFingerprint
} from '../services/crypto';
import {
  Message,
  EncryptedPayload,
  BurnOption,
  RoomState,
  RecentRoom,
  UserAccount
} from '../types';

export const STORAGE_KEY_RECENT_ROOMS = '@securechat_recent_rooms';

export function useCryptoRoom(currentUser?: UserAccount | null) {
  const [state, setState] = useState<RoomState>({
    roomId: '',
    keyHex: '',
    participantCount: 0,
    isConnected: false,
    messages: [],
    safetyFingerprint: undefined,
    isPeerTyping: false,
    isCreator: false,
    roomError: undefined
  });

  const [selectedTtl, setSelectedTtl] = useState<BurnOption>(15);
  const keyRef = useRef<string>('');
  const activeRoomRef = useRef<{ roomId: string; isCreator: boolean }>({ roomId: '', isCreator: false });
  const typingTimeoutRef = useRef<any>(null);

  useEffect(() => {
    keyRef.current = state.keyHex;
  }, [state.keyHex]);

  // Save room to 5-minute recent reconnect list
  const saveRecentRoom = async (roomId: string, keyHex: string, isCreator: boolean) => {
    if (!roomId) return;
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY_RECENT_ROOMS);
      const list: RecentRoom[] = stored ? JSON.parse(stored) : [];
      const updated = [
        { roomId, keyHex, isCreator, exitedAt: Date.now() },
        ...list.filter((r) => r.roomId !== roomId)
      ].slice(0, 5);
      await AsyncStorage.setItem(STORAGE_KEY_RECENT_ROOMS, JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save recent room:', e);
    }
  };

  // Remove room from recent reconnect list
  const removeRecentRoom = async (roomId: string) => {
    if (!roomId) return;
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY_RECENT_ROOMS);
      if (stored) {
        const list: RecentRoom[] = JSON.parse(stored);
        const filtered = list.filter((r) => r.roomId !== roomId);
        await AsyncStorage.setItem(STORAGE_KEY_RECENT_ROOMS, JSON.stringify(filtered));
      }
    } catch (e) {
      console.warn('Failed to remove recent room:', e);
    }
  };

  // Leave room (keeps in recent list for 5-minute grace period)
  const leaveRoom = useCallback(() => {
    const socket = socketService.getSocket();
    if (socket && state.roomId) {
      socket.emit('leave-room', { roomId: state.roomId });
    }
    if (state.roomId && state.keyHex) {
      saveRecentRoom(state.roomId, state.keyHex, Boolean(state.isCreator));
    }
    socketService.disconnect();
    keyRef.current = '';
    activeRoomRef.current = { roomId: '', isCreator: false };
    setState({
      roomId: '',
      keyHex: '',
      participantCount: 0,
      isConnected: false,
      messages: [],
      safetyFingerprint: undefined,
      isPeerTyping: false,
      isCreator: false,
      roomError: undefined
    });
  }, [state.roomId, state.keyHex, state.isCreator]);

  // Destroy room completely (Creator only, removes from everywhere)
  const destroyRoom = useCallback(() => {
    const socket = socketService.getSocket();
    if (socket && state.roomId) {
      socket.emit('destroy-room', { roomId: state.roomId });
    }
    if (state.roomId) {
      removeRecentRoom(state.roomId);
    }
    setTimeout(() => {
      socketService.disconnect();
    }, 250);
    keyRef.current = '';
    activeRoomRef.current = { roomId: '', isCreator: false };
    setState({
      roomId: '',
      keyHex: '',
      participantCount: 0,
      isConnected: false,
      messages: [],
      safetyFingerprint: undefined,
      isPeerTyping: false,
      isCreator: false,
      roomError: undefined
    });
  }, [state.roomId]);

  // Duress / Panic Decoy Mode
  const activateDecoyDuressMode = useCallback(() => {
    const socket = socketService.getSocket();
    if (socket && state.roomId) {
      socket.emit('leave-room', { roomId: state.roomId });
    }
    socketService.disconnect();
    keyRef.current = '';
    activeRoomRef.current = { roomId: '', isCreator: false };

    setState({
      roomId: 'GLA-STUDY-GRP-42',
      keyHex: '',
      participantCount: 3,
      isConnected: true,
      isDecoyMode: true,
      isCreator: false,
      messages: [
        {
          id: 'decoy-1',
          text: 'Team, please review Chapter 4 on Distributed Operating Systems before the lab session tomorrow.',
          sender: 'peer',
          timestamp: Date.now() - 3600000,
          ttl: 0,
          expiresAt: null,
          burned: false,
          mediaType: 'text'
        },
        {
          id: 'decoy-2',
          text: 'Working on the Banker algorithm and deadlock prevention assignment now. Ready for review.',
          sender: 'me',
          timestamp: Date.now() - 1800000,
          ttl: 0,
          expiresAt: null,
          burned: false,
          mediaType: 'text'
        },
        {
          id: 'decoy-3',
          text: 'Great, see everyone in CEA Lab 302 at 10:00 AM.',
          sender: 'peer',
          timestamp: Date.now() - 600000,
          ttl: 0,
          expiresAt: null,
          burned: false,
          mediaType: 'text'
        }
      ],
      safetyFingerprint: { emojis: '📚 🎓 🏛️ 🔒', hashHex: 'CEA42026' },
      isPeerTyping: false
    });
  }, [state.roomId]);

  // Join or Create Room
  const joinRoom = useCallback(
    async (targetRoomId: string, customKeyHex?: string, asCreator: boolean = false) => {
      const upperId = targetRoomId.trim().toUpperCase();
      if (upperId === '9999' || upperId === 'DECOY' || customKeyHex === 'decoy') {
        activateDecoyDuressMode();
        return;
      }

      // Ensure deterministic 256-bit AES-GCM key derivation from room code
      const key = customKeyHex || (await deriveKeyFromRoomCode(upperId));
      keyRef.current = key;

      const fingerprint = await computeSafetyFingerprint(upperId, key);
      const socket = socketService.connect();

      setState((prev) => ({
        ...prev,
        roomId: upperId,
        keyHex: key,
        isConnected: socket.connected,
        isDecoyMode: false,
        isCreator: asCreator,
        roomError: undefined,
        messages: [],
        safetyFingerprint: fingerprint,
        isPeerTyping: false
      }));

      // Clean up any previous room listeners before attaching fresh ones
      socket.off('connect');
      socket.off('disconnect');
      socket.off('room-status');
      socket.off('host-promoted');
      socket.off('room-error');
      socket.off('room-destroyed');
      socket.off('peer-typing');
      socket.off('new-message');

      activeRoomRef.current = { roomId: upperId, isCreator: asCreator };
      const userHash = currentUser?.accountHash || '';
      let initialJoinSent = false;

      const emitRoomEntry = (isReconnect: boolean) => {
        if (!activeRoomRef.current.roomId) return;
        if (asCreator && !isReconnect) {
          socket.emit('create-room', { roomId: upperId, userHash });
        } else {
          socket.emit('join-room', { roomId: upperId, userHash });
        }
      };

      if (socket.connected) {
        initialJoinSent = true;
        emitRoomEntry(false);
      }

      socket.on('connect', () => {
        setState((prev) => ({ ...prev, isConnected: true }));
        if (activeRoomRef.current.roomId) {
          if (!initialJoinSent) {
            initialJoinSent = true;
            emitRoomEntry(false);
          } else {
            // Re-join room on socket reconnect so Host/Peer never miss messages
            emitRoomEntry(true);
          }
        }
      });

      socket.on('disconnect', () => {
        setState((prev) => ({ ...prev, isConnected: false }));
      });

      socket.on(
        'room-status',
        (payload: { participantCount: number; isCreator?: boolean; newHostSocketId?: string }) => {
          setState((prev) => {
            const activeSock = socketService.getSocket();
            const isNowHost = payload.newHostSocketId && activeSock ? activeSock.id === payload.newHostSocketId : prev.isCreator;
            return {
              ...prev,
              isConnected: true,
              participantCount: payload.participantCount,
              isCreator: payload.isCreator !== undefined ? payload.isCreator : isNowHost
            };
          });
        }
      );

      socket.on(
        'host-promoted',
        (data: { roomId: string; isCreator: boolean; message?: string }) => {
          setState((prev) => ({ ...prev, isCreator: true }));
          Alert.alert(
            'Host Role Granted',
            data.message || 'You are now the Host of this room (previous host did not return within 5 minutes).'
          );
        }
      );

      socket.on('room-error', (errData: { code: string; message: string }) => {
        setState((prev) => ({ ...prev, roomError: errData.message }));
        Alert.alert('Room Notice', errData.message);
        leaveRoom();
      });

      socket.on('room-destroyed', (data: { reason?: string }) => {
        const reasonMsg = data?.reason || 'Room was deleted by the host.';
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.alert(reasonMsg);
        } else {
          Alert.alert('Room Deleted', reasonMsg);
        }
        leaveRoom();
      });

      // Inbound Typing Indicator
      socket.on('peer-typing', (data: { isTyping: boolean }) => {
        setState((prev) => ({ ...prev, isPeerTyping: Boolean(data.isTyping) }));
        if (data.isTyping) {
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => {
            setState((prev) => ({ ...prev, isPeerTyping: false }));
          }, 3000);
        }
      });

      // Inbound Encrypted Message
      socket.on('new-message', async (packet: EncryptedPayload) => {
        try {
          const decryptedRaw = await decryptPayload(
            packet.ciphertext,
            packet.iv,
            packet.authTag,
            keyRef.current
          );

          let msgText = decryptedRaw;
          let mediaType: 'text' | 'image' | 'audio' = 'text';
          let mediaData: string | undefined;
          let audioDuration: number | undefined;

          try {
            if (decryptedRaw.startsWith('{"__type":')) {
              const parsed = JSON.parse(decryptedRaw);
              if (parsed.__type === 'image') {
                mediaType = 'image';
                mediaData = parsed.mediaData;
                msgText = parsed.text || '';
              } else if (parsed.__type === 'audio') {
                mediaType = 'audio';
                mediaData = parsed.mediaData;
                audioDuration = parsed.audioDuration || 0;
                msgText = parsed.text || 'Voice Memo';
              }
            }
          } catch {
            // Plain text message
          }

          const ttlSec = packet.ttl || 0;
          const expiresAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;

          // If the message was sent by this same user account from another device, mark as 'me'
          const isFromMe = Boolean(
            packet.senderUserHash &&
            currentUser?.accountHash &&
            packet.senderUserHash === currentUser.accountHash
          );

          const newMsg: Message = {
            id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            text: msgText,
            sender: isFromMe ? 'me' : 'peer',
            timestamp: packet.timestamp || Date.now(),
            ttl: ttlSec,
            expiresAt,
            burned: false,
            mediaType,
            mediaData,
            audioDuration
          };

          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, newMsg]
          }));
        } catch (err) {
          console.error('Failed to decrypt inbound packet (auth failure):', err);
        }
      });
    },
    [leaveRoom, destroyRoom, activateDecoyDuressMode, currentUser]
  );

  // Helper specifically for creating a room
  const createRoom = useCallback(
    async (targetRoomId: string, customKeyHex?: string) => {
      return joinRoom(targetRoomId, customKeyHex, true);
    },
    [joinRoom]
  );

  // Send Encrypted Message
  const sendMessage = useCallback(
    async (plaintext: string) => {
      if (!plaintext.trim() || !state.roomId || !keyRef.current) return;

      const socket = socketService.getSocket();
      if (!socket) return;

      const ttlSec = selectedTtl;
      const { ciphertext, iv, authTag } = await encryptPayload(
        plaintext,
        keyRef.current
      );

      const senderName = currentUser?.identifierMasked || 'me';
      const payload: EncryptedPayload = {
        roomId: state.roomId,
        ciphertext,
        iv,
        authTag,
        ttl: ttlSec,
        timestamp: Date.now(),
        messageText: plaintext,
        sender: senderName,
        senderUserHash: currentUser?.accountHash || ''
      };

      socket.emit('send-message', payload);

      const expiresAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;
      const myMessage: Message = {
        id: `msg-me-${Date.now()}`,
        text: plaintext,
        sender: 'me',
        timestamp: Date.now(),
        ttl: ttlSec,
        expiresAt,
        burned: false,
        mediaType: 'text'
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, myMessage]
      }));
    },
    [state.roomId, selectedTtl, currentUser]
  );

  // Send Encrypted Media (e.g. Photo)
  const sendMediaMessage = useCallback(
    async (mediaData: string, caption?: string) => {
      if (!mediaData || !state.roomId || !keyRef.current) return;

      const socket = socketService.getSocket();
      if (!socket) return;

      const ttlSec = selectedTtl;
      const payloadString = JSON.stringify({
        __type: 'image',
        mediaData,
        text: caption || ''
      });

      const { ciphertext, iv, authTag } = await encryptPayload(
        payloadString,
        keyRef.current
      );

      const senderName = currentUser?.identifierMasked || 'me';
      const mediaSummary = caption ? `[Photo] ${caption}` : '[Photo]';
      const payload: EncryptedPayload = {
        roomId: state.roomId,
        ciphertext,
        iv,
        authTag,
        ttl: ttlSec,
        timestamp: Date.now(),
        messageText: mediaSummary,
        sender: senderName,
        senderUserHash: currentUser?.accountHash || ''
      };

      socket.emit('send-message', payload);

      const expiresAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;
      const myMessage: Message = {
        id: `msg-me-${Date.now()}`,
        text: caption || '',
        sender: 'me',
        timestamp: Date.now(),
        ttl: ttlSec,
        expiresAt,
        burned: false,
        mediaType: 'image',
        mediaData
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, myMessage]
      }));
    },
    [state.roomId, selectedTtl, currentUser]
  );

  // Send Encrypted Audio Memo (In-RAM voice note)
  const sendAudioMessage = useCallback(
    async (audioBase64: string, durationSec: number = 0) => {
      if (state.isDecoyMode) {
        const myMsg: Message = {
          id: `decoy-me-${Date.now()}`,
          text: 'Voice Memo: "Understood, lab report submitted."',
          sender: 'me',
          timestamp: Date.now(),
          ttl: 0,
          expiresAt: null,
          burned: false,
          mediaType: 'text'
        };
        setState((prev) => ({ ...prev, messages: [...prev.messages, myMsg] }));
        return;
      }

      if (!audioBase64 || !state.roomId || !keyRef.current) return;

      const socket = socketService.getSocket();
      if (!socket) return;

      const ttlSec = selectedTtl;
      const payloadString = JSON.stringify({
        __type: 'audio',
        mediaData: audioBase64,
        audioDuration: durationSec,
        text: 'Voice Memo'
      });

      const { ciphertext, iv, authTag } = await encryptPayload(
        payloadString,
        keyRef.current
      );

      const senderName = currentUser?.identifierMasked || 'me';
      const audioSummary = `[Voice Memo] ${durationSec}s`;
      const payload: EncryptedPayload = {
        roomId: state.roomId,
        ciphertext,
        iv,
        authTag,
        ttl: ttlSec,
        timestamp: Date.now(),
        messageText: audioSummary,
        sender: senderName,
        senderUserHash: currentUser?.accountHash || ''
      };

      socket.emit('send-message', payload);

      const expiresAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;
      const myMessage: Message = {
        id: `msg-me-${Date.now()}`,
        text: 'Voice Memo',
        sender: 'me',
        timestamp: Date.now(),
        ttl: ttlSec,
        expiresAt,
        burned: false,
        mediaType: 'audio',
        mediaData: audioBase64,
        audioDuration: durationSec
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, myMessage]
      }));
    },
    [state.roomId, state.isDecoyMode, selectedTtl, currentUser]
  );

  // Send typing indicator
  const sendTypingStatus = useCallback(
    (isTyping: boolean) => {
      if (!state.roomId) return;
      const socket = socketService.getSocket();
      if (socket) {
        socket.emit('typing-status', { roomId: state.roomId, isTyping });
      }
    },
    [state.roomId]
  );

  // Burn message from RAM
  const burnMessage = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.filter((m) => m.id !== id)
    }));
  }, []);

  return {
    state,
    selectedTtl,
    setSelectedTtl,
    joinRoom,
    createRoom,
    sendMessage,
    sendMediaMessage,
    sendAudioMessage,
    activateDecoyDuressMode,
    sendTypingStatus,
    burnMessage,
    leaveRoom,
    destroyRoom
  };
}
