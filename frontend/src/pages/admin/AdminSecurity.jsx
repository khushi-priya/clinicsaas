import { useState } from 'react';
import { Copy, ShieldCheck, ShieldOff } from 'lucide-react';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import PasswordInput from '../../components/common/PasswordInput';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import OTPInput from '../../components/auth/OTPInput';
import { authService } from '../../services/authService';
import { errorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

/** Super admin: enrol / remove an authenticator app (TOTP) as a second login factor. */
export default function AdminSecurity() {
  const { auth, refresh } = useAuth();
  const enabled = Boolean(auth?.user?.mfaEnabled);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const run = async (fn, okMessage) => {
    setLoading(true); setError(''); setNotice('');
    try { await fn(); setNotice(okMessage); setSetup(null); setCode(''); setPassword(''); await refresh(); } catch (e) { setError(errorMessage(e)); setCode(''); } finally { setLoading(false); }
  };

  const start = async () => {
    setLoading(true); setError('');
    try { setSetup((await authService.mfaSetup()).data); } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div><h1 className="text-2xl font-semibold text-slate-900">Two-factor authentication</h1><p className="mt-1 text-sm text-slate-500">Protect the platform administrator account with a code from an authenticator app.</p></div>
      <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
      <div className="card space-y-5 p-6">
        <div className="flex items-center gap-3">
          {enabled ? <ShieldCheck className="h-6 w-6 text-emerald-500" /> : <ShieldOff className="h-6 w-6 text-slate-400" />}
          <p className="font-medium text-slate-900">{enabled ? 'Enabled' : 'Not enabled'}</p>
        </div>

        {!enabled && !setup && <Button onClick={start} loading={loading}>Set up authenticator app</Button>}

        {!enabled && setup && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">In your authenticator app (Google Authenticator, Authy, 1Password…) add a new time-based account using this key, then enter the 6-digit code it shows.</p>
            <div>
              <Input label="Setup key" readOnly value={setup.secret} onFocus={(e) => e.target.select()} />
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                <button type="button" className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline" onClick={() => navigator.clipboard?.writeText(setup.secret)}><Copy className="h-3.5 w-3.5" />Copy key</button>
                <a className="font-medium text-primary-700 hover:underline" href={setup.otpauthUrl}>Open in authenticator app</a>
              </div>
            </div>
            <OTPInput value={code} onChange={setCode} disabled={loading} onComplete={(c) => run(() => authService.mfaEnable(c), 'Two-factor authentication is now enabled.')} />
            <Button variant="secondary" onClick={() => setSetup(null)}>Cancel</Button>
          </div>
        )}

        {enabled && (
          <div className="space-y-4 border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-slate-800">Turn off two-factor authentication</h2>
            <PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <div><p className="label">Current code</p><OTPInput value={code} onChange={setCode} disabled={loading} /></div>
            <Button variant="danger" loading={loading} disabled={!password || code.length !== 6} onClick={() => run(() => authService.mfaDisable(password, code), 'Two-factor authentication turned off.')}>Disable</Button>
          </div>
        )}
      </div>
    </div>
  );
}
