import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import OTPInput from '../../components/auth/OTPInput';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import { authService } from '../../services/authService';
import { errorMessage, errorCode, retryAfter } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { dashboardFor } from '../../utils/roleRedirect';

const EXPIRY_SECONDS = 5 * 60;
const COOLDOWN_SECONDS = 60;

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Handles the code step of password recovery (purpose=password_reset) and patient OTP login (purpose=login). */
export default function VerifyOTP() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { adoptSession } = useAuth();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expiresIn, setExpiresIn] = useState(EXPIRY_SECONDS);
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setExpiresIn((s) => Math.max(0, s - 1));
      setCooldown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const identifier = state?.identifier;
  const purpose = state?.purpose;
  const patient = state?.portal === 'patient' || purpose === 'login';

  const submit = useCallback(async (code) => {
    if (!/^\d{6}$/.test(code)) { setError('Enter the 6-digit code'); return; }
    setLoading(true);
    setError('');
    try {
      if (purpose === 'login') {
        const res = await authService.verifyOtp(identifier, 'login', code);
        const data = adoptSession(res.data);
        setVerified(true);
        setTimeout(() => navigate(dashboardFor(data), { replace: true }), 700);
      } else {
        const res = await authService.verifyResetOtp(identifier, code);
        setVerified(true);
        setTimeout(() => navigate(patient ? '/patient/reset-password' : '/reset-password', { replace: true, state: { resetToken: res.data.resetToken, portal: state.portal } }), 700);
      }
    } catch (err) {
      const code2 = errorCode(err);
      setError(errorMessage(err));
      if (code2 === 'OTP_EXPIRED') setExpiresIn(0);
      setOtp('');
    } finally { setLoading(false); }
  }, [identifier, purpose, patient, navigate, adoptSession, state]);

  const resend = async () => {
    setResending(true);
    setError('');
    setInfo('');
    try {
      if (purpose === 'login') await authService.sendOtp(identifier, 'login');
      else await authService.forgotPassword(identifier);
      setExpiresIn(EXPIRY_SECONDS);
      setCooldown(COOLDOWN_SECONDS);
      setOtp('');
      setInfo('If an eligible account exists, a new code has been sent.');
    } catch (err) {
      const wait = retryAfter(err);
      if (wait) setCooldown(wait);
      setError(errorMessage(err));
    } finally { setResending(false); }
  };

  if (!identifier || !purpose) return <Navigate to={patient ? '/patient/forgot-password' : '/forgot-password'} replace />;

  return (
    <AuthLayout
      title="Enter verification code"
      subtitle={`We sent a 6-digit code to ${identifier}.`}
      footer={<Link to={patient ? '/patient/login' : '/login'} className="font-medium text-primary-700 hover:underline">← Back to login</Link>}
    >
      {verified ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500" aria-hidden />
          <p className="font-medium text-slate-900">Verified</p>
          <p className="text-sm text-slate-500">Continuing…</p>
        </div>
      ) : (
        <div className="space-y-5">
          <ErrorMessage>{error}</ErrorMessage>
          <SuccessMessage>{info}</SuccessMessage>
          <OTPInput value={otp} onChange={setOtp} disabled={loading || expiresIn === 0} error={Boolean(error)} onComplete={submit} />
          <p className={`text-center text-sm ${expiresIn === 0 ? 'text-red-600' : 'text-slate-500'}`} aria-live="polite">
            {expiresIn === 0 ? 'This code has expired. Request a new one.' : `Code expires in ${fmt(expiresIn)}`}
          </p>
          <Button className="w-full" loading={loading} disabled={otp.length !== 6 || expiresIn === 0} onClick={() => submit(otp)}>Verify code</Button>
          <div className="text-center text-sm text-slate-600">
            Didn’t get it?{' '}
            <button type="button" onClick={resend} disabled={cooldown > 0 || resending} className="font-medium text-primary-700 hover:underline disabled:text-slate-400 disabled:no-underline">
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
