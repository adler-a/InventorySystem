import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { body, validationResult } from 'express-validator';
import { db } from '../db.js';
import { config } from '../config.js';
import { validatePasswordStrength } from '../lib/password.js';
import { logAudit } from '../lib/audit.js';
import { logSecurityEvent, recordSession, checkSuspiciousBehavior } from '../lib/security.js';
import { verifyToken as verifyMfaToken, generateSecret, getOtpauthUrlForSecret } from '../lib/mfa.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// MFA only for Super Admin and Main Office; branch users do not have MFA
const MFA_ALLOWED_ROLES = ['super_admin', 'main_office'];

function issueFullToken(user, branch, req) {
  const token = jwt.sign(
    { userId: user.id },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const sessionHash = crypto.createHash('sha256').update(token.slice(-32)).digest('hex');
  recordSession(user.id, sessionHash, req, expiresAt);
  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      roleName: user.role_name,
      roleId: user.role_id,
      branchId: user.branch_id,
      branch: branch ? { id: branch.id, code: branch.code, name: branch.name } : null,
    },
  };
}

router.post('/login',
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const msg = errors.array().map((e) => e.msg).join('; ');
        return res.status(400).json({ error: msg, errors: errors.array() });
      }
      const { username, password } = req.body;
      const user = db.prepare(`
        SELECT u.id, u.username, u.password_hash, u.full_name, u.role_id, u.branch_id, u.is_active, u.two_factor_secret, u.two_factor_enabled, r.name as role_name
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.username = ? COLLATE NOCASE
      `).get(username);
      if (!user || !user.is_active) {
        logAudit({ userId: null, action: 'login_failed', resourceType: 'auth', details: { username }, req });
        logSecurityEvent({ eventType: 'login_failed', severity: 'medium', details: { username }, req });
        checkSuspiciousBehavior({ action: 'login_failed', userId: null, req });
        return res.status(401).json({ error: 'Invalid username or password' });
      }
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        logAudit({ userId: user.id, action: 'login_failed', resourceType: 'auth', details: { reason: 'bad_password' }, req });
        logSecurityEvent({ eventType: 'login_failed', severity: 'medium', userId: user.id, branchId: user.branch_id, details: { reason: 'bad_password' }, req });
        checkSuspiciousBehavior({ action: 'login_failed', userId: user.id, req });
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      const branch = user.branch_id ? db.prepare('SELECT id, code, name FROM branches WHERE id = ?').get(user.branch_id) : null;
      const requiresMfa = MFA_ALLOWED_ROLES.includes(user.role_name) && user.two_factor_enabled && user.two_factor_secret;

      if (requiresMfa) {
        const tempToken = jwt.sign(
          { userId: user.id, mfaPending: true },
          config.jwtSecret,
          { expiresIn: config.mfaTempTokenExpiry }
        );
        logSecurityEvent({ eventType: 'mfa_required', severity: 'low', userId: user.id, details: {}, req });
        return res.json({
          requiresMfa: true,
          tempToken,
          message: 'Enter the one-time password from your authenticator app.',
        });
      }

      db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
      logAudit({ userId: user.id, action: 'login', resourceType: 'auth', req });
      logSecurityEvent({ eventType: 'login_success', severity: 'low', userId: user.id, branchId: user.branch_id, req });
      const result = issueFullToken(user, branch, req);
      return res.json(result);
    } catch (err) {
      console.error('[auth] Login error:', err);
      const isDbError = err?.message?.includes('SQLITE') || err?.code === 'SQLITE_ERROR';
      return res.status(500).json({
        error: isDbError
          ? 'Database not set up. Run from project root: npm run db:init && npm run db:seed'
          : 'Server error',
      });
    }
  }
);

router.post('/verify-mfa',
  body('tempToken').notEmpty().withMessage('Temporary token is required'),
  body('code').notEmpty().withMessage('Verification code is required'),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ error: errors.array().map((e) => e.msg).join('; ') });
      const { tempToken, code } = req.body;
      let decoded;
      try {
        decoded = jwt.verify(tempToken, config.jwtSecret);
      } catch {
        return res.status(401).json({ error: 'Session expired. Please log in again.' });
      }
      if (!decoded.mfaPending || !decoded.userId) return res.status(401).json({ error: 'Invalid token' });
      const user = db.prepare(`
        SELECT u.id, u.username, u.full_name, u.role_id, u.branch_id, u.two_factor_secret
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.id = ?
      `).get(decoded.userId);
      if (!user || !user.two_factor_secret) return res.status(401).json({ error: 'MFA not configured' });
      if (!verifyMfaToken(user.two_factor_secret, code)) {
        logSecurityEvent({ eventType: 'mfa_failed', severity: 'medium', userId: user.id, details: {}, req });
        return res.status(401).json({ error: 'Invalid or expired verification code' });
      }
      db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
      const roleName = db.prepare('SELECT name FROM roles WHERE id = ?').get(user.role_id)?.name;
      const branch = user.branch_id ? db.prepare('SELECT id, code, name FROM branches WHERE id = ?').get(user.branch_id) : null;
      logAudit({ userId: user.id, action: 'login', resourceType: 'auth', details: { mfa: true }, req });
      logSecurityEvent({ eventType: 'login_success', severity: 'low', userId: user.id, branchId: user.branch_id, details: { mfa: true }, req });
      const result = issueFullToken({ ...user, role_name: roleName }, branch, req);
      return res.json(result);
    } catch (err) {
      console.error('[auth] verify-mfa error:', err);
      return res.status(500).json({ error: 'Server error' });
    }
  }
);

// Only Super Admin and Main Office can set up MFA; branch users do not have MFA
router.get('/mfa/setup', authenticate, (req, res) => {
  if (!MFA_ALLOWED_ROLES.includes(req.user.roleName)) return res.status(403).json({ error: 'MFA is only available for Super Admin and Main Office accounts.' });
  const user = db.prepare('SELECT id, username, two_factor_secret, two_factor_enabled FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.two_factor_enabled) return res.json({ enabled: true, message: 'MFA is already enabled' });
  // If user already has a secret from a previous setup (not yet enabled), return it so we don't invalidate their app
  if (user.two_factor_secret) {
    return res.json({
      secret: user.two_factor_secret,
      otpauthUrl: getOtpauthUrlForSecret(user.two_factor_secret, user.username),
    });
  }
  const { secret, otpauthUrl } = generateSecret(user.username);
  db.prepare('UPDATE users SET two_factor_secret = ? WHERE id = ?').run(secret, req.user.id);
  return res.json({ secret, otpauthUrl });
});

router.post('/mfa/enable', authenticate,
  body('code').notEmpty().withMessage('Code is required'),
  (req, res) => {
    if (!MFA_ALLOWED_ROLES.includes(req.user.roleName)) return res.status(403).json({ error: 'MFA is only available for Super Admin and Main Office accounts.' });
    const user = db.prepare('SELECT two_factor_secret FROM users WHERE id = ?').get(req.user.id);
    if (!user?.two_factor_secret) return res.status(400).json({ error: 'Run GET /auth/mfa/setup first' });
    if (!verifyMfaToken(user.two_factor_secret, req.body.code)) return res.status(400).json({ error: 'Invalid code' });
    db.prepare('UPDATE users SET two_factor_enabled = 1 WHERE id = ?').run(req.user.id);
    logAudit({ userId: req.user.id, action: 'mfa_enabled', resourceType: 'user', resourceId: req.user.id, req });
    return res.json({ message: 'MFA enabled' });
  }
);

router.get('/me', authenticate, (req, res) => {
  const branch = req.user.branchId ? db.prepare('SELECT id, code, name FROM branches WHERE id = ?').get(req.user.branchId) : null;
  const mfaRow = db.prepare('SELECT two_factor_enabled FROM users WHERE id = ?').get(req.user.id);
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      email: req.user.email,
      fullName: req.user.fullName,
      roleName: req.user.roleName,
      roleId: req.user.roleId,
      branchId: req.user.branchId,
      branch: branch ? { id: branch.id, code: branch.code, name: branch.name } : null,
      mfaEnabled: !!mfaRow?.two_factor_enabled,
    },
  });
});

router.post('/change-password', authenticate,
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').notEmpty().withMessage('New password is required'),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { currentPassword, newPassword } = req.body;
    const { valid, errors: strengthErrors } = validatePasswordStrength(newPassword);
    if (!valid) return res.status(400).json({ error: 'Weak password', details: strengthErrors });
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    const match = await bcrypt.compare(currentPassword, row.password_hash);
    if (!match) return res.status(400).json({ error: 'Current password is incorrect' });
    const hash = await bcrypt.hash(newPassword, 12);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hash, req.user.id);
    logAudit({ userId: req.user.id, action: 'password_change', resourceType: 'user', resourceId: req.user.id, req });
    res.json({ message: 'Password updated' });
  }
);

export default router;
