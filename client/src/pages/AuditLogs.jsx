import React, { useState, useEffect } from 'react';
import { audit as auditApi } from '../api';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ action: '', resource_type: '' });

  useEffect(() => {
    const params = {};
    if (filter.action) params.action = filter.action;
    if (filter.resource_type) params.resource_type = filter.resource_type;
    auditApi.list(params).then(({ logs: l }) => setLogs(l)).catch(() => {}).finally(() => setLoading(false));
  }, [filter.action, filter.resource_type]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-100">Audit Logs</h1>
      <div className="flex flex-wrap gap-3">
        <input className="input w-48" placeholder="Action" value={filter.action} onChange={(e) => setFilter((f) => ({ ...f, action: e.target.value }))} />
        <input className="input w-48" placeholder="Resource type" value={filter.resource_type} onChange={(e) => setFilter((f) => ({ ...f, resource_type: e.target.value }))} />
      </div>
      <div className="card overflow-x-auto">
        {loading ? <p className="text-slate-500 py-4">Loading…</p> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left py-2">Time</th>
                <th className="text-left py-2">User</th>
                <th className="text-left py-2">Action</th>
                <th className="text-left py-2">Resource</th>
                <th className="text-left py-2">Details</th>
                <th className="text-left py-2">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-slate-700/50">
                  <td className="py-2 text-slate-500 whitespace-nowrap">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="py-2 text-slate-300">{log.username || '—'}</td>
                  <td className="py-2 text-slate-200">{log.action}</td>
                  <td className="py-2 text-slate-400">{log.resource_type} {log.resource_id ? `#${log.resource_id}` : ''}</td>
                  <td className="py-2 text-slate-500 max-w-xs truncate">{log.details || '—'}</td>
                  <td className="py-2 text-slate-500 text-xs">{log.ip_address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && logs.length === 0 && <p className="text-slate-500 py-4">No logs found</p>}
      </div>
    </div>
  );
}
