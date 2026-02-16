import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, dbPath } from '../db.js';
import { logAudit } from '../lib/audit.js';
import { authenticate, requireSuperAdmin } from '../middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = Router();

router.use(authenticate);
router.use(requireSuperAdmin);

router.post('/trigger', (req, res) => {
  const backupDir = path.join(path.dirname(dbPath), 'backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const filename = `inventory-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  const destPath = path.join(backupDir, filename);
  try {
    db.prepare(`
      INSERT INTO backup_logs (triggered_by, backup_type, path, status)
      VALUES (?, 'manual', ?, 'running')
    `).run(req.user.id, destPath);
    fs.copyFileSync(dbPath, destPath);
    db.prepare("UPDATE backup_logs SET status = ?, completed_at = datetime('now') WHERE path = ? AND status = ?").run('completed', destPath, 'running');
    logAudit({ userId: req.user.id, action: 'backup_trigger', resourceType: 'system', details: { path: destPath }, req });
    res.json({ message: 'Backup created', path: destPath, filename });
  } catch (err) {
    db.prepare('UPDATE backup_logs SET status = ? WHERE path = ? AND status = ?').run('failed', destPath, 'running');
    res.status(500).json({ error: 'Backup failed', detail: err.message });
  }
});

router.get('/logs', (req, res) => {
  const logs = db.prepare(`
    SELECT b.*, u.username FROM backup_logs b
    LEFT JOIN users u ON u.id = b.triggered_by
    ORDER BY b.created_at DESC LIMIT 50
  `).all();
  res.json({ logs });
});

export default router;
