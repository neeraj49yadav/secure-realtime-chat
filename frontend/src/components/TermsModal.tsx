import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  BackHandler,
  Platform,
  useWindowDimensions
} from 'react-native';
import { theme } from '../constants/theme';

interface Props {
  visible: boolean;
  onAccept: () => void;
}

export const TermsModal: React.FC<Props> = ({ visible, onAccept }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;
  const [hasDeclined, setHasDeclined] = useState(false);

  const handleDecline = () => {
    setHasDeclined(true);
    // On Android, directly exit app
    if (Platform.OS === 'android') {
      BackHandler.exitApp();
    }
  };

  const handleForceExit = () => {
    if (Platform.OS === 'android') {
      BackHandler.exitApp();
    } else {
      // For web or iOS, reload or keep locked
      if (typeof window !== 'undefined' && window.location) {
        window.location.href = 'about:blank';
      }
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        {!hasDeclined ? (
          <View style={[styles.card, isTablet && styles.cardTablet]}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.icon}>🔒</Text>
              <Text style={styles.title}>Terms & Conditions</Text>
              <Text style={styles.subtitle}>
                Please review and accept our terms to use SecureChat.
              </Text>
            </View>

            {/* Terms List */}
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              <View style={styles.termItem}>
                <Text style={styles.termBullet}>1.</Text>
                <View style={styles.termTextWrapper}>
                  <Text style={styles.termHeading}>Zero-Knowledge & Encryption</Text>
                  <Text style={styles.termBody}>
                    All communications are encrypted end-to-end on your device. The server acts purely as a blind relay and never has access to your messages, keys, or identities.
                  </Text>
                </View>
              </View>

              <View style={styles.termItem}>
                <Text style={styles.termBullet}>2.</Text>
                <View style={styles.termTextWrapper}>
                  <Text style={styles.termHeading}>No Data Retention</Text>
                  <Text style={styles.termBody}>
                    Messages and keys exist solely in temporary RAM. Once deleted, expired, or when a session is closed, data is permanently erased and cannot be recovered.
                  </Text>
                </View>
              </View>

              <View style={styles.termItem}>
                <Text style={styles.termBullet}>3.</Text>
                <View style={styles.termTextWrapper}>
                  <Text style={styles.termHeading}>Lawful & Ethical Use</Text>
                  <Text style={styles.termBody}>
                    You agree not to use SecureChat for illegal activities, harassment, malware distribution, or violations of applicable laws.
                  </Text>
                </View>
              </View>

              <View style={styles.termItem}>
                <Text style={styles.termBullet}>4.</Text>
                <View style={styles.termTextWrapper}>
                  <Text style={styles.termHeading}>Device Security</Text>
                  <Text style={styles.termBody}>
                    You are solely responsible for safeguarding your device and session keys. SecureChat cannot restore lost keys or sessions.
                  </Text>
                </View>
              </View>

              <View style={styles.termItem}>
                <Text style={styles.termBullet}>5.</Text>
                <View style={styles.termTextWrapper}>
                  <Text style={styles.termHeading}>Confidentiality & # Hash Storage</Text>
                  <Text style={styles.termBody}>
                    Your phone number and PIN will NEVER be shared, tracked, or sold. All credentials are stored strictly as irreversible cryptographic # hash values (SHA-256). Plaintext data is immediately discarded.
                  </Text>
                </View>
              </View>
            </ScrollView>

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.declineBtn}
                onPress={handleDecline}
                activeOpacity={0.8}
              >
                <Text style={styles.declineBtnText}>Decline & Exit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.acceptBtn}
                onPress={onAccept}
                activeOpacity={0.8}
              >
                <Text style={styles.acceptBtnText}>Accept & Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* Locked State if User Declines */
          <View style={[styles.card, styles.lockedCard, isTablet && styles.cardTablet]}>
            <Text style={styles.lockedIcon}>⛔</Text>
            <Text style={styles.lockedTitle}>Access Denied</Text>
            <Text style={styles.lockedSubtitle}>
              You cannot use SecureChat without agreeing to the Terms & Conditions.
            </Text>

            <View style={styles.lockedActions}>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => setHasDeclined(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.retryBtnText}>Review Terms</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.exitBtn}
                onPress={handleForceExit}
                activeOpacity={0.8}
              >
                <Text style={styles.exitBtnText}>Exit App</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  card: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8
  },
  cardTablet: {
    maxWidth: 520
  },
  header: {
    alignItems: 'center',
    marginBottom: 16
  },
  icon: {
    fontSize: 36,
    marginBottom: 8
  },
  title: {
    color: '#111827',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginBottom: 4
  },
  subtitle: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18
  },
  content: {
    marginVertical: 8
  },
  termItem: {
    flexDirection: 'row',
    marginBottom: 14,
    gap: 10
  },
  termBullet: {
    color: '#00a884',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 1
  },
  termTextWrapper: {
    flex: 1
  },
  termHeading: {
    color: '#1e293b',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2
  },
  termBody: {
    color: '#64748b',
    fontSize: 12,
    lineHeight: 17
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  declineBtn: {
    flex: 1,
    backgroundColor: '#fef2f2',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fecaca'
  },
  declineBtnText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: '700'
  },
  acceptBtn: {
    flex: 1.5,
    backgroundColor: '#00a884',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#00a884',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2
  },
  acceptBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800'
  },
  lockedCard: {
    alignItems: 'center',
    paddingVertical: 32
  },
  lockedIcon: {
    fontSize: 48,
    marginBottom: 12
  },
  lockedTitle: {
    color: '#ef4444',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8
  },
  lockedSubtitle: {
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 16
  },
  lockedActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%'
  },
  retryBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1'
  },
  retryBtnText: {
    color: '#1e293b',
    fontSize: 13,
    fontWeight: '700'
  },
  exitBtn: {
    flex: 1,
    backgroundColor: '#ef4444',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center'
  },
  exitBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800'
  }
});
