import { useCallback, useEffect, useState } from 'react';
import { Activity, CalendarDays, ClipboardList, RefreshCw, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

function clinicToday(timeZone = 'UTC') {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const fullName = (patient) => `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || 'Patient';
const vitalSummary = (vital) => [
  vital?.systolicBloodPressure != null || vital?.diastolicBloodPressure != null ? `BP ${vital.systolicBloodPressure ?? '—'}/${vital.diastolicBloodPressure ?? '—'}` : null,
  vital?.heartRate != null ? `Pulse ${vital.heartRate}` : null,
  vital?.temperatureCelsius != null ? `${vital.temperatureCelsius}°C` : null,
  vital?.oxygenSaturation != null ? `SpO₂ ${vital.oxygenSaturation}%` : null,
  vital?.bloodGlucose != null ? `Glucose ${vital.bloodGlucose}` : null,
  vital?.bmi != null ? `BMI ${vital.bmi}` : null,
].filter(Boolean).join(' · ');

export default function DoctorWorkspace() {
  const { auth } = useAuth();
  const { can } = usePermissions();
  const [data, setData] = useState({ appointments: [], queue: [], consultations: [], drafts: 0, finalized: 0, labOrders: [] });
  const [errors, setErrors] = useState({}); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    const date = clinicToday(auth?.activeClinic?.timeZone || 'UTC');
    const tasks = [
      ['appointments', can('appointments.view') ? clinicService.appointments({ date }) : null],
      ['queue', can('queue.view') ? clinicService.queue({ date }) : null],
      ['consultations', can('consultations.view') ? clinicService.consultations({ page: 1, limit: 100, date }) : null],
      ['drafts', can('consultations.view') ? clinicService.consultations({ page: 1, limit: 1, status: 'draft', date }) : null],
      ['finalized', can('consultations.view') ? clinicService.consultations({ page: 1, limit: 1, status: 'finalized', date }) : null],
      ['labOrders', can('lab.orders.view') ? clinicService.labOrders() : null],
    ];
    const settled = await Promise.allSettled(tasks.map(([, promise]) => promise || Promise.resolve(null)));
    const next = { appointments: [], queue: [], consultations: [], drafts: 0, finalized: 0, labOrders: [] }; const failed = {};
    settled.forEach((result, index) => {
      const [key, promise] = tasks[index]; if (!promise) return;
      if (result.status === 'rejected') { failed[key] = errorMessage(result.reason); return; }
      const value = result.value?.data;
      if (key === 'appointments' || key === 'queue' || key === 'labOrders') next[key] = Array.isArray(value) ? value : [];
      if (key === 'consultations') next.consultations = value?.items || [];
      if (key === 'drafts' || key === 'finalized') next[key] = value?.total || 0;
    });
    setData(next); setErrors(failed); setLoading(false);
  }, [auth?.activeClinic?.timeZone, can]);
  useEffect(() => { load(); }, [load]);

  const consultationByAppointment = new Map(data.consultations.map((row) => [row.appointmentId, row]));
  const queueByAppointment = new Map(data.queue.map((row) => [row.appointmentId, row]));
  const ready = data.appointments.filter((appointment) => appointment.status === 'checked_in' && queueByAppointment.get(appointment.id)?.status === 'ready_for_doctor' && !consultationByAppointment.has(appointment.id));
  const inProgress = data.queue.filter((row) => row.status === 'in_consultation').length;
  const pendingOrders = data.labOrders.filter((order) => !['completed', 'cancelled'].includes(order.status));
  const metrics = [
    ['Today’s appointments', 'appointments', data.appointments.length, CalendarDays],
    ['Waiting for consultation', 'queue', ready.length, ClipboardList],
    ['In-progress consultations', 'queue', inProgress, Stethoscope],
    ['Draft consultations', 'drafts', data.drafts, Stethoscope],
    ['Completed consultations', 'finalized', data.finalized, Activity],
    ['Pending lab results', 'labOrders', pendingOrders.length, Activity],
  ];
  const patientVisits = data.appointments.map((appointment) => ({ ...appointment, queueEntry: queueByAppointment.get(appointment.id), consultation: consultationByAppointment.get(appointment.id) }));
  const recentCompleted = data.consultations.filter((row) => row.status === 'finalized').slice(0, 6);

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-sm font-medium text-primary-700">{auth?.activeClinic?.name || 'Clinic'}</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Doctor Dashboard</h1><p className="mt-1 text-sm text-slate-500">Your appointments and clinical activity for {clinicToday(auth?.activeClinic?.timeZone || 'UTC')}.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header>
    {Object.entries(errors).map(([key, message]) => <ErrorMessage key={key}>{key}: {message}. Use Refresh to retry.</ErrorMessage>)}
    {loading && !data.appointments.length ? <LoadingSpinner /> : <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(([label, source, value, Icon]) => <article className="card p-4" key={label}><Icon className="h-5 w-5 text-primary-700"/><p className="mt-2 text-sm text-slate-500">{label}</p><p className="text-2xl font-semibold">{!can(source === 'queue' ? 'queue.view' : source === 'drafts' || source === 'finalized' ? 'consultations.view' : source === 'labOrders' ? 'lab.orders.view' : 'appointments.view') || errors[source] ? 'Unavailable' : value}</p></article>)}</section>
      <section className="card overflow-hidden"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h2 className="font-semibold">Today’s appointments</h2><p className="mt-1 text-sm text-slate-500">Appointments assigned to you in branches you can access.</p></div><Link className="text-sm font-medium text-primary-700" to="/clinic/consultations">Consultation workspace</Link></header>{errors.appointments ? <p className="p-5 text-sm text-amber-700">Appointments could not be loaded. Refresh to retry.</p> : patientVisits.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Time','Patient','Patient ID','Type','Chief complaint','Status','Vitals','Action'].map((label) => <th className="px-4 py-3" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{patientVisits.map((visit) => { const vital = visit.vitals?.[0]; return <tr key={visit.id}><td className="px-4 py-3">{visit.startTime?.slice(0,5)}</td><td className="px-4 py-3 font-medium">{fullName(visit.patient)}</td><td className="px-4 py-3">{visit.patient?.patientNumber || '—'}</td><td className="px-4 py-3 capitalize">{String(visit.appointmentType || 'new_consultation').replaceAll('_',' ')}</td><td className="px-4 py-3">{visit.reason || visit.consultation?.chiefComplaints || '—'}</td><td className="px-4 py-3 capitalize">{visit.consultation?.status || visit.queueEntry?.status?.replaceAll('_',' ') || visit.status}</td><td className="px-4 py-3"><p>{vitalSummary(vital) || 'No vitals'}</p>{vital && <p className="mt-1 text-xs text-slate-500">{new Date(vital.recordedAt).toLocaleString()} · {vital.recorder?.name || 'Staff'}</p>}</td><td className="px-4 py-3"><Link className="font-medium text-primary-700" to={`/clinic/consultations?appointmentId=${visit.id}`}>{visit.consultation ? 'Continue / view' : visit.status === 'checked_in' ? 'Start consultation' : 'View'}</Link></td></tr>; })}</tbody></table></div> : <p className="p-8 text-center text-sm text-slate-500">No appointments scheduled for today.</p>}</section>
      {patientVisits.some((visit) => visit.triageRecord) && <section className="card p-5"><h2 className="font-semibold">Nurse triage handoff</h2><div className="mt-3 divide-y divide-slate-100">{patientVisits.filter((visit) => visit.triageRecord).map((visit) => { const triage = visit.triageRecord; return <article className="py-3" key={visit.id}><p className="font-medium">{fullName(visit.patient)} · {visit.patient?.patientNumber} · Appointment #{visit.id}</p><p className="mt-1 text-sm">Chief complaint: {triage.chiefComplaint || 'Not recorded'} · Symptoms: {triage.symptoms || 'Not recorded'}</p><p className="mt-1 text-sm">Allergy status: {triage.allergyStatus === 'no_known_allergies' ? 'No known allergies' : triage.allergyStatus === 'allergies_present' ? triage.allergyDetails || 'Allergies present' : 'Unknown / not recorded'}</p><p className="mt-1 text-xs text-slate-500">Medications: {triage.currentMedications || 'Not recorded'} · Medical history: {triage.medicalHistory || 'Not recorded'} · Surgical history: {triage.surgicalHistory || 'Not recorded'} · Nurse observations: {triage.observations || 'None'} · Nurse: {triage.completedByUser?.name || triage.enteredByUser?.name || 'staff'}{triage.completedAt ? ` at ${new Date(triage.completedAt).toLocaleString()}` : ''}</p></article>; })}</div></section>}
      <section className="grid gap-5 xl:grid-cols-2"><article className="card p-5"><h2 className="font-semibold">Ready to see</h2>{errors.appointments || errors.queue ? <p className="mt-3 text-sm text-amber-700">Queue availability could not be confirmed. Refresh to retry.</p> : ready.length ? <ul className="mt-3 divide-y divide-slate-100">{ready.map((appointment) => <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={appointment.id}><div><p className="font-medium">{fullName(appointment.patient)}</p><p className="text-xs text-slate-500">{appointment.patient?.patientNumber} · {appointment.startTime?.slice(0,5)} · {appointment.branch?.name}</p></div><Link className="text-sm font-medium text-primary-700" to={`/clinic/consultations?appointmentId=${appointment.id}`}>Start consultation</Link></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No checked-in patients are ready for consultation.</p>}</article>
        <article className="card p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">Pending lab results</h2><Link className="text-sm text-primary-700" to="/doctor/lab-records">View orders &amp; results</Link></div>{errors.labOrders ? <p className="mt-3 text-sm text-amber-700">Laboratory orders unavailable. Refresh to retry.</p> : pendingOrders.length ? <ul className="mt-3 divide-y divide-slate-100">{pendingOrders.slice(0,6).map((order) => <li className="py-3" key={order.id}><p className="font-medium">{fullName(order.patient)}</p><p className="text-xs text-slate-500">{order.items?.map((item) => item.test?.name).filter(Boolean).join(', ') || 'Lab test'} · {new Date(order.createdAt).toLocaleDateString()} · {order.status.replaceAll('_',' ')}</p></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No pending laboratory work.</p>}</article></section>
      <section className="card p-5"><h2 className="font-semibold">Recent completed consultations</h2>{errors.consultations ? <p className="mt-3 text-sm text-amber-700">Consultation history unavailable. Refresh to retry.</p> : recentCompleted.length ? <ul className="mt-3 divide-y divide-slate-100">{recentCompleted.map((row) => <li className="flex justify-between gap-3 py-3" key={row.id}><span>{fullName(row.patient)} · {row.patient?.patientNumber}</span><Link className="text-primary-700" to={`/clinic/consultations?consultationId=${row.id}`}>View</Link></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No completed consultations for today.</p>}</section>
    </>}
  </main>;
}
