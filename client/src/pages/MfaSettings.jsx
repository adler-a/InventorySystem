import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { auth as authApi } from '../api';

export default function MfaSettings() {
  const { user, refreshUser } = useAuth();
  const [step, setStep] = useState('idle');
  const [secret, setSecret] = useState(null);
  const [otpauthUrl, setOtpauthUrl] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const canUseMfa = user?.roleName === 'super_admin' || user?.roleName === 'main_office';

  useEffect(() => {
    if (user?.mfaEnabled && step === 'idle') setStep('enabled');
  }, [user?.mfaEnabled, step]);

  const startSetup = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await authApi.mfaSetup();
      if (data.enabled) {
        setStep('enabled');
        return;
      }
      setSecret(data.secret);
      setOtpauthUrl(data.otpauthUrl);
      setStep('scan');
    } catch (e) {
      setError(e.error || 'Failed to start setup');
    } finally {
      setLoading(false);
    }
  };

  const enableMfa = async (e) => {
    e.preventDefault();
    if (!code || code.length !== 6) {
      setError('Enter the 6-digit code from your app');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await authApi.mfaEnable(code);
      setStep('enabled');
      setCode('');
      refreshUser();
    } catch (e) {
      setError(e.error || 'Invalid code. Try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!canUseMfa) {
    return (
      <div className="space-y-6 max-w-lg">
        <h1 className="text-2xl font-bold text-slate-100">MFA Settings</h1>
        <div className="card border-slate-600 bg-slate-800/50">
          <p className="text-slate-400">MFA is only available for Super Admin and Main Office accounts. Branch users do not use MFA.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-2xl font-bold text-slate-100">MFA Settings</h1>
      <p className="text-slate-400 text-sm">
        Turn on Multi-Factor Authentication (MFA) to require a one-time password when you sign in or approve reports.
      </p>

      {step === 'enabled' && (
        <div className="card border-emerald-700 bg-emerald-900/20">
          <p className="text-emerald-300 font-medium">MFA is enabled</p>
          <p className="text-slate-400 text-sm mt-1">You will be asked for a verification code when signing in and when approving or rejecting reports.</p>
        </div>
      )}

      {(step === 'idle' || step === 'scan') && !user?.mfaEnabled && (
        <div className="card space-y-4">
          {step === 'idle' && (
            <>
              <p className="text-slate-300">MFA is not enabled. Click below to set it up.</p>
              <button type="button" onClick={startSetup} className="btn btn-primary" disabled={loading}>
                {loading ? 'Loading…' : 'Turn on MFA'}
              </button>
            </>
          )}

          {step === 'scan' && secret && (
            <>
              <h2 className="text-lg font-semibold text-slate-200">Step 1: Add to your authenticator app</h2>
              <p className="text-slate-400 text-sm">
                Open Google Authenticator, Authy, or another TOTP app. Add a new account and enter this secret key (or scan the QR link if your app supports it):
              </p>
              <div className="p-3 rounded-lg bg-slate-900 font-mono text-sm text-slate-200 break-all select-all">
                {secret}
              </div>
              {otpauthUrl && (
                <p className="text-slate-500 text-xs">
                  Or open this URL in an app that supports QR from URL: <span className="break-all">{otpauthUrl}</span>
                </p>
              )}

              <h2 className="text-lg font-semibold text-slate-200 pt-2">Step 2: Enter the code</h2>
              <p className="text-slate-400 text-sm">Enter the 6-digit code from your app to enable MFA.</p>
              {error && <div className="p-2 rounded bg-red-900/30 text-red-300 text-sm">{error}</div>}
              <form onSubmit={enableMfa} className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="label">Verification code</label>
                  <input
                    type="text"
                    className="input font-mono text-lg tracking-widest"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    maxLength={6}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading || code.length !== 6}>
                  {loading ? 'Verifying…' : 'Enable MFA'}
                </button>
              </form>
              <button type="button" onClick={() => { setStep('idle'); setSecret(null); setCode(''); setError(''); }} className="text-slate-500 hover:text-slate-400 text-sm">
                Cancel
              </button>
            </>
          )}
        </div>
      )}

      {error && step === 'idle' && <div className="p-3 rounded-lg bg-red-900/30 text-red-300 text-sm">{error}</div>}
    </div>
  );
}
