import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Search, UserRound, ClipboardList } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { errorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';

const emptyVitals = {
  systolicBloodPressure: '', diastolicBloodPressure: '', heartRate: '', respiratoryRate: '',
  temperatureCelsius: '', oxygenSaturation: '', weightKg: '', heightCm: '', bloodGlucose: '', painScore: '', notes: '',
};
const vitalFields = [
  ['systolicBloodPressure', 'Systolic BP', 'mmHg'], ['diastolicBloodPressure', 'Diastolic BP', 'mmHg'],
  ['heartRate', 'Heart rate', 'bpm'], ['respiratoryRate', 'Respiratory rate', '/min'],
  ['temperatureCelsius', 'Temperature', 'Â°C'], ['oxygenSaturation', 'Oxygen saturation', '%'],
  ['weightKg', 'Weight', 'kg'], ['heightCm', 'Height', 'cm'], ['bloodGlucose', 'Blood glucose', 'mg/dL'], ['painScore', 'Pain score', '/10'],
];

export default function NurseWorkspace() {
  const { auth } = useAuth();
  const [patients, setPatients] = useState([]);
  const [queue, setQueue] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [form, setForm] = useState(emptyVitals);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingQueueId, setUpdatingQueueId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadPatients = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [response, queueResponse] = await Promise.all([
        api.get('/clinic/operations/patients', { params: { q: query, limit: 50 } }),
        api.get('/clinic/operations/queue'),
      ]);
      setPatients(response.data.data.items || []);
      setQueue(queueResponse.data.data || []);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => { loadPatients(); }, [loadPatients]);

  const selectPatient = async (patient) => {
    setSelected(patient); setHistory(null); setNotice(''); setError(''); setForm(emptyVitals);
    try {
      const response = await api.get(`/clinic/patients/${patient.id}/medical-history`);
      setHistory(response.data.data);
    } catch (e) { setError(errorMessage(e)); }
  };

  const recordVitals = async (event) => {
    event.preventDefault();
    if (!selected?.branchId || !selected?.appointmentId) { setError('Select this patient from the checked-in appointment queue before recording vitals.'); return; }
    const values = Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== '' && key !== 'notes').map(([key, value]) => [key, Number(value)]));
    if (!Object.keys(values).length) { setError('Enter at least one valid measurement. A note alone cannot complete triage.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      await api.post(`/clinic/patients/${selected.id}/vitals`, { branchId: selected.branchId, appointmentId: selected.appointmentId, ...values, notes: form.notes.trim() || undefined });
      const historyResponse = await api.get(`/clinic/patients/${selected.id}/medical-history`);
      setHistory(historyResponse.data.data);
      setForm(emptyVitals);
      await loadPatients();
      setNotice(`Vitals saved for appointment #${selected.appointmentId}.`);
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const updateQueue = async (entry, status) => {
    setUpdatingQueueId(entry.id); setError(''); setNotice('');
    try {
      const patient = patients.find((item) => String(item.id) === String(entry.appointment?.patientId)) || { ...entry.appointment?.patient, id: entry.appointment?.patientId };
      await selectPatient({ ...patient, appointmentId: entry.appointmentId, appointment: entry.appointment, branchId: entry.branchId, branch: entry.branch, queueStatus: entry.status, queueTokenNumber: entry.tokenNumber });
      await api.patch(`/clinic/operations/queue/${entry.id}/status`, { status });
      setSelected((current) => current && String(current.appointmentId) === String(entry.appointmentId) ? { ...current, queueStatus: status } : current);
      setNotice(status === 'ready_for_doctor' ? 'Triage complete. The patient is ready for the doctor.' : 'Triage started. Record vitals before marking the patient ready.');
      await loadPatients();
    } catch (e) {
      setError(e.response?.data?.code === 'VITALS_REQUIRED_FOR_TRIAGE'
        ? 'This appointment has no recorded measurement yet. Select it in the queue, save at least one vital sign, then mark it ready.'
        : errorMessage(e));
    }
    finally { setUpdatingQueueId(null); }
  };

  const bmi = Number(form.weightKg) > 0 && Number(form.heightCm) > 0
    ? (Number(form.weightKg) / ((Number(form.heightCm) / 100) ** 2)).toFixed(2)
    : '';
  const measurements = (vital) => [
    vital.systolicBloodPressure != null || vital.diastolicBloodPressure != null ? `BP ${vital.systolicBloodPressure ?? 'â€”'}/${vital.diastolicBloodPressure ?? 'â€”'} mmHg` : null,
    vital.heartRate != null ? `Pulse ${vital.heartRate} bpm` : null,
    vital.temperatureCelsius != null ? `${vital.temperatureCelsius}Â°C` : null,
    vital.oxygenSaturation != null ? `SpOâ‚‚ ${vital.oxygenSaturation}%` : null,
    vital.respiratoryRate != null ? `Resp ${vital.respiratoryRate}/min` : null,
    vital.weightKg != null ? `${vital.weightKg} kg` : null,
    vital.heightCm != null ? `${vital.heightCm} cm` : null,
    vital.bmi != null ? `BMI ${vital.bmi}` : null,
    vital.bloodGlucose != null ? `Glucose ${vital.bloodGlucose} mg/dL` : null,
    vital.painScore != null ? `Pain ${vital.painScore}/10` : null,
  ].filter(Boolean).join(' Â· ');

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div><p className="text-sm font-medium text-primary-700">Patient care</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Nursing workspace</h1><p className="mt-1 text-sm text-slate-500">Review patient history and record observations for the care team.</p></div>
      <Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={loadPatients}>Refresh care list</Button>
    </header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><article className="card p-4"><p className="text-sm text-slate-500">Awaiting triage</p><p className="mt-1 text-2xl font-semibold">{queue.filter((entry) => entry.status === 'waiting_for_nurse').length}</p></article><article className="card p-4"><p className="text-sm text-slate-500">Triage in progress</p><p className="mt-1 text-2xl font-semibold">{queue.filter((entry) => entry.status === 'triage_in_progress').length}</p></article><article className="card p-4"><p className="text-sm text-slate-500">Ready for doctor</p><p className="mt-1 text-2xl font-semibold">{queue.filter((entry) => entry.status === 'ready_for_doctor').length}</p></article><article className="card p-4"><p className="text-sm text-slate-500">Currently in consultation</p><p className="mt-1 text-2xl font-semibold">{queue.filter((entry) => entry.status === 'in_consultation').length}</p></article></section>
    <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
      <div className="space-y-5">
      <section className="card p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><ClipboardList className="h-5 w-5 text-primary-700"/>Today&apos;s patient queue</h2>
        {queue.length ? <ul className="mt-3 divide-y divide-slate-100">{queue.map((entry) => <li className="py-2" key={entry.id}><button type="button" onClick={() => { const patient = patients.find((item) => String(item.id) === String(entry.appointment?.patientId)) || { ...entry.appointment?.patient, id: entry.appointment?.patientId }; selectPatient({ ...patient, appointmentId: entry.appointmentId, appointment: entry.appointment, branchId: entry.branchId, branch: entry.branch, queueStatus: entry.status, queueTokenNumber: entry.tokenNumber }); }} className={`w-full rounded-lg px-2 py-2 text-left hover:bg-slate-50 ${String(selected?.appointmentId) === String(entry.appointmentId) ? 'bg-primary-50' : ''}`}><span className="block font-medium">{entry.appointment?.patient?.firstName} {entry.appointment?.patient?.lastName}</span><span className="mt-1 block text-xs capitalize text-slate-500">Token {entry.tokenNumber} | {(entry.status || '').replaceAll('_', ' ')} | {entry.branch?.name}</span>{entry.appointment?.vitals?.length > 0 && <span className="mt-1 block text-xs text-slate-600">{measurements(entry.appointment.vitals[0])}</span>}</button>{entry.status === 'waiting_for_nurse' && <Button size="sm" className="ml-2" loading={updatingQueueId === entry.id} disabled={Boolean(updatingQueueId)} onClick={() => updateQueue(entry, 'triage_in_progress')}>Start triage</Button>}{entry.status === 'triage_in_progress' && <Button size="sm" className="ml-2" loading={updatingQueueId === entry.id} disabled={Boolean(updatingQueueId)} onClick={() => updateQueue(entry, 'ready_for_doctor')}>Mark ready for doctor</Button>}</li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No patients are currently checked in for your branch access.</p>}
      </section>
      <section className="card p-5">
        <h2 className="font-semibold text-slate-900">Patients in your branch access</h2>
        <label className="relative mt-4 block"><span className="sr-only">Search patients</span><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input className="field pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, patient ID, or phone"/></label>
        {loading ? <div className="p-6"><LoadingSpinner/></div> : patients.length ? <ul className="mt-3 divide-y divide-slate-100">{patients.map((patient) => { const queueEntry = queue.find((entry) => entry.appointment?.patientId === patient.id && ['waiting_for_nurse','triage_in_progress'].includes(entry.status)); return <li key={patient.id}><button type="button" onClick={() => queueEntry ? selectPatient({ ...patient, appointmentId: queueEntry.appointmentId, appointment: queueEntry.appointment, branchId: queueEntry.branchId, branch: queueEntry.branch, queueStatus: queueEntry.status }) : setError('Vitals can only be recorded for a checked-in appointment. Select the patient from todayâ€™s queue.')} className={`w-full rounded-lg px-3 py-3 text-left hover:bg-slate-50 ${selected?.id === patient.id ? 'bg-primary-50' : ''}`}><span className="block font-medium text-slate-900">{patient.firstName} {patient.lastName}</span><span className="mt-1 block text-xs text-slate-500">{patient.patientNumber}{patient.phone ? ` Â· ${patient.phone}` : ''}{queueEntry ? ' Â· Checked in' : ''}</span></button></li>; })}</ul> : <p className="mt-4 text-sm text-slate-500">No matching patients found.</p>}
      </section></div>
      <section className="space-y-5">
        {!selected ? <div className="card grid min-h-56 place-items-center p-8 text-center"><div><UserRound className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-medium text-slate-700">Select a patient to review their record</p></div></div> : <>
          <div className="card p-5"><div className="flex items-start gap-3"><Activity className="mt-0.5 h-5 w-5 text-primary-700"/><div><h2 className="font-semibold text-slate-900">{selected.firstName} {selected.lastName}</h2><p className="mt-1 text-sm text-slate-500">Patient ID {selected.patientNumber} Â· {selected.branch?.name || 'Branch'}</p>{selected.appointmentId ? <p className="mt-1 text-sm text-slate-600">Appointment #{selected.appointmentId} · Token {selected.queueTokenNumber || "—"} Â· {selected.appointment?.appointmentDate || ''} {selected.appointment?.startTime?.slice(0,5) || ''} Â· Dr. {selected.appointment?.doctor?.user?.name || 'Assigned doctor'} Â· Status {(selected.queueStatus || selected.appointment?.status || '').replaceAll('_',' ')}</p> : <p className="mt-1 text-sm text-amber-700">Select a checked-in appointment to record triage vitals.</p>}</div></div>
            {history && <div className="mt-4 grid gap-3 sm:grid-cols-2">{[['Allergies', history.patient?.allergies], ['Current conditions', history.patient?.existingConditions], ['Current medications', history.patient?.currentMedications]].map(([label, values]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-sm text-slate-800">{Array.isArray(values) ? values.join(', ') || 'None recorded' : values || 'None recorded'}</p></div>)}</div>}
          </div>
          <form className="card p-5" onSubmit={recordVitals}><h2 className="font-semibold text-slate-900">Record vitals</h2><p className="mt-1 text-sm text-slate-500">Enter one or more measurements for this checked-in appointment. Every reading is saved as a separate history record.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{vitalFields.map(([key, label, unit]) => <label key={key} className="text-sm font-medium text-slate-700">{label} <span className="font-normal text-slate-400">({unit})</span><input className="field mt-1" type="number" step={['temperatureCelsius','oxygenSaturation','weightKg','heightCm','bloodGlucose'].includes(key) ? '0.1' : '1'} min={key === 'painScore' ? 0 : 0.1} max={key === 'painScore' ? 10 : undefined} value={form[key]} onChange={(e) => setForm((old) => ({ ...old, [key]: e.target.value }))}/></label>)}<label className="text-sm font-medium text-slate-700">BMI <span className="font-normal text-slate-400">(calculated)</span><input className="field mt-1 bg-slate-50" value={bmi} readOnly placeholder="Enter height and weight"/></label></div><label className="mt-3 block text-sm font-medium text-slate-700">Clinical notes<textarea className="field mt-1 min-h-20" maxLength={1000} value={form.notes} onChange={(e) => setForm((old) => ({ ...old, notes: e.target.value }))}/></label><div className="mt-4 flex justify-end"><Button type="submit" disabled={saving || !selected.appointmentId}>{saving ? 'Savingâ€¦' : 'Save vitals'}</Button></div></form>
          {history?.vitals?.length > 0 && <section className="card p-5"><h2 className="font-semibold text-slate-900">Recorded vitals history</h2><ul className="mt-3 divide-y divide-slate-100">{history.vitals.slice(0, 8).map((vital) => <li key={vital.id} className="py-3"><p className="text-sm font-medium text-slate-800">{measurements(vital) || 'Observation'}</p><p className="mt-1 text-xs text-slate-500"><span className={String(vital.appointmentId) === String(selected.appointmentId) ? 'font-semibold text-emerald-700' : ''}>{String(vital.appointmentId) === String(selected.appointmentId) ? 'Current appointment' : 'Previous appointment'}</span> · Appointment #{vital.appointmentId || '—'} · {new Date(vital.recordedAt).toLocaleString()} · {vital.recorder?.name || 'Staff'}{vital.notes ? ` · ${vital.notes}` : ''}</p></li>)}</ul></section>}
        </>}
      </section>
    </div>
  </main>;
}
