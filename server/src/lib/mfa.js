import speakeasy from 'speakeasy';
import { config } from '../config.js';

export function generateSecret(username) {
  const name = username ? `${config.mfaIssuer} (${username})` : config.mfaIssuer;
  const secret = speakeasy.generateSecret({ name, length: 20 });
  return { secret: secret.base32, otpauthUrl: secret.otpauth_url };
}

/** Build otpauth URL for an existing base32 secret (e.g. when re-showing setup without overwriting). */
export function getOtpauthUrlForSecret(base32Secret, username) {
  const label = username ? `${config.mfaIssuer} (${username})` : config.mfaIssuer;
  return speakeasy.otpauthURL({
    secret: base32Secret,
    encoding: 'base32',
    label,
    issuer: config.mfaIssuer,
  });
}

export function verifyToken(secret, token) {
  if (!secret || !token) return false;
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token: String(token).replace(/\s/g, ''),
    window: 2, // allow ±1 step (≈ ±30s) each side for clock skew
  });
}
