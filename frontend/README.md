# Secure Real-Time Chat - Cross-Platform Mobile Client

Cross-platform mobile application developed for **GLA University Department of CEA (Group 42)**.

## Architecture Highlights
- **Device-Side Cryptography**: AES-256-GCM encryption & decryption implemented via standard WebCrypto (`crypto.subtle`).
- **PBKDF2 Key Derivation**: 100,000 iterations with SHA-256 and 16-byte random salt.
- **Out-of-Band Key Exchange**: Room keys are communicated via QR Code or URI hash fragments (`#key=...`), guaranteeing they never touch the server.
- **Burn-after-Read TTL**: Configurable countdown timers (5s, 15s, 30s, 60s) with live visual progress bars that erase messages from RAM upon expiration.
- **Collaborative Encrypted Scratchpad**: Real-time shared notes with authenticated diff broadcasting.
- **Mobile Security Hardening**: Screen capture protection (`FLAG_SECURE`) and App-Switcher privacy veil to shield data from multitasking snapshots.
- **RAM-Only Policy**: Zero SQLite, AsyncStorage, or persistent caching.

## Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Run in Expo**:
   ```bash
   npx expo start
   ```
   - Press `a` for Android Emulator
   - Press `w` for Web Preview
   - Or scan the Expo QR code using the **Expo Go** app on your physical Android or iPhone.

3. **Connecting to Blind Relay**:
   - On the Home screen, tap **⚙️ Relay Server Address**.
   - Enter your local development IP: `http://<your-machine-ip>:4000`.
