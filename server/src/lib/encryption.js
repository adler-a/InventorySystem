import crypto from 'crypto';

const ALGO = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const PREFIX = 'enc:';

function getKey() {
  const raw = process.env.ENCRYPTION_KEY || 'dev-encryption-key-change-in-production-32b';
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Encrypt sensitive string for storage at rest.
 * Returns base64 string with PREFIX so we can detect encrypted values.
 */
export function encrypt(plaintext) {
  if (plaintext == null || plaintext === '') return plaintext;
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGO, key, iv, { authTagLength: TAG_LENGTH });
  const enc = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, tag, enc]);
  return PREFIX + combined.toString('base64');
}

/**
 * Decrypt value. If not prefixed with PREFIX, return as-is (backward compat).
 */
export function decrypt(ciphertext) {
  if (ciphertext == null || ciphertext === '') return ciphertext;
  if (!String(ciphertext).startsWith(PREFIX)) return ciphertext;
  try {
    const key = getKey();
    const buf = Buffer.from(ciphertext.slice(PREFIX.length), 'base64');
    const iv = buf.subarray(0, IV_LENGTH);
    const tag = buf.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const enc = buf.subarray(IV_LENGTH + TAG_LENGTH);
    const decipher = crypto.createDecipheriv(ALGO, key, iv, { authTagLength: TAG_LENGTH });
    decipher.setAuthTag(tag);
    return decipher.update(enc) + decipher.final('utf8');
  } catch {
    return ciphertext;
  }
}

export function encryptNumber(n) {
  if (n == null) return n;
  return encrypt(String(n));
}

export function decryptNumber(ciphertext) {
  const s = decrypt(ciphertext);
  if (s === ciphertext || s === '' || s == null) return ciphertext;
  const num = parseInt(s, 10);
  return Number.isNaN(num) ? ciphertext : num;
}
