export interface EncryptedPayload {
  roomId: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  ttl?: number;
  timestamp: number;
  senderSocketId?: string;
  senderUserHash?: string;
  messageText?: string;
  sender?: string;
}

export interface Message {
  id: string;
  text: string;
  sender: 'me' | 'peer';
  timestamp: number;
  ttl: number;
  expiresAt: number | null;
  burned: boolean;
  mediaType?: 'text' | 'image' | 'audio';
  mediaData?: string;
  audioDuration?: number;
}

export type BurnOption = 0 | 5 | 15 | 30 | 60;

export interface RoomState {
  roomId: string;
  keyHex: string;
  participantCount: number;
  isConnected: boolean;
  messages: Message[];
  safetyFingerprint?: { emojis: string; hashHex: string };
  isPeerTyping?: boolean;
  isDecoyMode?: boolean;
  isCreator?: boolean;
  roomError?: string;
}

export interface RecentRoom {
  roomId: string;
  keyHex: string;
  isCreator: boolean;
  exitedAt: number;
}

export type CurrentScreen = 'auth' | 'home' | 'scanner' | 'chat';

export interface UserAccount {
  accountHash: string; // Stored cryptographic # hash value
  authType: 'phone';
  identifierMasked: string;
  createdAt: number;
}
