import { Router } from 'express';
import { db } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', (req, res) => {
  const { unread_only } = req.query;
  let sql = 'SELECT id, title, message, type, read_at, related_type, related_id, created_at FROM notifications WHERE user_id = ?';
  const params = [req.user.id];
  if (unread_only === 'true') {
    sql += ' AND read_at IS NULL';
  }
  sql += ' ORDER BY created_at DESC LIMIT 50';
  const notifications = db.prepare(sql).all(...params);
  res.json({ notifications });
});

router.patch('/:id/read', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE id = ? AND user_id = ?").run(id, req.user.id);
  res.json({ message: 'Marked as read' });
});

router.post('/mark-all-read', (req, res) => {
  db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL").run(req.user.id);
  res.json({ message: 'All marked as read' });
});

export default router;
