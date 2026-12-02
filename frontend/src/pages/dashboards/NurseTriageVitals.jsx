import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, ClipboardList, RefreshCw, Search, UserRound } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { errorMessage } from '../../services/api';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

const emptyVitals = {
  systolicBloodPressure: '', diastolicBloodPressure: '', heartRate: '', respiratoryRate: '',
  temperatureCelsius: '', oxygenSaturation: '', weightKg: '', heightCm: '', bloodGlucose: '', painScore: '', notes: '',
};
const emptyTriage = { chiefComplaint: '', symptoms: '', allergyStatus: 'unknown', allergyDetails: '', currentMedications: '', medicalHistory: '', surgicalHistory: '', observations: '' };
const vitalFields = [
  ['systolicBloodPressure', 'Systolic BP', 'mmHg', 40, 300],
  ['diastolicBloodPressure', 'Diastolic BP', 'mmHg', 20, 200],
  ['heartRate', 'Heart rate', 'bpm', 20, 250],
  ['respiratoryRate', 'Respiratory rate', 'breaths/min', 4, 80],
  ['temperatureCelsius', 'Temperature', '°C', 25, 45],
  ['oxygenSaturation', 'Oxygen saturation', 'SpO₂ %', 0, 100],
  ['weightKg', 'Weight', 'kg', 0.1, 500],
  ['heightCm', 'Height', 'cm', 10, 280],
  ['bloodGlucose', 'Blood glucose', 'mg/dL', 10, 1000],
  ['painScore', 'Pain score', '/10', 0, 10],
];

const fullName = (patient) => [patient?.firstName, patient?.lastName].filter(Boolean).join(' ') || 'Patient';
const valueSummary = (vital) => [
  vital.systolicBloodPressure != null || vital.diastolicBloodPressure != null ? `BP ${vital.systolicBloodPressure ?? '—'}/${vital.diastolicBloodPressure ?? '—'} mmHg` : null,
  vital.heartRate != null ? `Pulse ${vital.heartRate} bpm` : null,
  vital.temperatureCelsius != null ? `${vital.temperatureCelsius} °C` : null,
  vital.oxygenSaturation != null ? `SpO₂ ${vital.oxygenSaturation}%` : null,
  vital.respiratoryRate != null ? `Respiratory ${vital.respiratoryRate}/min` : null,
  vital.heightCm != null ? `${vital.heightCm} cm` : null,
  vital.weightKg != null ? `${vital.weightKg} kg` : null,
  vital.bmi != null ? `BMI ${vital.bmi}` : null,
  vital.bloodGlucose != null ? `Glucose ${vital.bloodGlucose} mg/dL` : null,
  vital.painScore != null ? `Pain ${vital.painScore}/10` : null,
].filter(Boolean).join(' · ');

export default function NurseTriageVitals() {
  const { auth } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedAppointmentId = searchParams.get('appointmentId');
  const [patients, setPatients] = useState([]);
  const [queue, setQueue] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [form, setForm] = useState(emptyVitals);
  const [triage, setTriage] = useState(emptyTriage);
  const [savingTriage, setSavingTriage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyEntryId, setBusyEntryId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [patientResponse, queueResponse] = await Promise.all([
        api.get('/clinic/operations/patients', { params: { q: query.trim(), limit: 50 } }),
        api.get('/clinic/operations/queue'),
      ]);
      setPatients(patientResponse.data.data.items || []);
      setQueue(queueResponse.data.data || []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!requestedAppointmentId || !queue.length || String(selected?.appointmentId) === String(requestedAppointmentId)) return;
    const entry = queue.find((item) => String(item.appointmentId) === String(requestedAppointmentId) && ['waiting_for_nurse', 'triage_in_progress'].includes(item.status));
    if (entry) selectAppointment(entry);
    // Only re-resolve when queue data or the requested appointment changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedAppointmentId, queue.length]);

  const selectAppointment = async (entry) => {
    const appointment = entry?.appointment;
    if (!appointment) return;
    const patient = patients.find((row) => String(row.id) === String(appointment.patientId)) || appointment.patient || {};
    setSelected({
      ...patient,
      id: appointment.patientId,
      appointmentId: entry.appointmentId,
      appointment,
      branchId: entry.branchId,
      branch: entry.branch,
      queueEntryId: entry.id,
      queueStatus: entry.status,
      queueTokenNumber: entry.tokenNumber,
    });
    setHistory(null);
    setForm(emptyVitals);
    setTriage(emptyTriage);
    setError('');
    setNotice('');
    try {
      const response = await api.get(`/clinic/patients/${patient.id || appointment.patientId}/medical-history`);
      setHistory(response.data.data);
      const triageResponse = await api.get(`/clinic/appointments/${entry.appointmentId}/triage`);
      const savedTriage = triageResponse.data.data.appointment?.triageRecord;
      if (savedTriage) setTriage({ ...emptyTriage, ...savedTriage });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const updateQueue = async (entry, status) => {
    await selectAppointment(entry);
    setBusyEntryId(entry.id);
    setError('');
    setNotice('');
    try {
      await api.patch(`/clinic/operations/queue/${entry.id}/status`, { status });
      setSelected((current) => current && String(current.appointmentId) === String(entry.appointmentId) ? { ...current, queueStatus: status } : current);
      await load();
      setNotice(status === 'ready_for_doctor' ? 'Patient is now in the assigned doctor’s queue.' : 'Triage started. Record measurements for this appointment.');
    } catch (err) {
      setError(err.response?.data?.code === 'VITALS_REQUIRED_FOR_TRIAGE'
        ? 'Record at least one valid measurement for this appointment before marking the patient ready.'
        : errorMessage(err));
    } finally {
      setBusyEntryId(null);
    }
  };

  const saveTriage = async (event) => {
    event.preventDefault();
    if (!selected?.appointmentId || selected.queueStatus !== 'triage_in_progress') { setError('Start triage for this checked-in appointment before saving clinical details.'); return; }
    setSavingTriage(true); setError(''); setNotice('');
    try {
      await api.put(`/clinic/appointments/${selected.appointmentId}/triage`, triage);
      const response = await api.get(`/clinic/appointments/${selected.appointmentId}/triage`);
      setTriage({ ...emptyTriage, ...response.data.data.appointment?.triageRecord });
      setNotice('Triage information saved for this appointment.');
    } catch (err) { setError(errorMessage(err)); }
    finally { setSavingTriage(false); }
  };

  const bmi = useMemo(() => {
    const height = Number(form.heightCm);
    const weight = Number(form.weightKg);
    return height > 0 && weight > 0 ? (weight / ((height / 100) ** 2)).toFixed(2) : '';
  }, [form.heightCm, form.weightKg]);

  const saveVitals = async (event) => {
    event.preventDefault();
    if (!selected?.appointmentId || !selected?.id || !selected?.branchId) {
      setError('Select a specific checked-in appointment before recording vitals.');
      return;
    }
    const values = Object.fromEntries(Object.entries(form)
      .filter(([key, value]) => key !== 'notes' && value !== '')
      .map(([key, value]) => [key, Number(value)]));
    if (!Object.keys(values).length) {
      setError('Enter at least one measurement. Clinical notes alone do not satisfy the vitals requirement.');
      return;
    }
    const invalid = vitalFields.find(([key, label, , min, max]) => values[key] !== undefined && (!Number.isFinite(values[key]) || values[key] < min || values[key] > max));
    if (invalid) {
      setError(`${invalid[1]} must be between ${invalid[3]} and ${invalid[4]}.`);
      return;
    }
    if ((values.systolicBloodPressure === undefined) !== (values.diastolicBloodPressure === undefined)) {
      setError('Enter both systolic and diastolic blood pressure, or leave both blank.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/clinic/patients/${selected.id}/vitals`, {
        branchId: selected.branchId,
        appointmentId: selected.appointmentId,
        ...values,
        notes: form.notes.trim() || undefined,
      });
      const historyResponse = await api.get(`/clinic/patients/${selected.id}/medical-history`);
      setHistory(historyResponse.data.data);
      setForm(emptyVitals);
      await load();
      setNotice(`Vitals saved for appointment #${selected.appointmentId}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const patientEntries = (patientId) => queue.filter((entry) => String(entry.appointment?.patientId) === String(patientId));
  const activeQueue = queue.filter((entry) => ['waiting_for_nurse', 'triage_in_progress'].includes(entry.status));

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5">
      <div><p className="text-sm font-medium text-primary-700">Patient care</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Triage &amp; Vitals</h1><p className="mt-1 text-sm text-slate-500">Select an appointment, record its measurements, and hand it to the assigned doctor.</p></div>
      <Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button>
    </header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold"><ClipboardList className="h-5 w-5 text-primary-700"/>Today&apos;s patient queue</h2>
      {loading && !queue.length ? <div className="p-5"><LoadingSpinner/></div> : activeQueue.length ? <div className="mt-3 divide-y divide-slate-100">{activeQueue.map((entry) => <article className={`flex flex-wrap items-center justify-between gap-3 py-3 ${String(selected?.appointmentId) === String(entry.appointmentId) ? 'rounded-lg bg-primary-50 px-3' : ''}`} key={entry.id}>
        <button type="button" className="min-w-64 flex-1 text-left" onClick={() => selectAppointment(entry)}>
          <span className="block font-medium text-slate-900">{fullName(entry.appointment?.patient)}</span>
          <span className="mt-1 block text-xs capitalize text-slate-500">Token {entry.tokenNumber} · {entry.status.replaceAll('_', ' ')} · {entry.branch?.name || 'Branch'} · Appointment #{entry.appointmentId}</span>
          {entry.triageStartedAt && <span className="mt-1 block text-xs text-slate-500">Triage started by {entry.triageStarter?.name || 'staff'} · {new Date(entry.triageStartedAt).toLocaleString()}</span>}
        </button>
        {entry.status === 'waiting_for_nurse' && <Button size="sm" disabled={Boolean(busyEntryId)} loading={busyEntryId === entry.id} onClick={() => updateQueue(entry, 'triage_in_progress')}>Start triage</Button>}
        {entry.status === 'triage_in_progress' && <Button size="sm" disabled={Boolean(busyEntryId)} loading={busyEntryId === entry.id} onClick={() => updateQueue(entry, 'ready_for_doctor')}>Mark ready for doctor</Button>}
      </article>)}</div> : <p className="mt-3 text-sm text-slate-500">There are no active triage appointments for your branch access today.</p>}
    </section>

    <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
      <section className="card p-5">
        <h2 className="font-semibold">Patients in your branch access</h2>
        <label className="relative mt-3 block"><span className="sr-only">Search by patient name, ID, or phone</span><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input className="field pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, patient ID, or phone"/></label>
        {loading && !patients.length ? <div className="p-5"><LoadingSpinner/></div> : patients.length ? <div className="mt-3 divide-y divide-slate-100">{patients.map((patient) => {
          const entries = patientEntries(patient.id);
          return <article className="py-3" key={patient.id}>
            <div className="flex items-start gap-2"><UserRound className="mt-0.5 h-4 w-4 text-slate-400"/><div><p className="font-medium text-slate-900">{fullName(patient)}</p><p className="mt-1 text-xs text-slate-500">{patient.patientNumber} · {patient.phone || 'No phone on file'} · {patient.status || 'active'}</p></div></div>
            {entries.length ? <div className="mt-2 space-y-1">{entries.map((entry) => <button type="button" key={entry.id} onClick={() => selectAppointment(entry)} className="block w-full rounded-lg bg-slate-50 px-3 py-2 text-left text-xs text-slate-600 hover:bg-primary-50">Appointment #{entry.appointmentId} · Token {entry.tokenNumber} · {entry.status.replaceAll('_', ' ')} · {entry.appointment?.appointmentDate} {entry.appointment?.startTime?.slice(0, 5)}</button>)}</div> : <p className="mt-2 text-xs text-slate-500">No current queue appointment. Historical records remain viewable by selecting a visit from today&apos;s queue.</p>}
          </article>;
        })}</div> : <p className="mt-4 text-sm text-slate-500">No patients match your search.</p>}
      </section>

      <section className="space-y-5">
        {!selected ? <div className="card grid min-h-48 place-items-center p-8 text-center"><div><UserRound className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-medium text-slate-700">Select an appointment to review and prepare the patient</p></div></div> : <>
          <section className="card p-5"><div className="flex items-start gap-3"><Activity className="mt-0.5 h-5 w-5 text-primary-700"/><div><h2 className="font-semibold text-slate-900">{fullName(selected)} · {selected.patientNumber}</h2><p className="mt-1 text-sm text-slate-600">Branch: {selected.branch?.name || '—'}</p><p className="mt-1 text-sm text-slate-600">Appointment #{selected.appointmentId} · Token {selected.queueTokenNumber} · {selected.appointment?.appointmentDate} {selected.appointment?.startTime?.slice(0, 5)} · Dr. {selected.appointment?.doctor?.user?.name || 'Assigned doctor'}</p><p className="mt-1 text-sm capitalize text-slate-600">Appointment status: {selected.appointment?.status?.replaceAll('_', ' ') || 'Unknown'} · Queue status: {selected.queueStatus?.replaceAll('_', ' ') || 'Not queued'}</p>{selected.queueStatus === 'triage_in_progress' && selected.appointment?.status !== 'checked_in' && <p role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Workflow conflict: triage is in progress, but reception has not checked in this appointment. Please ask reception to resolve the appointment status before recording vitals.</p>}<p className="mt-1 text-xs text-slate-500">Recording staff: {auth?.user?.name || 'Current staff'} · {new Date().toLocaleString()}</p></div></div></section>

          <form className="card p-5" onSubmit={saveVitals}>
            <h2 className="font-semibold text-slate-900">Record vitals</h2><p className="mt-1 text-sm text-slate-500">Measurements are saved as appointment-specific historical readings. Each field is optional.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{vitalFields.map(([key, label, unit, min, max]) => <label key={key} className="text-sm font-medium text-slate-700">{label} <span className="font-normal text-slate-400">({unit})</span><input className="field mt-1" type="number" min={min} max={max} step={['temperatureCelsius','oxygenSaturation','weightKg','heightCm','bloodGlucose'].includes(key) ? '0.1' : '1'} value={form[key]} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))}/></label>)}<label className="text-sm font-medium text-slate-700">BMI <span className="font-normal text-slate-400">(calculated)</span><input className="field mt-1 bg-slate-50" value={bmi} readOnly placeholder="Enter height and weight"/></label></div>
            <label className="mt-3 block text-sm font-medium text-slate-700">Clinical observations<textarea className="field mt-1 min-h-20" maxLength={1000} value={form.notes} onChange={(event) => setForm((old) => ({ ...old, notes: event.target.value }))}/></label>
            <div className="mt-4 flex justify-end"><Button type="submit" loading={saving} disabled={saving || !selected.appointmentId}>Save Vitals</Button></div>
          </form>

          <form className="card space-y-4 p-5" onSubmit={saveTriage}>
            <div><h2 className="font-semibold text-slate-900">Symptoms, allergies &amp; history</h2><p className="mt-1 text-sm text-slate-500">Saved separately from the patient profile and linked to appointment #{selected.appointmentId}. Unknown allergy status is preserved as unknown.</p></div>
            <label className="block text-sm font-medium text-slate-700">Chief complaint<textarea className="field mt-1 min-h-16" maxLength={5000} value={triage.chiefComplaint || ''} onChange={(event) => setTriage((old) => ({ ...old, chiefComplaint: event.target.value }))}/></label>
            <label className="block text-sm font-medium text-slate-700">Presenting symptoms<textarea className="field mt-1 min-h-16" maxLength={10000} value={triage.symptoms || ''} onChange={(event) => setTriage((old) => ({ ...old, symptoms: event.target.value }))}/></label>
            <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">Allergy information<select className="field mt-1" value={triage.allergyStatus || 'unknown'} onChange={(event) => setTriage((old) => ({ ...old, allergyStatus: event.target.value }))}><option value="unknown">Not recorded / unknown</option><option value="no_known_allergies">No known allergies</option><option value="allergies_present">Allergies present</option></select></label><label className="text-sm font-medium text-slate-700">Allergy details, reaction and severity<textarea className="field mt-1 min-h-16" maxLength={5000} value={triage.allergyDetails || ''} onChange={(event) => setTriage((old) => ({ ...old, allergyDetails: event.target.value }))}/></label></div>
            <div className="grid gap-3 sm:grid-cols-2">{[['currentMedications','Current medications'],['medicalHistory','Relevant medical history'],['surgicalHistory','Relevant surgical history']].map(([key,label]) => <label key={key} className="text-sm font-medium text-slate-700">{label}<textarea className="field mt-1 min-h-16" maxLength={10000} value={triage[key] || ''} onChange={(event) => setTriage((old) => ({ ...old, [key]: event.target.value }))}/></label>)}</div>
            <label className="block text-sm font-medium text-slate-700">Nurse observations<textarea className="field mt-1 min-h-20" maxLength={10000} value={triage.observations || ''} onChange={(event) => setTriage((old) => ({ ...old, observations: event.target.value }))}/></label>
            <div className="flex justify-end"><Button type="submit" variant="secondary" loading={savingTriage} disabled={savingTriage || selected.queueStatus !== 'triage_in_progress'}>Save Triage Details</Button></div>
          </form>

          <section className="card p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Doctor handoff</h2><p className="mt-1 text-sm text-slate-500">The backend checks clinic preparation rules and appointment-specific measurements.</p></div>{selected.queueStatus === 'triage_in_progress' && <Button disabled={Boolean(busyEntryId)} loading={busyEntryId === selected.queueEntryId} onClick={() => updateQueue({ id: selected.queueEntryId, appointmentId: selected.appointmentId, appointment: selected.appointment, branchId: selected.branchId, branch: selected.branch, tokenNumber: selected.queueTokenNumber }, 'ready_for_doctor')}>Mark Ready for Doctor</Button>}</div></section>

          {history?.vitals?.length > 0 && <section className="card p-5"><h2 className="font-semibold">Saved measurement history</h2><ul className="mt-3 divide-y divide-slate-100">{history.vitals.slice(0, 20).map((vital) => <li key={vital.id} className="py-3"><p className="text-sm font-medium text-slate-800">{valueSummary(vital) || 'Clinical observation'}</p><p className="mt-1 text-xs text-slate-500"><span className={String(vital.appointmentId) === String(selected.appointmentId) ? 'font-semibold text-emerald-700' : ''}>{String(vital.appointmentId) === String(selected.appointmentId) ? 'Selected appointment' : 'Previous appointment'}</span> · Appointment #{vital.appointmentId || '—'} · {new Date(vital.recordedAt).toLocaleString()} · {vital.recorder?.name || 'Staff'}{vital.notes ? ` · ${vital.notes}` : ''}</p></li>)}</ul></section>}
        </>}
      </section>
    </div>
  </main>;
}
