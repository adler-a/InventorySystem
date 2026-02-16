import React, { useState, useEffect } from 'react';
import { backup as backupApi } from '../api';

export default function Backup() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    backupApi.logs().then(({ logs: l }) => setLogs(l)).catch(() => {});
  }, []);

  const triggerBackup = async () => {
    setLoading(true);
    setMessage('');
    try {
      const { path: p, filename } = await backupApi.trigger();
      setMessage(`Backup created: ${filename}`);
      backupApi.logs().then(({ logs: l }) => setLogs(l)).catch(() => {});
    } catch (e) {
      setMessage(e.error || 'Backup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Backup & Recovery</h1>
      <div className="card max-w-lg">
        <p className="text-slate-400 text-sm mb-4">Create a manual copy of the database. In production, schedule backups via cron or a job runner.</p>
        <button onClick={triggerBackup} className="btn btn-primary" disabled={loading}>{loading ? 'Creating…' : 'Create backup now'}</button>
        {message && <p className="mt-3 text-sm text-slate-300">{message}</p>}
      </div>
      <div className="card">
        <h2 className="text-lg font-semibold text-slate-200 mb-4">Recent backups</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-slate-400 border-b border-slate-700">
              <th className="text-left py-2">Date</th>
              <th className="text-left py-2">Triggered by</th>
              <th className="text-left py-2">Type</th>
              <th className="text-left py-2">Status</th>
              <th className="text-left py-2">Path</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-slate-700/50">
                <td className="py-2 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                <td className="py-2 text-slate-300">{log.username || '—'}</td>
                <td className="py-2 text-slate-400">{log.backup_type}</td>
                <td className="py-2"><span className={log.status === 'completed' ? 'text-emerald-400' : log.status === 'failed' ? 'text-red-400' : 'text-amber-400'}>{log.status}</span></td>
                <td className="py-2 text-slate-500 text-xs truncate max-w-[200px]">{log.path || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && <p className="text-slate-500 py-4">No backups yet</p>}
      </div>
    </div>
  );
}
