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
  if (key.length <= 12) return 'sk-or-***';
  return `${key.slice(0, 8)}...${key.slice(-4)}`;
}

export async function verifyTelegramInitData(
  initData: string,
  botToken: string
): Promise<{ valid: boolean; userId: number | null }> {
  if (!initData || !botToken) return { valid: false, userId: null };
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { valid: false, userId: null };

  params.delete('hash');
  const entries = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKeyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const secretKey = await crypto.subtle.sign('HMAC', secretKeyMaterial, encoder.encode(botToken));

  const hmacKey = await crypto.subtle.importKey(
    'raw',
    secretKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(dataCheckString));
  const hexSignature = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (hexSignature !== hash) {
    return { valid: false, userId: null };
  }

  const userRaw = params.get('user');
  if (!userRaw) return { valid: false, userId: null };
  try {
    const userObj = JSON.parse(userRaw) as { id?: number };
    return { valid: typeof userObj.id === 'number', userId: userObj.id ?? null };
  } catch {
    return { valid: false, userId: null };
  }
}
