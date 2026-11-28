import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PasswordInput from '../common/PasswordInput';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import { authService } from '../../services/authService';
import { errorMessage, fieldErrors } from '../../services/api';
import { isStrongPassword } from '../../utils/validators';

export default function ResetPasswordForm({ resetToken, portal = 'staff' }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!isStrongPassword(form.newPassword)) next.newPassword = 'Password does not meet the requirements';
    if (form.newPassword !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await authService.resetPassword({ resetToken, ...form });
      navigate(portal === 'patient' ? '/patient/login' : '/login', { replace: true, state: { message: 'Password reset successful. Please log in with your new password.' } });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <ErrorMessage>{error}</ErrorMessage>
      <PasswordInput label="New password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} showStrength autoComplete="new-password" required />
      <PasswordInput label="Confirm password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" required />
      <Button type="submit" loading={loading} className="w-full">Reset password</Button>
    </form>
  );
}
