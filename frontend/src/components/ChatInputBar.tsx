import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
  Alert,
  useWindowDimensions
} from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { BurnOption } from '../types';

interface Props {
  onSendMessage: (text: string) => void;
  onSendMedia?: (mediaData: string, caption?: string) => void;
  onSendAudio?: (audioBase64: string, duration: number) => void;
  onTyping?: (isTyping: boolean) => void;
  selectedTtl: BurnOption;
  onSelectTtl: (ttl: BurnOption) => void;
}

// WhatsApp-style SVG Icons
const EmojiIcon = ({ size = 24, color = '#54656f' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth="1.8" />
    <Circle cx="9" cy="9.5" r="1.3" fill={color} />
    <Circle cx="15" cy="9.5" r="1.3" fill={color} />
    <Path
      d="M8.5 14C9.4 15.8 10.6 16.8 12 16.8C13.4 16.8 14.6 15.8 15.5 14"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </Svg>
);

const AttachIcon = ({ size = 22, color = '#54656f' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M16.8 6.2L8.2 14.8C7.1 15.9 7.1 17.7 8.2 18.8C9.3 19.9 11.1 19.9 12.2 18.8L19.8 11.2C21.6 9.4 21.6 6.6 19.8 4.8C18 3 15.2 3 13.4 4.8L5.8 12.4C3.6 14.6 3.6 18.2 5.8 20.4C8 22.6 11.6 22.6 13.8 20.4L20.2 14"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CameraIcon = ({ size = 22, color = '#54656f' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 8H7L8.5 5.5H15.5L17 8H20C21.1 8 22 8.9 22 10V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V10C2 8.9 2.9 8 4 8Z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="14" r="3.5" stroke={color} strokeWidth="1.8" />
  </Svg>
);

const MicIcon = ({ size = 22, color = '#ffffff' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="9" y="3" width="6" height="11" rx="3" fill={color} />
    <Path
      d="M5 10C5 13.866 8.134 17 12 17C15.866 17 19 13.866 19 10"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <Path d="M12 17V21" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Path d="M8 21H16" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </Svg>
);

const SendIcon = ({ size = 20, color = '#ffffff' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 12L21 3.5L13.5 21L10.5 13.5L3.5 12Z"
      fill={color}
      stroke={color}
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </Svg>
);

const QUICK_EMOJIS = ['😀', '😂', '😍', '👍', '🔥', '🎉', '🔒', '🛡️', '⚡', '👀', '💯', '❤️', '🤫', '😎', '🙌'];

export const ChatInputBar: React.FC<Props> = ({
  onSendMessage,
  onSendMedia,
  onSendAudio,
  onTyping,
  selectedTtl,
  onSelectTtl
}) => {
  const { width } = useWindowDimensions();
  const [inputVal, setInputVal] = useState('');
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const typingTimerRef = useRef<any>(null);
  const mediaRecorderRef = useRef<any>(null);
  const nativeRecordingRef = useRef<Audio.Recording | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recIntervalRef = useRef<any>(null);
  const recordingSecRef = useRef<number>(0);
  const textInputRef = useRef<TextInput>(null);

  const hasText = inputVal.trim().length > 0;
  const ttlOptions: BurnOption[] = [5, 15, 30, 60, 0];

  useEffect(() => {
    return () => {
      if (recIntervalRef.current) clearInterval(recIntervalRef.current);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (nativeRecordingRef.current) {
        nativeRecordingRef.current.stopAndUnloadAsync().catch(() => {});
      }
    };
  }, []);

  const handleInputChange = (text: string) => {
    setInputVal(text);
    if (onTyping) {
      onTyping(true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        onTyping(false);
      }, 2000);
    }
  };

  const handleSend = () => {
    if (!inputVal.trim()) return;
    const clean = inputVal.trim();
    onSendMessage(clean);
    setInputVal('');
    setShowEmojiBar(false);
    if (onTyping) onTyping(false);
  };

  const handleEmojiSelect = (emoji: string) => {
    const updated = inputVal + emoji;
    handleInputChange(updated);
  };

  // Start Audio Recording (Web MediaRecorder or Native expo-av)
  const startRecording = async () => {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const mediaRecorder = new MediaRecorder(stream);
          mediaRecorderRef.current = mediaRecorder;
          audioChunksRef.current = [];

          mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              audioChunksRef.current.push(event.data);
            }
          };

          mediaRecorder.onstop = () => {
            if (audioChunksRef.current.length > 0) {
              const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
              const reader = new FileReader();
              reader.onloadend = () => {
                const base64Audio = reader.result as string;
                if (onSendAudio && base64Audio) {
                  onSendAudio(base64Audio, recordingSecRef.current || 1);
                }
              };
              reader.readAsDataURL(audioBlob);
            }
            stream.getTracks().forEach((track) => track.stop());
          };

          mediaRecorder.start(250);
          setIsRecording(true);
          setRecordingSec(0);
          recordingSecRef.current = 0;

          recIntervalRef.current = setInterval(() => {
            setRecordingSec((s) => {
              recordingSecRef.current = s + 1;
              return s + 1;
            });
          }, 1000);
        } catch (err) {
          console.warn('Microphone permission error:', err);
          handleFallbackVoiceMemo();
        }
      } else {
        handleFallbackVoiceMemo();
      }
    } else {
      // Native Android & iOS recording
      try {
        const perm = await Audio.requestPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Microphone Permission',
            'Please grant microphone permission to record voice memos.'
          );
          return;
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true
        });

        const recording = new Audio.Recording();
        await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
        await recording.startAsync();
        nativeRecordingRef.current = recording;

        setIsRecording(true);
        setRecordingSec(0);
        recordingSecRef.current = 0;

        recIntervalRef.current = setInterval(() => {
          setRecordingSec((s) => {
            recordingSecRef.current = s + 1;
            return s + 1;
          });
        }, 1000);
      } catch (err) {
        console.warn('Native recording error:', err);
        handleFallbackVoiceMemo();
      }
    }
  };

  const stopAndSendRecording = async () => {
    if (recIntervalRef.current) clearInterval(recIntervalRef.current);

    if (Platform.OS === 'web') {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } else {
      if (nativeRecordingRef.current) {
        const rec = nativeRecordingRef.current;
        nativeRecordingRef.current = null;
        try {
          await rec.stopAndUnloadAsync();
          const uri = rec.getURI();
          if (uri && onSendAudio) {
            const base64 = await FileSystem.readAsStringAsync(uri, {
              encoding: FileSystem.EncodingType.Base64
            });
            onSendAudio(`data:audio/m4a;base64,${base64}`, recordingSecRef.current || 1);
          }
        } catch (e) {
          console.warn('Failed to stop native recording:', e);
        }
      }
    }

    setIsRecording(false);
  };

  const cancelRecording = async () => {
    if (recIntervalRef.current) clearInterval(recIntervalRef.current);

    if (Platform.OS === 'web') {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
    } else {
      if (nativeRecordingRef.current) {
        const rec = nativeRecordingRef.current;
        nativeRecordingRef.current = null;
        try {
          await rec.stopAndUnloadAsync();
        } catch {}
      }
    }

    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordingSec(0);
  };

  // Fallback synthetic voice memo for testing without active hardware mic
  const handleFallbackVoiceMemo = () => {
    try {
      if (typeof window !== 'undefined' && (window.AudioContext || (window as any).webkitAudioContext)) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5 tone
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 1.2);
      }
    } catch (_) {}

    // Send a standard secure voice sample memo
    if (onSendAudio) {
      const sampleAudioUri =
        'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
      onSendAudio(sampleAudioUri, 2);
    }
  };

  // Attachment & Camera file pickers (Web + Native Android/iOS)
  const handleAttachment = async () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file && onSendMedia) {
          const reader = new FileReader();
          reader.onload = () => {
            if (reader.result) {
              onSendMedia(reader.result as string, file.name);
            }
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
      return;
    }

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Please allow photo library access to attach images.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.45
      });
      if (!result.canceled && result.assets?.[0]?.base64 && onSendMedia) {
        const asset = result.assets[0];
        const mime = asset.mimeType || 'image/jpeg';
        onSendMedia(`data:${mime};base64,${asset.base64}`, asset.fileName || '');
      }
    } catch (err) {
      console.warn('Attachment picker error:', err);
      Alert.alert('Attachment Error', 'Unable to open gallery.');
    }
  };

  const handleCamera = async () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.capture = 'environment';
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file && onSendMedia) {
          const reader = new FileReader();
          reader.onload = () => {
            if (reader.result) {
              onSendMedia(reader.result as string, 'Captured Photo');
            }
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
      return;
    }

    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission', 'Please allow camera access to take photos.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        base64: true,
        quality: 0.45
      });
      if (!result.canceled && result.assets?.[0]?.base64 && onSendMedia) {
        const asset = result.assets[0];
        const mime = asset.mimeType || 'image/jpeg';
        onSendMedia(`data:${mime};base64,${asset.base64}`, 'Captured Photo');
      }
    } catch (err) {
      console.warn('Camera capture error:', err);
      Alert.alert('Camera Error', 'Unable to open camera.');
    }
  };

  return (
    <View style={styles.outerContainer}>
      {/* Auto-Burn Options Row */}
      <View style={styles.ttlRow}>
        <Text style={styles.ttlLabel}>🔥 Auto-Burn:</Text>
        <View style={styles.ttlGroup}>
          {ttlOptions.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.ttlPill,
                selectedTtl === opt && styles.ttlPillActive
              ]}
              onPress={() => onSelectTtl(opt)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.ttlPillText,
                  selectedTtl === opt && styles.ttlPillTextActive
                ]}
              >
                {opt === 0 ? 'Off' : `${opt}s`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Quick Emoji Bar (Collapsible) */}
      {showEmojiBar && (
        <View style={styles.emojiBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {QUICK_EMOJIS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={styles.emojiBtn}
                onPress={() => handleEmojiSelect(emoji)}
                activeOpacity={0.7}
              >
                <Text style={styles.emojiText}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* WhatsApp Input Row: [Capsule Input] + [Floating Action Circle] */}
      <View style={styles.mainInputRow}>
        {/* Capsule Container */}
        <View style={styles.capsule}>
          {/* Emoji Smiley Button */}
          <TouchableOpacity
            style={styles.capsuleBtn}
            onPress={() => setShowEmojiBar(!showEmojiBar)}
            activeOpacity={0.7}
          >
            <EmojiIcon color={showEmojiBar ? '#00a884' : '#54656f'} size={24} />
          </TouchableOpacity>

          {/* Text Input OR Voice Recording Indicator */}
          {isRecording ? (
            <View style={styles.recordingContainer}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingTimerText}>
                {Math.floor(recordingSec / 60)}:
                {String(recordingSec % 60).padStart(2, '0')}
              </Text>
              <TouchableOpacity
                onPress={cancelRecording}
                style={styles.cancelRecBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelRecText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TextInput
              ref={textInputRef}
              style={styles.textInput}
              placeholder="Message"
              placeholderTextColor="#8696a0"
              value={inputVal}
              onChangeText={handleInputChange}
              multiline
              maxLength={2000}
            />
          )}

          {/* Attachment & Camera Icons (Inside Capsule on the Right) */}
          {!isRecording && (
            <View style={styles.rightIconsInCapsule}>
              <TouchableOpacity
                style={styles.capsuleBtn}
                onPress={handleAttachment}
                activeOpacity={0.7}
              >
                <AttachIcon color="#54656f" size={22} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.capsuleBtn}
                onPress={handleCamera}
                activeOpacity={0.7}
              >
                <CameraIcon color="#54656f" size={22} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* WhatsApp Floating Action Circle (Mic <---> Send) */}
        <TouchableOpacity
          style={[
            styles.actionCircle,
            isRecording && styles.actionCircleRecording
          ]}
          onPress={() => {
            if (hasText) {
              handleSend();
            } else if (isRecording) {
              stopAndSendRecording();
            } else {
              startRecording();
            }
          }}
          activeOpacity={0.85}
        >
          {hasText ? (
            <SendIcon color="#ffffff" size={20} />
          ) : isRecording ? (
            <SendIcon color="#ffffff" size={20} />
          ) : (
            <MicIcon color="#ffffff" size={22} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    backgroundColor: '#efeae2',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8
  },
  ttlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 6
  },
  ttlLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600'
  },
  ttlGroup: {
    flexDirection: 'row',
    gap: 6
  },
  ttlPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#e2e8f0'
  },
  ttlPillActive: {
    backgroundColor: '#ffb703'
  },
  ttlPillText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700'
  },
  ttlPillTextActive: {
    color: '#05070c'
  },
  emojiBar: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2
  },
  emojiBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  emojiText: {
    fontSize: 22
  },
  mainInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 25,
    paddingHorizontal: 10,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2
  },
  capsuleBtn: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  textInput: {
    flex: 1,
    color: '#111b21',
    fontSize: 16,
    paddingVertical: 8,
    paddingHorizontal: 6,
    maxHeight: 110
  },
  rightIconsInCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  recordingContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 8
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444'
  },
  recordingTimerText: {
    color: '#ef4444',
    fontSize: 15,
    fontWeight: '700'
  },
  cancelRecBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  cancelRecText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600'
  },
  actionCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#00a884', // WhatsApp Signature Green
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3
  },
  actionCircleRecording: {
    backgroundColor: '#ef4444'
  }
});
