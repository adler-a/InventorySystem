import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { inventory as inventoryApi } from '../api';
import { useAuth } from '../context/AuthContext';

export default function ReportView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [mfaModal, setMfaModal] = useState(null);
  const [mfaCode, setMfaCode] = useState('');

  useEffect(() => {
    inventoryApi.get(id).then(({ report: r }) => setReport(r)).catch(() => setReport(null)).finally(() => setLoading(false));
  }, [id]);

  const canApprove = (user?.roleName === 'main_office' || user?.roleName === 'super_admin') && report?.status === 'submitted';
  const canReject = canApprove;
  const needsMfa = user?.mfaEnabled && (user?.roleName === 'main_office' || user?.roleName === 'super_admin');

  const doApprove = async (code) => {
    setActionLoading(true);
    try {
      await inventoryApi.approve(id, code);
      setReport((r) => ({ ...r, status: 'approved' }));
      setMfaModal(null);
      setMfaCode('');
    } catch (e) {
      alert(e.error || 'Failed');
      if (e?.requiresMfa) setMfaModal('approve');
    } finally {
      setActionLoading(false);
    }
  };

  const doReject = async (code) => {
    setActionLoading(true);
    try {
      await inventoryApi.reject(id, rejectReason, code);
      setReport((r) => ({ ...r, status: 'rejected', rejection_reason: rejectReason }));
      setMfaModal(null);
      setMfaCode('');
    } catch (e) {
      alert(e.error || 'Failed');
      if (e?.requiresMfa) setMfaModal('reject');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = () => {
    if (needsMfa) setMfaModal('approve');
    else doApprove();
  };

  const handleReject = () => {
    if (needsMfa) setMfaModal('reject');
    else doReject();
  };

  const submitMfa = () => {
    if (mfaModal === 'approve') doApprove(mfaCode);
    else if (mfaModal === 'reject') doReject(mfaCode);
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;
  if (!report) return <div className="text-red-400">Report not found</div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Report #{report.id}</h1>
        <span className={`badge badge-${report.status}`}>{report.status}</span>
      </div>
      <div className="card grid grid-cols-1 md:grid-cols-2 gap-4">
        <p><span className="text-slate-500">Branch:</span> {report.branch_name} ({report.branch_code})</p>
        <p><span className="text-slate-500">Period:</span> {report.report_period_start} – {report.report_period_end}</p>
        <p><span className="text-slate-500">Submitted by:</span> {report.submitted_by_name}</p>
        {report.approved_by_name && <p><span className="text-slate-500">Approved by:</span> {report.approved_by_name}</p>}
        {report.notes && <p className="md:col-span-2"><span className="text-slate-500">Notes:</span> {report.notes}</p>}
        {report.rejection_reason && <p className="md:col-span-2 text-amber-300"><span className="text-slate-500">Rejection reason:</span> {report.rejection_reason}</p>}
      </div>
      {canApprove && (
        <div className="card flex flex-wrap gap-3 items-end">
          <button onClick={handleApprove} className="btn btn-primary" disabled={actionLoading}>Approve</button>
          <div className="flex-1 min-w-[200px]">
            <input className="input" placeholder="Rejection reason (optional)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          </div>
          <button onClick={handleReject} className="btn btn-danger" disabled={actionLoading}>Reject</button>
        </div>
      )}
      {mfaModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card max-w-sm w-full">
            <h3 className="text-lg font-semibold text-slate-100 mb-2">MFA verification required</h3>
            <p className="text-slate-400 text-sm mb-4">Enter the one-time password from your authenticator app to {mfaModal === 'approve' ? 'approve' : 'reject'} this report.</p>
            <input type="text" className="input font-mono text-lg tracking-widest mb-4" value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" maxLength={6} />
            <div className="flex gap-2">
              <button onClick={() => { setMfaModal(null); setMfaCode(''); }} className="btn btn-secondary flex-1">Cancel</button>
              <button onClick={submitMfa} className="btn btn-primary flex-1" disabled={actionLoading || mfaCode.length < 6}>{actionLoading ? 'Verifying…' : 'Verify'}</button>
            </div>
          </div>
        </div>
      )}
      <div className="card">
        <h2 className="text-lg font-semibold text-slate-200 mb-4">Items</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-slate-400 border-b border-slate-700">
              <th className="text-left py-2">Item</th>
              <th className="text-left py-2">Category</th>
              <th className="text-left py-2">Quantity</th>
              <th className="text-left py-2">Unit</th>
              <th className="text-left py-2">Notes</th>
            </tr>
          </thead>
          <tbody>
            {(report.items || []).map((i) => (
              <tr key={i.id} className="border-b border-slate-700/50">
                <td className="py-2 text-slate-200">{i.item_name}</td>
                <td className="py-2 text-slate-400">{i.category || '—'}</td>
                <td className="py-2 text-slate-300">{i.quantity}</td>
                <td className="py-2 text-slate-400">{i.unit}</td>
                <td className="py-2 text-slate-500">{i.notes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {(!report.items || report.items.length === 0) && <p className="text-slate-500 py-2">No items</p>}
      </div>
      {report.attachments?.length > 0 && (
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Attachments</h2>
          <ul className="text-slate-400 text-sm space-y-1">
            {report.attachments.map((a) => <li key={a.id}>{a.file_name}</li>)}
          </ul>
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={() => navigate('/reports')} className="btn btn-secondary">Back to list</button>
        {report.status === 'draft' && (user?.roleName === 'super_admin' || user?.roleName === 'main_office' || (user?.roleName === 'branch_user' && report.submitted_by === user?.id)) && (
          <button onClick={() => navigate(`/reports/${id}/edit`)} className="btn btn-primary">Edit</button>
        )}
      </div>
    </div>
  );
}
