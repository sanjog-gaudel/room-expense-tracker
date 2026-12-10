const ENCRYPTION_ALGO = 'AES-GCM';

async function getDerivedKey(userId: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(userId + '_roomledger_local_salt_v1'),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode('roomledger-static-salt'),
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: ENCRYPTION_ALGO, length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptLocalPayload(userId: string, data: unknown): Promise<string> {
  const key = await getDerivedKey(userId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt({ name: ENCRYPTION_ALGO, iv }, key, encoded);
  return JSON.stringify({
    iv: Array.from(iv),
    ct: Array.from(new Uint8Array(ciphertext))
  });
}

export async function decryptLocalPayload<T>(userId: string, payload: string): Promise<T | null> {
  try {
    const { iv, ct } = JSON.parse(payload);
    const key = await getDerivedKey(userId);
    const decrypted = await crypto.subtle.decrypt(
      { name: ENCRYPTION_ALGO, iv: new Uint8Array(iv) },
      key,
      new Uint8Array(ct)
    );
    return JSON.parse(new TextDecoder().decode(decrypted)) as T;
  } catch {
    return null;
  }
}
