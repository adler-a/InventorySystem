import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { inventory as inventoryApi } from '../api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const STATUS_COLORS = { draft: '#64748b', submitted: '#f59e0b', approved: '#22c55e', rejected: '#ef4444' };

export default function Dashboard() {
  const [data, setData] = useState({ byStatus: [], recent: [], totalReports: 0 });

  useEffect(() => {
    inventoryApi.dashboard().then(setData).catch(() => {});
  }, []);

  const pieData = data.byStatus?.map((s) => ({ name: s.status, value: s.count, fill: STATUS_COLORS[s.status] || '#64748b' })) || [];
  const barData = data.byStatus?.map((s) => ({ status: s.status, count: s.count })) || [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card">
          <p className="text-slate-400 text-sm">Total Reports</p>
          <p className="text-3xl font-bold text-slate-100">{data.totalReports ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-slate-400 text-sm">Submitted (pending)</p>
          <p className="text-3xl font-bold text-amber-400">{data.byStatus?.find((s) => s.status === 'submitted')?.count ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-slate-400 text-sm">Approved</p>
          <p className="text-3xl font-bold text-emerald-400">{data.byStatus?.find((s) => s.status === 'approved')?.count ?? 0}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Reports by Status</h2>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={(e) => `${e.name}: ${e.value}`} />
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-slate-500 py-8 text-center">No report data yet</p>
          )}
        </div>
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Count by Status</h2>
          {barData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData}>
                <XAxis dataKey="status" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-slate-500 py-8 text-center">No report data yet</p>
          )}
        </div>
      </div>
      <div className="card">
        <h2 className="text-lg font-semibold text-slate-200 mb-4">Recent Reports</h2>
        {data.recent?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 border-b border-slate-700">
                  <th className="text-left py-2">Branch</th>
                  <th className="text-left py-2">Period</th>
                  <th className="text-left py-2">Status</th>
                  <th className="text-left py-2">Submitted</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={r.id} className="border-b border-slate-700/50">
                    <td className="py-2 text-slate-200">{r.branch_name}</td>
                    <td className="py-2 text-slate-400">{r.report_period_start} – {r.report_period_end}</td>
                    <td><span className={`badge badge-${r.status}`}>{r.status}</span></td>
                    <td className="py-2 text-slate-400">{r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—'}</td>
                    <td><Link to={`/reports/${r.id}`} className="text-blue-400 hover:underline">View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-500 py-4">No recent reports. <Link to="/reports/new" className="text-blue-400 hover:underline">Create one</Link></p>
        )}
      </div>
    </div>
  );
}
