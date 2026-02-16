import React, { useState, useEffect } from 'react';
import { security as securityApi } from '../api';

export default function SecurityAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ resolved: 'false', severity: '' });

  const load = () => {
    const params = {};
    if (filter.resolved) params.resolved = filter.resolved;
    if (filter.severity) params.severity = filter.severity;
    securityApi.alerts(params).then(({ alerts: a }) => setAlerts(a)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [filter.resolved, filter.severity]);

  const resolveAlert = async (id) => {
    try {
      await securityApi.resolveAlert(id);
      load();
    } catch (e) {
      alert(e.error || 'Failed');
    }
  };

  const severityClass = (s) => {
    if (s === 'critical') return 'bg-red-600/80 text-red-100';
    if (s === 'high') return 'bg-amber-600/80 text-amber-100';
    if (s === 'medium') return 'bg-yellow-600/80 text-yellow-100';
    return 'bg-slate-600 text-slate-200';
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-100">Security Alerts</h1>
      <p className="text-slate-400 text-sm">High-risk events and unauthorized access attempts. Resolve alerts when reviewed.</p>
      <div className="flex flex-wrap gap-3">
        <select className="input w-40" value={filter.resolved} onChange={(e) => setFilter((f) => ({ ...f, resolved: e.target.value }))}>
          <option value="false">Unresolved only</option>
          <option value="true">Resolved only</option>
          <option value="">All</option>
        </select>
        <select className="input w-40" value={filter.severity} onChange={(e) => setFilter((f) => ({ ...f, severity: e.target.value }))}>
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>
      <div className="card overflow-x-auto">
        {loading ? <p className="text-slate-500 py-4">Loading…</p> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left py-2">Time</th>
                <th className="text-left py-2">Severity</th>
                <th className="text-left py-2">Type</th>
                <th className="text-left py-2">Title</th>
                <th className="text-left py-2">Message</th>
                <th className="text-left py-2">Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id} className="border-b border-slate-700/50">
                  <td className="py-2 text-slate-500 whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
                  <td className="py-2"><span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${severityClass(a.severity)}`}>{a.severity}</span></td>
                  <td className="py-2 text-slate-400">{a.alert_type}</td>
                  <td className="py-2 text-slate-200">{a.title}</td>
                  <td className="py-2 text-slate-400 max-w-xs truncate">{a.message || '—'}</td>
                  <td className="py-2">{a.resolved_at ? <span className="text-emerald-400">Resolved</span> : <span className="text-amber-400">Open</span>}</td>
                  <td className="py-2">
                    {!a.resolved_at && <button onClick={() => resolveAlert(a.id)} className="text-blue-400 hover:underline text-xs">Resolve</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && alerts.length === 0 && <p className="text-slate-500 py-4">No alerts match the filter.</p>}
      </div>
    </div>
  );
}
