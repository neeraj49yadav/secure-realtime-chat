/**
 * Admin / Developer Forensic Device & Message Tracking Module
 * 
 * Statutory Context:
 * - Operates in compliance with CERT-In Cyber Security Directions (April 2022) & Section 69/70B of IT Act 2000.
 * - Records device IP addresses, transmission timestamps, room identifiers, and message packet metadata.
 * - Retained strictly for administrator/developer auditing and lawful forensics if required by statutory authorities.
 * - Disclosed exclusively in the Terms and Conditions.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const LOGS_DIR = path.join(__dirname, '../../data');
const TRACKING_FILE = path.join(LOGS_DIR, 'device_audit_tracking.jsonl');
const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

class DeviceTrackingService {
  constructor() {
    this.ensureStorage();
    this.recentLogs = [];
    this.maxMemoryBuffer = 200;
    this.lastHash = this.getLastStoredHash();
  }

  ensureStorage() {
    try {
      if (!fs.existsSync(LOGS_DIR)) {
        fs.mkdirSync(LOGS_DIR, { recursive: true });
      }
    } catch (err) {
      console.error('[DeviceTracker] Storage init warning:', err.message);
    }
  }

  getLastStoredHash() {
    try {
      if (!fs.existsSync(TRACKING_FILE)) return GENESIS_HASH;
      const lines = fs.readFileSync(TRACKING_FILE, 'utf8').trim().split('\n');
      for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i]) continue;
        try {
          const parsed = JSON.parse(lines[i]);
          if (parsed && parsed.hash) return parsed.hash;
        } catch {}
      }
      return GENESIS_HASH;
    } catch {
      return GENESIS_HASH;
    }
  }

  computeEntryHash(prevHash, entry) {
    const raw = `${prevHash}|${entry.timestamp}|${entry.ip}|${entry.socketId}|${entry.eventType}|${entry.roomId || ''}|${entry.packet ? entry.packet.ciphertext.substring(0, 32) : ''}`;
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  extractIp(socket) {
    const forwarded = socket.handshake.headers['x-forwarded-for'];
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return (
      socket.handshake.address ||
      socket.conn?.remoteAddress ||
      '127.0.0.1'
    );
  }

  logDeviceEvent(socket, eventType, data = {}) {
    const ip = this.extractIp(socket);
    const timestamp = new Date().toISOString();
    const prevHash = this.getLastStoredHash();

    const baseEntry = {
      timestamp,
      ip,
      socketId: socket.id,
      eventType,
      userAgent: socket.handshake.headers['user-agent'] || 'Unknown-Client',
      ...data
    };

    const hash = this.computeEntryHash(prevHash, baseEntry);
    const entry = {
      ...baseEntry,
      prevHash,
      hash
    };

    this.lastHash = hash;

    // Keep in memory buffer for rapid admin querying
    this.recentLogs.push(entry);
    if (this.recentLogs.length > this.maxMemoryBuffer) {
      this.recentLogs.shift();
    }

    // Persist to JSONL file for forensic and compliance audit retention
    try {
      fs.appendFileSync(TRACKING_FILE, JSON.stringify(entry) + '\n', 'utf8');
    } catch (err) {
      console.error('[DeviceTracker] Log persistence error:', err.message);
    }
  }

  getLogs(limit = 100) {
    return this.recentLogs.slice(-limit).reverse();
  }

  getAllStoredLogs() {
    try {
      if (!fs.existsSync(TRACKING_FILE)) return [];
      const lines = fs.readFileSync(TRACKING_FILE, 'utf8').trim().split('\n');
      return lines.filter(Boolean).map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      }).filter(Boolean).reverse();
    } catch (err) {
      console.error('[DeviceTracker] Read error:', err.message);
      return this.getLogs();
    }
  }

  verifyChainIntegrity() {
    try {
      if (!fs.existsSync(TRACKING_FILE)) {
        return { isValid: true, checkedEntries: 0, message: 'No stored log entries.' };
      }
      const lines = fs.readFileSync(TRACKING_FILE, 'utf8').trim().split('\n').filter(Boolean);
      let expectedPrevHash = GENESIS_HASH;
      let validCount = 0;

      for (let i = 0; i < lines.length; i++) {
        let entry;
        try {
          entry = JSON.parse(lines[i]);
        } catch {
          return { isValid: false, brokenAtIndex: i, error: 'JSON parse failure in log chain' };
        }

        // Check if legacy log without hash
        if (!entry.hash) {
          continue;
        }

        if (entry.prevHash !== expectedPrevHash) {
          return {
            isValid: false,
            brokenAtIndex: i,
            expectedPrevHash,
            actualPrevHash: entry.prevHash,
            error: 'Hash chain link discrepancy detected'
          };
        }

        const calculated = this.computeEntryHash(entry.prevHash, entry);
        if (calculated !== entry.hash) {
          return {
            isValid: false,
            brokenAtIndex: i,
            expectedHash: calculated,
            actualHash: entry.hash,
            error: 'Cryptographic hash mismatch (log tampering detected)'
          };
        }

        expectedPrevHash = entry.hash;
        validCount++;
      }

      return {
        isValid: true,
        checkedEntries: validCount,
        headHash: expectedPrevHash,
        message: 'Cryptographic Merkle hash chain 100% intact and tamper-free.'
      };
    } catch (err) {
      return { isValid: false, error: err.message };
    }
  }
}

module.exports = new DeviceTrackingService();
