import { db } from '../db.js';
import crypto from 'crypto';

const HIGH_PRIVILEGE_ROLES = [1, 2]; // super_admin, main_office

export function logSecurityEvent({ eventType, severity = 'medium', userId, branchId, details, req }) {
  try {
    const ip = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req?.connection?.remoteAddress;
    const ua = req?.get?.('user-agent');
    db.prepare(`
      INSERT INTO security_events (event_type, severity, user_id, branch_id, details, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventType,
      severity,
      userId ?? null,
      branchId ?? null,
      details ? JSON.stringify(details) : null,
      ip ?? null,
      ua ?? null
    );
  } catch (e) {
    console.error('Security event log error:', e.message);
  }
}

export function createSecurityAlert({ alertType, severity = 'medium', title, message, details, relatedUserId, relatedResource, relatedId, req }) {
  try {
    db.prepare(`
      INSERT INTO security_alerts (alert_type, severity, title, message, details, related_user_id, related_resource, related_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      alertType,
      severity,
      title,
      message ?? null,
      details ? JSON.stringify(details) : null,
      relatedUserId ?? null,
      relatedResource ?? null,
      relatedId ?? null
    );
  } catch (e) {
    console.error('Security alert error:', e.message);
  }
}

export function recordSession(userId, sessionTokenHash, req, expiresAt) {
  try {
    const ip = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || null;
    const ua = req?.get?.('user-agent') || null;
    db.prepare(`
      INSERT INTO user_sessions (user_id, session_token_hash, ip_address, user_agent, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, sessionTokenHash, ip, ua, expiresAt);
  } catch (e) {
    console.error('Session record error:', e.message);
  }
}

export function deleteExpiredSessions() {
  try {
    db.prepare("DELETE FROM user_sessions WHERE expires_at < datetime('now')").run();
  } catch (e) {
    console.error('Delete expired sessions error:', e.message);
  }
}

export function getActiveSessionCount() {
  deleteExpiredSessions();
  const row = db.prepare("SELECT COUNT(*) as c FROM user_sessions WHERE expires_at > datetime('now')").get();
  return row?.c ?? 0;
}

/** Check for suspicious behavior and optionally create alert */
export function checkSuspiciousBehavior({ action, userId, branchId, req, resourceType, resourceId }) {
  const ip = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim();
  const details = { action, userId, branchId, resourceType, resourceId, ip };

  // Unauthorized branch access attempt (branch_user accessing another branch)
  if (action === 'unauthorized_branch_access') {
    logSecurityEvent({ eventType: 'unauthorized_branch_access', severity: 'high', userId, branchId, details, req });
    createSecurityAlert({
      alertType: 'unauthorized_access',
      severity: 'high',
      title: 'Unauthorized branch data access attempt',
      message: `User attempted to access data for branch ${branchId} without permission.`,
      details,
      relatedUserId: userId,
      relatedResource: resourceType,
      relatedId: resourceId,
    });
    return true;
  }

  // Multiple failed logins from same IP (check recent)
  if (action === 'login_failed') {
    const recent = db.prepare(`
      SELECT COUNT(*) as c FROM audit_logs
      WHERE action = 'login_failed' AND ip_address = ? AND created_at > datetime('now', '-15 minutes')
    `).get(ip);
    if (recent?.c >= 5) {
      logSecurityEvent({ eventType: 'brute_force_attempt', severity: 'critical', userId: null, details: { ...details, failedCount: recent.c }, req });
      createSecurityAlert({
        alertType: 'brute_force',
        severity: 'critical',
        title: 'Possible brute force login attempt',
        message: `Multiple failed logins (${recent.c}) from IP ${ip} in the last 15 minutes.`,
        details: { ...details, failedCount: recent.c },
      });
      return true;
    }
  }

  return false;
}

export function getSecurityDashboard() {
  deleteExpiredSessions();

  const now = new Date().toISOString();
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const totalLogins = db.prepare(`
    SELECT COUNT(*) as c FROM audit_logs WHERE action = 'login' AND created_at > ?
  `).get(last24h);
  const failedLogins = db.prepare(`
    SELECT COUNT(*) as c FROM audit_logs WHERE action = 'login_failed' AND created_at > ?
  `).get(last24h);
  const failedByBranch = db.prepare(`
    SELECT a.details, a.created_at FROM audit_logs a
    WHERE a.action = 'login_failed' AND a.created_at > ?
    ORDER BY a.created_at DESC LIMIT 200
  `).all(last24h);
  const branchFailCounts = {};
  failedByBranch.forEach((r) => {
    try {
      const d = r.details ? JSON.parse(r.details) : {};
      const bid = d.branchId ?? d.branch_id ?? 'unknown';
      branchFailCounts[bid] = (branchFailCounts[bid] || 0) + 1;
    } catch {
      branchFailCounts.unknown = (branchFailCounts.unknown || 0) + 1;
    }
  });

  const activeSessions = getActiveSessionCount();

  const recentSecurityEvents = db.prepare(`
    SELECT s.id, s.event_type, s.severity, s.user_id, s.branch_id, s.details, s.ip_address, s.created_at, u.username
    FROM security_events s
    LEFT JOIN users u ON u.id = s.user_id
    ORDER BY s.created_at DESC LIMIT 50
  `).all();

  const recentAlerts = db.prepare(`
    SELECT id, alert_type, severity, title, message, related_user_id, related_resource, created_at, resolved_at
    FROM security_alerts
    ORDER BY created_at DESC LIMIT 20
  `).all();

  const highRiskAlerts = db.prepare(`
    SELECT id, alert_type, severity, title, message, created_at
    FROM security_alerts
    WHERE resolved_at IS NULL AND severity IN ('high', 'critical')
    ORDER BY created_at DESC LIMIT 10
  `).all();

  return {
    totalLoginAttempts24h: totalLogins?.c ?? 0,
    failedLogins24h: failedLogins?.c ?? 0,
    failedLoginsByBranch: branchFailCounts,
    activeUserSessions: activeSessions,
    recentSecurityEvents,
    recentAlerts,
    highRiskAlerts,
  };
}

export function isHighPrivilegeRole(roleId) {
  return HIGH_PRIVILEGE_ROLES.includes(Number(roleId));
}
