import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PasswordInput from '../../components/common/PasswordInput';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import { authService } from '../../services/authService';
import { errorMessage, fieldErrors, setCsrfToken } from '../../services/api';
import { isStrongPassword } from '../../utils/validators';
import { useAuth } from '../../hooks/useAuth';
import { dashboardFor } from '../../utils/roleRedirect';

export default function ChangePassword() {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = 'Enter your current password';
    if (!isStrongPassword(form.newPassword)) next.newPassword = 'Password does not meet the requirements';
    if (form.newPassword !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next); setError(''); setDone('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const res = await authService.changePassword(form);
      if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
      setDone(res.message);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="card p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-slate-900">Change password</h1>
        <p className="mt-1 text-sm text-slate-500">You'll stay signed in here; all other devices are signed out.</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <ErrorMessage>{error}</ErrorMessage>
          <SuccessMessage>{done}</SuccessMessage>
          <PasswordInput label="Current password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} autoComplete="current-password" required />
          <PasswordInput label="New password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} showStrength autoComplete="new-password" required />
          <PasswordInput label="Confirm new password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" required />
          <div className="flex gap-3">
            <Button type="submit" loading={loading}>Update password</Button>
            <Button variant="secondary" onClick={() => navigate(dashboardFor(auth))}>Back</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
