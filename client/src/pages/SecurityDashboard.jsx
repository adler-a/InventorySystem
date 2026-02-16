import React, { useState, useEffect } from 'react';
import { security as securityApi } from '../api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const SEVERITY_COLORS = { critical: '#ef4444', high: '#f59e0b', medium: '#eab308', low: '#64748b' };

export default function SecurityDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    securityApi.dashboard().then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  if (loading) return <div className="text-slate-400">Loading security dashboard…</div>;
  if (!data) return <div className="text-red-400">Failed to load security data</div>;

  const branchFailData = Object.entries(data.failedLoginsByBranch || {}).map(([branch, count]) => ({ branch: branch === 'unknown' ? 'Unknown' : `Branch ${branch}`, count }));

  const alertPieData = (data.recentAlerts || []).slice(0, 10).reduce((acc, a) => {
    const s = a.severity || 'low';
    const i = acc.findIndex((x) => x.name === s);
    if (i >= 0) acc[i].value += 1;
    else acc.push({ name: s, value: 1, fill: SEVERITY_COLORS[s] || '#64748b' });
    return acc;
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Cybersecurity Dashboard</h1>
      <p className="text-slate-400 text-sm">Situational awareness and proactive security monitoring.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-slate-400 text-sm">Login attempts (24h)</p>
          <p className="text-3xl font-bold text-slate-100">{data.totalLoginAttempts24h ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-slate-400 text-sm">Failed logins (24h)</p>
          <p className="text-3xl font-bold text-amber-400">{data.failedLogins24h ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-slate-400 text-sm">Active sessions</p>
          <p className="text-3xl font-bold text-emerald-400">{data.activeUserSessions ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-slate-400 text-sm">High-risk alerts (open)</p>
          <p className="text-3xl font-bold text-red-400">{(data.highRiskAlerts || []).length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Failed logins by branch (24h)</h2>
          {branchFailData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={branchFailData}>
                <XAxis dataKey="branch" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
                <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Failed logins" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-slate-500 py-8 text-center">No failed logins in the last 24h</p>
          )}
        </div>
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Recent alerts by severity</h2>
          {alertPieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={alertPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={(e) => `${e.name}: ${e.value}`} />
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-slate-500 py-8 text-center">No recent alerts</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">High-risk alerts</h2>
          {(data.highRiskAlerts || []).length > 0 ? (
            <ul className="space-y-2">
              {data.highRiskAlerts.map((a) => (
                <li key={a.id} className="flex items-start gap-2 p-2 rounded-lg bg-slate-800/50 border border-slate-700">
                  <span className={`shrink-0 px-2 py-0.5 rounded text-xs ${a.severity === 'critical' ? 'bg-red-600/80 text-red-100' : 'bg-amber-600/80 text-amber-100'}`}>{a.severity}</span>
                  <div className="min-w-0">
                    <p className="text-slate-200 text-sm font-medium">{a.title}</p>
                    {a.message && <p className="text-slate-500 text-xs truncate">{a.message}</p>}
                    <p className="text-slate-500 text-xs mt-0.5">{new Date(a.created_at).toLocaleString()}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500 py-4">No high-risk open alerts</p>
          )}
        </div>
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Recent security events</h2>
          {(data.recentSecurityEvents || []).length > 0 ? (
            <div className="overflow-y-auto max-h-80 space-y-1">
              {data.recentSecurityEvents.slice(0, 15).map((e) => (
                <div key={e.id} className="flex items-center gap-2 py-1.5 border-b border-slate-700/50 text-sm">
                  <span className={`shrink-0 px-2 py-0.5 rounded text-xs ${e.severity === 'critical' ? 'bg-red-600/80' : e.severity === 'high' ? 'bg-amber-600/80' : 'bg-slate-600'}`}>{e.severity}</span>
                  <span className="text-slate-300">{e.event_type}</span>
                  <span className="text-slate-500">{e.username || '—'}</span>
                  <span className="text-slate-500 text-xs ml-auto">{new Date(e.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 py-4">No recent security events</p>
          )}
        </div>
      </div>
    </div>
  );
}
