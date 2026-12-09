import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  useWindowDimensions
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { parseInviteUri } from '../services/crypto';

interface Props {
  onScanSuccess: (roomId: string, keyHex: string) => void;
  onCancel: () => void;
}

export const ScannerScreen: React.FC<Props> = ({ onScanSuccess, onCancel }) => {
  const { width } = useWindowDimensions();
  const reticleSize = Math.min(250, width - 64);
  const [manualInput, setManualInput] = useState('');
  const [scanned, setScanned] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned || !data) return;
    setScanned(true);

    const { roomId, keyHex } = parseInviteUri(data);
    if (roomId) {
      onScanSuccess(roomId, keyHex);
    } else {
      Alert.alert('Invalid QR Code', 'This QR code does not contain a valid SecureChat room code.', [
        { text: 'Try Again', onPress: () => setScanned(false) }
      ]);
    }
  };

  const handleManualSubmit = () => {
    if (!manualInput.trim()) return;
    const { roomId, keyHex } = parseInviteUri(manualInput.trim());
    if (roomId) {
      onScanSuccess(roomId, keyHex);
    } else {
      Alert.alert('Invalid Code', 'Please enter a valid room code or invite link.');
    }
  };

  // If on web or camera permission not yet granted
  const isWeb = Platform.OS === 'web';
  const hasPermission = permission && permission.granted;

  return (
    <View style={styles.container}>
      {/* Live Camera View (when permission granted on mobile) */}
      {!isWeb && hasPermission ? (
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ['qr']
          }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        />
      ) : null}

      {/* Mask and Overlay */}
      <View style={styles.overlay}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>📷 Scan QR Code</Text>
          <Text style={styles.subtitle}>
            Point camera at peer's QR code or paste code below
          </Text>
        </View>

        {/* Center Target Box */}
        <View style={styles.reticleContainer}>
          <View style={[styles.reticle, { width: reticleSize, height: reticleSize }]}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
            {!isWeb && !hasPermission ? (
              <View style={styles.permPrompt}>
                <Text style={styles.permText}>Camera Access Required</Text>
                <TouchableOpacity
                  style={styles.permButton}
                  onPress={requestPermission}
                  activeOpacity={0.8}
                >
                  <Text style={styles.permButtonText}>Grant Permission</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.reticleText}>Align QR code inside</Text>
            )}
          </View>
        </View>

        {/* Manual Paste Card */}
        <View style={styles.bottomCard}>
          <TextInput
            style={styles.input}
            placeholder="Or enter Room Code (e.g. SEC-A1B2)"
            placeholderTextColor="#8696a0"
            value={manualInput}
            onChangeText={setManualInput}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <TouchableOpacity
            style={[styles.submitBtn, !manualInput.trim() && styles.submitBtnDisabled]}
            onPress={handleManualSubmit}
            disabled={!manualInput.trim()}
            activeOpacity={0.85}
          >
            <Text style={styles.submitText}>Join Room</Text>
          </TouchableOpacity>
        </View>

        {/* Cancel Button */}
        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} activeOpacity={0.8}>
          <Text style={styles.cancelText}>✕ Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000'
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'space-between',
    padding: 20
  },
  header: {
    alignItems: 'center',
    marginTop: 20
  },
  title: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3
  },
  subtitle: {
    color: '#e2e8f0',
    fontSize: 13,
    textAlign: 'center'
  },
  reticleContainer: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  reticle: {
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    borderRadius: 16,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center'
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#00a884'
  },
  topLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 10
  },
  topRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 10
  },
  bottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 10
  },
  bottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 10
  },
  reticleText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 13,
    fontWeight: '600'
  },
  permPrompt: {
    alignItems: 'center',
    padding: 16
  },
  permText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center'
  },
  permButton: {
    backgroundColor: '#00a884',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  permButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700'
  },
  bottomCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4
  },
  input: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#0f172a',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 10
  },
  submitBtn: {
    backgroundColor: '#00a884',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center'
  },
  submitBtnDisabled: {
    opacity: 0.5
  },
  submitText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700'
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 12
  },
  cancelText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700'
  }
});
