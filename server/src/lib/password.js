/**
 * Password strength rules for the system.
 * Enforced at registration and password change.
 */
const MIN_LENGTH = 10;
const REQUIRE_UPPERCASE = true;
const REQUIRE_LOWERCASE = true;
const REQUIRE_NUMBER = true;
const REQUIRE_SPECIAL = true;
const SPECIAL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

export function validatePasswordStrength(password) {
  const errors = [];
  if (password.length < MIN_LENGTH) {
    errors.push(`Password must be at least ${MIN_LENGTH} characters`);
  }
  if (REQUIRE_UPPERCASE && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (REQUIRE_LOWERCASE && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (REQUIRE_NUMBER && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (REQUIRE_SPECIAL && !new RegExp(`[${SPECIAL_CHARS.replace(/[\]\\]/g, '\\$&')}]`).test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&* etc.)');
  }
  return { valid: errors.length === 0, errors };
}
