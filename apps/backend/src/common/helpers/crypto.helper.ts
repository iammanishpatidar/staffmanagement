import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

function getKeyFromEnv(envVar: string): Buffer {
  const keyRaw = process.env[envVar] ?? '';
  const key = Buffer.alloc(32);
  Buffer.from((keyRaw || 'insecure-development-key').slice(0, 32)).copy(key);
  return key;
}

export function encryptJson(
  payload: unknown,
  options?: { aad?: string; envKeyVar?: string },
): string {
  const aad = options?.aad ?? 'invitation';
  const envKeyVar = options?.envKeyVar ?? 'INVITATION_ENCRYPTION_KEY';
  const key = getKeyFromEnv(envKeyVar);
  const iv = randomBytes(12); // 96-bit IV for GCM

  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad));

  const json = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(json), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]).toString('base64url');
}

export function decryptJson<T = unknown>(
  token: string,
  options?: { aad?: string; envKeyVar?: string },
): T {
  const aad = options?.aad ?? 'invitation';
  const envKeyVar = options?.envKeyVar ?? 'INVITATION_ENCRYPTION_KEY';
  const key = getKeyFromEnv(envKeyVar);

  const buf = Buffer.from(token, 'base64url');
  const iv = buf.subarray(0, 12);
  const authTag = buf.subarray(12, 28);
  const ciphertext = buf.subarray(28);

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8')) as T;
}
