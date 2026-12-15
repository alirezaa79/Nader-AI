const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function encryptSecret(plainText: string, secret: string): Promise<string> {
  const key = await deriveAesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoder.encode(plainText)
  );
  return `${toBase64(iv)}:${toBase64(new Uint8Array(encrypted))}`;
}

export async function decryptSecret(cipherText: string, secret: string): Promise<string> {
  const [ivB64, dataB64] = cipherText.split(':');
  if (!ivB64 || !dataB64) throw new Error('Invalid encrypted secret format');
  const key = await deriveAesKey(secret);
  const ivBytes = fromBase64(ivB64);
  const dataBytes = fromBase64(dataB64);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes.buffer as ArrayBuffer },
    key,
    dataBytes.buffer as ArrayBuffer
  );
  return decoder.decode(decrypted);
}

export function maskApiKey(key: string): string {
  if (key.length <= 10) return '****';
  return `${key.slice(0, 6)}...${key.slice(-4)}`;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2:${toBase64(salt)}:${toBase64(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = (stored || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = fromBase64(parts[1]);
  const expectedB64 = parts[2];
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const actualB64 = toBase64(new Uint8Array(bits));
  return timingSafeEqual(actualB64, expectedB64);
}

export async function createAdminSessionToken(secret: string, ttlSeconds = 43200): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const nonce = toHex(crypto.getRandomValues(new Uint8Array(8)).buffer as ArrayBuffer);
  const payload = `admin.${exp}.${nonce}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode((secret || '').trim()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function verifyAdminSessionToken(token: string, secret: string): Promise<boolean> {
  const cleanToken = (token || '').trim();
  const cleanSecret = (secret || '').trim();
  if (!cleanToken || !cleanSecret) return false;
  const parts = cleanToken.split('.');
  if (parts.length !== 4 || parts[0] !== 'admin') return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return false;
  const payload = `${parts[0]}.${parts[1]}.${parts[2]}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(cleanSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expected = toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  return timingSafeEqual(expected, parts[3].toLowerCase());
}

export async function verifyTelegramInitData(
  initData: string,
  botToken: string
): Promise<{ valid: boolean; userId: number | null; reason?: string }> {
  const cleanInit = (initData || '').trim();
  const cleanToken = (botToken || '').trim();
  if (!cleanInit) return { valid: false, userId: null, reason: 'missing_init_data' };
  if (!cleanToken) return { valid: false, userId: null, reason: 'missing_bot_token' };

  const params = new URLSearchParams(cleanInit);
  const hash = (params.get('hash') || '').trim().toLowerCase();
  if (!hash) return { valid: false, userId: null, reason: 'missing_hash' };

  params.delete('hash');
  const entries = Array.from(params.entries()).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKeyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const secretKey = await crypto.subtle.sign('HMAC', secretKeyMaterial, encoder.encode(cleanToken));

  const hmacKey = await crypto.subtle.importKey(
    'raw',
    secretKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(dataCheckString));
  const hexSignature = toHex(signature);

  if (!timingSafeEqual(hexSignature, hash)) {
    return { valid: false, userId: null, reason: 'hash_mismatch' };
  }

  const userRaw = params.get('user');
  if (!userRaw) return { valid: false, userId: null, reason: 'missing_user' };
  try {
    const userObj = JSON.parse(userRaw) as { id?: number };
    if (typeof userObj.id !== 'number') {
      return { valid: false, userId: null, reason: 'invalid_user_id' };
    }
    return { valid: true, userId: userObj.id };
  } catch {
    return { valid: false, userId: null, reason: 'invalid_user_json' };
  }
}

export async function createPanelToken(
  chatId: number,
  secret: string,
  ttlSeconds = 86400
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${chatId}.${exp}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode((secret || 'panel').trim()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function verifyPanelToken(
  token: string,
  secret: string
): Promise<{ valid: boolean; userId: number | null }> {
  const cleanToken = (token || '').trim();
  const cleanSecret = (secret || '').trim();
  if (!cleanToken || !cleanSecret) return { valid: false, userId: null };

  const parts = cleanToken.split('.');
  if (parts.length !== 3) return { valid: false, userId: null };
  const [uidStr, expStr, sigHex] = parts;
  const uid = Number(uidStr);
  const exp = Number(expStr);
  if (!Number.isFinite(uid) || !Number.isFinite(exp)) return { valid: false, userId: null };
  if (Math.floor(Date.now() / 1000) > exp) return { valid: false, userId: null };

  const payload = `${uidStr}.${expStr}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(cleanSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expected = toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  if (!timingSafeEqual(expected, sigHex.toLowerCase())) {
    return { valid: false, userId: null };
  }
  return { valid: true, userId: uid };
}
