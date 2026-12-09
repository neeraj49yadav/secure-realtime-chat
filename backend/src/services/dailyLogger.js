/**
 * Daily Date-Separated Audit & Activity Logger Service
 * 
 * Automatically partitions and writes logs into clean, human-readable date-based files:
 * e.g., backend/logs/2026-10-23.log, backend/logs/2026-10-24.log
 * 
 * Features:
 * 1. Padded, table-aligned columns with visual emojis for rapid scanning.
 * 2. Formatted local timestamps (e.g. [2026-11-20 02:45:10 AM]).
 * 3. Interactive Web Log Viewer support at /logs.
 * 4. Captures user connections, room activities, message text, and host handover.
 */

const fs = require('fs');
const path = require('path');

const LOGS_DIR = path.resolve(__dirname, '../../logs');

class DailyLoggerService {
  constructor() {
    this.ensureLogsDirectory();
  }

  /**
   * Ensures the logs/ directory exists
   */
  ensureLogsDirectory() {
    try {
      if (!fs.existsSync(LOGS_DIR)) {
        fs.mkdirSync(LOGS_DIR, { recursive: true });
      }
    } catch (err) {
      console.error('[DailyLogger] Failed to create logs directory:', err.message);
    }
  }

  /**
   * Generates the date-based filename (e.g. "2026-11-20.log")
   */
  getDateFilename(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}.log`;
  }

  /**
   * Formats a clean 12-hour AM/PM local timestamp: e.g. "2026-11-20 02:45:10 AM"
   */
  formatReadableTimestamp(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hoursStr = String(hours).padStart(2, '0');
    return `${year}-${month}-${day} ${hoursStr}:${minutes}:${seconds} ${ampm}`;
  }

  /**
   * Extracts clean client IP from socket
   */
  extractIp(socket) {
    if (!socket) return '127.0.0.1';
    const forwarded = socket.handshake?.headers?.['x-forwarded-for'];
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return (
      socket.handshake?.address ||
      socket.conn?.remoteAddress ||
      '127.0.0.1'
    );
  }

  /**
   * Formats a clean, readable, table-aligned log line
   */
  formatEventLine(eventType, payload = {}, date = new Date()) {
    const ts = this.formatReadableTimestamp(date);
    const {
      roomId = '',
      sender = '',
      message = '',
      ttl = '',
      payloadBytes = '',
      socketId = '',
      ip = '127.0.0.1',
      participantCount = '',
      remainingCount = '',
      reason = '',
      newHost = '',
      previousHost = '',
      userAgent = 'Client',
      status = ''
    } = payload;

    switch (eventType) {
      case 'MESSAGE_SENT': {
        const msgText = message || '"[Encrypted Payload]"';
        return `[${ts}] 💬 [MESSAGE]         Room: ${roomId} │ From: ${sender} │ Msg: ${msgText} │ TTL: ${ttl} │ Size: ${payloadBytes} B │ IP: ${ip}`;
      }
      case 'ROOM_JOINED': {
        return `[${ts}] 🚪 [ROOM JOIN]       Room: ${roomId} │ Member joined (Total: ${participantCount} online) │ Socket: ${socketId} │ IP: ${ip}`;
      }
      case 'ROOM_LEFT': {
        return `[${ts}] 🚶 [ROOM LEFT]       Room: ${roomId} │ Member left (Remaining: ${remainingCount} online) │ Socket: ${socketId} │ IP: ${ip}`;
      }
      case 'HOST_TRANSFERRED': {
        return `[${ts}] 👑 [HOST HANDOVER]   Room: ${roomId} │ Role transferred to 2nd member: ${newHost} (Previous: ${previousHost}) │ ${reason || '5-min timeout'}`;
      }
      case 'ROOM_DESTROYED': {
        return `[${ts}] 🗑️ [ROOM DESTROYED]  Room: ${roomId} │ Erased & Wiped by host │ Status: ${status || 'RAM_PURGED'} │ Reason: ${reason}`;
      }
      case 'USER_CONNECTED': {
        return `[${ts}] 🔌 [USER CONNECTED]  Client connected (${userAgent}) │ Socket: ${socketId} │ IP: ${ip}`;
      }
      case 'USER_DISCONNECTED': {
        return `[${ts}] ❌ [USER DISCONNECT] Client disconnected │ Reason: ${reason} │ Socket: ${socketId} │ IP: ${ip}`;
      }
      default: {
        const parts = Object.entries(payload).map(([k, v]) => `${k}=${v}`).join(' │ ');
        return `[${ts}] ℹ️ [${eventType}] ${parts}`;
      }
    }
  }

  /**
   * Writes a human-readable log entry into today's separate date log file
   */
  writeEntry(eventType, payload = {}) {
    try {
      this.ensureLogsDirectory();
      const now = new Date();
      const logFilename = this.getDateFilename(now);
      const filePath = path.join(LOGS_DIR, logFilename);

      const formattedLine = this.formatEventLine(eventType, payload, now) + '\n';

      fs.appendFileSync(filePath, formattedLine, 'utf8');
      console.log(`[DAILY-LOG ${logFilename}] ${formattedLine.trim()}`);
    } catch (err) {
      console.error('[DailyLogger] Error writing to date log file:', err.message);
    }
  }

  // --- Specific Event Helpers ---

  logUserConnected(socket) {
    this.writeEntry('USER_CONNECTED', {
      socketId: socket.id,
      ip: this.extractIp(socket),
      userAgent: socket.handshake?.headers?.['user-agent'] || 'Client'
    });
  }

  logUserDisconnected(socket, reason = 'client-disconnect') {
    this.writeEntry('USER_DISCONNECTED', {
      socketId: socket.id,
      ip: this.extractIp(socket),
      reason
    });
  }

  logRoomJoined(socket, roomId, participantCount) {
    this.writeEntry('ROOM_JOINED', {
      roomId,
      socketId: socket.id,
      ip: this.extractIp(socket),
      participantCount
    });
  }

  logRoomLeft(socket, roomId, remainingCount) {
    this.writeEntry('ROOM_LEFT', {
      roomId,
      socketId: socket.id,
      ip: this.extractIp(socket),
      remainingCount
    });
  }

  logRoomDestroyed(roomId, reason = 'emergency-erasure') {
    this.writeEntry('ROOM_DESTROYED', {
      roomId,
      reason,
      status: 'RAM_PURGED'
    });
  }

  logHostTransferred(roomId, newHostIdentifier, previousHostIdentifier = '') {
    this.writeEntry('HOST_TRANSFERRED', {
      roomId,
      newHost: newHostIdentifier,
      previousHost: previousHostIdentifier || 'host-timed-out-5min',
      reason: 'Host did not rejoin within 5-minute grace period'
    });
  }

  logMessageSent(socket, roomId, ttl = 0, payloadSize = 0, messageText = '', sender = '') {
    this.writeEntry('MESSAGE_SENT', {
      roomId,
      sender: sender || socket.id,
      ip: this.extractIp(socket),
      message: messageText ? `"${messageText}"` : '"[Encrypted Payload]"',
      ttl: `${ttl}s`,
      payloadBytes: payloadSize
    });
  }

  /**
   * Lists all available log dates
   */
  listLogDates() {
    try {
      this.ensureLogsDirectory();
      const files = fs.readdirSync(LOGS_DIR);
      return files
        .filter((file) => file.endsWith('.log'))
        .map((file) => file.replace('.log', ''))
        .sort()
        .reverse();
    } catch {
      return [];
    }
  }

  /**
   * Reads the content of a log file for a specific date (YYYY-MM-DD)
   */
  readLogsForDate(dateString) {
    try {
      const filePath = path.join(LOGS_DIR, `${dateString}.log`);
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, 'utf8');
      }
      return null;
    } catch (err) {
      console.error('[DailyLogger] Read error for date:', dateString, err.message);
      return null;
    }
  }

  /**
   * Parses raw log file content into structured objects for UI rendering
   */
  parseLogContent(content) {
    if (!content) return [];
    const lines = content.split('\n').filter((l) => l.trim().length > 0);
    return lines.map((line) => {
      // 1. Try matching the formatted readable style
      // e.g. [2026-11-20 02:45:10 AM] 💬 [MESSAGE] Room: SEC-MYB8 │ From: +** ******4321 │ Msg: "Hello"
      const modernMatch = line.match(/^\[(.*?)\]\s*([^\s]+)?\s*\[(.*?)\]\s*(.*)$/);
      if (modernMatch) {
        const timeFormatted = modernMatch[1].trim();
        const icon = modernMatch[2] ? modernMatch[2].trim() : 'ℹ️';
        const eventType = modernMatch[3].trim();
        const details = modernMatch[4] || '';

        const roomMatch = details.match(/Room:\s*([^\s│]+)/i);
        const senderMatch = details.match(/From:\s*([^│]+)/i) || details.match(/Sender:\s*([^│]+)/i);
        const msgMatch = details.match(/Msg:\s*(".*?"|[^│]+)/i);
        const ipMatch = details.match(/IP:\s*([^│\s]+)/i);
        const ttlMatch = details.match(/TTL:\s*([^│\s]+)/i);

        let detailsClean = details
          .replace(/Room:\s*[^\s│]+\s*│?/i, '')
          .replace(/From:\s*[^│]+\s*│?/i, '')
          .replace(/Msg:\s*(".*?"|[^│]+)\s*│?/i, '')
          .replace(/IP:\s*[^│\s]+\s*│?/i, '')
          .replace(/TTL:\s*[^│\s]+\s*│?/i, '')
          .trim();
        if (detailsClean.startsWith('│')) detailsClean = detailsClean.substring(1).trim();

        return {
          timeFormatted,
          icon,
          eventType,
          roomId: roomMatch ? roomMatch[1] : '',
          sender: senderMatch ? senderMatch[1].trim() : '',
          message: msgMatch ? msgMatch[1].trim() : '',
          ip: ipMatch ? ipMatch[1].trim() : '',
          ttl: ttlMatch ? ttlMatch[1].trim() : '',
          detailsText: detailsClean,
          raw: line
        };
      }

      // 2. Fallback to legacy format: [2026-10-26T18:55:13.529Z] [MESSAGE_SENT] roomId=SEC-MYB8 | ...
      const legacyMatch = line.match(/^\[(.*?)\]\s*\[(.*?)\]\s*(.*)$/);
      if (legacyMatch) {
        const timeFormatted = legacyMatch[1];
        const eventType = legacyMatch[2];
        const rawPayload = legacyMatch[3];

        const roomMatch = rawPayload.match(/roomId=([^|\s]+)/);
        const senderMatch = rawPayload.match(/sender=([^|\s]+)/);
        const msgMatch = rawPayload.match(/message="([^"]+)"/) || rawPayload.match(/message=([^|]+)/);
        const ipMatch = rawPayload.match(/ip=([^|\s]+)/);
        const ttlMatch = rawPayload.match(/ttl=([^|\s]+)/);

        let icon = 'ℹ️';
        if (eventType.includes('MESSAGE')) icon = '💬';
        if (eventType.includes('JOIN')) icon = '🚪';
        if (eventType.includes('LEFT')) icon = '🚶';
        if (eventType.includes('HOST')) icon = '👑';
        if (eventType.includes('DESTROY')) icon = '🗑️';
        if (eventType.includes('CONNECT')) icon = '🔌';

        return {
          timeFormatted,
          icon,
          eventType,
          roomId: roomMatch ? roomMatch[1] : '',
          sender: senderMatch ? senderMatch[1] : '',
          message: msgMatch ? msgMatch[1] : '',
          ip: ipMatch ? ipMatch[1] : '',
          ttl: ttlMatch ? ttlMatch[1] : '',
          detailsText: rawPayload,
          raw: line
        };
      }

      return {
        timeFormatted: '',
        icon: '📄',
        eventType: 'LOG',
        roomId: '',
        sender: '',
        message: line,
        ip: '',
        ttl: '',
        detailsText: line,
        raw: line
      };
    });
  }

  /**
   * Reformats a legacy log file to the clean human-readable table format
   */
  reformatLogFile(filename) {
    try {
      const filePath = path.join(LOGS_DIR, filename);
      if (!fs.existsSync(filePath)) return false;

      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').filter((l) => l.trim().length > 0);

      const reformatted = lines.map((line) => {
        // If already in modern format, keep it
        if (line.includes('│')) return line;

        // Legacy format: [2026-10-26T18:55:13.529Z] [MESSAGE_SENT] roomId=SEC-MYB8 | socketId=...
        const match = line.match(/^\[(.*?)\]\s*\[(.*?)\]\s*(.*)$/);
        if (!match) return line;

        const date = new Date(match[1]);
        const eventType = match[2];
        const payloadParts = match[3].split('|').map((p) => p.trim());
        const payload = {};

        for (const part of payloadParts) {
          const eqIdx = part.indexOf('=');
          if (eqIdx !== -1) {
            const k = part.substring(0, eqIdx).trim();
            const v = part.substring(eqIdx + 1).trim();
            payload[k] = v;
          }
        }

        return this.formatEventLine(eventType, payload, isNaN(date.getTime()) ? new Date() : date);
      });

      fs.writeFileSync(filePath, reformatted.join('\n') + '\n', 'utf8');
      return true;
    } catch (err) {
      console.error('[DailyLogger] Reformat error for file:', filename, err.message);
      return false;
    }
  }

  /**
   * Reformats all existing log files in logs/
   */
  reformatAllLogFiles() {
    const dates = this.listLogDates();
    for (const d of dates) {
      this.reformatLogFile(`${d}.log`);
    }
  }
}

module.exports = new DailyLoggerService();
