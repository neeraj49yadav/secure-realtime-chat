# Cryptographic & System Architecture Specification

**Project**: Secure Real-Time Chat (Cross-Platform Mobile Application)  
**Academic Affiliation**: Department of CEA, GLA University, Mathura — Group No. 42  
**Supervision**: Mr. Shivam Kumar Maurya (Assistant Professor)  

---

## 1. System Architecture Overview

The Secure Real-Time Chat platform provides a zero-login, ephemeral communication environment built on device-side end-to-end encryption (E2EE) and an in-memory blind relay server.

```
+-----------------------------------------------------------------------------------+
|                              MOBILE CLIENT A (SENDER)                             |
|  [Plaintext] -> [AES-256-GCM + Random IV] -> { Ciphertext, IV, AuthTag, TTL }    |
+-----------------------------------------------------------------------------------+
                                          |
                      (Encrypted Packet via WebSocket)
                                          v
+-----------------------------------------------------------------------------------+
|                        NODE.JS BLIND RELAY (ZERO KNOWLEDGE)                       |
|   - Holds ZERO decryption keys                                                    |
|   - Plaintext messages never transit here                                         |
|   - Ephemeral in-memory room registry (RAM Only)                                  |
|   - Instant auto-eviction when peers disconnect                                   |
+-----------------------------------------------------------------------------------+
                                          |
                      (Encrypted Packet via WebSocket)
                                          v
+-----------------------------------------------------------------------------------+
|                            MOBILE CLIENT B (RECEIVER)                             |
|  { Ciphertext, IV, AuthTag } -> [Verify Tag + AES-256-GCM Decrypt] -> [Plaintext] |
|  [Client-Side Burn-after-Read TTL Countdown] -> [Auto-Purge from RAM at 0s]       |
+-----------------------------------------------------------------------------------+
```

---

## 2. Cryptographic Engine Specification

### 2.1 Symmetric Encryption: AES-256-GCM (NIST SP 800-38D)
- **Algorithm**: Advanced Encryption Standard in Galois/Counter Mode (AES-GCM).
- **Key Length**: 256 bits (32 bytes), providing $2^{256}$ brute-force security margin.
- **Initialization Vector (IV)**: 96 bits (12 bytes) cryptographically secure pseudo-random bytes generated fresh per payload (`crypto.getRandomValues`). An IV is never reused with the same key.
- **Authentication Tag**: 128-bit Galois Message Authentication Code (GMAC). Any alteration of the ciphertext or IV immediately causes decryption to fail and discard the payload.

### 2.2 Key Derivation Function: PBKDF2-SHA256 (RFC 8018)
When users specify a human passphrase instead of a random key:
- **Hash Function**: HMAC-SHA-256.
- **Iteration Count**: 100,000 rounds (NIST recommendation to resist GPU/ASIC dictionary attacks).
- **Salt**: 128-bit (16-byte) cryptographically secure random salt generated on-device.

### 2.3 Out-of-Band Key Exchange (RFC 3986)
- Keys are transferred peer-to-peer via optical QR codes or deep link URIs:
  ```text
  securechat://join?room=GLA-42-X7K9#key=aa469317188c9ab2...
  ```
- **Security Rule**: In HTTP/WebSocket specifications (RFC 3986 § 3.5), URI hash fragments (`#...`) are strictly processed client-side by user agents and are **never** transmitted in HTTP GET headers or WebSocket handshakes. The relay server receives only `room=GLA-42-X7K9`.

---

## 3. Blind Relay & Ephemeral Room Lifecycle

### 3.1 Zero Persistence & Volatile Storage
1. The server stores all active sessions in `Map<roomId, Set<socketId>>` in volatile RAM.
2. When Alice or Bob emits `send-message`, the server forwards the packet blindly to peers in the room:
   ```json
   {
     "ciphertext": "3a8f9c1b...",
     "iv": "9b7f1a3c0042",
     "authTag": "f4d2a1b9c8e7",
     "ttl": 15,
     "timestamp": 1726665000000
   }
   ```
3. When the last socket departs, `roomManager.leaveRoom()` auto-evicts the room from RAM.

---

## 4. Mobile OS Privacy Hardening & Anti-Forensics

### 4.1 Screen Capture Prevention (`FLAG_SECURE`)
- In Android, the app activates `WindowManager.LayoutParams.FLAG_SECURE` via `expo-screen-capture`.
- Screenshots, screen recordings, and HDMI casting of the chat window are blocked at the OS compositor level.

### 4.2 App-Switcher Privacy Veil (`ScreenGuard.tsx`)
- Listens to React Native `AppState` changes.
- When the app is minimized, backgrounded, or accessed through the multitasking app switcher, a solid privacy shield renders over the view to prevent OS snapshot leakage.

### 4.3 Client-Side Burn-after-Read TTL
- Each message bubble maintains a granular countdown timer (5s, 15s, 30s, 60s, or Off).
- Once the timer expires, the message object is deleted from the React state buffer and garbage-collected from RAM.
- Plaintext is never written to `AsyncStorage`, `SQLite`, `MMKV`, or mobile device storage.

---

## 5. Threat Model Analysis

| Threat Scenario | Attack Vector | System Defense |
|---|---|---|
| **Eavesdropping on Wi-Fi (MitM)** | Packet inspection on LAN / public router | All messages and scratchpad updates are AES-256-GCM encrypted before transmission. Attacker observes only high-entropy ciphertext. |
| **Server Compromise / Rogue Admin** | Malicious server inspects packets | Server acts as a blind relay without access to keys (which are exchanged out-of-band via `#key=...`). |
| **Physical Phone Theft** | Forensic extraction of flash memory | Zero-disk persistence. Memory pointers are garbage-collected upon message burn and room exit. |
| **Ciphertext Tampering / Replay** | Attacker modifies encrypted packets in transit | 128-bit GCM authentication tag verifies payload integrity. Corrupted packets trigger authentication failure and are dropped. |
| **Multitasking Snapshot Leak** | OS captures thumbnail when app minimizes | `ScreenGuard.tsx` masks UI before the OS snapshot is captured. |
