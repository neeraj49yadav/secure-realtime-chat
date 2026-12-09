import React, { useState, useEffect } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from './src/constants/theme';
import { ScreenGuard } from './src/components/ScreenGuard';
import { TermsModal } from './src/components/TermsModal';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { useCryptoRoom } from './src/hooks/useCryptoRoom';
import { CurrentScreen, UserAccount } from './src/types';
import { parseInviteUri } from './src/services/crypto';
import { authService } from './src/services/auth';

export default function App() {
  const [screen, setScreen] = useState<CurrentScreen>('auth');
  const [user, setUser] = useState<UserAccount | null>(null);
  const [termsAccepted, setTermsAccepted] = useState<boolean | null>(null);

  const {
    state: roomState,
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
  } = useCryptoRoom(user);

  // Watch for room errors or room deletion to return to home
  useEffect(() => {
    if (roomState.roomError || (screen === 'chat' && !roomState.roomId && !roomState.isDecoyMode)) {
      setScreen('home');
    }
  }, [roomState.roomError, roomState.roomId, roomState.isDecoyMode, screen]);

  // Check Terms acceptance and Auth session on launch
  useEffect(() => {
    AsyncStorage.getItem('@securechat_terms_accepted')
      .then((val) => {
        setTermsAccepted(val === 'true');
      })
      .catch(() => {
        setTermsAccepted(false);
      });

    authService.getActiveSession().then((session) => {
      if (session) {
        setUser(session);
        setScreen('home');
      } else {
        setScreen('auth');
      }
    });
  }, []);

  const handleAcceptTerms = async () => {
    try {
      await AsyncStorage.setItem('@securechat_terms_accepted', 'true');
    } catch (e) {
      console.warn('Failed to save terms acceptance:', e);
    }
    setTermsAccepted(true);
  };

  const handleAuthSuccess = (account: UserAccount) => {
    setUser(account);
    setScreen('home');
  };

  const handleLogout = async () => {
    await authService.logout();
    setUser(null);
    setScreen('auth');
  };

  const handleCreate = async (roomId: string) => {
    await createRoom(roomId);
    setScreen('chat');
  };

  const handleJoin = async (roomId: string, customKeyHex?: string) => {
    await joinRoom(roomId, customKeyHex, false);
    setScreen('chat');
  };

  const handleScanSuccess = async (roomId: string, keyHex: string) => {
    await joinRoom(roomId, keyHex || undefined, false);
    setScreen('chat');
  };

  const handleExitChat = () => {
    leaveRoom();
    setScreen('home');
  };

  const handleDestroyChat = () => {
    destroyRoom();
    setScreen('home');
  };

  // Automatic Room & Key Import via Web URL (?room=...#key=...)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location) {
      const fullUrl = window.location.href;
      const { roomId, keyHex } = parseInviteUri(fullUrl);
      if (roomId) {
        handleJoin(roomId, keyHex || undefined);
      }
    }
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <ScreenGuard>
        {screen === 'auth' && (
          <AuthScreen onAuthSuccess={handleAuthSuccess} />
        )}

        {screen === 'home' && (
          <HomeScreen
            user={user}
            onLogout={handleLogout}
            onCreateRoom={handleCreate}
            onJoinRoom={handleJoin}
            onOpenScanner={() => setScreen('scanner')}
          />
        )}

        {screen === 'scanner' && (
          <ScannerScreen
            onScanSuccess={handleScanSuccess}
            onCancel={() => setScreen('home')}
          />
        )}

        {screen === 'chat' && (
          <ChatScreen
            roomState={roomState}
            selectedTtl={selectedTtl}
            onSelectTtl={setSelectedTtl}
            onSendMessage={sendMessage}
            onSendMedia={sendMediaMessage}
            onSendAudio={sendAudioMessage}
            onDuress={activateDecoyDuressMode}
            onTyping={sendTypingStatus}
            onBurnMessage={burnMessage}
            onLeaveRoom={handleExitChat}
            onDestroyRoom={handleDestroyChat}
          />
        )}

        {/* Mandatory Terms & Conditions Gate on First Launch */}
        <TermsModal
          visible={termsAccepted === false}
          onAccept={handleAcceptTerms}
        />
      </ScreenGuard>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f0f2f5'
  }
});
