import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Mail, ShieldCheck, UserRound } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import Input from '../../components/common/Input';
import MobileInput from '../../components/common/MobileInput';
import PasswordInput from '../../components/common/PasswordInput';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import OTPInput from '../../components/auth/OTPInput';
import { clinicService } from '../../services/clinicService';
import { authService } from '../../services/authService';
import { errorMessage, fieldErrors, retryAfter } from '../../services/api';
import { isEmail, isMobile, isStrongPassword, required, sanitizeMobileInput } from '../../utils/validators';

const STEPS = [
  { id: 1, label: 'Clinic', icon: Building2 },
  { id: 2, label: 'Owner', icon: UserRound },
  { id: 3, label: 'Verify', icon: Mail },
  { id: 4, label: 'Done', icon: ShieldCheck },
];

const emptyClinic = { name: '', speciality: '', specialityIds: [], email: '', mobile: '', address: '', city: '', state: '', country: '', postalCode: '', registrationNumber: '', website: '', doctorCount: '', staffCount: '', description: '' };
const emptyOwner = { name: '', email: '', mobile: '', password: '', confirmPassword: '' };

function Stepper({ step }) {
  return (
    <ol className="mb-8 flex items-center justify-between" aria-label="Registration progress">
      {STEPS.map(({ id, label, icon: Icon }, i) => (
        <li key={id} className="flex flex-1 items-center" aria-current={step === id ? 'step' : undefined}>
          <div className="flex flex-col items-center gap-1.5">
            <span className={`grid h-9 w-9 place-items-center rounded-full text-sm transition ${step > id ? 'bg-emerald-500 text-white' : step === id ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
              {step > id ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
            </span>
            <span className={`text-xs font-medium ${step >= id ? 'text-slate-800' : 'text-slate-400'}`}>{label}</span>
          </div>
          {i < STEPS.length - 1 && <span className={`mx-2 mb-5 h-0.5 flex-1 ${step > id ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
        </li>
      ))}
    </ol>
  );
}

export default function ClinicRegistration() {
  const [step, setStep] = useState(1);
  const [clinic, setClinic] = useState(emptyClinic);
  const [owner, setOwner] = useState(emptyOwner);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [verification, setVerification] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [mobileVerified, setMobileVerified] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const [result, setResult] = useState(null);
  const [specialities, setSpecialities] = useState([]);
  const [specialitiesError, setSpecialitiesError] = useState('');

  useEffect(() => {
    clinicService.publicSpecialities().then((response) => setSpecialities(response.data || []))
      .catch(() => setSpecialitiesError('Speciality options are temporarily unavailable. You can still enter the primary speciality manually.'));
  }, []);

  useEffect(() => {
    if (step !== 3 || cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [step, cooldown]);

  const setC = (k) => (e) => setClinic((c) => ({ ...c, [k]: k === 'mobile' ? sanitizeMobileInput(e.target.value) : e.target.value }));
  const setO = (k) => (e) => setOwner((o) => ({ ...o, [k]: k === 'mobile' ? sanitizeMobileInput(e.target.value) : e.target.value }));

  const nextFromClinic = (e) => {
    e.preventDefault();
    const next = {};
    ['name', 'address', 'city', 'state', 'country', 'postalCode'].forEach((k) => { const m = required(clinic[k]); if (m) next[k] = m; });
    if (!clinic.specialityIds.length && !clinic.speciality.trim()) next.speciality = 'Choose at least one speciality or enter a primary speciality';
    if (!isEmail(clinic.email)) next.email = 'Enter a valid email address';
    if (!isMobile(clinic.mobile)) next.mobile = 'Enter a valid mobile number';
    setErrors(next);
    if (!Object.keys(next).length) { setError(''); setStep(2); }
  };

  const submitOwner = async (e) => {
    e.preventDefault();
    const next = {};
    if (owner.name.trim().length < 2) next.name = 'Enter the owner\'s full name';
    if (!isEmail(owner.email)) next.email = 'Enter a valid email address';
    if (!isMobile(owner.mobile)) next.mobile = 'Enter a valid mobile number';
    if (!isStrongPassword(owner.password)) next.password = 'Password does not meet the requirements';
    if (owner.password !== owner.confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const res = await clinicService.startClinicRegistration({ clinic, owner });
      setVerification(res.data.verification);
      setCooldown(res.data.verification.email.resendAfterSeconds || 60);
      setStep(3);
    } catch (err) {
      const fe = fieldErrors(err);
      const mapped = {};
      Object.entries(fe).forEach(([k, v]) => { mapped[k.replace(/^(owner|clinic)\./, '')] = v; });
      setErrors(mapped);
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  const verify = async (kind, code) => {
    setError('');
    setLoading(true);
    try {
      const identifier = kind === 'email' ? owner.email : owner.mobile;
      await authService.verifyOtp(identifier, 'registration', code);
      if (kind === 'email') setEmailVerified(true); else setMobileVerified(true);
    } catch (err) {
      setError(errorMessage(err));
      if (kind === 'email') setEmailOtp(''); else setMobileOtp('');
    } finally { setLoading(false); }
  };

  const resend = async () => {
    setError(''); setInfo('');
    try {
      await authService.sendOtp(owner.email, 'registration');
      if (verification?.mobile) await authService.sendOtp(owner.mobile, 'registration').catch(() => {});
      setCooldown(60);
      setInfo('A new code has been sent.');
    } catch (err) {
      const wait = retryAfter(err);
      if (wait) setCooldown(wait);
      setError(errorMessage(err));
    }
  };

  const complete = async () => {
    setLoading(true); setError('');
    try {
      const res = await clinicService.completeClinicRegistration();
      setResult(res);
      setStep(4);
    } catch (err) {
      setError(errorMessage(err));
    } finally { setLoading(false); }
  };

  const needMobile = Boolean(verification?.mobile);
  const canComplete = emailVerified && (!needMobile || mobileVerified);

  return (
    <AuthLayout
      wide
      title="Register your clinic"
      subtitle="Create your clinic workspace and owner account."
      footer={<>Already registered? <Link to="/login" className="font-medium text-primary-700 hover:underline">Log in</Link></>}
    >
      <Stepper step={step} />
      <ErrorMessage className="mb-4">{error}</ErrorMessage>

      {step === 1 && (
        <form onSubmit={nextFromClinic} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2"><Input label="Clinic name" value={clinic.name} onChange={setC('name')} error={errors.name} required /></div>
          {specialities.length ? <fieldset className="rounded-xl border border-slate-200 p-3 sm:col-span-2"><legend className="px-1 text-sm font-medium text-slate-700">Clinic specialities (select all that apply)</legend><div className="grid gap-2 sm:grid-cols-2">{specialities.map((item) => <label key={item.id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"><input type="checkbox" checked={clinic.specialityIds.includes(item.id)} onChange={(event) => setClinic((old) => ({ ...old, specialityIds: event.target.checked ? [...old.specialityIds, item.id] : old.specialityIds.filter((id) => id !== item.id), speciality: event.target.checked ? item.name : old.specialityIds.length > 1 ? (specialities.find((s) => s.id === old.specialityIds.find((id) => id !== item.id))?.name || '') : '' }))} />{item.name}</label>)}</div>{errors.speciality && <p className="mt-2 text-xs text-red-600">{errors.speciality}</p>}</fieldset> : <div><Input label="Primary speciality" value={clinic.speciality} onChange={setC('speciality')} error={errors.speciality} placeholder="e.g. General practice" required />{specialitiesError && <p className="mt-1 text-xs text-amber-700">{specialitiesError}</p>}</div>}
          <Input label="Clinic email" type="email" value={clinic.email} onChange={setC('email')} error={errors.email} required />
          <MobileInput label="Clinic mobile" value={clinic.mobile} onChange={(value) => setClinic((c) => ({ ...c, mobile: value }))} error={errors.mobile} required />
          <Input label="Postal code" value={clinic.postalCode} onChange={setC('postalCode')} error={errors.postalCode} required />
          <div className="sm:col-span-2"><Input label="Address" value={clinic.address} onChange={setC('address')} error={errors.address} required /></div>
          <Input label="City" value={clinic.city} onChange={setC('city')} error={errors.city} required />
          <Input label="State" value={clinic.state} onChange={setC('state')} error={errors.state} required />
          <Input label="Country" value={clinic.country} onChange={setC('country')} error={errors.country} required />
          <Input label="Registration number (optional)" value={clinic.registrationNumber} onChange={setC('registrationNumber')} error={errors.registrationNumber} />
          <Input label="Website (optional)" type="url" value={clinic.website} onChange={setC('website')} error={errors.website} placeholder="https://example.com" />
          <Input label="Number of doctors (optional)" type="number" min="0" value={clinic.doctorCount} onChange={setC('doctorCount')} error={errors.doctorCount} />
          <Input label="Number of staff (optional)" type="number" min="0" value={clinic.staffCount} onChange={setC('staffCount')} error={errors.staffCount} />
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Description (optional)<textarea className="field mt-1 min-h-24 w-full" value={clinic.description} onChange={setC('description')} maxLength={2000} /></label>
          <div className="sm:col-span-2"><Button type="submit" className="w-full">Continue</Button></div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={submitOwner} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2"><Input label="Owner full name" value={owner.name} onChange={setO('name')} error={errors.name} autoComplete="name" required /></div>
          <Input label="Email" type="email" value={owner.email} onChange={setO('email')} error={errors.email} autoComplete="email" required />
          <MobileInput label="Mobile" value={owner.mobile} onChange={(value) => setOwner((o) => ({ ...o, mobile: value }))} error={errors.mobile} required />
          <div className="sm:col-span-2"><PasswordInput label="Password" value={owner.password} onChange={setO('password')} error={errors.password} showStrength autoComplete="new-password" required /></div>
          <div className="sm:col-span-2"><PasswordInput label="Confirm password" value={owner.confirmPassword} onChange={setO('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" required /></div>
          <div className="flex gap-3 sm:col-span-2">
            <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
            <Button type="submit" loading={loading} className="flex-1">Send verification code</Button>
          </div>
        </form>
      )}

      {step === 3 && (
        <div className="space-y-6">
          <SuccessMessage>{info}</SuccessMessage>
          <section aria-labelledby="email-v">
            <h2 id="email-v" className="mb-1 text-sm font-semibold text-slate-800">Email verification</h2>
            <p className="mb-3 text-sm text-slate-500">Enter the code sent to {owner.email}.</p>
            {emailVerified
              ? <SuccessMessage>Email verified</SuccessMessage>
              : <OTPInput value={emailOtp} onChange={setEmailOtp} onComplete={(c) => verify('email', c)} disabled={loading} />}
          </section>
          {needMobile && (
            <section aria-labelledby="mob-v">
              <h2 id="mob-v" className="mb-1 text-sm font-semibold text-slate-800">Mobile verification</h2>
              <p className="mb-3 text-sm text-slate-500">Enter the code sent to {owner.mobile}.</p>
              {mobileVerified
                ? <SuccessMessage>Mobile verified</SuccessMessage>
                : <OTPInput value={mobileOtp} onChange={setMobileOtp} onComplete={(c) => verify('mobile', c)} disabled={loading} />}
            </section>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={resend} disabled={cooldown > 0} className="text-sm font-medium text-primary-700 hover:underline disabled:text-slate-400 disabled:no-underline">
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={complete} loading={loading} disabled={!canComplete}>Complete registration</Button>
            </div>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <div className="space-y-4 py-4 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" aria-hidden />
          <h2 className="text-xl font-semibold text-slate-900">{result.data.clinic.name} is registered</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-600">
            {result.data.awaitingApproval
              ? 'Your clinic is awaiting approval by the platform team. You will be able to log in as soon as it is activated.'
              : 'Your clinic is ready. You can log in now.'}
          </p>
          <Link to="/login" className="inline-block"><Button>Go to login</Button></Link>
        </div>
      )}
    </AuthLayout>
  );
}
