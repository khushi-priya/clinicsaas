import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, RefreshCw, Search, Stethoscope, Users } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const localToday = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const name = (row) => row?.user?.name || [row?.firstName, row?.lastName].filter(Boolean).join(' ') || 'Unknown';
const countBy = (rows, getKey) => rows.reduce((counts, row) => {
  const key = getKey(row) || 'Unassigned'; counts.set(key, (counts.get(key) || 0) + 1); return counts;
}, new Map());

export default function ClinicConsultationOverview() {
  const { can } = usePermissions();
  const [date, setDate] = useState(localToday);
  const [branchId, setBranchId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [query, setQuery] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [queue, setQueue] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [consultationTotal, setConsultationTotal] = useState(0);
  const [branches, setBranches] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [a, c, b, d, q] = await Promise.all([
        can('appointments.view') ? clinicService.appointments({ date, ...(branchId ? { branchId } : {}) }) : Promise.resolve({ data: [] }),
        clinicService.consultations({ page: 1, limit: 100, date, ...(branchId ? { branchId } : {}), ...(doctorId ? { doctorMembershipId: doctorId } : {}) }),
        can('branches.view') ? clinicService.branches() : Promise.resolve({ data: { branches: [] } }),
        can('employees.view') ? clinicService.doctors({ status: 'active' }) : Promise.resolve({ data: { items: [] } }),
        can('queue.view') ? clinicService.queue({ date, ...(branchId ? { branchId } : {}) }) : Promise.resolve({ data: [] }),
      ]);
      setAppointments(a.data || []);
      setQueue(q.data || []);
      setConsultations(c.data?.items || []);
      setConsultationTotal(c.data?.total || 0);
      setBranches(b.data?.branches || []);
      setDoctorsList(d.data?.items || d.data?.doctors || []);
    } catch (e) { setError(errorMessage(e)); setAppointments([]); setQueue([]); setConsultations([]); }
    finally { setLoading(false); }
  }, [can, date, branchId, doctorId]);
  useEffect(() => { load(); }, [load]);

  const visibleAppointments = useMemo(() => appointments.filter((row) => {
    if (doctorId && String(row.doctorMembershipId) !== doctorId) return false;
    const term = query.trim().toLowerCase();
    return !term || `${name(row.patient)} ${name(row.doctor)} ${row.branch?.name || ''}`.toLowerCase().includes(term);
  }), [appointments, doctorId, query]);
  const visibleConsultations = useMemo(() => consultations.filter((row) => {
    if (doctorId && String(row.doctorMembershipId) !== doctorId) return false;
    if (branchId && String(row.branchId) !== branchId) return false;
    const term = query.trim().toLowerCase();
    return !term || `${name(row.patient)} ${name(row.doctor)} ${row.branch?.name || ''}`.toLowerCase().includes(term);
  }), [consultations, doctorId, branchId, query]);
  const completed = appointments.filter((row) => row.status === 'completed').length;
  const cancelled = appointments.filter((row) => row.status === 'cancelled').length;
  const noShow = appointments.filter((row) => row.status === 'no_show').length;
  const inProgress = queue.filter((row) => row.status === 'in_consultation').length;
  const waiting = queue.filter((row) => ['waiting', 'called', 'waiting_for_nurse', 'triage_in_progress', 'ready_for_doctor'].includes(row.status)).length;
  const scheduled = appointments.filter((row) => ['booked', 'confirmed'].includes(row.status)).length;
  const todayConsultations = visibleConsultations;
  const doctorActivity = countBy(todayConsultations, (row) => name(row.doctor));
  const branchActivity = countBy(todayConsultations, (row) => row.branch?.name);
  const doctors = doctorsList.map((doctor) => ({ id: doctor.membershipId || doctor.id, name: doctor.name || name(doctor) }));
  const metrics = [
    ['Consultations on selected date', consultationTotal], ['Scheduled', scheduled], ['In progress', inProgress],
    ['Completed', completed], ['Cancelled', cancelled], ['No-show', noShow], ['Waiting patients', waiting],
  ];

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div><p className="text-sm font-medium text-primary-700">Clinic operations</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Consultation overview</h1><p className="mt-1 text-sm text-slate-500">Clinic-wide appointment and consultation activity within your authorized branch access.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <section className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm font-medium">Date<input className="field mt-1" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label className="text-sm font-medium">Branch<select className="field mt-1" value={branchId} onChange={(e) => setBranchId(e.target.value)}><option value="">All authorized branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label className="text-sm font-medium">Doctor<select className="field mt-1" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}><option value="">All doctors</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label><label className="text-sm font-medium">Search<input className="field mt-1" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Patient, doctor, or branch" /></label></section>
    {loading ? <div className="card"><LoadingSpinner label="Loading clinic activity..." /></div> : <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(([label, value]) => <article className="card p-4" key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p></article>)}</section>
      <section className="grid gap-5 xl:grid-cols-2"><article className="card p-5"><h2 className="flex items-center gap-2 font-semibold"><Stethoscope className="h-5 w-5 text-primary-700" />Doctor activity</h2>{doctorActivity.size ? <ul className="mt-3 divide-y divide-slate-100">{[...doctorActivity].map(([label, value]) => <li className="flex justify-between py-2 text-sm" key={label}><span>{label}</span><span className="font-semibold">{value} consultation{value === 1 ? '' : 's'}</span></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No consultations recorded for this date.</p>}</article><article className="card p-5"><h2 className="flex items-center gap-2 font-semibold"><Users className="h-5 w-5 text-primary-700" />Branch consultation activity</h2>{branchActivity.size ? <ul className="mt-3 divide-y divide-slate-100">{[...branchActivity].map(([label, value]) => <li className="flex justify-between py-2 text-sm" key={label}><span>{label}</span><span className="font-semibold">{value} consultation{value === 1 ? '' : 's'}</span></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No consultations recorded for this date.</p>}</article></section>
      <section className="card overflow-hidden"><header className="flex items-center gap-2 border-b border-slate-100 p-4"><CalendarDays className="h-5 w-5 text-primary-700"/><h2 className="font-semibold">Appointments and recent consultation activity</h2></header>{visibleAppointments.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Time','Patient','Doctor','Branch','Appointment','Consultation'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibleAppointments.map((row) => { const consultation = visibleConsultations.find((item) => String(item.appointmentId) === String(row.id)); return <tr key={row.id}><td className="px-4 py-3">{row.startTime?.slice(0, 5) || '—'}</td><td className="px-4 py-3">{name(row.patient)}</td><td className="px-4 py-3">{name(row.doctor)}</td><td className="px-4 py-3">{row.branch?.name || '—'}</td><td className="px-4 py-3 capitalize">{(row.status || 'unknown').replaceAll('_', ' ')}</td><td className="px-4 py-3 capitalize">{consultation?.status || 'Not started'}</td></tr>; })}</tbody></table></div> : <p className="p-6 text-sm text-slate-500">No appointments match these filters.</p>}
      </section>
      <p className="text-xs text-slate-500"><Search className="mr-1 inline h-3.5 w-3.5"/>Consultation conversion: {appointments.length ? `${consultationTotal} of ${appointments.length} appointments (${Math.round(consultationTotal * 100 / appointments.length)}%)` : 'No appointments to measure'}.</p>
    </>}
  </main>;
}
