import { io, Socket } from 'socket.io-client';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEY_SERVER_URL = '@securechat_server_url';

const getDefaultServerUrl = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:4000`;
  }
  return Platform.OS === 'android'
    ? 'http://192.168.0.100:4000'
    : 'http://localhost:4000';
};

export const DEFAULT_SERVER_URL = getDefaultServerUrl();

class SocketService {
  private socket: Socket | null = null;
  private serverUrl: string = DEFAULT_SERVER_URL;
  private isLoadedFromStorage = false;

  constructor() {
    this.initFromStorage();
  }

  private async initFromStorage() {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY_SERVER_URL);
      if (stored && stored.trim().length > 0) {
        const cleanStored = stored.trim();
        const isWebExternal =
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          window.location?.hostname &&
          window.location.hostname !== 'localhost' &&
          window.location.hostname !== '127.0.0.1';
        if (!(isWebExternal && cleanStored.includes('localhost'))) {
          this.serverUrl = cleanStored;
        }
      }
      this.isLoadedFromStorage = true;
    } catch {
      this.isLoadedFromStorage = true;
    }
  }

  async setServerUrl(url: string): Promise<void> {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    this.serverUrl = cleanUrl;
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    try {
      await AsyncStorage.setItem(STORAGE_KEY_SERVER_URL, cleanUrl);
    } catch (e) {
      console.warn('Failed to persist server URL to storage:', e);
    }
  }

  getServerUrl(): string {
    return this.serverUrl;
  }

  connect(): Socket {
    if (!this.socket) {
      this.socket = io(this.serverUrl, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 15,
        reconnectionDelay: 1000,
        timeout: 10000
      });
    } else if (this.socket.disconnected) {
      this.socket.connect();
    }
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  /**
   * Tests whether the given server URL (or current server URL) is reachable.
   */
  async testConnection(customUrl?: string): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
    const target = (customUrl || this.serverUrl).trim().replace(/\/+$/, '');
    const startTime = Date.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const resp = await fetch(`${target}/health`, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        return { ok: true, latencyMs: Date.now() - startTime };
      }
      return { ok: false, error: `HTTP ${resp.status} ${resp.statusText}` };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return { ok: false, error: 'Connection timed out (4s). Check IP / Hotspot.' };
      }
      return { ok: false, error: err.message || 'Network request failed' };
    }
  }
}

export const socketService = new SocketService();
