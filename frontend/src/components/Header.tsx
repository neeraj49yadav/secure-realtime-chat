import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform, useWindowDimensions } from 'react-native';
import { theme } from '../constants/theme';

interface Props {
  roomId: string;
  participantCount: number;
  isConnected: boolean;
  isCreator: boolean;
  onInvite: () => void;
  onLeave: () => void;
  onDestroy: () => void;
}

export const Header: React.FC<Props> = ({
  roomId,
  participantCount,
  isConnected,
  isCreator,
  onInvite,
  onLeave,
  onDestroy
}) => {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;

  const handleDeleteConfirm = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const confirmed = window.confirm('Delete Room: This will erase and permanently destroy the room for all participants.');
      if (confirmed) {
        onDestroy();
      }
      return;
    }

    Alert.alert(
      'Delete Room',
      'This will erase and permanently destroy the room for all participants.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Room', style: 'destructive', onPress: onDestroy }
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Left: Room & Status */}
      <View style={styles.left}>
        <View style={styles.roomRow}>
          <Text style={styles.lockIcon}>🔒</Text>
          <Text style={[styles.roomCode, isCompact && { fontSize: 13 }]}>{roomId}</Text>
          {isCreator && (
            <View style={styles.hostBadge}>
              <Text style={styles.hostBadgeText}>Host</Text>
            </View>
          )}
        </View>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: isConnected ? '#00a884' : '#ef4444' }
            ]}
          />
          <Text style={styles.statusText}>
            {isConnected ? `${participantCount} online` : 'Connecting...'}
          </Text>
        </View>
      </View>

      {/* Right: Actions */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.inviteButton}
          onPress={onInvite}
          activeOpacity={0.8}
        >
          <Text style={styles.inviteButtonText}>+ Invite</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exitButton}
          onPress={onLeave}
          activeOpacity={0.8}
        >
          <Text style={styles.exitButtonText}>← Leave</Text>
        </TouchableOpacity>

        {isCreator && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={handleDeleteConfirm}
            activeOpacity={0.8}
          >
            <Text style={styles.deleteButtonIcon}>🗑️</Text>
            {!isCompact && <Text style={styles.deleteButtonText}>Delete</Text>}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2
  },
  left: {
    flexDirection: 'column',
    flexShrink: 1,
    marginRight: 6
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  lockIcon: {
    fontSize: 14
  },
  roomCode: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: 0.5
  },
  hostBadge: {
    backgroundColor: '#e7f7ef',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#a3e6cd'
  },
  hostBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#008069'
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4
  },
  statusText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500'
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  inviteButton: {
    backgroundColor: 'rgba(0, 168, 132, 0.1)',
    borderWidth: 1,
    borderColor: '#00a884',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8
  },
  inviteButtonText: {
    color: '#00a884',
    fontSize: 12,
    fontWeight: '700'
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8
  },
  deleteButtonIcon: {
    fontSize: 13
  },
  deleteButtonText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '700'
  },
  exitButton: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8
  },
  exitButtonText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700'
  }
});
