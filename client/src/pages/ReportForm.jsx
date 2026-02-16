import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { inventory as inventoryApi } from '../api';
import { branches as branchesApi } from '../api';
import { useAuth } from '../context/AuthContext';

export default function ReportForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { user } = useAuth();
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState({ report_period_start: '', report_period_end: '', notes: '', branch_id: '' });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [newItem, setNewItem] = useState({ item_name: '', category: '', quantity: 0, unit: 'pcs', notes: '' });

  useEffect(() => {
    if (user?.roleName === 'main_office' || user?.roleName === 'super_admin') {
      branchesApi.listShort().then(({ branches: b }) => setBranches(b)).catch(() => {});
    }
    if (!isNew) {
      inventoryApi.get(id).then(({ report: r }) => {
        setForm({
          report_period_start: r.report_period_start?.slice(0, 10) || '',
          report_period_end: r.report_period_end?.slice(0, 10) || '',
          notes: r.notes || '',
          branch_id: r.branch_id?.toString() || '',
        });
        setItems(r.items || []);
      }).catch(() => setError('Report not found')).finally(() => setLoading(false));
    }
  }, [id, isNew, user]);

  const canEdit = () => {
    if (!id) return true;
    if (user?.roleName === 'super_admin') return true;
    if (user?.roleName === 'main_office') return true;
    return user?.branchId == form.branch_id && items.length >= 0; // backend enforces status
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isNew) {
        const payload = { report_period_start: form.report_period_start, report_period_end: form.report_period_end, notes: form.notes };
        if (user?.roleName !== 'branch_user') payload.branch_id = parseInt(form.branch_id, 10);
        const { id: newId } = await inventoryApi.create(payload);
        navigate(`/reports/${newId}`);
      } else {
        await inventoryApi.update(id, { report_period_start: form.report_period_start, report_period_end: form.report_period_end, notes: form.notes });
      }
    } catch (err) {
      setError(err.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReport = async () => {
    setSaving(true);
    setError('');
    try {
      await inventoryApi.update(id, { status: 'submitted' });
      navigate('/reports');
    } catch (err) {
      setError(err.error || 'Submit failed');
    } finally {
      setSaving(false);
    }
  };

  const addItem = async () => {
    if (!newItem.item_name || newItem.quantity == null) return;
    const reportId = isNew ? null : parseInt(id, 10);
    if (!reportId) { setError('Save the report first before adding items'); return; }
    try {
      const { id: itemId } = await inventoryApi.addItem(reportId, newItem);
      setItems((prev) => [...prev, { id: itemId, ...newItem }]);
      setNewItem({ item_name: '', category: '', quantity: 0, unit: 'pcs', notes: '' });
    } catch (err) {
      setError(err.error || 'Add item failed');
    }
  };

  const removeItem = async (itemId) => {
    try {
      await inventoryApi.deleteItem(id, itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      setError(err.error || 'Delete failed');
    }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-2xl font-bold text-slate-100">{isNew ? 'New Report' : 'Edit Report'}</h1>
      {error && <div className="p-3 rounded-lg bg-red-900/30 text-red-300 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="card space-y-4">
        {!isNew && (user?.roleName === 'main_office' || user?.roleName === 'super_admin') && (
          <div>
            <label className="label">Branch</label>
            <select className="input w-auto" value={form.branch_id} onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value }))} disabled>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        )}
        {isNew && (user?.roleName === 'main_office' || user?.roleName === 'super_admin') && (
          <div>
            <label className="label">Branch</label>
            <select className="input w-auto" value={form.branch_id} onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value }))} required>
              <option value="">Select branch</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Period start</label>
            <input type="date" className="input" value={form.report_period_start} onChange={(e) => setForm((f) => ({ ...f, report_period_start: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Period end</label>
            <input type="date" className="input" value={form.report_period_end} onChange={(e) => setForm((f) => ({ ...f, report_period_end: e.target.value }))} required />
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="input min-h-[80px]" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          {!isNew && canEdit() && <button type="button" className="btn btn-secondary" onClick={handleSubmitReport} disabled={saving}>Submit for approval</button>}
        </div>
      </form>

      {!isNew && (
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Inventory Items</h2>
          <div className="space-y-3 mb-4">
            <div className="flex flex-wrap gap-2 items-end">
              <input className="input flex-1 min-w-[120px]" placeholder="Item name" value={newItem.item_name} onChange={(e) => setNewItem((n) => ({ ...n, item_name: e.target.value }))} />
              <input className="input w-24" placeholder="Category" value={newItem.category} onChange={(e) => setNewItem((n) => ({ ...n, category: e.target.value }))} />
              <input type="number" className="input w-20" value={newItem.quantity} onChange={(e) => setNewItem((n) => ({ ...n, quantity: parseInt(e.target.value, 10) || 0 }))} />
              <input className="input w-20" value={newItem.unit} onChange={(e) => setNewItem((n) => ({ ...n, unit: e.target.value }))} />
              <button type="button" className="btn btn-primary" onClick={addItem}>Add item</button>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left py-2">Item</th>
                <th className="text-left py-2">Category</th>
                <th className="text-left py-2">Qty</th>
                <th className="text-left py-2">Unit</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-b border-slate-700/50">
                  <td className="py-2 text-slate-200">{i.item_name}</td>
                  <td className="py-2 text-slate-400">{i.category || '—'}</td>
                  <td className="py-2 text-slate-300">{i.quantity}</td>
                  <td className="py-2 text-slate-400">{i.unit}</td>
                  <td>{canEdit() && <button type="button" className="text-red-400 hover:underline text-xs" onClick={() => removeItem(i.id)}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <p className="text-slate-500 py-2">No items yet. Add items above.</p>}
        </div>
      )}
    </div>
  );
}
