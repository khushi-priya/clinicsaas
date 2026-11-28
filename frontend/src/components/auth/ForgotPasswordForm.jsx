import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import Input from '../common/Input';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import { authService } from '../../services/authService';
import { errorMessage } from '../../services/api';
import { isIdentifier } from '../../utils/validators';

export default function ForgotPasswordForm({ portal = 'staff' }) {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isIdentifier(identifier)) { setFieldError('Enter a valid email address or mobile number'); return; }
    setFieldError('');
    setLoading(true);
    try {
      await authService.forgotPassword(identifier);
      // The server always answers generically, so we always continue to the code screen.
      navigate(portal === 'patient' ? '/patient/verify-otp' : '/verify-otp', { state: { identifier, purpose: 'password_reset', portal } });
    } catch (err) {
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <ErrorMessage>{error}</ErrorMessage>
      <Input label="Email or mobile number" icon={Mail} value={identifier} onChange={(e) => setIdentifier(e.target.value)} error={fieldError} autoComplete="username" autoFocus required />
      <Button type="submit" loading={loading} className="w-full">Send verification code</Button>
    </form>
  );
}
