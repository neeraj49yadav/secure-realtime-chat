# Technical Specification & Technology Stack Documentation

**Project**: Secure Real-Time Chat (Cross-Platform Mobile Application)  
**Academic Affiliation**: Group No. 42, Department of Computer Engineering & Applications (CEA), GLA University, Mathura  
**Supervisor / Guide**: Mr. Shivam Kumar Maurya (Assistant Professor)  
**Document Version**: 1.0.0  
**Last Updated**: October 2026  

---

## 1. Executive Summary & Architectural Paradigm

The **Secure Real-Time Chat** system is engineered on a **Zero-Knowledge Blind Relay Architecture**. The fundamental security thesis is that the backend server possesses zero cryptographic keys, never intercepts or inspects plaintext message payloads, and does not maintain persistent database storage of conversations. All encryption, decryption, voice memo processing, and self-destruction routines occur strictly within the client device's volatile memory (RAM).

```
┌────────────────────────────────────────────────────────────────────────┐
│               Cross-Platform Client (Android / Web)                    │
│      React Native 0.76.6 + Expo SDK 52 + TypeScript 5.3 + Metro        │
├───────────────────────────────────┬────────────────────────────────────┤
│     Native Hardware Modules       │     E2EE Cryptographic Engine      │
│  - expo-camera (Live QR Scanner)  │  - AES-256-GCM (Auth Tag Tamper)   │
│  - expo-av (In-RAM Mic Recording) │  - PBKDF2-HMAC-SHA256 (Key Derive) │
│  - expo-screen-capture (FLAG_SEC) │  - @noble/ciphers & @noble/hashes  │
└─────────────────▲─────────────────┴─────────────────▲──────────────────┘
                  │                                   │
           Optical QR Code /                  Socket.io WebSocket
           Out-of-Band Key                  (Blind Ciphertext Relay)
                  │                                   │
                  │                   ┌───────────────▼────────────────┐
                  │                   │      Node.js Blind Relay       │
                  │                   │  - Express 4.21 + Helmet 8.3   │
                  └───────────────────┤  - In-RAM Ephemeral Manager    │
                                      │  - Date-Separated Audit Logs   │
                                      └────────────────────────────────┘
```

---

## 2. Frontend & Mobile Client Tier

The client tier is a cross-platform application capable of running simultaneously on Android smartphones, tablets, and modern desktop/mobile web browsers from a single unified codebase.

| Technology / Tool | Version | Role & Technical Description |
| :--- | :--- | :--- |
| **React Native** | `0.76.6` | Core cross-platform mobile application framework rendering native Android UI components via the React Native bridge and new architecture primitives. |
| **Expo SDK** | `~52.0.0` | Comprehensive mobile runtime suite utilizing Continuous Native Generation (CNG) to expose native device APIs while maintaining modularity. |
| **TypeScript** | `^5.3.3` | Strongly-typed static analysis language enforcing data contracts across network payloads, room states, message models, and cryptographic parameters. |
| **React** | `18.3.1` | Declarative UI state management using functional components, hooks (`useState`, `useEffect`, `useCallback`, `useRef`), and custom domain hooks ([`useCryptoRoom.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/hooks/useCryptoRoom.ts)). |
| **React Native Web** | `~0.19.13` | Web compilation bridge translating React Native primitives (`View`, `Text`, `TouchableOpacity`, `TextInput`) into accessible HTML5/CSS DOM elements for browser execution. |
| **Metro Bundler** | `@expo/metro-runtime ~4.0.1` | High-speed JavaScript and asset bundler packaging ES modules, TypeScript assets, and sourcemaps for Android APK assembly and Web dev servers. |
| **UI Design System** | Custom Theme ([`theme.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/constants/theme.ts)) | WhatsApp-inspired clean Light Mode visual language (`#00a884`, `#efeae2`, `#111827`, `#f0f2f5`), dynamic screen adaptation for compact phones, phablets, and tablets. |

---

## 3. End-to-End Cryptography & Security Engine

All encryption and decryption routines reside in client-side TypeScript modules ([`src/services/crypto.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/services/crypto.ts) and [`src/services/auth.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/services/auth.ts)).

| Cryptographic Primitive / Library | Specification / Algorithm | Technical Implementation Details |
| :--- | :--- | :--- |
| **AES-256-GCM** | `@noble/ciphers` (`^2.4.0`) | **Symmetric Authenticated Encryption**: Evaluates ciphertexts with Galois/Counter Mode. Uses 256-bit symmetric keys, 96-bit (12-byte) cryptographically secure pseudorandom initialization vectors (IVs) generated per message via `crypto.getRandomValues()`, and 128-bit authentication tags to detect bit-flipping and replay tampering. |
| **PBKDF2-HMAC-SHA256** | `@noble/hashes` (`^2.4.0`) | **Deterministic Key Derivation Function (KDF)**: Derives identical 256-bit AES keys from human-readable room codes across participating peers with 100,000 hash iterations and room-specific salt. |
| **Salted SHA-256 Hashing** | `@noble/hashes` (`^2.4.0`) | **Zero-Knowledge Authentication**: User credentials (phone number + security PIN) are combined with 16-byte random salts and converted into irreversible `#` vault hashes (`computeCredentialHash`, `computePhoneIndexHash`). Plaintext credentials are never transmitted or stored. |
| **Visual Safety Fingerprint** | Custom SHA-256 Digest | Translates the room code and derived shared secret into a 4-emoji visual sequence and an 8-character hexadecimal identifier to prevent active Man-in-the-Middle (MITM) attacks via visual comparison. |
| **Burn-after-Read (TTL)** | Client-Side In-RAM Timers | Configurable self-destruction timers (0s, 5s, 15s, 30s, 60s). Once the time-to-live expires, message references are permanently pruned from RAM. |
| **Duress / Decoy Mode** | Panic State Switch | Entering duress codes (such as room ID `9999` or security key `decoy`) routes the application to a simulated educational study group chat interface with pre-loaded revision messages. |

---

## 4. Native Hardware Modules & Anti-Forensic Safeguards

| Feature / Hardware Access | Package / Tool | Technical Implementation |
| :--- | :--- | :--- |
| **Hardware Microphone Recording** | `expo-av` (`~15.0.2`) | Manages hardware audio permissions (`RECORD_AUDIO`), captures raw microphone buffers, and encodes voice memos directly into base64 RAM buffers without persistent file residues. |
| **Hardware Camera QR Scanner** | `expo-camera` (`~16.0.0`) | Interfaces directly with the device's camera hardware (`CameraView`), dynamically requesting camera permissions and performing real-time barcode decoding for room codes and out-of-band keys. |
| **Optical Vector QR Code Generator** | `qrcode` (`^1.5.4`) & `react-native-svg` (`15.8.0`) | Dynamically generates SVG QR code matrices representing room join URIs (`securechat://join?room=...#key=...`) for screen-to-camera peer onboarding. |
| **Anti-Forensic Screen Capture Protection** | `expo-screen-capture` (`~7.0.0`) | Wraps the entire application tree with [`ScreenGuard.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/components/ScreenGuard.tsx) to set Android's `FLAG_SECURE` window manager attribute. Blocks screenshots, screen video recording, and preview snapshots in the Android recent apps switcher. |
| **Restricted Local Storage** | `@react-native-async-storage/async-storage` (`1.23.1`) | Key-value storage restricted exclusively to non-reversible credential hashes, user terms acceptance state, and the 5-minute recent room reconnect list. **Plaintext messages are strictly prohibited from disk persistence.** |

---

## 5. Backend & Real-Time Relay Tier

The backend operates as an unopinionated, blind real-time packet switch with zero knowledge of message contents or user keys.

| Component / Library | Package / Version | Technical Architecture & Implementation |
| :--- | :--- | :--- |
| **Runtime Environment** | Node.js (`v24.13.0`) | High-performance, event-driven JavaScript server runtime running the blind relay service. |
| **HTTP Web Server** | Express.js (`^4.21.2`) | Light-weight REST service hosting health-check probes (`/health`), public invite endpoints, and Fast2SMS gateway dispatch routing. |
| **Real-Time WebSockets** | Socket.io (`^4.8.1`) | Low-latency full-duplex WebSocket communication supporting ephemeral room routing, broadcast messaging, and typing indicator events. |
| **In-Memory Room Manager** | [`src/services/roomManager.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/backend/src/services/roomManager.js) | Employs native JavaScript `Map` and `Set` structures in RAM. Tracks active room sockets, chronological member join order (`participantOrder`), a 5-minute empty-room preservation window, and **automatic 5-minute host promotion** to the 2nd joined member if the host disconnects. |
| **Forensic Daily Audit Logger** | [`src/services/dailyLogger.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/backend/src/services/dailyLogger.js) | Appends date-separated audit files (`backend/logs/YYYY-MM-DD.log`) recording connection timestamps, IP addresses, room operations, message metadata, senders, and host handover events. |
| **HTTP Security Headers** | Helmet (`^8.3.0`) | Applies defensive HTTP security headers including Content Security Policy (CSP), Strict Transport Security (HSTS), and `X-Frame-Options: DENY`. |
| **CORS Middleware** | `cors` (`^2.8.5`) | Restricts and validates Cross-Origin Resource Sharing across mobile clients and web browser instances. |
| **Configuration Manager** | `dotenv` (`^16.4.7`) | Injects environment configurations (listening port, SMS API credentials, allowed hosts) from isolated `.env` configuration files. |

---

## 6. Android Native Build Toolchain & Compilation Pipeline

The Android client is compiled from source into standalone native binaries using the modern Android Gradle build ecosystem.

| Build Tool / Component | Specification | Description & Configuration |
| :--- | :--- | :--- |
| **Build Automation** | Gradle `8.14` | Industrial build automation engine driving Android project compilation, task execution, and dependency resolution. |
| **Gradle Plugin (AGP)** | Android Gradle Plugin `8.x` | Manages Android build types, manifest merging, APK resource crunching, and DEX bytecode generation. |
| **Android SDK Compile** | API Level 35 (`compileSdkVersion: 35`) | Compiles against Android 15 platform APIs. |
| **Android SDK Target** | API Level 34 (`targetSdkVersion: 34`) | Target platform specification complying with Google Play Store modern security policies (Android 14). |
| **Android SDK Minimum** | API Level 24 (`minSdkVersion: 24`) | Ensures broad backward compatibility spanning Android 7.0 (Nougat) through modern Android releases. |
| **Android Build Tools** | `35.0.0` | AAPT2 (Android Asset Packaging Tool 2), D8 DEX compiler, and zipalign utilities. |
| **Java Development Kit** | OpenJDK `17.0.x` LTS | Modern Java runtime required by Gradle 8+ and React Native 0.76. |
| **Kotlin Compiler** | `1.9.25` | Compiles Kotlin native plugins and Expo native module adapters. |
| **Native Development Kit** | Android NDK `26.1.10909125` | Compiles C++20 native runtimes (React Native Hermes engine, JSC bindings, and CMake modules). |
| **Network Security Config** | [`network_security_config.xml`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/android/app/src/main/res/xml/network_security_config.xml) | Custom XML network security declaration with `usesCleartextTraffic="true"` enabled for local development across LAN and mobile hotspot IP ranges. |
| **Release Artifact** | `assembleRelease` | Generates a standalone, signed production APK (`app-release.apk`, ~84.8 MB) ready for direct sideloading or distribution. |

---

## 7. Development, Emulation & Diagnostic Tooling

* **Android Debug Bridge (ADB)**: Android SDK Platform-Tools used for live APK streaming (`adb install -r`), process inspection (`adb shell pidof`), and device port forwarding.
* **Android Virtual Device (AVD)**: Google Android Emulator running a `Medium_Phone` profile (API 34/35) for hardware and UI regression testing.
* **Socket Relay Test Runner**: Node.js testing script ([`tests/test-relay.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/tests/test-relay.js)) executing automated socket connect, create, join, message transmit, and leave cycles.

---

## 8. Traceability Matrix: Architecture to Source Files

| Architectural Responsibility | Core Implementation Source Files |
| :--- | :--- |
| **E2EE Core & Key Derivation** | [`frontend/src/services/crypto.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/services/crypto.ts) |
| **Zero-Knowledge Phone Authentication** | [`frontend/src/services/auth.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/services/auth.ts) |
| **Socket Connection & Network Layer** | [`frontend/src/services/socket.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/services/socket.ts) |
| **Ephemeral Room Lifecycle Hook** | [`frontend/src/hooks/useCryptoRoom.ts`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/hooks/useCryptoRoom.ts) |
| **Screen Capture Prevention Guard** | [`frontend/src/components/ScreenGuard.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/components/ScreenGuard.tsx) |
| **In-RAM Voice Memo & Audio Playback** | [`frontend/src/components/ChatInputBar.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/components/ChatInputBar.tsx), [`frontend/src/components/MessageBubble.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/components/MessageBubble.tsx) |
| **Camera QR Scanner & Out-of-Band Key** | [`frontend/src/screens/ScannerScreen.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/screens/ScannerScreen.tsx), [`frontend/src/components/InviteModal.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/components/InviteModal.tsx) |
| **Room Header & Host Controls** | [`frontend/src/components/Header.tsx`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/frontend/src/components/Header.tsx) |
| **Backend Blind Relay Server** | [`backend/src/server.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/backend/src/server.js) |
| **Backend Ephemeral Room Manager** | [`backend/src/services/roomManager.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/backend/src/services/roomManager.js) |
| **Daily Date-Separated Audit Logging** | [`backend/src/services/dailyLogger.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/backend/src/services/dailyLogger.js) |
| **Socket Event Handlers** | [`backend/src/sockets/chatHandler.js`](file:///c:/Users/neeraj49yadav/OneDrive/Desktop/SECURE%20REAL-TIME%20CHAT/backend/src/sockets/chatHandler.js) |
