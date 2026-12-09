# Secure Real-Time Chat - Blind Relay Backend

Standalone Node.js + Express + Socket.io server operating as a **Zero-Knowledge Blind Relay**.

## Core Characteristics
- **Zero Decryption Capability**: The relay has no access to encryption keys and never receives plaintext messages.
- **Ephemeral RAM Storage**: Rooms and socket associations live strictly in volatile memory. No databases, logs, or disk caches are used.
- **Auto-Eviction**: As soon as all peers leave a room, the room is deleted from memory immediately.

## Setup & Running

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Server**:
   ```bash
   npm start
   # or with npm run dev
   ```

3. **Verify Health**:
   ```bash
   curl http://localhost:4000/health
   ```
