import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Image, useWindowDimensions } from 'react-native';
import QRCode from 'qrcode';
import { theme } from '../constants/theme';
import { generateInviteUri, generateWebInviteUri } from '../services/crypto';

interface Props {
  visible: boolean;
  roomId: string;
  keyHex: string;
  onClose: () => void;
}

export const InviteModal: React.FC<Props> = ({
  visible,
  roomId,
  keyHex,
  onClose
}) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const inviteUri = generateInviteUri(roomId, keyHex);
  const webUri = generateWebInviteUri(roomId, keyHex);

  useEffect(() => {
    if (visible && roomId && keyHex) {
      QRCode.toDataURL(webUri, {
        width: 180,
        margin: 1,
        color: {
          dark: '#05070c',
          light: '#ffffff'
        }
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error('Failed to generate optical QR code:', err));
    }
  }, [visible, roomId, keyHex, webUri]);

  const handleCopyCode = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(roomId);
      }
    } catch (err) {
      console.warn('Clipboard write fallback:', err);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, isTablet && styles.cardTablet]}>
          <Text style={styles.title}>Invite Peer</Text>
          <Text style={styles.subtitle}>Scan QR code or share the Room Code</Text>

          {/* QR Code Container */}
          <View style={styles.qrContainer}>
            {qrDataUrl ? (
              <Image source={{ uri: qrDataUrl }} style={styles.qrImage} resizeMode="contain" />
            ) : (
              <View style={styles.qrPlaceholder}>
                <Text style={styles.qrLoadingText}>Generating QR...</Text>
              </View>
            )}
          </View>

          {/* Room Chip */}
          <View style={styles.codeChip}>
            <Text style={styles.codeLabel}>Room Code:</Text>
            <Text style={styles.codeValue}>{roomId}</Text>
          </View>

          {/* Actions */}
          <TouchableOpacity style={styles.copyBtn} onPress={handleCopyCode} activeOpacity={0.85}>
            <Text style={styles.copyBtnText}>
              {copied ? '✓ Room Code Copied!' : '📋 Copy Room Code'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.closeBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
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
    padding: 20
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8
  },
  cardTablet: {
    maxWidth: 420
  },
  title: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4
  },
  subtitle: {
    color: '#64748b',
    fontSize: 13,
    marginBottom: 18
  },
  qrContainer: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2
  },
  qrImage: {
    width: 180,
    height: 180
  },
  qrPlaceholder: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center'
  },
  qrLoadingText: {
    color: '#64748b',
    fontSize: 12
  },
  codeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  codeLabel: {
    color: '#64748b',
    fontSize: 12
  },
  codeValue: {
    color: '#00a884',
    fontSize: 13,
    fontWeight: '800'
  },
  copyBtn: {
    width: '100%',
    backgroundColor: '#00a884',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#00a884',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2
  },
  copyBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800'
  },
  closeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16
  },
  closeBtnText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600'
  }
});
