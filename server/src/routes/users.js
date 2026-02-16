import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult, query } from 'express-validator';
import { db } from '../db.js';
import { validatePasswordStrength } from '../lib/password.js';
import { logAudit } from '../lib/audit.js';
import { createSecurityAlert, isHighPrivilegeRole } from '../lib/security.js';
import { authenticate, requireSuperAdmin, requireMainOfficeOrSuper } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', requireMainOfficeOrSuper, (req, res) => {
  const roleFilter = req.query.role;
  const branchFilter = req.query.branch_id;
  let sql = `
    SELECT u.id, u.username, u.email, u.full_name, u.role_id, u.branch_id, u.is_active, u.created_at, u.last_login_at,
           r.name as role_name, b.code as branch_code, b.name as branch_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN branches b ON b.id = u.branch_id
    WHERE 1=1
  `;
  const params = [];
  if (roleFilter) {
    sql += ' AND r.name = ?';
    params.push(roleFilter);
  }
  if (branchFilter) {
    sql += ' AND u.branch_id = ?';
    params.push(branchFilter);
  }
  sql += ' ORDER BY u.created_at DESC';
  const users = db.prepare(sql).all(...params);
  res.json({ users });
});

router.get('/roles', requireMainOfficeOrSuper, (req, res) => {
  const roles = db.prepare('SELECT id, name, description FROM roles ORDER BY id').all();
  res.json({ roles });
});

router.post('/', requireSuperAdmin,
  body('username').trim().isLength({ min: 2, max: 50 }).matches(/^[a-zA-Z0-9_.-]+$/).withMessage('Username 2-50 chars, alphanumeric'),
  body('email').trim().isEmail(),
  body('password').notEmpty(),
  body('full_name').trim().notEmpty().isLength({ max: 100 }),
  body('role_id').isInt({ min: 1, max: 3 }),
  body('branch_id').optional().isInt({ min: 1 }).toInt(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { username, email, password, full_name, role_id, branch_id } = req.body;
    const { valid, errors: strengthErrors } = validatePasswordStrength(password);
    if (!valid) return res.status(400).json({ error: 'Weak password', details: strengthErrors });
    const role = db.prepare('SELECT name FROM roles WHERE id = ?').get(role_id);
    if (role?.name === 'branch_user' && !branch_id) {
      return res.status(400).json({ error: 'Branch is required for branch users' });
    }
    const existing = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE').get(username, email);
    if (existing) return res.status(400).json({ error: 'Username or email already exists' });
    const password_hash = await bcrypt.hash(password, 12);
    const result = db.prepare(`
      INSERT INTO users (username, email, password_hash, full_name, role_id, branch_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(username, email, password_hash, full_name, role_id, branch_id || null);
    logAudit({ userId: req.user.id, action: 'user_create', resourceType: 'user', resourceId: result.lastInsertRowid, details: { username }, req });
    res.status(201).json({ id: result.lastInsertRowid, message: 'User created' });
  }
);

router.get('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (req.user.roleName === 'branch_user' && req.user.id !== id) {
    return res.status(403).json({ error: 'Can only view own profile' });
  }
  if (req.user.roleName !== 'super_admin' && req.user.roleName !== 'main_office' && req.user.id !== id) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  const user = db.prepare(`
    SELECT u.id, u.username, u.email, u.full_name, u.role_id, u.branch_id, u.is_active, u.created_at, u.last_login_at,
           r.name as role_name, b.code as branch_code, b.name as branch_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN branches b ON b.id = u.branch_id
    WHERE u.id = ?
  `).get(id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

router.patch('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (req.user.roleName !== 'super_admin' && req.user.id !== id) {
    return res.status(403).json({ error: 'Only super admin can edit other users' });
  }
  const allowed = ['full_name', 'email', 'is_active', 'role_id', 'branch_id'];
  if (req.user.roleName === 'branch_user' && req.user.id === id) {
    allowed.length = 2;
    allowed[0] = 'full_name';
    allowed[1] = 'email';
  }
  if (req.user.roleName === 'super_admin') {
    allowed.push('username');
  }
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No valid fields to update' });
  if (updates.role_id !== undefined && isHighPrivilegeRole(updates.role_id)) {
    if (req.body.roleChangeConfirmed !== true) {
      return res.status(400).json({ error: 'Role change to an administrative role requires confirmation', requiresRoleChangeConfirmation: true });
    }
    const target = db.prepare('SELECT username, role_id FROM users WHERE id = ?').get(id);
    const newRole = db.prepare('SELECT name FROM roles WHERE id = ?').get(updates.role_id);
    createSecurityAlert({
      alertType: 'admin_privilege_granted',
      severity: 'high',
      title: 'Administrative privileges granted',
      message: `User ${target?.username || id} was assigned role: ${newRole?.name || updates.role_id}. Confirmed by ${req.user.username}.`,
      details: { targetUserId: id, newRoleId: updates.role_id, previousRoleId: target?.role_id, confirmedBy: req.user.id },
      relatedUserId: id,
      relatedResource: 'user',
      relatedId: id,
    });
  }
  const setClause = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  const values = [...Object.values(updates), id];
  db.prepare(`UPDATE users SET ${setClause}, updated_at = datetime('now') WHERE id = ?`).run(...values);
  logAudit({ userId: req.user.id, action: 'user_update', resourceType: 'user', resourceId: id, details: updates, req });
  res.json({ message: 'Updated' });
});

router.delete('/:id', requireSuperAdmin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
  const r = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  if (r.changes === 0) return res.status(404).json({ error: 'User not found' });
  logAudit({ userId: req.user.id, action: 'user_delete', resourceType: 'user', resourceId: id, req });
  res.json({ message: 'User deleted' });
});

export default router;
