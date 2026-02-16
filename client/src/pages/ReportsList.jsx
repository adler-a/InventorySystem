import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { inventory as inventoryApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { branches as branchesApi } from '../api';

export default function ReportsList() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [branches, setBranches] = useState([]);
  const [filterBranch, setFilterBranch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = {};
    if (filterBranch) params.branch_id = filterBranch;
    if (filterStatus) params.status = filterStatus;
    inventoryApi.list(params).then(({ reports: r }) => setReports(r)).catch(() => {}).finally(() => setLoading(false));
  }, [filterBranch, filterStatus]);

  useEffect(() => {
    if (user?.roleName === 'main_office' || user?.roleName === 'super_admin') {
      branchesApi.listShort().then(({ branches: b }) => setBranches(b)).catch(() => {});
    }
  }, [user]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-100">Inventory Reports</h1>
        <Link to="/reports/new" className="btn btn-primary">New Report</Link>
      </div>
      {(user?.roleName === 'main_office' || user?.roleName === 'super_admin') && (
        <div className="flex flex-wrap gap-3">
          <select className="input w-auto" value={filterBranch} onChange={(e) => setFilterBranch(e.target.value)}>
            <option value="">All branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className="input w-auto" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      )}
      <div className="card overflow-x-auto">
        {loading ? <p className="text-slate-500 py-4">Loading…</p> : reports.length === 0 ? (
          <p className="text-slate-500 py-4">No reports found. <Link to="/reports/new" className="text-blue-400 hover:underline">Create one</Link></p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left py-2">ID</th>
                <th className="text-left py-2">Branch</th>
                <th className="text-left py-2">Period</th>
                <th className="text-left py-2">Status</th>
                <th className="text-left py-2">Submitted by</th>
                <th className="text-left py-2">Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} className="border-b border-slate-700/50 hover:bg-slate-800/30">
                  <td className="py-2 text-slate-300">{r.id}</td>
                  <td className="py-2 text-slate-200">{r.branch_name}</td>
                  <td className="py-2 text-slate-400">{r.report_period_start} – {r.report_period_end}</td>
                  <td><span className={`badge badge-${r.status}`}>{r.status}</span></td>
                  <td className="py-2 text-slate-400">{r.submitted_by_name}</td>
                  <td className="py-2 text-slate-500">{new Date(r.updated_at).toLocaleString()}</td>
                  <td><Link to={`/reports/${r.id}`} className="text-blue-400 hover:underline">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
