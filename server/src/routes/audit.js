import { Router } from 'express';
import { query } from 'express-validator';
import { db } from '../db.js';
import { authenticate, requireSuperAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requireSuperAdmin);

router.get('/', (req, res) => {
  const { user_id, action, resource_type, limit = 100, offset = 0 } = req.query;
  let sql = `
    SELECT a.id, a.user_id, a.action, a.resource_type, a.resource_id, a.details, a.ip_address, a.created_at,
           u.username
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE 1=1
  `;
  const params = [];
  if (user_id) {
    sql += ' AND a.user_id = ?';
    params.push(user_id);
  }
  if (action) {
    sql += ' AND a.action = ?';
    params.push(action);
  }
  if (resource_type) {
    sql += ' AND a.resource_type = ?';
    params.push(resource_type);
  }
  sql += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit, 10), parseInt(offset, 10));
  const logs = db.prepare(sql).all(...params);
  res.json({ logs });
});

export default router;
