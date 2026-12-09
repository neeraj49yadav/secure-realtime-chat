# Development Plan: Secure Real-Time Chat (3-Phase Delivery: 30% / 40% / 30%)

Structured end-to-end implementation plan for the **Secure Real-Time Chat** cross-platform mobile application and zero-knowledge **Blind Relay Backend**, divided into three distinct execution phases with separate `backend/` and `frontend/` codebases and continuous tracking in `docs/PROJECT_CHANGELOG.md`.

---

## User Review Required

> [!IMPORTANT]
> **3-Phase Delivery Breakdown**:
> - **Phase 1 (30%)**: Project initialization, directory separation, master change log creation, and full standalone **Blind Relay Backend** with ephemeral in-memory room management and relay tests.
> - **Phase 2 (40%)**: Core **Cryptographic Engine** (AES-256-GCM + PBKDF2), standalone **Mobile App Setup** (React Native/Expo), core navigation, QR camera scanner, and real-time end-to-end encrypted messaging.
> - **Phase 3 (30%)**: **Advanced Privacy & Security Hardening** (Burn-after-Read TTL self-destruct timers, Real-Time Encrypted Scratchpad, `FLAG_SECURE` screenshot blocking, app-switcher privacy veil, and final presentation documentation).

> [!IMPORTANT]
> **Strict Folder Isolation**:
> `backend/` and `frontend/` remain completely independent with their own dependencies, configuration files, and build pipelines.

---

## Target Project Architecture

```
SECURE REAL-TIME CHAT/
├── backend/                             # [SEPARATE] Blind Relay Server (Node.js + Express + Socket.io)
│   ├── src/
│   │   ├── config/
│   │   │   └── index.js                 # Port, CORS, and ephemeral TTL constants
│   │   ├── services/
│   │   │   └── roomManager.js           # In-memory ephemeral room registry (auto-evict on empty)
│   │   ├── sockets/
│   │   │   └── chatHandler.js           # Blind packet routing (chat & collaborative scratchpad)
│   │   ├── app.js                       # Express application setup & GET /health endpoint
│   │   └── server.js                    # Server bootstrapper & WebSocket listener
│   ├── package.json                     # Backend dependencies (express, socket.io, cors, dotenv)
│   ├── .env.example
│   └── README.md                        # Standalone backend setup & API documentation
│
├── frontend/                            # [SEPARATE] Mobile Client (React Native + Expo + TypeScript)
│   ├── src/
│   │   ├── components/
│   │   │   ├── MessageBubble.tsx        # Message item with animated burn-after-read countdown
│   │   │   ├── ScratchpadView.tsx       # Real-time encrypted collaborative notepad
│   │   │   ├── InviteModal.tsx          # QR Code generator modal with deep linking
│   │   │   ├── ScreenGuard.tsx          # Privacy veil during app switching (background blur)
│   │   │   └── Header.tsx               # Status bar with active participants & self-destruct button
│   │   ├── screens/
│   │   │   ├── HomeScreen.tsx           # Zero-login room generator, manual code entry, & QR launcher
│   │   │   ├── ScannerScreen.tsx        # Optical camera scanner for instant room joining
│   │   │   └── ChatScreen.tsx           # Active room view with chat stream and collaborative notes
│   │   ├── services/
│   │   │   ├── crypto.ts                # Client-side AES-256-GCM, PBKDF2-SHA256, random key generator
│   │   │   └── socket.ts                # Reconnect-resilient Socket.io client wrapper
│   │   ├── hooks/
│   │   │   ├── useCryptoRoom.ts         # RAM-only room state, message buffer, and key management
│   │   │   └── useBurnTimer.ts          # Granular countdown timer hook for self-destructing messages
│   │   ├── types/
│   │   │   └── index.ts                 # TypeScript types (EncryptedPayload, RoomState, Message)
│   │   └── constants/
│   │       └── theme.ts                 # Modern cybersecurity dark theme tokens
│   ├── App.tsx                          # Root component with navigation and ScreenGuard wrapper
│   ├── app.json                         # Expo configuration (camera permissions, deep link scheme)
│   ├── package.json                     # Frontend dependencies (expo, react-native, socket.io-client)
│   ├── tsconfig.json
│   └── README.md                        # Standalone mobile app setup and run instructions
│
├── docs/                                # Documentation, Presentations & Audit Logs
│   ├── PROJECT_CHANGELOG.md             # Master record of all changes, file paths, and rationale
│   ├── ARCHITECTURE.md                  # Comprehensive E2EE & Zero-Knowledge Relay Specification
│   ├── presentation/                    # Academic slides & PDF reports
│   │   ├── Secure Real-Time Chat - Mobile App.pptx
│   │   ├── Secure Real-Time Chat - Mobile App.pdf
│   │   └── Secure Real-Time Chat_Web_Backup.pdf
│   └── assets/                          # Presentation figures and GLA University assets
│       └── extracted_Im25.png
│
├── tests/                               # Cross-Component End-to-End Simulation
│   ├── test-crypto.js                   # Client-side crypto verification (AES-256-GCM, PBKDF2)
│   └── test-relay.js                    # Blind relay multi-client socket simulation
│
└── README.md                            # Unified project root guide linking to backend, frontend & docs
```

---

## 3-Phase Execution Roadmap

### 📦 Phase 1: Foundation, Blind Relay Backend & Master Audit Log (30%) — ✅ [COMPLETED]
*Deliverable: Working backend server, separated project structure, automated relay test, and initialized change log.*

1. **Repository Restructuring & Asset Preservation**:
   - Organize directory into `backend/`, `frontend/`, `docs/`, `tests/`.
   - Move presentation PDFs, PPTX, and image assets into `docs/presentation/` and `docs/assets/`.
2. **Master Project Changelog (`docs/PROJECT_CHANGELOG.md`)**:
   - Create the comprehensive audit log file.
   - Record Entry 1: Initial state, file reorganization, and architectural reasons.
3. **Standalone Blind Relay Backend (`backend/`)**:
   - `backend/package.json`: Configure Express, Socket.io, CORS, dotenv, and scripts.
   - `backend/src/config/index.js`: Port, CORS origin, and ephemeral TTL configurations.
   - `backend/src/services/roomManager.js`: In-memory volatile room registry (`Map<roomId, Set<socketId>>`). Automatic room destruction when all sockets disconnect.
   - `backend/src/sockets/chatHandler.js`: Blind packet forwarder for `join-room`, `send-message`, and room management. Plaintext never inspected or stored.
   - `backend/src/app.js` & `backend/src/server.js`: Server bootstrapper with `GET /health` endpoint.
   - `backend/README.md` & `backend/.env.example`.
4. **Phase 1 Verification**:
   - Implement and run `tests/test-relay.js`: Automated multi-socket test simulating Alice and Bob joining a room, exchanging packets, and verifying auto-eviction on disconnect.
   - Update `docs/PROJECT_CHANGELOG.md` with all Phase 1 files, functions, and rationale.

---

### 🔐 Phase 2: Cryptographic Engine & Core Mobile Client (40%) — ✅ [COMPLETED]
*Deliverable: Standalone mobile client capable of generating/scanning rooms and sending/receiving end-to-end encrypted messages in real time.*

1. **Client-Side Cryptographic Engine (`frontend/src/services/crypto.ts`)**:
   - Cryptographically secure 256-bit symmetric key generation.
   - PBKDF2 key derivation with SHA-256 (100,000 rounds + salt).
   - AES-256-GCM authenticated encryption: generating unique 96-bit IV and 128-bit auth tag.
   - AES-256-GCM authenticated decryption with integrity verification.
   - Out-of-band key fragment parsing (`#key=...`) to ensure encryption keys are never sent to the relay server.
2. **Standalone Mobile Client Setup (`frontend/`)**:
   - `frontend/package.json`, `tsconfig.json`, `app.json`.
   - Setup cybersecurity dark mode theme tokens (`theme.ts`) and TypeScript definitions (`types/index.ts`).
   - `frontend/src/services/socket.ts`: Socket.io client wrapper connecting to the relay.
   - `frontend/src/hooks/useCryptoRoom.ts`: Ephemeral RAM-only state for active room, encryption key, and messages.
3. **Core Mobile Screens & UI**:
   - `HomeScreen.tsx`: Zero-login room generator, room code entry, and navigation.
   - `ScannerScreen.tsx`: Camera-based optical QR code reader using `expo-camera` to join rooms and import keys instantly.
   - `InviteModal.tsx`: Generates encrypted QR code and shareable deep link.
   - `ChatScreen.tsx`: Active room header, participant counter, message feed, and input bar.
4. **Phase 2 Verification**:
   - Implement and run `tests/test-crypto.js`: Verify AES-256-GCM encryption/decryption cycles and anti-tamper auth tag rejection.
   - Connect mobile client to Phase 1 backend and verify real-time encrypted message transmission.
   - Update `docs/PROJECT_CHANGELOG.md` with all Phase 2 files, cryptographic algorithms, and rationale.

---

### 🛡️ Phase 3: Advanced Privacy, Burn-after-Read & Final Hardening (30%) — ✅ [COMPLETED]
*Deliverable: Self-destructing message pipeline, collaborative scratchpad, native privacy guards, comprehensive docs, and presentation readiness.*

1. **Self-Destructing Message Pipeline (Burn-after-Read)**:
   - `MessageBubble.tsx`: Individual visual countdown timer bar (5s, 15s, 30s, 60s, or custom).
   - `useBurnTimer.ts`: Memory purge hook that zeroes out message content in RAM upon expiry.
   - Selective TTL configuration selector in chat input bar.
2. **Real-Time Encrypted Collaborative Scratchpad**:
   - `ScratchpadView.tsx`: Tab inside `ChatScreen` allowing shared notes.
   - Keystrokes/text encrypted client-side and synchronized across room peers via blind relay.
3. **Mobile Security & OS Privacy Hardening**:
   - `ScreenGuard.tsx`: App-switcher background veil (blurs/masks screen when app is minimized).
   - Screen capture & recording prevention (`preventScreenCaptureAsync()` / `FLAG_SECURE`).
   - RAM-only persistence policy (zero storage to `AsyncStorage`, `SQLite`, or filesystem).
4. **Deliverables & Presentation Polish**:
   - `docs/ARCHITECTURE.md`: Full architectural specification detailing zero-knowledge relays, key exchange, and threat model.
   - Root `README.md`: Complete guide to run backend, run mobile client, run tests, and view documentation.
   - Final update to `docs/PROJECT_CHANGELOG.md`: 100% complete audit trail explaining what, where, and why for every component from start to finish.

---

## Verification Plan

| Phase | Test Suite | Verification Criteria |
|---|---|---|
| **Phase 1 (30%)** | `tests/test-relay.js` & `curl /health` | Backend starts, handles rooms in RAM, routes packets blindly, and evicts rooms on peer exit. |
| **Phase 2 (40%)** | `tests/test-crypto.js` & Client Socket | AES-256-GCM encrypts/decrypts with auth tags; mobile app joins rooms via QR/code and chats over relay. |
| **Phase 3 (30%)** | Full E2E & Privacy Audit | Messages self-destruct on timer expiry; scratchpad syncs; app-switcher privacy active; documentation complete. |
