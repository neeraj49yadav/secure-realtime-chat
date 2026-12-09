import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../constants/theme';
import { UserAccount, RecentRoom } from '../types';
import { socketService } from '../services/socket';
import { STORAGE_KEY_RECENT_ROOMS } from '../hooks/useCryptoRoom';

export interface SyncedRoom {
  roomId: string;
  isCreator: boolean;
  participantCount: number;
  createdAt?: number;
}

interface Props {
  user?: UserAccount | null;
  onLogout?: () => void;
  onCreateRoom: (roomId: string) => void;
  onJoinRoom: (roomId: string, customKeyHex?: string) => void;
  onOpenScanner: () => void;
}

export const HomeScreen: React.FC<Props> = ({
  user,
  onLogout,
  onCreateRoom,
  onJoinRoom,
  onOpenScanner
}) => {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const isTablet = width >= 600;

  const [roomIdInput, setRoomIdInput] = useState('');
  const [recentRooms, setRecentRooms] = useState<RecentRoom[]>([]);
  const [syncedRooms, setSyncedRooms] = useState<SyncedRoom[]>([]);
  const [now, setNow] = useState(Date.now());

  // Multi-device sync: Listen for active rooms created by this user's account on another device
  useEffect(() => {
    if (!user?.accountHash) return;

    const socket = socketService.connect();

    const registerSession = () => {
      socket.emit('register-user-session', { userHash: user.accountHash });
    };

    if (socket.connected) {
      registerSession();
    } else {
      socket.once('connect', registerSession);
    }

    const onUserActiveRooms = (data: { activeRooms: SyncedRoom[] }) => {
      if (Array.isArray(data?.activeRooms)) {
        setSyncedRooms(data.activeRooms);
      }
    };

    const onSyncUserRoom = (data: {
      roomId: string;
      isCreator?: boolean;
      action?: string;
      participantCount?: number;
    }) => {
      if (!data?.roomId) return;
      if (data.action === 'created') {
        setSyncedRooms((prev) => {
          if (prev.some((r) => r.roomId === data.roomId)) return prev;
          return [
            {
              roomId: data.roomId,
              isCreator: data.isCreator ?? true,
              participantCount: data.participantCount ?? 1,
              createdAt: Date.now()
            },
            ...prev
          ];
        });
      } else if (data.action === 'destroyed') {
        setSyncedRooms((prev) => prev.filter((r) => r.roomId !== data.roomId));
      }
    };

    socket.on('user-active-rooms', onUserActiveRooms);
    socket.on('sync-user-room', onSyncUserRoom);

    // Periodic check to keep rooms fresh across devices
    const interval = setInterval(() => {
      if (socket.connected) {
        socket.emit('get-user-active-rooms', { userHash: user.accountHash });
      }
    }, 2500);

    return () => {
      clearInterval(interval);
      socket.off('user-active-rooms', onUserActiveRooms);
      socket.off('sync-user-room', onSyncUserRoom);
      socket.off('connect', registerSession);
    };
  }, [user?.accountHash]);

  // Load and refresh 5-minute recent rooms
  useEffect(() => {
    const loadRecent = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY_RECENT_ROOMS);
        if (stored) {
          const list: RecentRoom[] = JSON.parse(stored);
          setRecentRooms(list.filter((r) => Date.now() - r.exitedAt < 300000));
        }
      } catch (err) {
        console.warn('Failed to load recent rooms:', err);
      }
    };

    loadRecent();

    // 1-second interval to update remaining countdowns
    const timer = setInterval(() => {
      setNow(Date.now());
      loadRecent();
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const activeRecentRooms = recentRooms.filter(
    (r) => now - r.exitedAt < 300000 && !syncedRooms.some((s) => s.roomId === r.roomId)
  );

  const handleCreate = () => {
    const randomCode = `SEC-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    onCreateRoom(randomCode);
  };

  const handleJoinExisting = () => {
    if (!roomIdInput.trim()) return;
    onJoinRoom(roomIdInput.trim().toUpperCase());
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: isCompact ? 14 : 20 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.contentWrapper, isTablet && styles.contentTablet]}>
          {/* Authenticated User Status Banner */}
          {user && (
            <View style={styles.userBanner}>
              <View style={styles.userInfo}>
                <Text style={styles.userLabel}>
                  Logged in: <Text style={styles.userName}>{user.identifierMasked}</Text>
                </Text>
              </View>
              {onLogout && (
                <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.8}>
                  <Text style={styles.logoutBtnText}>Logout</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconEmoji}>🛡️</Text>
            </View>
            <Text style={[styles.appTitle, isCompact && { fontSize: 24 }]}>SecureChat</Text>
            <Text style={styles.appSubtitle}>Encrypted · Ephemeral · Zero-Knowledge</Text>
          </View>

          {/* Multi-Device Synced Active Rooms (Same Phone Number) */}
          {syncedRooms.length > 0 && (
            <View style={styles.syncedSection}>
              <View style={styles.syncedHeader}>
                <View style={styles.syncedTitleRow}>
                  <Text style={styles.syncedTitle}>📱 Active on Your Other Device</Text>
                  <View style={styles.syncedLiveBadge}>
                    <View style={styles.syncedLiveDot} />
                    <Text style={styles.syncedLiveText}>SYNCED</Text>
                  </View>
                </View>
                <Text style={styles.syncedSubtitle}>Live room created on your phone number</Text>
              </View>
              {syncedRooms.map((room) => (
                <View key={room.roomId} style={styles.syncedCard}>
                  <View style={styles.syncedLeft}>
                    <View style={styles.syncedCodeRow}>
                      <Text style={styles.syncedCode}>{room.roomId}</Text>
                      {room.isCreator && (
                        <View style={styles.hostBadge}>
                          <Text style={styles.hostBadgeText}>Host</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.syncedMeta}>
                      👤 {room.participantCount} online · Logged in on both devices
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.enterSyncedBtn}
                    onPress={() => onJoinRoom(room.roomId)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.enterSyncedBtnText}>Enter Room ➔</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Recent Rooms (Re-connect within 5 min) */}
          {activeRecentRooms.length > 0 && (
            <View style={styles.recentSection}>
              <View style={styles.recentHeader}>
                <Text style={styles.recentTitle}>🕒 Recent Rooms</Text>
                <Text style={styles.recentSubtitle}>Re-connect within 5 min</Text>
              </View>
              {activeRecentRooms.map((room) => {
                const remainingSec = Math.max(
                  0,
                  Math.floor((300000 - (now - room.exitedAt)) / 1000)
                );
                const mins = Math.floor(remainingSec / 60);
                const secs = remainingSec % 60;
                return (
                  <View key={room.roomId} style={styles.recentCard}>
                    <View style={styles.recentLeft}>
                      <View style={styles.recentCodeRow}>
                        <Text style={styles.recentCode}>{room.roomId}</Text>
                        {room.isCreator && (
                          <View style={styles.hostBadge}>
                            <Text style={styles.hostBadgeText}>Host</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.recentTimer}>
                        ⏳ Expires in {mins}:{secs < 10 ? '0' : ''}{secs}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.rejoinBtn}
                      onPress={() => onJoinRoom(room.roomId, room.keyHex)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.rejoinBtnText}>Re-join</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}

          {/* Action Cards */}
          <View style={styles.cardsContainer}>
            {/* Create Room Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeader}>Start New Chat</Text>
              <TouchableOpacity
                style={styles.createButton}
                onPress={handleCreate}
                activeOpacity={0.85}
              >
                <Text style={styles.createButtonIcon}>⚡</Text>
                <Text style={styles.createButtonText}>Create Room</Text>
              </TouchableOpacity>
            </View>

            {/* Join Room Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeader}>Join Existing Chat</Text>

              <TextInput
                style={styles.input}
                placeholder="Enter Room Code (e.g. SEC-A1B2)"
                placeholderTextColor="#94a3b8"
                value={roomIdInput}
                onChangeText={setRoomIdInput}
                autoCapitalize="characters"
                autoCorrect={false}
              />

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[
                    styles.joinButton,
                    !roomIdInput.trim() && styles.disabledButton
                  ]}
                  onPress={handleJoinExisting}
                  disabled={!roomIdInput.trim()}
                  activeOpacity={0.85}
                >
                  <Text style={styles.joinButtonText}>Join Room</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.scanButton}
                  onPress={onOpenScanner}
                  activeOpacity={0.85}
                >
                  <Text style={styles.scanButtonText}>📷 Scan QR</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Footer note */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>🔒 RAM-only · Zero server logs · Auto-destruct</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f2f5'
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 440
  },
  contentTablet: {
    maxWidth: 500
  },
  userBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1
  },
  userInfo: {
    flex: 1,
    marginRight: 10
  },
  userLabel: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '500'
  },
  userName: {
    color: '#008069',
    fontWeight: '700'
  },
  logoutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#fee2e2',
    borderRadius: 8
  },
  logoutBtnText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600'
  },
  header: {
    alignItems: 'center',
    marginBottom: 24
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0, 168, 132, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12
  },
  iconEmoji: {
    fontSize: 32
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4
  },
  appSubtitle: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500'
  },
  syncedSection: {
    backgroundColor: '#f0fdf4',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#86efac',
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2
  },
  syncedHeader: {
    marginBottom: 10
  },
  syncedTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  syncedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#14532d'
  },
  syncedSubtitle: {
    fontSize: 11,
    color: '#166534',
    fontWeight: '500',
    marginTop: 2
  },
  syncedLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#86efac'
  },
  syncedLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16a34a'
  },
  syncedLiveText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803d'
  },
  syncedCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#bbf7d0'
  },
  syncedLeft: {
    flex: 1
  },
  syncedCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  syncedCode: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a'
  },
  syncedMeta: {
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
    fontWeight: '500'
  },
  enterSyncedBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2
  },
  enterSyncedBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700'
  },
  recentSection: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  recentTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b'
  },
  recentSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500'
  },
  recentCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  recentLeft: {
    flex: 1
  },
  recentCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  recentCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a'
  },
  hostBadge: {
    backgroundColor: '#e7f7ef',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#a3e6cd'
  },
  hostBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#008069'
  },
  recentTimer: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2
  },
  rejoinBtn: {
    backgroundColor: '#00a884',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6
  },
  rejoinBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },
  cardsContainer: {
    gap: 16
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1
  },
  cardHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00a884',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8
  },
  createButtonIcon: {
    fontSize: 16
  },
  createButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700'
  },
  input: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#111827',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 12
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10
  },
  joinButton: {
    flex: 1,
    backgroundColor: 'rgba(0, 168, 132, 0.1)',
    borderWidth: 1,
    borderColor: '#00a884',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  disabledButton: {
    opacity: 0.4
  },
  joinButtonText: {
    color: '#00a884',
    fontSize: 14,
    fontWeight: '700'
  },
  scanButton: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scanButtonText: {
    color: '#1e293b',
    fontSize: 14,
    fontWeight: '600'
  },
  footer: {
    marginTop: 16,
    alignItems: 'center'
  },
  footerText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '500'
  }
});
