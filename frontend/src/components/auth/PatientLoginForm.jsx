import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Smartphone } from 'lucide-react';
import LoginForm from './LoginForm';
import Input from '../common/Input';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import { authService } from '../../services/authService';
import { errorMessage } from '../../services/api';
import { isIdentifier } from '../../utils/validators';

/** Password login + optional OTP login for patients. */
export default function PatientLoginForm() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const [error2, setError2] = useState('');
  const [loading, setLoading] = useState(false);

  const sendOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (!isIdentifier(identifier)) { setError2('Enter a valid mobile number or email'); return; }
    setError2('');
    setLoading(true);
    try {
      await authService.sendOtp(identifier, 'login');
      navigate('/patient/verify-otp', { state: { identifier, purpose: 'login' } });
    } catch (err) {
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  return (
    <div>
      <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium" role="tablist">
        {[['password', 'Password'], ['otp', 'One-time code']].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={`rounded-lg py-2 transition ${mode === id ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500'}`}>{label}</button>
        ))}
      </div>
      {mode === 'password' ? (
        <LoginForm portal="patient" identifierLabel="10-digit mobile number or email" placeholder="10-digit mobile number or email">
          <div className="text-right"><Link to="/patient/forgot-password" className="text-sm font-medium text-primary-700 hover:underline">Forgot password?</Link></div>
        </LoginForm>
      ) : (
        <form onSubmit={sendOtp} className="space-y-4" noValidate>
          <ErrorMessage>{error}</ErrorMessage>
          <p className="text-sm text-slate-600">If your clinic created your patient account, choose this option. Verifying the code activates a pending account and signs you in.</p>
          <Input label="Mobile number or email" icon={Smartphone} value={identifier} onChange={(e) => setIdentifier(e.target.value)} error={error2} placeholder="+91 98765 43210" required />
          <Button type="submit" loading={loading} className="w-full">Send code</Button>
        </form>
      )}
    </div>
  );
}
