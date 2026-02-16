import { Router } from 'express';
import { body, validationResult, query } from 'express-validator';
import { db } from '../db.js';
import { logAudit } from '../lib/audit.js';
import { authenticate, requireSuperAdmin, requireMainOfficeOrSuper } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', requireMainOfficeOrSuper, (req, res) => {
  const activeOnly = req.query.active !== 'false';
  let sql = 'SELECT id, code, name, region, address, contact_phone, is_active, created_at FROM branches WHERE 1=1';
  const params = [];
  if (activeOnly) {
    sql += ' AND is_active = 1';
  }
  sql += ' ORDER BY code';
  const branches = db.prepare(sql).all(...params);
  res.json({ branches });
});

router.get('/list', (req, res) => {
  const branches = db.prepare('SELECT id, code, name FROM branches WHERE is_active = 1 ORDER BY code').all();
  res.json({ branches });
});

router.post('/', requireSuperAdmin,
  body('code').trim().isLength({ min: 1, max: 20 }).matches(/^[A-Za-z0-9_-]+$/),
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('region').optional().trim().isLength({ max: 50 }),
  body('address').optional().trim().isLength({ max: 255 }),
  body('contact_phone').optional().trim().isLength({ max: 30 }),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { code, name, region, address, contact_phone } = req.body;
    const existing = db.prepare('SELECT id FROM branches WHERE code = ? COLLATE NOCASE').get(code);
    if (existing) return res.status(400).json({ error: 'Branch code already exists' });
    const result = db.prepare(`
      INSERT INTO branches (code, name, region, address, contact_phone)
      VALUES (?, ?, ?, ?, ?)
    `).run(code.toUpperCase(), name, region || null, address || null, contact_phone || null);
    logAudit({ userId: req.user.id, action: 'branch_create', resourceType: 'branch', resourceId: result.lastInsertRowid, details: { code, name }, req });
    res.status(201).json({ id: result.lastInsertRowid, message: 'Branch created' });
  }
);

router.get('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (req.user.roleName === 'branch_user' && req.user.branchId !== id) {
    return res.status(403).json({ error: 'Access limited to your branch' });
  }
  const branch = db.prepare('SELECT id, code, name, region, address, contact_phone, is_active, created_at, updated_at FROM branches WHERE id = ?').get(id);
  if (!branch) return res.status(404).json({ error: 'Branch not found' });
  res.json({ branch });
});

router.patch('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (req.user.roleName === 'branch_user' && req.user.branchId !== id) {
    return res.status(403).json({ error: 'Access limited to your branch' });
  }
  const canEdit = req.user.roleName === 'super_admin' ? ['code', 'name', 'region', 'address', 'contact_phone', 'is_active'] : ['address', 'contact_phone'];
  const updates = {};
  for (const key of canEdit) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No valid fields to update' });
  const setClause = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  db.prepare(`UPDATE branches SET ${setClause}, updated_at = datetime('now') WHERE id = ?`).run(...Object.values(updates), id);
  logAudit({ userId: req.user.id, action: 'branch_update', resourceType: 'branch', resourceId: id, details: updates, req });
  res.json({ message: 'Updated' });
});

router.delete('/:id', requireSuperAdmin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const inUse = db.prepare('SELECT id FROM users WHERE branch_id = ?').get(id);
  if (inUse) return res.status(400).json({ error: 'Branch has users; reassign or remove them first' });
  const r = db.prepare('DELETE FROM branches WHERE id = ?').run(id);
  if (r.changes === 0) return res.status(404).json({ error: 'Branch not found' });
  logAudit({ userId: req.user.id, action: 'branch_delete', resourceType: 'branch', resourceId: id, req });
  res.json({ message: 'Branch deleted' });
});

export default router;
