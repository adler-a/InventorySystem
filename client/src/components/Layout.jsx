import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { notifications as notifApi } from '../api';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);

  React.useEffect(() => {
    if (!user) return;
    notifApi.list({ unread_only: 'true' }).then(({ notifications: n }) => setNotifications(n)).catch(() => {});
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const markAllRead = () => {
    notifApi.markAllRead().then(() => setNotifications([])).catch(() => {});
    setNotifOpen(false);
  };

  const isSuperAdmin = user?.roleName === 'super_admin';
  const isMainOffice = user?.roleName === 'main_office';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-950">
      <aside className="w-64 border-r border-slate-800 bg-slate-900/50 shrink-0 flex flex-col">
        <div className="p-4 border-b border-slate-800">
          <Link to="/" className="text-lg font-semibold text-slate-100">Inventory System</Link>
          <p className="text-xs text-slate-500 mt-0.5">{user?.branch?.name || user?.roleName}</p>
        </div>
        <nav className="flex-1 p-3 space-y-0.5">
          <NavLink to="/" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
            Dashboard
          </NavLink>
          <NavLink to="/reports" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
            Inventory Reports
          </NavLink>
          {isSuperAdmin && (
            <>
              <NavLink to="/users" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Users
              </NavLink>
              <NavLink to="/branches" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Branches
              </NavLink>
              <NavLink to="/audit" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Audit Logs
              </NavLink>
              <NavLink to="/backup" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Backup
              </NavLink>
              <NavLink to="/security" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Security Dashboard
              </NavLink>
              <NavLink to="/security/alerts" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Security Alerts
              </NavLink>
              <NavLink to="/mfa-settings" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                MFA Settings
              </NavLink>
            </>
          )}
          {isMainOffice && (
            <>
              <NavLink to="/users" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Users
              </NavLink>
              <NavLink to="/branches" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                Branches
              </NavLink>
              <NavLink to="/mfa-settings" className={({ isActive }) => 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm ' + (isActive ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}>
                MFA Settings
              </NavLink>
            </>
          )}
        </nav>
      </aside>
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-slate-800 flex items-center justify-between px-4 bg-slate-900/30">
          <div />
          <div className="flex items-center gap-3">
            <div className="relative">
              <button onClick={() => setNotifOpen(!notifOpen)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 relative">
                <span className="sr-only">Notifications</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">{/* bell icon */}<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                {notifications.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-amber-500 rounded-full" />}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-1 w-80 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 py-2">
                  <div className="px-3 py-1 flex justify-between items-center">
                    <span className="text-sm font-medium text-slate-300">Notifications</span>
                    {notifications.length > 0 && <button onClick={markAllRead} className="text-xs text-blue-400 hover:underline">Mark all read</button>}
                  </div>
                  {notifications.length === 0 ? <p className="px-3 py-4 text-slate-500 text-sm">No new notifications</p> : notifications.slice(0, 5).map((n) => (
                    <Link key={n.id} to="/reports" onClick={() => setNotifOpen(false)} className="block px-3 py-2 hover:bg-slate-700/50 text-sm text-slate-300">{n.title}</Link>
                  ))}
                </div>
              )}
            </div>
            <span className="text-sm text-slate-400">{user?.fullName}</span>
            <button onClick={handleLogout} className="btn btn-secondary text-sm">Logout</button>
          </div>
        </header>
        <div className="flex-1 p-6 overflow-auto">{children}</div>
      </main>
    </div>
  );
}
