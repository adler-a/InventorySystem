import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth as authApi } from '../api';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [tempToken, setTempToken] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tempToken) {
        const data = await authApi.verifyMfa(tempToken, mfaCode);
        const token = data?.token;
        const userData = data?.user;
        if (!token || !userData) {
          setError('Invalid response from server.');
          return;
        }
        login(token, userData);
        navigate(from, { replace: true });
        return;
      }
      const data = await authApi.login(username, password);
      if (data?.requiresMfa && data?.tempToken) {
        setTempToken(data.tempToken);
        setError('');
        setMfaCode('');
        setLoading(false);
        return;
      }
      const token = data?.token;
      const userData = data?.user;
      if (!token || !userData) {
        setError('Invalid response from server. Is the backend running?');
        return;
      }
      login(token, userData);
      navigate(from, { replace: true });
    } catch (err) {
      let msg = err?.error;
      if (!msg && err?.status === 401) msg = tempToken ? 'Invalid or expired verification code' : 'Invalid username or password';
      if (!msg && (err?.message?.includes('fetch') || err?.message === 'Failed to fetch')) {
        msg = 'Cannot reach server. Run "npm run dev" from the project root.';
      }
      if (!msg && Array.isArray(err?.errors) && err.errors[0]?.msg) msg = err.errors[0].msg;
      if (!msg) msg = err?.message || `Login failed${err?.status ? ` (${err.status})` : ''}`;
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const showMfaStep = !!tempToken;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-sm card">
        <h1 className="text-2xl font-bold text-slate-100 mb-1">Multi-Branch Inventory System</h1>
        <p className="text-slate-500 text-sm mb-6">
          {showMfaStep ? 'Enter the one-time password from your authenticator app' : 'Sign in with your account'}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="p-3 rounded-lg bg-red-900/30 text-red-300 text-sm">{error}</div>}
          {!showMfaStep && (
            <>
              <div>
                <label className="label">Username</label>
                <input type="text" className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" required autoFocus />
              </div>
              <div>
                <label className="label">Password</label>
                <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
              </div>
            </>
          )}
          {showMfaStep && (
            <div>
              <label className="label">Verification code</label>
              <input type="text" className="input font-mono text-lg tracking-widest" value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" maxLength={6} autoFocus />
              <button type="button" onClick={() => { setTempToken(null); setMfaCode(''); setError(''); }} className="mt-2 text-sm text-slate-400 hover:text-slate-300">Back to username/password</button>
            </div>
          )}
          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            {loading ? (showMfaStep ? 'Verifying…' : 'Signing in…') : showMfaStep ? 'Verify' : 'Sign in'}
          </button>
        </form>
        {!showMfaStep && <p className="mt-4 text-xs text-slate-500">Demo: superadmin / mainoffice / branch1 — password: SecurePass123!</p>}
      </div>
    </div>
  );
}
