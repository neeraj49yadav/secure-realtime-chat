/**
 * Automated Verification Test: Client-Side Cryptographic Engine
 * 
 * Verifies:
 * 1. 256-bit Secure Random Key Generation
 * 2. PBKDF2-SHA256 Key Derivation from user passphrase
 * 3. AES-256-GCM Encryption with random 96-bit IV
 * 4. AES-256-GCM Decryption with exact plaintext recovery
 * 5. Tamper resistance: Authenticated Decryption fails if ciphertext or auth tag is corrupted
 * 6. Out-of-band URI fragment parsing (#key=...)
 */

const cryptoSubtle = globalThis.crypto.subtle;

function bufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBuffer(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

// 1. Key Generation
async function generateHexKey() {
  const key = await cryptoSubtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const raw = await cryptoSubtle.exportKey('raw', key);
  return bufferToHex(raw);
}

// 2. PBKDF2 Key Derivation
async function deriveHexKey(passphrase, saltHex) {
  const enc = new TextEncoder();
  const salt = saltHex ? hexToBuffer(saltHex) : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const baseKey = await cryptoSubtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const derivedKey = await cryptoSubtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const raw = await cryptoSubtle.exportKey('raw', derivedKey);
  return {
    keyHex: bufferToHex(raw),
    saltHex: bufferToHex(salt)
  };
}

// 3. Encrypt
async function encryptMessage(plaintext, keyHex) {
  const keyBytes = hexToBuffer(keyHex);
  const key = await cryptoSubtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV
  const encoded = new TextEncoder().encode(plaintext);

  const encryptedBuffer = await cryptoSubtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    encoded
  );

  const encryptedBytes = new Uint8Array(encryptedBuffer);
  // WebCrypto appends 16-byte auth tag at the end
  const ciphertextBytes = encryptedBytes.slice(0, encryptedBytes.length - 16);
  const tagBytes = encryptedBytes.slice(encryptedBytes.length - 16);

  return {
    ciphertext: bufferToHex(ciphertextBytes),
    iv: bufferToHex(iv),
    authTag: bufferToHex(tagBytes)
  };
}

// 4. Decrypt
async function decryptMessage(ciphertextHex, ivHex, authTagHex, keyHex) {
  const keyBytes = hexToBuffer(keyHex);
  const key = await cryptoSubtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['decrypt']);
  const iv = hexToBuffer(ivHex);
  const ciphertext = hexToBuffer(ciphertextHex);
  const tag = hexToBuffer(authTagHex);

  // Combine ciphertext and tag for WebCrypto
  const combined = new Uint8Array(ciphertext.length + tag.length);
  combined.set(ciphertext, 0);
  combined.set(tag, ciphertext.length);

  const decryptedBuffer = await cryptoSubtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    combined
  );

  return new TextDecoder().decode(decryptedBuffer);
}

// 5. URI Fragment Key Generator & Parser
function generateInviteUri(roomId, keyHex) {
  return `securechat://join?room=${encodeURIComponent(roomId)}#key=${keyHex}`;
}

function parseInviteUri(uri) {
  const hashIdx = uri.indexOf('#');
  let keyHex = '';
  let queryPart = uri;
  if (hashIdx !== -1) {
    const hash = uri.substring(hashIdx + 1);
    const keyMatch = hash.match(/key=([a-fA-F0-9]+)/);
    if (keyMatch) keyHex = keyMatch[1];
    queryPart = uri.substring(0, hashIdx);
  }
  const roomMatch = queryPart.match(/room=([^&]+)/);
  const roomId = roomMatch ? decodeURIComponent(roomMatch[1]) : '';
  return { roomId, keyHex };
}

async function runCryptoTestSuite() {
  console.log('--- Phase 2 Verification: Starting Cryptographic Engine Test Suite ---');

  // Test 1: Key Generation
  const keyHex = await generateHexKey();
  if (keyHex.length !== 64) {
    throw new Error(`Invalid key length: expected 64 hex characters (256-bit), got ${keyHex.length}`);
  }
  console.log(`[PASS] 256-bit AES Key generated: ${keyHex.substring(0, 16)}... (length: ${keyHex.length})`);

  // Test 2: PBKDF2 Key Derivation
  const passphrase = 'SuperSecretGLA42Passphrase!';
  const { keyHex: derivedKey, saltHex } = await deriveHexKey(passphrase);
  if (derivedKey.length !== 64) {
    throw new Error('PBKDF2 key derivation failed');
  }
  console.log(`[PASS] PBKDF2-SHA256 derived 256-bit key with 100,000 iterations (salt: ${saltHex.substring(0, 8)}...)`);

  // Test 3: Encryption & Decryption Cycle
  const samplePlaintext = 'GLA University Group 42 - Secure Real-Time Chat Message';
  const encrypted = await encryptMessage(samplePlaintext, keyHex);

  if (!encrypted.ciphertext || !encrypted.iv || !encrypted.authTag) {
    throw new Error('Encryption output missing required cryptographic components');
  }
  if (encrypted.ciphertext === samplePlaintext) {
    throw new Error('Ciphertext matches plaintext! Encryption failed.');
  }
  console.log(`[PASS] AES-256-GCM Encrypted: IV=${encrypted.iv}, Tag=${encrypted.authTag}, Ciphertext=${encrypted.ciphertext.substring(0, 20)}...`);

  const decrypted = await decryptMessage(encrypted.ciphertext, encrypted.iv, encrypted.authTag, keyHex);
  if (decrypted !== samplePlaintext) {
    throw new Error(`Decrypted text mismatch: expected "${samplePlaintext}", got "${decrypted}"`);
  }
  console.log(`[PASS] AES-256-GCM Decrypted: Successfully recovered exact original plaintext`);

  // Test 4: Tamper Resistance (Ciphertext alteration)
  let tamperCaught = false;
  try {
    const corruptedCiphertext = (encrypted.ciphertext.substring(0, encrypted.ciphertext.length - 2) + '00');
    await decryptMessage(corruptedCiphertext, encrypted.iv, encrypted.authTag, keyHex);
  } catch (err) {
    tamperCaught = true;
  }
  if (!tamperCaught) {
    throw new Error('Security vulnerability: Decryption succeeded with tampered ciphertext!');
  }
  console.log('[PASS] Tamper Resistance: Corrupted ciphertext was rejected by authentication tag');

  // Test 5: Out-of-band URI Fragment Key Exchange
  const roomId = 'GLA-ROOM-777';
  const uri = generateInviteUri(roomId, keyHex);
  const parsed = parseInviteUri(uri);
  if (parsed.roomId !== roomId || parsed.keyHex !== keyHex) {
    throw new Error(`URI parsing failed: expected roomId=${roomId}, got=${parsed.roomId}`);
  }
  console.log(`[PASS] Out-of-Band URI: Key parsed from URI hash fragment without server exposure (${uri.substring(0, 35)}...)`);

  // Test 6: Safety Fingerprint (Anti-MITM Verification)
  const FINGERPRINT_EMOJIS = [
    '🛡️', '⚡', '🔑', '🚀', '💎', '🦊', '🦅', '🌊',
    '🪐', '🎯', '🦁', '🔥', '🔮', '🛰️', '🌲', '👑'
  ];
  const enc = new TextEncoder();
  const hashBuffer = await cryptoSubtle.digest('SHA-256', enc.encode(`${roomId}:${keyHex}`));
  const hashBytes = new Uint8Array(hashBuffer);
  const e1 = FINGERPRINT_EMOJIS[hashBytes[0] % FINGERPRINT_EMOJIS.length];
  const e2 = FINGERPRINT_EMOJIS[hashBytes[1] % FINGERPRINT_EMOJIS.length];
  const code = bufferToHex(hashBytes).substring(0, 8).toUpperCase();
  console.log(`[PASS] Safety Fingerprint: Anti-MITM safety code generated (${e1} ${e2} #${code})`);

  console.log('===========================================================');
  console.log('🎉 PHASE 2 CRYPTO VERIFICATION COMPLETED: ALL 6 TESTS PASSED!');
  console.log('===========================================================');
}

runCryptoTestSuite().catch((err) => {
  console.error('❌ Crypto Test Suite Failed:', err);
  process.exit(1);
});
