import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import OTPInput from '../../components/auth/OTPInput';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import { authService } from '../../services/authService';
import { errorMessage, retryAfter } from '../../services/api';
import { mobileDigits } from '../../utils/validators';
import { useAuth } from '../../hooks/useAuth';
import { dashboardFor } from '../../utils/roleRedirect';

/** Verify the signed-in user's own email or mobile number with a one-time code. */
export default function ContactVerification({ channel }) {
  const { auth, refresh } = useAuth();
  const navigate = useNavigate();
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const label = channel === 'email' ? 'email address' : 'mobile number';
  const target = channel === 'email' ? auth?.user?.email : auth?.user?.mobile;
  const already = channel === 'email' ? auth?.user?.emailVerified : auth?.user?.mobileVerified;

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setLoading(true); setError('');
    try {
      const identifier = channel === 'mobile' ? mobileDigits(target) : target;
      const res = await authService.sendOtp(identifier, channel === 'email' ? 'email_verification' : 'mobile_verification');
      setSent(true);
      setCooldown(res.data?.resendAfterSeconds || 60);
    } catch (err) {
      const wait = retryAfter(err);
      if (wait) { setSent(true); setCooldown(wait); }
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  const verify = async (code = otp) => {
    setLoading(true); setError('');
    try {
      const res = channel === 'email' ? await authService.verifyEmail(code) : await authService.verifyMobile(code);
      setDone(res.message);
      await refresh();
      setTimeout(() => navigate(dashboardFor(auth)), 900);
    } catch (err) {
      setError(errorMessage(err)); setOtp('');
    } finally { setLoading(false); }
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="card p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-slate-900">Verify your {label}</h1>
        {!target ? (
          <p className="mt-3 text-sm text-slate-600">No {label} is saved on your account.</p>
        ) : already ? (
          <SuccessMessage className="mt-4">{target} is already verified.</SuccessMessage>
        ) : (
          <div className="mt-4 space-y-5">
            <p className="text-sm text-slate-500">We'll send a 6-digit code to <strong>{target}</strong>.</p>
            <ErrorMessage>{error}</ErrorMessage>
            <SuccessMessage>{done}</SuccessMessage>
            {sent && <OTPInput value={otp} onChange={setOtp} onComplete={verify} disabled={loading} error={Boolean(error)} />}
            <div className="flex flex-wrap items-center gap-3">
              {sent && <Button loading={loading} disabled={otp.length !== 6} onClick={() => verify()}>Verify</Button>}
              <Button variant={sent ? 'secondary' : 'primary'} onClick={send} loading={loading && !sent} disabled={cooldown > 0}>
                {sent ? (cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code') : 'Send code'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
