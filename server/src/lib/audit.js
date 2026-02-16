import { db } from '../db.js';

export function logAudit({ userId, action, resourceType, resourceId, details, req }) {
  try {
    const ip = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req?.connection?.remoteAddress;
    const ua = req?.get?.('user-agent');
    db.prepare(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(userId, action, resourceType ?? null, resourceId ?? null, details ? JSON.stringify(details) : null, ip ?? null, ua ?? null);
  } catch (e) {
    console.error('Audit log error:', e.message);
  }
}
