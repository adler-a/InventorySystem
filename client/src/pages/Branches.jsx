import React, { useState, useEffect } from 'react';
import { branches as branchesApi } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Branches() {
  const { user } = useAuth();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ code: '', name: '', region: '', address: '', contact_phone: '' });
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);

  const isSuperAdmin = user?.roleName === 'super_admin';

  useEffect(() => {
    branchesApi.list({ active: 'false' }).then(({ branches: b }) => setBranches(b)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const openCreate = () => {
    setForm({ code: '', name: '', region: '', address: '', contact_phone: '' });
    setModal('form');
    setEditingId(null);
    setError('');
  };

  const openEdit = (b) => {
    setForm({ code: b.code, name: b.name, region: b.region || '', address: b.address || '', contact_phone: b.contact_phone || '', is_active: b.is_active });
    setEditingId(b.id);
    setModal('form');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await branchesApi.update(editingId, form);
      } else {
        await branchesApi.create(form);
      }
      setModal(null);
      branchesApi.list({ active: 'false' }).then(({ branches: b }) => setBranches(b)).catch(() => {});
    } catch (err) {
      setError(err.error || 'Failed');
    }
  };

  const deleteBranch = async (b) => {
    if (!confirm('Delete this branch? Users must be reassigned first.')) return;
    try {
      await branchesApi.delete(b.id);
      setBranches((prev) => prev.filter((x) => x.id !== b.id));
    } catch (e) {
      alert(e.error || 'Failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Branch Management</h1>
        {isSuperAdmin && <button onClick={openCreate} className="btn btn-primary">Add Branch</button>}
      </div>
      <div className="card overflow-x-auto">
        {loading ? <p className="text-slate-500 py-4">Loading…</p> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left py-2">Code</th>
                <th className="text-left py-2">Name</th>
                <th className="text-left py-2">Region</th>
                <th className="text-left py-2">Address</th>
                <th className="text-left py-2">Status</th>
                <th className="text-left py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.id} className="border-b border-slate-700/50">
                  <td className="py-2 text-slate-200 font-mono">{b.code}</td>
                  <td className="py-2 text-slate-300">{b.name}</td>
                  <td className="py-2 text-slate-400">{b.region || '—'}</td>
                  <td className="py-2 text-slate-400">{b.address || '—'}</td>
                  <td className="py-2">{b.is_active ? <span className="text-emerald-400">Active</span> : <span className="text-slate-500">Inactive</span>}</td>
                  <td className="py-2">
                    {(isSuperAdmin || user?.branchId === b.id) && <button onClick={() => openEdit(b)} className="text-blue-400 hover:underline mr-2">Edit</button>}
                    {isSuperAdmin && <button onClick={() => deleteBranch(b)} className="text-red-400 hover:underline">Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal === 'form' && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setModal(null)}>
          <div className="card max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-slate-100 mb-4">{editingId ? 'Edit Branch' : 'Add Branch'}</h2>
            {error && <div className="p-2 rounded bg-red-900/30 text-red-300 text-sm mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="label">Code</label>
                <input className="input" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} required disabled={!!editingId} />
              </div>
              <div>
                <label className="label">Name</label>
                <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Region</label>
                <input className="input" value={form.region} onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))} />
              </div>
              <div>
                <label className="label">Address</label>
                <input className="input" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
              </div>
              <div>
                <label className="label">Contact phone</label>
                <input className="input" value={form.contact_phone} onChange={(e) => setForm((f) => ({ ...f, contact_phone: e.target.value }))} />
              </div>
              {editingId && isSuperAdmin && (
                <div>
                  <label className="label">Active</label>
                  <select className="input" value={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: parseInt(e.target.value, 10) }))}>
                    <option value={1}>Yes</option>
                    <option value={0}>No</option>
                  </select>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn btn-primary">Save</button>
                <button type="button" onClick={() => setModal(null)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
