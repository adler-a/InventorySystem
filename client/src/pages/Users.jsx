import React, { useState, useEffect } from 'react';
import { users as usersApi } from '../api';
import { branches as branchesApi } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', role_id: 3, branch_id: '' });
  const [editUser, setEditUser] = useState(null);
  const [roleChangeConfirm, setRoleChangeConfirm] = useState(null);
  const [error, setError] = useState('');

  const isSuperAdmin = me?.roleName === 'super_admin';

  useEffect(() => {
    usersApi.list().then(({ users: u }) => setUsers(u)).catch(() => {}).finally(() => setLoading(false));
    usersApi.roles().then(({ roles: r }) => setRoles(r)).catch(() => {});
    branchesApi.listShort().then(({ branches: b }) => setBranches(b)).catch(() => {});
  }, []);

  const openCreate = () => {
    if (!isSuperAdmin) return;
    setForm({ username: '', email: '', password: '', full_name: '', role_id: 3, branch_id: '' });
    setModal('create');
    setError('');
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await usersApi.create({
        ...form,
        branch_id: form.role_id === 3 ? (form.branch_id ? parseInt(form.branch_id, 10) : null) : null,
      });
      setModal(null);
      usersApi.list().then(({ users: u }) => setUsers(u)).catch(() => {});
    } catch (err) {
      setError(err.error || err.details?.join?.(', ') || 'Failed');
    }
  };

  const toggleActive = async (u) => {
    try {
      await usersApi.update(u.id, { is_active: u.is_active ? 0 : 1 });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_active: x.is_active ? 0 : 1 } : x)));
    } catch (e) {
      alert(e.error || 'Failed');
    }
  };

  const deleteUser = async (u) => {
    if (!confirm('Delete this user?')) return;
    try {
      await usersApi.delete(u.id);
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
    } catch (e) {
      alert(e.error || 'Failed');
    }
  };

  const openEdit = (u) => {
    if (!isSuperAdmin) return;
    setEditUser(u);
    setForm({
      username: u.username,
      email: u.email,
      full_name: u.full_name,
      role_id: u.role_id,
      branch_id: u.branch_id ? String(u.branch_id) : '',
    });
    setModal('edit');
    setError('');
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      full_name: form.full_name,
      email: form.email,
      role_id: form.role_id,
      branch_id: form.role_id === 3 ? (form.branch_id ? parseInt(form.branch_id, 10) : null) : null,
    };
    if (isSuperAdmin && editUser) payload.username = form.username;
    const newRoleIsAdmin = form.role_id === 1 || form.role_id === 2;
    const previousRoleWasNotAdmin = editUser?.role_id !== 1 && editUser?.role_id !== 2;
    if (newRoleIsAdmin && previousRoleWasNotAdmin) {
      setRoleChangeConfirm({ payload, editUser });
      return;
    }
    await saveUpdate(editUser.id, payload);
  };

  const saveUpdate = async (userId, payload) => {
    try {
      await usersApi.update(userId, payload);
      setModal(null);
      setEditUser(null);
      setRoleChangeConfirm(null);
      usersApi.list().then(({ users: u }) => setUsers(u)).catch(() => {});
    } catch (err) {
      setError(err.error || err.details?.join?.(', ') || 'Failed');
      if (err?.requiresRoleChangeConfirmation) setRoleChangeConfirm((c) => c || { payload, editUser: { id: userId } });
    }
  };

  const confirmRoleChange = () => {
    if (!roleChangeConfirm) return;
    saveUpdate(roleChangeConfirm.editUser.id, { ...roleChangeConfirm.payload, roleChangeConfirmed: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">User Management</h1>
        {isSuperAdmin && <button onClick={openCreate} className="btn btn-primary">Add User</button>}
      </div>
      <div className="card overflow-x-auto">
        {loading ? <p className="text-slate-500 py-4">Loading…</p> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left py-2">Username</th>
                <th className="text-left py-2">Full name</th>
                <th className="text-left py-2">Role</th>
                <th className="text-left py-2">Branch</th>
                <th className="text-left py-2">Status</th>
                <th className="text-left py-2">Last login</th>
                {isSuperAdmin && <th />}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-700/50">
                  <td className="py-2 text-slate-200">{u.username}</td>
                  <td className="py-2 text-slate-300">{u.full_name}</td>
                  <td className="py-2 text-slate-400">{u.role_name}</td>
                  <td className="py-2 text-slate-400">{u.branch_name || '—'}</td>
                  <td className="py-2">{u.is_active ? <span className="text-emerald-400">Active</span> : <span className="text-slate-500">Inactive</span>}</td>
                  <td className="py-2 text-slate-500">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : '—'}</td>
                  {isSuperAdmin && (
                    <td className="py-2 flex gap-2">
                      <button onClick={() => openEdit(u)} className="text-blue-400 hover:underline text-xs">Edit</button>
                      <button onClick={() => toggleActive(u)} className="text-amber-400 hover:underline text-xs">{u.is_active ? 'Deactivate' : 'Activate'}</button>
                      {u.id !== me?.id && <button onClick={() => deleteUser(u)} className="text-red-400 hover:underline text-xs">Delete</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {roleChangeConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card max-w-md w-full">
            <h3 className="text-lg font-semibold text-amber-200 mb-2">Confirm administrative role change</h3>
            <p className="text-slate-400 text-sm mb-4">
              You are granting administrative privileges. This action will be logged and a security alert will be generated. Are you sure?
            </p>
            <div className="flex gap-2">
              <button onClick={() => setRoleChangeConfirm(null)} className="btn btn-secondary flex-1">Cancel</button>
              <button onClick={confirmRoleChange} className="btn btn-primary flex-1">Confirm</button>
            </div>
          </div>
        </div>
      )}

      {modal === 'edit' && editUser && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => { setModal(null); setEditUser(null); setRoleChangeConfirm(null); }}>
          <div className="card max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-slate-100 mb-4">Edit User</h2>
            {error && <div className="p-2 rounded bg-red-900/30 text-red-300 text-sm mb-4">{error}</div>}
            <form onSubmit={handleUpdate} className="space-y-3">
              {isSuperAdmin && (
                <div>
                  <label className="label">Username</label>
                  <input className="input" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} required />
                </div>
              )}
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Full name</label>
                <input className="input" value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Role</label>
                <select className="input" value={form.role_id} onChange={(e) => setForm((f) => ({ ...f, role_id: parseInt(e.target.value, 10) }))}>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              {form.role_id === 3 && (
                <div>
                  <label className="label">Branch</label>
                  <select className="input" value={form.branch_id} onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value }))}>
                    <option value="">Select branch</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn btn-primary">Save</button>
                <button type="button" onClick={() => { setModal(null); setEditUser(null); }} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === 'create' && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setModal(null)}>
          <div className="card max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-slate-100 mb-4">Create User</h2>
            {error && <div className="p-2 rounded bg-red-900/30 text-red-300 text-sm mb-4">{error}</div>}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="label">Username</label>
                <input className="input" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Password (min 10 chars, upper, lower, number, special)</label>
                <input type="password" className="input" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Full name</label>
                <input className="input" value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Role</label>
                <select className="input" value={form.role_id} onChange={(e) => setForm((f) => ({ ...f, role_id: parseInt(e.target.value, 10) }))}>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              {form.role_id === 3 && (
                <div>
                  <label className="label">Branch</label>
                  <select className="input" value={form.branch_id} onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value }))} required>
                    <option value="">Select branch</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn btn-primary">Create</button>
                <button type="button" onClick={() => setModal(null)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
