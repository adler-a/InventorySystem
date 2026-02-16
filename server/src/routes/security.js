import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { db } from '../db.js';
import { authenticate, requireSuperAdmin } from '../middleware/auth.js';
import { getSecurityDashboard } from '../lib/security.js';

const router = Router();

router.use(authenticate);
router.use(requireSuperAdmin);

router.get('/dashboard', (req, res) => {
  try {
    const data = getSecurityDashboard();
    res.json(data);
  } catch (err) {
    console.error('Security dashboard error:', err);
    res.status(500).json({ error: 'Failed to load security dashboard' });
  }
});

router.get('/alerts', (req, res) => {
  const { resolved, severity, limit = 50 } = req.query;
  let sql = `
    SELECT a.id, a.alert_type, a.severity, a.title, a.message, a.details, a.related_user_id, a.related_resource, a.related_id, a.resolved_at, a.created_at, u.username as related_username
    FROM security_alerts a
    LEFT JOIN users u ON u.id = a.related_user_id
    WHERE 1=1
  `;
  const params = [];
  if (resolved === 'false' || resolved === '0') {
    sql += ' AND a.resolved_at IS NULL';
  } else if (resolved === 'true' || resolved === '1') {
    sql += ' AND a.resolved_at IS NOT NULL';
  }
  if (severity) {
    sql += ' AND a.severity = ?';
    params.push(severity);
  }
  sql += ' ORDER BY a.created_at DESC LIMIT ?';
  params.push(Math.min(parseInt(limit, 10) || 50, 100));
  const alerts = db.prepare(sql).all(...params);
  res.json({ alerts });
});

router.patch('/alerts/:id/resolve', body('resolved').optional().isBoolean(), (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare("UPDATE security_alerts SET resolved_at = datetime('now') WHERE id = ?").run(id);
  if (db.prepare('SELECT changes()').get()?.changes === 0) return res.status(404).json({ error: 'Alert not found' });
  res.json({ message: 'Alert resolved' });
});

router.get('/events', (req, res) => {
  const { event_type, severity, limit = 100 } = req.query;
  let sql = `
    SELECT s.id, s.event_type, s.severity, s.user_id, s.branch_id, s.details, s.ip_address, s.created_at, u.username
    FROM security_events s
    LEFT JOIN users u ON u.id = s.user_id
    WHERE 1=1
  `;
  const params = [];
  if (event_type) { sql += ' AND s.event_type = ?'; params.push(event_type); }
  if (severity) { sql += ' AND s.severity = ?'; params.push(severity); }
  sql += ' ORDER BY s.created_at DESC LIMIT ?';
  params.push(Math.min(parseInt(limit, 10) || 100, 200));
  const events = db.prepare(sql).all(...params);
  res.json({ events });
});

export default router;
