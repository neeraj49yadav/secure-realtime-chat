import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  ActivityIndicator
} from 'react-native';
import { authService } from '../services/auth';
import { UserAccount } from '../types';
import { socketService } from '../services/socket';
import { ServerConfigModal } from '../components/ServerConfigModal';

interface Props {
  onAuthSuccess: (account: UserAccount) => void;
}

export const AuthScreen: React.FC<Props> = ({ onAuthSuccess }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  // Authentication mode and flow step
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');

  // Input states
  const [phone, setPhone] = useState('');
  const [secret, setSecret] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(socketService.getServerUrl());

  // OTP and Verification state
  const [simulatedSmsOtp, setSimulatedSmsOtp] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [isRealSms, setIsRealSms] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Countdown timer for OTP resend (30 seconds)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === 'otp' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step, countdown]);

  /**
   * Step 1: Request Mobile OTP
   */
  const handleRequestOtp = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await authService.requestPhoneOtp(phone, mode, secret);
      if (res.success && res.otp) {
        setSimulatedSmsOtp(res.otp);
        setMaskedPhone(res.maskedPhone || phone);
        setOtpCode('');
        setCountdown(30);
        setStep('otp');

        if (res.deliveredVia === 'fast2sms') {
          setIsRealSms(true);
          setInfoMsg(`📲 Real SMS sent to your mobile phone via Fast2SMS!`);
        } else {
          setIsRealSms(false);
          if (res.gatewayMsg && !res.gatewayMsg.includes('FAST2SMS_API_KEY')) {
            setInfoMsg(`ℹ️ ${res.gatewayMsg}`);
          } else {
            setInfoMsg(`Code generated. Use code below to verify.`);
          }
        }
      } else {
        setErrorMsg(res.error || 'Failed to send verification code. Please check your details.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Resend OTP code
   */
  const handleResendOtp = async () => {
    if (countdown > 0) return;
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await authService.resendPhoneOtp(phone);
      if (res.success && res.otp) {
        setSimulatedSmsOtp(res.otp);
        setOtpCode('');
        setCountdown(30);

        if (res.deliveredVia === 'fast2sms') {
          setIsRealSms(true);
          setInfoMsg('📲 Fresh SMS dispatched to your mobile phone!');
        } else {
          setIsRealSms(false);
          setInfoMsg('A fresh verification code has been dispatched.');
        }
      } else {
        setErrorMsg(res.error || 'Failed to resend verification code.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to resend verification code.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Step 2: Verify OTP and finalize login/signup
   */
  const handleVerifyOtp = async (codeToVerify?: string) => {
    const code = (codeToVerify || otpCode).trim();
    if (code.length !== 6) {
      setErrorMsg('Please enter the full 6-digit verification code.');
      return;
    }

    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await authService.verifyOtpAndComplete(phone, secret, code, mode);
      if (res.success && res.account) {
        onAuthSuccess(res.account);
      } else {
        setErrorMsg(res.error || 'Verification failed. Please try again.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected verification error occurred.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Auto-fill OTP from simulated SMS toast
   */
  const handleAutoFillOtp = () => {
    if (simulatedSmsOtp) {
      setOtpCode(simulatedSmsOtp);
      setErrorMsg('');
    }
  };

  /**
   * Reset back to Phone/PIN credentials step
   */
  const handleBackToCredentials = () => {
    setStep('credentials');
    setOtpCode('');
    setSimulatedSmsOtp(null);
    setErrorMsg('');
    setInfoMsg('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, isTablet && styles.cardTablet]}>
          {/* Header Brand */}
          <View style={styles.brandHeader}>
            <View style={styles.logoCircle}>
              <Text style={styles.logoIcon}>🛡️</Text>
            </View>
            <Text style={styles.appTitle}>SecureChat</Text>
            <Text style={styles.appSubtitle}>
              {step === 'credentials'
                ? mode === 'login'
                  ? 'Confidential Phone Login'
                  : 'Register Phone Account'
                : 'Mobile OTP Verification'}
            </Text>
          </View>

          {/* Confidentiality Badge (Visible on Signup/Login) */}
          <View style={styles.confidentialityBadge}>
            <Text style={styles.badgeTitle}>🔒 100% Confidential · Zero Data Sharing</Text>
          </View>

          {step === 'credentials' ? (
            /* STEP 1: Phone & Security PIN Entry */
            <View style={styles.form}>
              {/* Mode Switcher: Log In / Sign Up */}
              <View style={styles.modeTabs}>
                <TouchableOpacity
                  style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
                  onPress={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.modeTabText, mode === 'login' && styles.modeTabTextActive]}>
                    Log In
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modeTab, mode === 'signup' && styles.modeTabActive]}
                  onPress={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.modeTabText, mode === 'signup' && styles.modeTabTextActive]}>
                    Sign Up
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Mobile Phone Number:</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. +91 98765 43210"
                placeholderTextColor="#94a3b8"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Text style={styles.inputLabel}>Security PIN / Passphrase:</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter at least 4 characters"
                placeholderTextColor="#94a3b8"
                value={secret}
                onChangeText={setSecret}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />

              {/* Error Box */}
              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
                </View>
              ) : null}

              {/* Info Box */}
              {infoMsg ? (
                <View style={styles.infoBox}>
                  <Text style={styles.infoText}>ℹ️ {infoMsg}</Text>
                </View>
              ) : null}

              {/* Request OTP Button */}
              <TouchableOpacity
                style={[styles.submitButton, loading && styles.submitButtonDisabled]}
                onPress={handleRequestOtp}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.submitButtonText}>
                    📲 Send Verification Code (OTP)
                  </Text>
                )}
              </TouchableOpacity>

              {/* Toggle Mode Link */}
              <TouchableOpacity
                style={styles.switchModeLink}
                onPress={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.switchModeText}>
                  {mode === 'login'
                    ? "Don't have an account? Sign Up"
                    : 'Already have an account? Log In'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* STEP 2: 6-Digit OTP Verification Entry */
            <View style={styles.form}>
              <View style={styles.verificationNotice}>
                <Text style={styles.noticeTitle}>Verify Your Number</Text>
                <Text style={styles.noticeSubtitle}>
                  Enter the 6-digit verification code sent via SMS to{' '}
                  <Text style={styles.highlightPhone}>{maskedPhone}</Text>
                </Text>
              </View>

              {/* Simulated SMS Notification Card with 1-Tap AutoFill */}
              {simulatedSmsOtp ? (
                <TouchableOpacity
                  style={styles.smsBanner}
                  onPress={handleAutoFillOtp}
                  activeOpacity={0.8}
                >
                  <View style={styles.smsBannerHeader}>
                    <Text style={styles.smsBannerBadge}>
                      {isRealSms ? '📲 Real Mobile SMS Dispatched' : '💬 Verification Code Banner'}
                    </Text>
                    <Text style={styles.smsBannerTime}>Just now</Text>
                  </View>
                  <Text style={styles.smsBannerBody}>
                    Your SecureChat verification code is:{' '}
                    <Text style={styles.smsBannerCode}>{simulatedSmsOtp}</Text>
                  </Text>
                  <Text style={styles.smsBannerAction}>👆 Tap here to auto-fill code</Text>
                </TouchableOpacity>
              ) : null}

              <Text style={styles.inputLabel}>Enter 6-Digit Code:</Text>
              <TextInput
                style={[styles.input, styles.otpInput]}
                placeholder="• • • • • •"
                placeholderTextColor="#94a3b8"
                value={otpCode}
                onChangeText={(text) => {
                  const cleaned = text.replace(/\D/g, '').slice(0, 6);
                  setOtpCode(cleaned);
                  if (cleaned.length === 6) {
                    setErrorMsg('');
                  }
                }}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />

              {/* Error Box */}
              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
                </View>
              ) : null}

              {/* Info Box */}
              {infoMsg ? (
                <View style={styles.infoBox}>
                  <Text style={styles.infoText}>ℹ️ {infoMsg}</Text>
                </View>
              ) : null}

              {/* Submit Verification Button */}
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (loading || otpCode.length !== 6) && styles.submitButtonDisabled
                ]}
                onPress={() => handleVerifyOtp()}
                disabled={loading || otpCode.length !== 6}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.submitButtonText}>
                    {mode === 'login' ? '🔐 Verify & Log In' : '🛡️ Verify & Create Account'}
                  </Text>
                )}
              </TouchableOpacity>

              {/* Resend Code Option */}
              <View style={styles.resendContainer}>
                {countdown > 0 ? (
                  <Text style={styles.countdownText}>
                    ⏱️ Resend code in <Text style={styles.countdownBold}>{countdown}s</Text>
                  </Text>
                ) : (
                  <TouchableOpacity onPress={handleResendOtp} activeOpacity={0.7}>
                    <Text style={styles.resendActiveText}>🔄 Resend Verification Code</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Change Phone Number Link */}
              <TouchableOpacity
                style={styles.switchModeLink}
                onPress={handleBackToCredentials}
                activeOpacity={0.7}
              >
                <Text style={styles.switchModeText}>← Change Phone Number / Edit</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Relay Server Status & Configuration Pill */}
        <View style={styles.serverPillContainer}>
          <TouchableOpacity
            style={styles.serverPill}
            onPress={() => setShowServerConfig(true)}
            activeOpacity={0.8}
          >
            <View style={styles.serverDot} />
            <Text style={styles.serverPillText}>
              Relay: {serverUrl.replace(/^https?:\/\//, '')}
            </Text>
            <Text style={styles.serverGearIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ServerConfigModal
        visible={showServerConfig}
        onClose={() => setShowServerConfig(false)}
        onSave={(newUrl) => setServerUrl(newUrl)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f2f5'
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3
  },
  cardTablet: {
    maxWidth: 500
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 16
  },
  logoCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 168, 132, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 168, 132, 0.3)'
  },
  logoIcon: {
    fontSize: 30
  },
  appTitle: {
    color: '#111827',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 4
  },
  appSubtitle: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600'
  },
  confidentialityBadge: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeTitle: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center'
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 3,
    marginBottom: 18
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 9
  },
  modeTabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  modeTabText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600'
  },
  modeTabTextActive: {
    color: '#111827',
    fontWeight: '800'
  },
  form: {
    width: '100%'
  },
  verificationNotice: {
    alignItems: 'center',
    marginBottom: 16
  },
  noticeTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6
  },
  noticeSubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18
  },
  highlightPhone: {
    fontWeight: '700',
    color: '#008069'
  },
  smsBanner: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16
  },
  smsBannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  smsBannerBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065f46'
  },
  smsBannerTime: {
    fontSize: 11,
    color: '#047857'
  },
  smsBannerBody: {
    fontSize: 13,
    color: '#064e3b',
    marginBottom: 4
  },
  smsBannerCode: {
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 2,
    color: '#008069'
  },
  smsBannerAction: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    marginTop: 2
  },
  inputLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 4
  },
  input: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#111827',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 16
  },
  otpInput: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 10,
    textAlign: 'center',
    paddingVertical: 14,
    color: '#008069',
    backgroundColor: '#ffffff',
    borderColor: '#00a884'
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center'
  },
  infoBox: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12
  },
  infoText: {
    color: '#1d4ed8',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center'
  },
  submitButton: {
    backgroundColor: '#00a884',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00a884',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
    marginTop: 4
  },
  submitButtonDisabled: {
    opacity: 0.65
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800'
  },
  resendContainer: {
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 4
  },
  countdownText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500'
  },
  countdownBold: {
    fontWeight: '700',
    color: '#111827'
  },
  resendActiveText: {
    fontSize: 13,
    color: '#008069',
    fontWeight: '700'
  },
  switchModeLink: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 6
  },
  switchModeText: {
    color: '#008069',
    fontSize: 13,
    fontWeight: '700'
  },
  serverPillContainer: {
    alignItems: 'center',
    marginTop: 16
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1
  },
  serverDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#00a884'
  },
  serverPillText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600'
  },
  serverGearIcon: {
    fontSize: 12
  }
});
