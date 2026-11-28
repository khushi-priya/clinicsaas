import { useEffect, useState } from 'react';
import { Globe2, Save, Settings2 } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

const empty = { timeZone: '', currency: '', dateFormat: 'DD/MM/YYYY', language: '' };

export default function ClinicSettings() {
  const { can } = usePermissions();
  const editable = can('clinic.settings.update');
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  useEffect(() => {
    clinicService.settings().then((res) => setForm({ ...empty, ...res.data.settings.general }))
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, []);
  const set = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
    try { const res = await clinicService.updateSettings(form); setForm({ ...empty, ...res.data.settings.general }); setNotice('General settings saved.'); }
    catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  if (loading) return <LoadingSpinner />;
  return <div className="mx-auto max-w-3xl space-y-6">
    <header><div className="flex items-center gap-2"><Settings2 className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Clinic settings</h1></div><p className="mt-1 text-sm text-slate-500">General display preferences used by clinic administration.</p></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    <form onSubmit={submit} className="card space-y-5 p-5">
      <div className="flex items-center gap-2"><Globe2 className="h-5 w-5 text-primary-700" /><h2 className="font-semibold text-slate-900">Locale and formats</h2></div>
      <label className="block text-sm font-medium text-slate-700">Time zone<input className="field mt-1" value={form.timeZone || ''} onChange={set('timeZone')} placeholder="e.g. Asia/Kolkata" disabled={!editable}/><span className="mt-1 block text-xs text-slate-500">Use an IANA time zone identifier.</span>{errors.timeZone && <span className="mt-1 block text-xs text-red-600">{errors.timeZone}</span>}</label>
      <label className="block text-sm font-medium text-slate-700">Currency code<input className="field mt-1 max-w-xs uppercase" value={form.currency || ''} onChange={(e) => setForm((old) => ({ ...old, currency: e.target.value.toUpperCase() }))} maxLength={3} placeholder="INR" disabled={!editable}/>{errors.currency && <span className="mt-1 block text-xs text-red-600">{errors.currency}</span>}</label>
      <label className="block text-sm font-medium text-slate-700">Date format<select className="field mt-1 max-w-xs" value={form.dateFormat || 'DD/MM/YYYY'} onChange={set('dateFormat')} disabled={!editable}><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></label>
      <label className="block text-sm font-medium text-slate-700">Language tag<input className="field mt-1 max-w-xs" value={form.language || ''} onChange={set('language')} placeholder="en-IN" disabled={!editable}/><span className="mt-1 block text-xs text-slate-500">Optional BCP-47 language tag.</span>{errors.language && <span className="mt-1 block text-xs text-red-600">{errors.language}</span>}</label>
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Appointment, patient ID, prescription and invoice preferences are not shown because those operational modules are not implemented yet.</div>
      {editable && <div className="flex justify-end"><Button type="submit" loading={saving} icon={Save}>Save settings</Button></div>}
    </form>
  </div>;
}
