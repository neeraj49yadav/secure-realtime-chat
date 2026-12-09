import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions
} from 'react-native';
import { Header } from '../components/Header';
import { MessageBubble } from '../components/MessageBubble';
import { InviteModal } from '../components/InviteModal';
import { ChatInputBar } from '../components/ChatInputBar';
import { RoomState, BurnOption } from '../types';

interface Props {
  roomState: RoomState;
  selectedTtl: BurnOption;
  onSelectTtl: (ttl: BurnOption) => void;
  onSendMessage: (text: string) => void;
  onSendMedia?: (mediaData: string, caption?: string) => void;
  onSendAudio?: (audioBase64: string, duration: number) => void;
  onDuress?: () => void;
  onTyping?: (isTyping: boolean) => void;
  onBurnMessage: (id: string) => void;
  onDestroyRoom: () => void;
  onLeaveRoom: () => void;
}

export const ChatScreen: React.FC<Props> = ({
  roomState,
  selectedTtl,
  onSelectTtl,
  onSendMessage,
  onSendMedia,
  onSendAudio,
  onTyping,
  onBurnMessage,
  onDestroyRoom,
  onLeaveRoom
}) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  const [showInvite, setShowInvite] = useState(false);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={[styles.mainShell, isTablet && styles.mainShellTablet]}>
        {/* Header */}
        <Header
          roomId={roomState.roomId}
          participantCount={roomState.participantCount}
          isConnected={roomState.isConnected}
          isCreator={Boolean(roomState.isCreator)}
          onInvite={() => setShowInvite(true)}
          onLeave={onLeaveRoom}
          onDestroy={onDestroyRoom}
        />

        {/* Main Chat View */}
        <View style={styles.chatArea}>
          <FlatList
            data={roomState.messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble message={item} onBurn={onBurnMessage} />
            )}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Text style={styles.emptyIcon}>🛡️</Text>
                </View>
                <Text style={styles.emptyTitle}>Encrypted Room Ready</Text>
                <Text style={styles.emptySubtitle}>
                  Messages self-destruct after viewing.
                </Text>
                <TouchableOpacity
                  style={styles.emptyInviteBtn}
                  onPress={() => setShowInvite(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.emptyInviteText}>+ Invite Peer</Text>
                </TouchableOpacity>
              </View>
            }
          />

          {/* WhatsApp-Style Input Bar */}
          <ChatInputBar
            onSendMessage={onSendMessage}
            onSendMedia={onSendMedia}
            onSendAudio={onSendAudio}
            onTyping={onTyping}
            selectedTtl={selectedTtl}
            onSelectTtl={onSelectTtl}
          />
        </View>
      </View>

      {/* Invite Modal */}
      <InviteModal
        visible={showInvite}
        roomId={roomState.roomId}
        keyHex={roomState.keyHex}
        onClose={() => setShowInvite(false)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#efeae2',
    alignItems: 'center'
  },
  mainShell: {
    flex: 1,
    width: '100%'
  },
  mainShellTablet: {
    maxWidth: 680
  },
  chatArea: {
    flex: 1
  },
  listContent: {
    paddingVertical: 12,
    flexGrow: 1,
    justifyContent: 'flex-end'
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    marginTop: 40
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 168, 132, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 168, 132, 0.25)'
  },
  emptyIcon: {
    fontSize: 28
  },
  emptyTitle: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4
  },
  emptySubtitle: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16
  },
  emptyInviteBtn: {
    backgroundColor: 'rgba(0, 168, 132, 0.1)',
    borderWidth: 1,
    borderColor: '#00a884',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10
  },
  emptyInviteText: {
    color: '#00a884',
    fontSize: 13,
    fontWeight: '700'
  }
});
