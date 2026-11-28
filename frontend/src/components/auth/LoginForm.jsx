import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import Input from '../common/Input';
import PasswordInput from '../common/PasswordInput';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import SuccessMessage from '../common/SuccessMessage';
import OTPInput from './OTPInput';
import { useAuth } from '../../hooks/useAuth';
import { errorMessage, errorCode } from '../../services/api';
import { dashboardFor } from '../../utils/roleRedirect';
import { isIdentifier } from '../../utils/validators';

/** Shared login form. The backend derives platform access from the database role. */
export default function LoginForm({ portal = 'staff', identifierLabel = 'Email or mobile number', placeholder = 'Email or 10-digit mobile number', children }) {
  const { login, verifyMfa } = useAuth();
  const [mfa, setMfa] = useState(false);
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const notice = location.state?.message;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!isIdentifier(form.identifier)) next.identifier = 'Enter a valid email address or mobile number';
    if (!form.password) next.password = 'Password is required';
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const data = await login({ ...form, portal });
      if (data.mfaRequired) { setMfa(true); return; }
      const from = location.state?.from;
      const nextPath = data.isSuperAdmin
        ? dashboardFor(data)
        : data.requiresClinicSelection
          ? '/select-clinic'
          : from && from !== '/' && !data.isPatient
            ? from
            : dashboardFor(data);
      navigate(nextPath, { replace: true });
    } catch (err) {
      const code = errorCode(err);
      if (code === 'ACCOUNT_SUSPENDED') navigate('/account-suspended', { replace: true });
      else setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const submitMfa = async (value = code) => {
    if (!/^\d{6}$/.test(value)) { setError('Enter the 6-digit code from your authenticator app'); return; }
    setLoading(true); setError('');
    try {
      const data = await verifyMfa(value);
      navigate(dashboardFor(data), { replace: true });
    } catch (err) {
      setCode('');
      setError(errorMessage(err));
      if (errorCode(err) === 'MFA_SESSION_EXPIRED') { setMfa(false); setForm((f) => ({ ...f, password: '' })); }
    } finally { setLoading(false); }
  };

  if (mfa) {
    return (
      <div className="space-y-5">
        <ErrorMessage>{error}</ErrorMessage>
        <p className="text-sm text-slate-600">Enter the 6-digit code from your authenticator app to finish signing in.</p>
        <OTPInput value={code} onChange={setCode} onComplete={submitMfa} disabled={loading} error={Boolean(error)} />
        <Button className="w-full" loading={loading} disabled={code.length !== 6} onClick={() => submitMfa()}>Verify and log in</Button>
        <button type="button" className="block w-full text-center text-sm text-slate-500 hover:underline" onClick={() => { setMfa(false); setCode(''); setError(''); }}>Use a different account</button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <SuccessMessage>{notice}</SuccessMessage>
      <ErrorMessage>{error}</ErrorMessage>
      <Input label={identifierLabel} icon={Mail} value={form.identifier} onChange={set('identifier')} error={errors.identifier} placeholder={placeholder} autoComplete="username" autoFocus required />
      <PasswordInput value={form.password} onChange={set('password')} error={errors.password} autoComplete="current-password" required />
      {children}
      <Button type="submit" loading={loading} className="w-full">Log in</Button>
    </form>
  );
}
