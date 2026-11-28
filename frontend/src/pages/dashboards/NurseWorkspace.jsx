import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Search, UserRound } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { errorMessage } from '../../services/api';
import api from '../../services/api';

const emptyVitals = {
  systolicBloodPressure: '', diastolicBloodPressure: '', heartRate: '', respiratoryRate: '',
  temperatureCelsius: '', oxygenSaturation: '', weightKg: '', heightCm: '', painScore: '', notes: '',
};
const vitalFields = [
  ['systolicBloodPressure', 'Systolic BP', 'mmHg'], ['diastolicBloodPressure', 'Diastolic BP', 'mmHg'],
  ['heartRate', 'Heart rate', 'bpm'], ['respiratoryRate', 'Respiratory rate', '/min'],
  ['temperatureCelsius', 'Temperature', '°C'], ['oxygenSaturation', 'Oxygen saturation', '%'],
  ['weightKg', 'Weight', 'kg'], ['heightCm', 'Height', 'cm'], ['painScore', 'Pain score', '/10'],
];

export default function NurseWorkspace() {
  const [patients, setPatients] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [form, setForm] = useState(emptyVitals);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadPatients = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await api.get('/clinic/operations/patients', { params: { q: query, limit: 50 } });
      setPatients(response.data.data.items || []);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => { loadPatients(); }, [loadPatients]);

  const selectPatient = async (patient) => {
    setSelected(patient); setHistory(null); setNotice(''); setError('');
    try {
      const response = await api.get(`/clinic/patients/${patient.id}/medical-history`);
      setHistory(response.data.data);
    } catch (e) { setError(errorMessage(e)); }
  };

  const recordVitals = async (event) => {
    event.preventDefault();
    if (!selected?.branchId) { setError('This patient is not assigned to a branch. Ask an administrator to assign a branch before recording vitals.'); return; }
    const values = Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== '' && key !== 'notes').map(([key, value]) => [key, Number(value)]));
    if (!Object.keys(values).length && !form.notes.trim()) { setError('Enter at least one vital sign or a clinical note.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      await api.post(`/clinic/patients/${selected.id}/vitals`, { branchId: selected.branchId, ...values, notes: form.notes.trim() || undefined });
      setForm(emptyVitals); setNotice('Vitals recorded in the patient history.');
      await selectPatient(selected);
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div><p className="text-sm font-medium text-primary-700">Patient care</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Nursing workspace</h1><p className="mt-1 text-sm text-slate-500">Review patient history and record observations for the care team.</p></div>
      <Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={loadPatients}>Refresh patients</Button>
    </header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
      <section className="card p-5">
        <h2 className="font-semibold text-slate-900">Patients</h2>
        <label className="relative mt-4 block"><span className="sr-only">Search patients</span><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input className="field pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, patient ID, or phone"/></label>
        {loading ? <div className="p-6"><LoadingSpinner/></div> : patients.length ? <ul className="mt-3 divide-y divide-slate-100">{patients.map((patient) => <li key={patient.id}><button type="button" onClick={() => selectPatient(patient)} className={`w-full rounded-lg px-3 py-3 text-left hover:bg-slate-50 ${selected?.id === patient.id ? 'bg-primary-50' : ''}`}><span className="block font-medium text-slate-900">{patient.firstName} {patient.lastName}</span><span className="mt-1 block text-xs text-slate-500">{patient.patientNumber}{patient.phone ? ` · ${patient.phone}` : ''}</span></button></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No matching patients found.</p>}
      </section>
      <section className="space-y-5">
        {!selected ? <div className="card grid min-h-56 place-items-center p-8 text-center"><div><UserRound className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-medium text-slate-700">Select a patient to review their record</p></div></div> : <>
          <div className="card p-5"><div className="flex items-start gap-3"><Activity className="mt-0.5 h-5 w-5 text-primary-700"/><div><h2 className="font-semibold text-slate-900">{selected.firstName} {selected.lastName}</h2><p className="mt-1 text-sm text-slate-500">{selected.patientNumber} · {selected.branch?.name || 'Patient record'}</p></div></div>
            {history && <div className="mt-4 grid gap-3 sm:grid-cols-2">{[['Allergies', history.patient?.allergies], ['Current conditions', history.patient?.existingConditions], ['Current medications', history.patient?.currentMedications]].map(([label, values]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-sm text-slate-800">{Array.isArray(values) ? values.join(', ') || 'None recorded' : values || 'None recorded'}</p></div>)}</div>}
          </div>
          <form className="card p-5" onSubmit={recordVitals}><h2 className="font-semibold text-slate-900">Record vitals</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{vitalFields.map(([key, label, unit]) => <label key={key} className="text-sm font-medium text-slate-700">{label} <span className="font-normal text-slate-400">({unit})</span><input className="field mt-1" type="number" step={key === 'temperatureCelsius' || key === 'oxygenSaturation' || key === 'weightKg' || key === 'heightCm' ? '0.1' : '1'} min="0" value={form[key]} onChange={(e) => setForm((old) => ({ ...old, [key]: e.target.value }))}/></label>)}</div><label className="mt-3 block text-sm font-medium text-slate-700">Nursing note<textarea className="field mt-1 min-h-20" maxLength={1000} value={form.notes} onChange={(e) => setForm((old) => ({ ...old, notes: e.target.value }))}/></label><div className="mt-4 flex justify-end"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save vitals'}</Button></div></form>
          {history?.vitals?.length > 0 && <section className="card p-5"><h2 className="font-semibold text-slate-900">Recent observations</h2><ul className="mt-3 divide-y divide-slate-100">{history.vitals.slice(0, 8).map((vital) => <li key={vital.id} className="py-3"><p className="text-sm font-medium text-slate-800">{[vital.systolicBloodPressure && `BP ${vital.systolicBloodPressure}/${vital.diastolicBloodPressure} mmHg`, vital.heartRate && `HR ${vital.heartRate} bpm`, vital.temperatureCelsius && `${vital.temperatureCelsius}°C`, vital.oxygenSaturation && `SpO₂ ${vital.oxygenSaturation}%`].filter(Boolean).join(' · ') || 'Observation'}</p><p className="mt-1 text-xs text-slate-500">{new Date(vital.recordedAt).toLocaleString()}{vital.notes ? ` · ${vital.notes}` : ''}</p></li>)}</ul></section>}
        </>}
      </section>
    </div>
  </main>;
}
