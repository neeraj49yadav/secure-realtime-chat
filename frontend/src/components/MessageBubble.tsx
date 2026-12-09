import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Platform } from 'react-native';
import { Audio } from 'expo-av';
import { Message } from '../types';
import { useBurnTimer } from '../hooks/useBurnTimer';

interface Props {
  message: Message;
  onBurn: (id: string) => void;
}

export const MessageBubble: React.FC<Props> = ({ message, onBurn }) => {
  const isMe = message.sender === 'me';
  const [isPlaying, setIsPlaying] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const cleanupAudio = async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }
  };

  const { remainingSeconds, progressPercent, isExpiring } = useBurnTimer(
    message.expiresAt,
    message.ttl,
    () => {
      cleanupAudio();
      onBurn(message.id);
    }
  );

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, []);

  const togglePlayAudio = async () => {
    if (!message.mediaData) return;

    if (isPlaying && soundRef.current) {
      try {
        await soundRef.current.pauseAsync();
      } catch {}
      setIsPlaying(false);
      return;
    }

    try {
      if (!soundRef.current) {
        const { sound } = await Audio.Sound.createAsync(
          { uri: message.mediaData },
          { shouldPlay: true }
        );
        soundRef.current = sound;
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            setIsPlaying(false);
          }
        });
      } else {
        await soundRef.current.playAsync();
      }
      setIsPlaying(true);
    } catch (err) {
      console.warn('Audio playback error:', err);
      setIsPlaying(false);
    }
  };

  return (
    <View
      style={[
        styles.wrapper,
        isMe ? styles.wrapperMe : styles.wrapperPeer
      ]}
    >
      <View
        style={[
          styles.bubble,
          isMe ? styles.bubbleMe : styles.bubblePeer,
          isExpiring && styles.bubbleExpiring
        ]}
      >
        {message.mediaType === 'image' && message.mediaData ? (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: message.mediaData }}
              style={styles.attachedImage}
              resizeMode="cover"
            />
            {message.text ? (
              <Text style={[styles.text, isMe ? styles.textMe : styles.textPeer, { marginTop: 6 }]}>
                {message.text}
              </Text>
            ) : null}
          </View>
        ) : message.mediaType === 'audio' && message.mediaData ? (
          <View style={styles.audioContainer}>
            <TouchableOpacity
              style={[styles.audioPlayBtn, isMe ? styles.audioPlayBtnMe : styles.audioPlayBtnPeer]}
              onPress={togglePlayAudio}
              activeOpacity={0.8}
            >
              <Text style={styles.audioPlayIcon}>{isPlaying ? '⏸' : '▶'}</Text>
            </TouchableOpacity>

            <View style={styles.audioWaveform}>
              {[10, 18, 24, 16, 28, 14, 22, 12, 26, 18, 10].map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveformBar,
                    {
                      height: isPlaying ? Math.max(6, (h * (i % 2 === 0 ? 1.2 : 0.8))) : h,
                      backgroundColor: isMe ? '#00a884' : '#0284c7',
                      opacity: isPlaying ? 0.95 : 0.6
                    }
                  ]}
                />
              ))}
            </View>

            <Text style={[styles.audioDuration, isMe ? styles.audioDurationMe : styles.audioDurationPeer]}>
              {message.audioDuration ? `${message.audioDuration}s` : 'Voice'}
            </Text>
          </View>
        ) : (
          <Text style={[styles.text, isMe ? styles.textMe : styles.textPeer]}>
            {message.text}
          </Text>
        )}

        <View style={styles.footer}>
          <Text style={[styles.time, isMe ? styles.timeMe : styles.timePeer]}>
            {new Date(message.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })}
          </Text>

          {message.ttl > 0 && (
            <View style={styles.burnBadge}>
              <Text style={styles.burnIcon}>🔥</Text>
              <Text
                style={[
                  styles.burnText,
                  isExpiring && { color: '#ef4444', fontWeight: 'bold' }
                ]}
              >
                {remainingSeconds}s
              </Text>
            </View>
          )}
        </View>

        {/* Live Burn Progress Bar */}
        {message.ttl > 0 && (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressBar,
                {
                  width: `${progressPercent}%`,
                  backgroundColor: isExpiring ? '#ef4444' : '#ffb703'
                }
              ]}
            />
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 4,
    paddingHorizontal: 16,
    width: '100%'
  },
  wrapperMe: {
    alignItems: 'flex-end'
  },
  wrapperPeer: {
    alignItems: 'flex-start'
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    padding: 12,
    overflow: 'hidden'
  },
  bubbleMe: {
    backgroundColor: '#d9fdd3',
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: '#c7ecc1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1
  },
  bubblePeer: {
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1
  },
  bubbleExpiring: {
    borderColor: '#ef4444',
    borderWidth: 1
  },
  imageContainer: {
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 4
  },
  attachedImage: {
    width: 220,
    height: 160,
    borderRadius: 8
  },
  audioContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4
  },
  audioPlayBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  audioPlayBtnMe: {
    backgroundColor: '#00a884'
  },
  audioPlayBtnPeer: {
    backgroundColor: '#00a884'
  },
  audioPlayIcon: {
    fontSize: 12,
    color: '#ffffff'
  },
  audioWaveform: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 28,
    paddingHorizontal: 4
  },
  waveformBar: {
    width: 3,
    borderRadius: 2
  },
  audioDuration: {
    fontSize: 11,
    fontWeight: '600'
  },
  audioDurationMe: {
    color: '#667781'
  },
  audioDurationPeer: {
    color: '#667781'
  },
  text: {
    fontSize: 15,
    lineHeight: 21
  },
  textMe: {
    color: '#111b21',
    fontWeight: '500'
  },
  textPeer: {
    color: '#111b21'
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6
  },
  time: {
    fontSize: 10
  },
  timeMe: {
    color: '#667781'
  },
  timePeer: {
    color: '#667781'
  },
  burnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10
  },
  burnIcon: {
    fontSize: 9
  },
  burnText: {
    fontSize: 10,
    color: '#d97706'
  },
  progressTrack: {
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.08)',
    borderRadius: 2,
    marginTop: 6,
    overflow: 'hidden'
  },
  progressBar: {
    height: '100%'
  }
});
