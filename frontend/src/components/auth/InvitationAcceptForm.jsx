import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Input from '../common/Input';
import PasswordInput from '../common/PasswordInput';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import { invitationService } from '../../services/invitationService';
import { errorMessage, fieldErrors } from '../../services/api';
import { isStrongPassword } from '../../utils/validators';

/** Employee account setup: the invited person sets a name and password, which activates the membership. */
export default function InvitationAcceptForm({ token, invitation }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: invitation.inviteeName || '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (invitation.requiresPassword) {
      if (form.name.trim().length < 2) next.name = 'Enter your full name';
      if (!isStrongPassword(form.password)) next.password = 'Password does not meet the requirements';
      if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    }
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const body = invitation.requiresPassword ? { token, ...form, name: form.name.trim() } : { token };
      await invitationService.accept(body);
      navigate('/login', { replace: true, state: { message: `Welcome aboard! Your access to ${invitation.clinicName} is active. Please log in.` } });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  if (!invitation.requiresPassword) {
    return (
      <form onSubmit={onSubmit} className="space-y-4">
        <ErrorMessage>{error}</ErrorMessage>
        <p className="text-sm text-slate-600">You already have an account. Log in first, then accept this invitation.</p>
        <Link to="/login" state={{ from: `/accept-invitation?token=${token}` }} className="block text-center text-sm font-medium text-primary-700 hover:underline">Go to login</Link>
        <Button type="submit" loading={loading} className="w-full">Accept invitation</Button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <ErrorMessage>{error}</ErrorMessage>
      <Input label="Full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" required />
      <PasswordInput label="Create password" value={form.password} onChange={set('password')} error={errors.password} showStrength autoComplete="new-password" required />
      <PasswordInput label="Confirm password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" required />
      <Button type="submit" loading={loading} className="w-full">Activate my account</Button>
    </form>
  );
}
