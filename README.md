# Secure Real-Time Chat (Cross-Platform Mobile Application)

**GLA University, Mathura — Department of CEA**  
**Group No. 42**  
- **Supervisor**: Mr. Shivam Kumar Maurya (Assistant Professor)  
- **Team**: Mayank Pratap Singh, Megha Sharma, Mitanshi Jain, Muskan Chaudhary, Neeraj Yadav, Niharika  

---

## 🔒 Project Overview
A privacy-first, zero-login, ephemeral mobile communication platform built in compliance with the **Digital Personal Data Protection Act, 2023 (DPDP Act)**, **Information Technology Rules, 2021**, and **CERT-In Cyber Security Directions (2022)**. Messages and notes are protected by device-side authenticated encryption (**AES-256-GCM**), while the backend operates strictly as an in-memory **Blind Relay** with zero message logging and no persistent storage.

---

## 🇮🇳 Statutory Government Policies & Regulatory Adherence

| Regulation / Standard | Authority / Statute | Implementation in Platform |
|---|---|---|
| **DPDP Act, 2023** | Ministry of Electronics & IT (MeitY) | Zero-PII, in-RAM volatile execution (Sec 8), Section 12 Right to Erasure kill-switch. |
| **IT Rules, 2021** | MeitY (Intermediary Guidelines) | Rule 3(1)(b) Prohibited Content Notice; Rule 3(2) Designated Grievance Officer. |
| **CERT-In Directions** | CERT-In / Section 70B IT Act 2000 | NTP-synchronized ISO 8601 logging, 15 msg/s rate-limiting, Helmet CSP & HSTS. |
| **NIST SP 800-38D** | National Institute of Standards | Authenticated AES-256-GCM cipher with 128-bit GMAC authentication tags. |

👉 For full legal and architectural mapping, see: [`docs/GOVERNMENT_COMPLIANCE.md`](docs/GOVERNMENT_COMPLIANCE.md)

---

## 📁 Repository Structure
```
SECURE REAL-TIME CHAT/
├── backend/                  # Standalone Zero-Knowledge Blind Relay Server (Node.js + Socket.io + Helmet)
│   ├── src/
│   │   ├── config/           # Port, CORS, and ephemeral TTL configurations
│   │   ├── services/         # Ephemeral room manager & CERT-In audit logger
│   │   ├── sockets/          # Blind packet forwarder (chat, scratchpad & typing sync)
│   │   ├── app.js            # Express app, security middleware & statutory compliance endpoints
│   │   └── server.js         # HTTP + WebSocket bootstrapper
│   ├── package.json
│   └── README.md
│
├── frontend/                 # Standalone Mobile & Web Client (React Native + Expo + TypeScript)
│   ├── src/
│   │   ├── components/       # Header, MessageBubble, ScratchpadView, InviteModal, ComplianceModal, ConsentBanner
│   │   ├── screens/          # HomeScreen, ScannerScreen, ChatScreen
│   │   ├── services/         # crypto.ts (AES-256-GCM / PBKDF2), socket.ts
│   │   └── hooks/            # useCryptoRoom.ts, useBurnTimer.ts
│   ├── App.tsx               # Root navigation, ScreenGuard privacy veil & URL auto-join
│   └── package.json
│
├── docs/                     # Specifications, Audit Logs & Academic Presentations
│   ├── GOVERNMENT_COMPLIANCE.md # Statutory legal compliance whitepaper (DPDP / IT Rules / CERT-In)
│   ├── ARCHITECTURE.md       # Cryptographic & Threat Model Specification
│   ├── PROJECT_CHANGELOG.md  # Master chronological audit trail of all changes
│   └── presentation/         # Academic presentations (.pdf and .pptx)
│
├── tests/                    # Automated Verification Test Suites
│   ├── test-compliance.js    # Automated statutory government compliance verification
│   ├── test-crypto.js        # AES-256-GCM, PBKDF2 & Safety Fingerprint verification
│   └── test-relay.js         # Multi-client blind relay simulation
│
├── implementation_plan.md    # Multi-Phase Delivery Roadmap
└── README.md                 # Unified project guide
```

---

## 🚀 Quickstart: Running Backend, Client & Verification Suites

### 1. Run Blind Relay Backend
```bash
cd backend
npm install
npm start
```
- Health & NTP Status: `http://localhost:4000/health`
- Statutory Compliance: `http://localhost:4000/compliance`
- Privacy Policy (DPDP): `http://localhost:4000/privacy`
- Terms & Prohibited Content: `http://localhost:4000/terms`
- Grievance Redressal (Rule 3(2)): `http://localhost:4000/grievance`

### 2. Run Mobile / Web Frontend
```bash
cd frontend
npm install
npm run web
```
Opens interactive client at `http://localhost:8081`.

### 3. Run Automated Verification Test Suites
```bash
# 1. Statutory Government Compliance Suite (6/6 PASS)
node tests/test-compliance.js

# 2. Cryptographic Engine & Anti-MITM Suite (6/6 PASS)
node tests/test-crypto.js

# 3. Blind Relay Multi-Socket Suite (7/7 PASS)
node tests/test-relay.js
```

---

## 📖 Master Changelog & Audit Trail
For detailed architectural justifications and change history from project inception, see:  
👉 [`docs/PROJECT_CHANGELOG.md`](docs/PROJECT_CHANGELOG.md)
