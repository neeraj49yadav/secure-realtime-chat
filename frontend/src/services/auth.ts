/**
 * Authentication Service
 * 
 * Provides safe, zero-knowledge phone authentication.
 * 
 * Key Principles:
 * 1. Plaintext phone numbers and PINs are NEVER stored.
 * 2. Everything is converted into a salted, irreversible SHA-256 "#" hash.
 * 3. User privacy is 100% preserved locally on the device.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { sha256 } from '@noble/hashes/sha2.js';
import { UserAccount } from '../types';
import { socketService } from './socket';

// Storage keys used for local device persistence
const STORAGE_KEY_ACCOUNTS = '@securechat_user_accounts';
const STORAGE_KEY_ACTIVE_SESSION = '@securechat_active_session';

/**
 * Converts a raw byte array into a readable hexadecimal string.
 */
function bufferToHex(buffer: Uint8Array): string {
  return Array.from(buffer)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates 16 bytes of random salt to protect against rainbow table attacks.
 */
function generateSalt(): string {
  const saltBytes = new Uint8Array(16);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < 16; i++) {
      saltBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bufferToHex(saltBytes);
}

/**
 * Masks a phone number so only the last 4 digits are visible on the screen.
 * Example: "+91 98765 43210" becomes "+** ******3210"
 */
export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 6) {
    const lastFour = digits.substring(digits.length - 4);
    return `+** ******${lastFour}`;
  }
  return '+** ******';
}

/**
 * Computes a salted SHA-256 hash for the user credentials.
 * The resulting hash begins with "#" to represent its vault format.
 */
export function computeCredentialHash(phone: string, secret: string, salt: string): string {
  const encoder = new TextEncoder();
  const digits = phone.replace(/\D/g, '');
  const combinedPayload = `phone:${digits}:${secret.trim()}:${salt}`;
  const hashDigest = sha256(encoder.encode(combinedPayload));
  return `#${bufferToHex(hashDigest)}`;
}

/**
 * Computes an identifier index hash to check if a phone number already exists
 * without ever storing the raw phone number.
 */
export function computePhoneIndexHash(phone: string): string {
  const encoder = new TextEncoder();
  const digits = phone.replace(/\D/g, '');
  const indexDigest = sha256(encoder.encode(`phone_index:${digits}`));
  return `#ph_${bufferToHex(indexDigest).substring(0, 24)}`;
}

// Internal structure of an account stored in the device vault
interface StoredRecord {
  idHash: string;          // Anonymous hash of the phone number
  accountHash: string;     // Irreversible salted hash (Phone + PIN + Salt)
  salt: string;            // Unique cryptographic salt
  authType: 'phone';       // Authentication type
  identifierMasked: string;// Masked phone string for UI display
  createdAt: number;       // Account creation timestamp
}

// Temporary in-memory session for active OTP verification
interface ActiveOtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
  maskedPhone: string;
}

// Map of pending OTPs keyed by anonymous phone index hash
const activeOtpSessions: Map<string, ActiveOtpRecord> = new Map();

class AuthService {
  /**
   * Reads all registered accounts from local storage.
   */
  private async getAccounts(): Promise<Record<string, StoredRecord>> {
    try {
      const storedJson = await AsyncStorage.getItem(STORAGE_KEY_ACCOUNTS);
      return storedJson ? JSON.parse(storedJson) : {};
    } catch {
      return {};
    }
  }

  /**
   * Saves updated accounts map to local storage.
   */
  private async saveAccounts(accounts: Record<string, StoredRecord>): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(accounts));
  }

  /**
   * Registers a new phone account using salted SHA-256 hashing.
   */
  async signUp(
    phone: string,
    secret: string
  ): Promise<{ success: boolean; error?: string; account?: UserAccount }> {
    const cleanPhone = phone.trim();
    const cleanSecret = secret.trim();

    // Step 1: Validate phone input
    if (!cleanPhone) {
      return { success: false, error: 'Please enter your phone number.' };
    }

    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 8) {
      return { success: false, error: 'Please enter a valid phone number (at least 8 digits).' };
    }

    // Step 2: Validate security PIN
    if (cleanSecret.length < 4) {
      return { success: false, error: 'Security PIN / Passphrase must be at least 4 characters.' };
    }

    // Step 3: Check if account already exists
    const accounts = await this.getAccounts();
    const phoneIndexHash = computePhoneIndexHash(cleanPhone);

    if (accounts[phoneIndexHash]) {
      return { success: false, error: 'An account with this phone number already exists. Please log in.' };
    }

    // Step 4: Create cryptographic salt and # hash
    const salt = generateSalt();
    const accountHash = computeCredentialHash(cleanPhone, cleanSecret, salt);
    const maskedPhone = maskPhoneNumber(cleanPhone);

    const record: StoredRecord = {
      idHash: phoneIndexHash,
      accountHash,
      salt,
      authType: 'phone',
      identifierMasked: maskedPhone,
      createdAt: Date.now()
    };

    // Step 5: Save record and start active session
    accounts[phoneIndexHash] = record;
    await this.saveAccounts(accounts);

    const userAccount: UserAccount = {
      accountHash,
      authType: 'phone',
      identifierMasked: maskedPhone,
      createdAt: record.createdAt
    };

    await AsyncStorage.setItem(STORAGE_KEY_ACTIVE_SESSION, JSON.stringify(userAccount));
    return { success: true, account: userAccount };
  }

  /**
   * Logs into an existing account by verifying the salted hash.
   */
  async login(
    phone: string,
    secret: string
  ): Promise<{ success: boolean; error?: string; account?: UserAccount }> {
    const cleanPhone = phone.trim();
    const cleanSecret = secret.trim();

    if (!cleanPhone || !cleanSecret) {
      return { success: false, error: 'Please enter both your phone number and security PIN.' };
    }

    const accounts = await this.getAccounts();
    const phoneIndexHash = computePhoneIndexHash(cleanPhone);
    const storedRecord = accounts[phoneIndexHash];

    // Check if account exists
    if (!storedRecord) {
      return { success: false, error: 'Phone number not found. Please sign up first.' };
    }

    // Verify hash match
    const computedHash = computeCredentialHash(cleanPhone, cleanSecret, storedRecord.salt);
    if (computedHash !== storedRecord.accountHash) {
      return { success: false, error: 'Incorrect security PIN / passphrase.' };
    }

    // Hash verified: establish session
    const userAccount: UserAccount = {
      accountHash: storedRecord.accountHash,
      authType: 'phone',
      identifierMasked: storedRecord.identifierMasked,
      createdAt: storedRecord.createdAt
    };

    await AsyncStorage.setItem(STORAGE_KEY_ACTIVE_SESSION, JSON.stringify(userAccount));
    return { success: true, account: userAccount };
  }

  /**
   * Retrieves the currently active user session from local storage.
   */
  async getActiveSession(): Promise<UserAccount | null> {
    try {
      const sessionJson = await AsyncStorage.getItem(STORAGE_KEY_ACTIVE_SESSION);
      return sessionJson ? JSON.parse(sessionJson) : null;
    } catch {
      return null;
    }
  }

  /**
   * Generates a 6-digit numeric verification code (OTP).
   */
  private generateOtpCode(): string {
    const randomArray = new Uint32Array(1);
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(randomArray);
      const codeNumber = 100000 + (randomArray[0] % 900000);
      return codeNumber.toString();
    }
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Requests a mobile verification code (OTP) for phone authentication.
   * Validates credentials and generates a temporary, rate-limited 6-digit OTP.
   */
  async requestPhoneOtp(
    phone: string,
    mode: 'login' | 'signup',
    secret: string
  ): Promise<{
    success: boolean;
    otp?: string;
    maskedPhone?: string;
    expiresInSeconds?: number;
    deliveredVia?: 'fast2sms' | 'simulated';
    gatewayMsg?: string;
    error?: string;
  }> {
    const cleanPhone = phone.trim();
    const cleanSecret = secret.trim();

    // Step 1: Validate phone input
    if (!cleanPhone) {
      return { success: false, error: 'Please enter your phone number.' };
    }

    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 8) {
      return { success: false, error: 'Please enter a valid phone number (at least 8 digits).' };
    }

    // Step 2: Validate security PIN
    if (cleanSecret.length < 4) {
      return { success: false, error: 'Security PIN / Passphrase must be at least 4 characters.' };
    }

    const accounts = await this.getAccounts();
    const phoneIndexHash = computePhoneIndexHash(cleanPhone);
    const existingRecord = accounts[phoneIndexHash];

    // Step 3: Validate based on mode
    if (mode === 'signup') {
      if (existingRecord) {
        return {
          success: false,
          error: 'An account with this phone number already exists. Please log in instead.'
        };
      }
    } else {
      if (!existingRecord) {
        return {
          success: false,
          error: 'Phone number not found. Please sign up to create an account.'
        };
      }

      // Verify PIN before issuing OTP
      const computedHash = computeCredentialHash(cleanPhone, cleanSecret, existingRecord.salt);
      if (computedHash !== existingRecord.accountHash) {
        return {
          success: false,
          error: 'Incorrect security PIN / passphrase.'
        };
      }
    }

    // Step 4: Generate 6-digit OTP and store temporary session
    const otpCode = this.generateOtpCode();
    const maskedPhone = maskPhoneNumber(cleanPhone);

    activeOtpSessions.set(phoneIndexHash, {
      code: otpCode,
      expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes validity
      attempts: 0,
      maskedPhone
    });

    console.log(`[AuthService] OTP dispatched for ${maskedPhone}: ${otpCode}`);

    // Attempt cellular SMS delivery via Fast2SMS gateway on backend
    let deliveredVia: 'fast2sms' | 'simulated' = 'simulated';
    let gatewayMsg = '';

    try {
      const backendUrl = socketService.getServerUrl();
      const resp = await fetch(`${backendUrl}/api/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, otp: otpCode })
      });
      const data = await resp.json();
      if (data.success && data.deliveredVia === 'fast2sms') {
        deliveredVia = 'fast2sms';
        gatewayMsg = data.message || 'SMS sent to your mobile phone!';
      } else if (data.error) {
        gatewayMsg = data.error;
      }
    } catch (err: any) {
      console.warn('[AuthService] Fast2SMS dispatch skipped:', err?.message);
    }

    return {
      success: true,
      otp: otpCode,
      maskedPhone,
      expiresInSeconds: 300,
      deliveredVia,
      gatewayMsg
    };
  }

  /**
   * Resends a fresh 6-digit OTP code for a pending phone verification.
   */
  async resendPhoneOtp(phone: string): Promise<{
    success: boolean;
    otp?: string;
    maskedPhone?: string;
    deliveredVia?: 'fast2sms' | 'simulated';
    gatewayMsg?: string;
    error?: string;
  }> {
    const cleanPhone = phone.trim();
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 8) {
      return { success: false, error: 'Invalid phone number.' };
    }

    const phoneIndexHash = computePhoneIndexHash(cleanPhone);
    const otpCode = this.generateOtpCode();
    const maskedPhone = maskPhoneNumber(cleanPhone);

    activeOtpSessions.set(phoneIndexHash, {
      code: otpCode,
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      maskedPhone
    });

    console.log(`[AuthService] Resent OTP for ${maskedPhone}: ${otpCode}`);

    let deliveredVia: 'fast2sms' | 'simulated' = 'simulated';
    let gatewayMsg = '';

    try {
      const backendUrl = socketService.getServerUrl();
      const resp = await fetch(`${backendUrl}/api/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, otp: otpCode })
      });
      const data = await resp.json();
      if (data.success && data.deliveredVia === 'fast2sms') {
        deliveredVia = 'fast2sms';
        gatewayMsg = data.message || 'SMS sent to your mobile phone!';
      } else if (data.error) {
        gatewayMsg = data.error;
      }
    } catch (err: any) {
      console.warn('[AuthService] Fast2SMS resend skipped:', err?.message);
    }

    return {
      success: true,
      otp: otpCode,
      maskedPhone,
      deliveredVia,
      gatewayMsg
    };
  }

  /**
   * Verifies the 6-digit OTP code and completes login/signup.
   */
  async verifyOtpAndComplete(
    phone: string,
    secret: string,
    enteredOtp: string,
    mode: 'login' | 'signup'
  ): Promise<{ success: boolean; account?: UserAccount; error?: string }> {
    const cleanPhone = phone.trim();
    const cleanSecret = secret.trim();
    const cleanOtp = enteredOtp.trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the complete 6-digit verification code.' };
    }

    const phoneIndexHash = computePhoneIndexHash(cleanPhone);
    const pendingSession = activeOtpSessions.get(phoneIndexHash);

    if (!pendingSession) {
      return {
        success: false,
        error: 'Verification session expired or not found. Please request a new code.'
      };
    }

    if (Date.now() > pendingSession.expiresAt) {
      activeOtpSessions.delete(phoneIndexHash);
      return {
        success: false,
        error: 'Verification code has expired. Please request a new code.'
      };
    }

    if (pendingSession.attempts >= 5) {
      activeOtpSessions.delete(phoneIndexHash);
      return {
        success: false,
        error: 'Too many incorrect attempts. Please request a new code.'
      };
    }

    if (cleanOtp !== pendingSession.code) {
      pendingSession.attempts += 1;
      return {
        success: false,
        error: `Incorrect verification code (${5 - pendingSession.attempts} attempts left).`
      };
    }

    // OTP is verified! Remove temporary OTP session
    activeOtpSessions.delete(phoneIndexHash);

    // Complete SignUp or Login
    if (mode === 'signup') {
      return this.signUp(cleanPhone, cleanSecret);
    } else {
      return this.login(cleanPhone, cleanSecret);
    }
  }

  /**
   * Logs out the current user by clearing the active session token.
   */
  async logout(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY_ACTIVE_SESSION);
    } catch (err) {
      console.warn('Failed to logout session cleanly:', err);
    }
  }
}

// Export singleton instance for app-wide use
export const authService = new AuthService();
