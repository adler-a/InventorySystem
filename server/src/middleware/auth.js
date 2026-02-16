import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';

const ROLE_NAMES = { 1: 'super_admin', 2: 'main_office', 3: 'branch_user' };

export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    const user = db.prepare(`
      SELECT u.id, u.username, u.email, u.full_name, u.role_id, u.branch_id, u.is_active, r.name as role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = ?
    `).get(decoded.userId);
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }
    req.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name,
      roleId: user.role_id,
      roleName: user.role_name,
      branchId: user.branch_id,
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    const roleName = req.user.roleName;
    if (!allowedRoles.includes(roleName)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

export function requireSuperAdmin(req, res, next) {
  return requireRole('super_admin')(req, res, next);
}

export function requireMainOfficeOrSuper(req, res, next) {
  return requireRole('super_admin', 'main_office')(req, res, next);
}

/** Branch user can only access their own branch; main_office and super_admin can access any. */
export function requireBranchAccess(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.user.roleName === 'super_admin' || req.user.roleName === 'main_office') return next();
  if (req.user.roleName === 'branch_user') {
    const branchId = req.params.branchId ? parseInt(req.params.branchId, 10) : req.body?.branch_id ?? req.query?.branch_id;
    if (branchId != null && branchId !== req.user.branchId) {
      return res.status(403).json({ error: 'Access limited to your branch' });
    }
  }
  next();
}
