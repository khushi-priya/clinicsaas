import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import Input, { Select } from '../../components/common/Input';
import MobileInput from '../../components/common/MobileInput';
import PasswordInput from '../../components/common/PasswordInput';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import OTPInput from '../../components/auth/OTPInput';
import { clinicService } from '../../services/clinicService';
import { authService } from '../../services/authService';
import { errorMessage, fieldErrors, retryAfter } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { isEmail, isMobile, isStrongPassword, sanitizeMobileInput } from '../../utils/validators';
import { GENDERS } from '../../utils/constants';
import { dashboardFor } from '../../utils/roleRedirect';

export default function PatientRegistration() {
  const navigate = useNavigate();
  const { adoptSession } = useAuth();
  const [form, setForm] = useState({ name: '', mobile: '', email: '', password: '', confirmPassword: '', dateOfBirth: '', gender: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [verification, setVerification] = useState(null);
  const [otp, setOtp] = useState('');
  const [verified, setVerified] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === 'mobile' ? sanitizeMobileInput(e.target.value) : e.target.value }));

  useEffect(() => {
    if (!verification || cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [verification, cooldown]);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Enter your full name';
    if (!isMobile(form.mobile)) next.mobile = 'Enter a valid mobile number';
    if (form.email && !isEmail(form.email)) next.email = 'Enter a valid email address';
    if (!isStrongPassword(form.password)) next.password = 'Password does not meet the requirements';
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next); setError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const res = await clinicService.startPatientRegistration(form);
      setVerification(res.data.verification);
      if (res.data.verification.delivered === false) setInfo(res.data.verification.deliveryMessage || 'The code was not delivered to your phone. Please check the SMS gateway configuration.');
      else setInfo('A verification code was sent to your phone.');
      setCooldown(res.data.verification.resendAfterSeconds || 60);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  const verify = async (code) => {
    setLoading(true); setError('');
    try {
      await authService.verifyOtp(verification.identifier, 'registration', code);
      setVerified(true);
      const res = await clinicService.completePatientRegistration();
      const data = adoptSession(res.data);
      setTimeout(() => navigate(dashboardFor(data), { replace: true }), 700);
    } catch (err) {
      setError(errorMessage(err)); setOtp(''); setVerified(false);
    } finally { setLoading(false); }
  };

  const resend = async () => {
    setError(''); setInfo(''); setLoading(true);
    try {
      const res = await authService.sendOtp(verification.identifier, 'registration');
      setVerification((old) => ({ ...old, delivered: res.data.delivered, deliveryMode: res.data.deliveryMode, deliveryMessage: res.data.deliveryMessage }));
      setCooldown(res.data.resendAfterSeconds || 60);
      setInfo(res.data.deliveryMessage || (res.data.delivered === false ? 'The code could not be delivered. Please check the SMS configuration.' : 'A new verification code was sent to your phone.'));
    } catch (err) {
      const wait = retryAfter(err);
      if (wait) setCooldown(wait);
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  const maskedMobile = verification?.identifier
    ? `${verification.identifier.slice(0, 3)}${'*'.repeat(Math.max(verification.identifier.length - 5, 3))}${verification.identifier.slice(-2)}`
    : '';

  return (
    <AuthLayout
      wide
      title={verification ? 'Verify your number' : 'Create your patient account'}
      subtitle={verification ? `Enter the 6-digit code sent to ${maskedMobile}.` : 'Book appointments and view your information securely.'}
      footer={<>Already have an account? <Link to="/patient/login" className="font-medium text-primary-700 hover:underline">Log in</Link></>}
    >
      <ErrorMessage className="mb-4">{error}</ErrorMessage>
      {!verification ? (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2"><Input label="Full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" required /></div>
          <MobileInput label="Mobile number" value={form.mobile} onChange={(value) => setForm((f) => ({ ...f, mobile: value }))} error={errors.mobile} required />
          <Input label="Email (optional)" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
          <Input label="Date of birth (optional)" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} error={errors.dateOfBirth} max={new Date().toISOString().slice(0, 10)} />
          <Select label="Gender (optional)" value={form.gender} onChange={set('gender')} options={GENDERS} />
          <div className="sm:col-span-2"><PasswordInput label="Password" value={form.password} onChange={set('password')} error={errors.password} showStrength autoComplete="new-password" required /></div>
          <div className="sm:col-span-2"><PasswordInput label="Confirm password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" required /></div>
          <div className="sm:col-span-2"><Button type="submit" loading={loading} className="w-full">Continue</Button></div>
        </form>
      ) : (
        <div className="space-y-5">
          {verification?.deliveryMode === 'console'
            ? <div role="status" className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">{verification.deliveryMessage || info}</div>
            : verification?.delivered === false
              ? <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{info}</div>
              : verified ? <SuccessMessage>Verified — creating your account…</SuccessMessage> : <SuccessMessage>{info}</SuccessMessage>}
          <OTPInput value={otp} onChange={setOtp} onComplete={verify} disabled={loading || verified} error={Boolean(error)} />
          <div className="text-center text-sm text-slate-600">
            <button type="button" onClick={resend} disabled={cooldown > 0 || loading} className="font-medium text-primary-700 hover:underline disabled:text-slate-400 disabled:no-underline">
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
            {' · '}
            <button type="button" onClick={() => { setVerification(null); setOtp(''); }} className="font-medium text-slate-500 hover:underline">Edit details</button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
