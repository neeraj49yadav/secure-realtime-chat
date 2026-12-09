import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions
} from 'react-native';
import { theme } from '../constants/theme';
import { socketService, DEFAULT_SERVER_URL } from '../services/socket';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSave?: (newUrl: string) => void;
}

export const ServerConfigModal: React.FC<Props> = ({ visible, onClose, onSave }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  const [inputUrl, setInputUrl] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (visible) {
      setInputUrl(socketService.getServerUrl());
      setTestResult(null);
      setTesting(false);
    }
  }, [visible]);

  const handleTest = async () => {
    if (!inputUrl.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await socketService.testConnection(inputUrl.trim());
      if (res.ok) {
        setTestResult({
          ok: true,
          message: `Connected successfully! Latency: ${res.latencyMs || 0}ms`
        });
      } else {
        setTestResult({
          ok: false,
          message: res.error || 'Server unreachable'
        });
      }
    } catch (e: any) {
      setTestResult({
        ok: false,
        message: e?.message || 'Connection failed'
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    const clean = inputUrl.trim().replace(/\/+$/, '');
    if (!clean) return;
    await socketService.setServerUrl(clean);
    if (onSave) onSave(clean);
    onClose();
  };

  const handleResetDefault = () => {
    setInputUrl(DEFAULT_SERVER_URL);
    setTestResult(null);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, isTablet && styles.dialogTablet]}>
          <View style={styles.header}>
            <Text style={styles.title}>⚙️ Relay Server Address</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.helperText}>
            Enter the IP address of the laptop running the backend server on your Wi-Fi or mobile hotspot.
          </Text>

          <TextInput
            style={styles.input}
            value={inputUrl}
            onChangeText={(txt) => {
              setInputUrl(txt);
              setTestResult(null);
            }}
            placeholder="http://10.94.195.194:4000"
            placeholderTextColor="#8696a0"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          {testResult && (
            <View
              style={[
                styles.resultBox,
                testResult.ok ? styles.resultBoxSuccess : styles.resultBoxError
              ]}
            >
              <Text style={styles.resultText}>
                {testResult.ok ? '🟢 ' : '🔴 '}
                {testResult.message}
              </Text>
            </View>
          )}

          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => setInputUrl('http://10.94.195.194:4000')}
            >
              <Text style={styles.quickChipText}>10.94.195.194</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => setInputUrl('http://192.168.43.1:4000')}
            >
              <Text style={styles.quickChipText}>192.168.43.1</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.quickChip} onPress={handleResetDefault}>
              <Text style={styles.quickChipText}>Reset</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.testBtn, testing && styles.btnDisabled]}
              onPress={handleTest}
              disabled={testing}
              activeOpacity={0.8}
            >
              {testing ? (
                <ActivityIndicator size="small" color="#00a884" />
              ) : (
                <Text style={styles.testBtnText}>⚡ Test Connection</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSave}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>Save & Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12
  },
  dialogTablet: {
    maxWidth: 460,
    padding: 24
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111b21'
  },
  closeBtn: {
    fontSize: 18,
    color: '#8696a0',
    fontWeight: '700',
    paddingHorizontal: 6
  },
  helperText: {
    fontSize: 13,
    color: '#667781',
    lineHeight: 18,
    marginBottom: 14
  },
  input: {
    backgroundColor: '#f0f2f5',
    borderWidth: 1,
    borderColor: '#e9edef',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111b21',
    marginBottom: 10
  },
  resultBox: {
    borderRadius: 8,
    padding: 10,
    marginBottom: 12
  },
  resultBoxSuccess: {
    backgroundColor: '#e7f7ef',
    borderWidth: 1,
    borderColor: '#a3e6cd'
  },
  resultBoxError: {
    backgroundColor: '#fde8e8',
    borderWidth: 1,
    borderColor: '#f8b4b4'
  },
  resultText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111b21'
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16
  },
  quickChip: {
    backgroundColor: '#f0f2f5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e9edef'
  },
  quickChipText: {
    fontSize: 11,
    color: '#54656f',
    fontWeight: '600'
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10
  },
  testBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#00a884',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff'
  },
  testBtnText: {
    color: '#00a884',
    fontSize: 14,
    fontWeight: '700'
  },
  btnDisabled: {
    opacity: 0.6
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#00a884',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700'
  }
});
