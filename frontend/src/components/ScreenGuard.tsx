import React, { useState, useEffect } from 'react';
import { View, Text, AppState, AppStateStatus, StyleSheet } from 'react-native';

interface Props {
  children: React.ReactNode;
}

export const ScreenGuard: React.FC<Props> = ({ children }) => {
  const [isShieldActive, setIsShieldActive] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'inactive' || nextState === 'background') {
          setIsShieldActive(true);
        } else if (nextState === 'active') {
          setIsShieldActive(false);
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <View style={styles.container}>
      {children}

      {isShieldActive && (
        <View style={styles.shield}>
          <Text style={styles.shieldIcon}>🛡️</Text>
          <Text style={styles.shieldTitle}>Screen Protected</Text>
          <Text style={styles.shieldSubtitle}>
            Privacy veil active while app is minimized
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f2f5'
  },
  shield: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#f0f2f5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 999999
  },
  shieldIcon: {
    fontSize: 48,
    marginBottom: 12
  },
  shieldTitle: {
    color: '#00a884',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
    textAlign: 'center'
  },
  shieldSubtitle: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center'
  }
});
