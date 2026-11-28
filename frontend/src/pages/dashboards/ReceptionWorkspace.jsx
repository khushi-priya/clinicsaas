import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CalendarDays, Clock3, RefreshCw, UserPlus, Users } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import api, { errorMessage } from '../../services/api';

const dateInZone = (zone) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  return `${parts.find((x) => x.type === 'year')?.value}-${parts.find((x) => x.type === 'month')?.value}-${parts.find((x) => x.type === 'day')?.value}`;
};
const time = (value) => value ? new Date(`2000-01-01T${value}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—';

export default function ReceptionWorkspace() {
  const { auth } = useAuth();
  const { can } = usePermissions();
  const today = dateInZone(auth?.activeClinic?.timeZone);
  const [appointments, setAppointments] = useState([]);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [appointmentResult, queueResult] = await Promise.all([
        can('appointments.view') ? clinicService.appointments({ date: today }) : Promise.resolve({ data: [] }),
        can('queue.view') ? clinicService.queue({ date: today }) : Promise.resolve({ data: [] }),
      ]);
      setAppointments(appointmentResult.data || []);
      setQueue(queueResult.data || []);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [can, today]);
  useEffect(() => { load(); }, [load]);

  const checkIn = async (appointment) => {
    setBusyId(appointment.id); setError('');
    try { await api.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' }); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusyId(null); }
  };

  const counts = useMemo(() => ({
    today: appointments.length,
    awaiting: appointments.filter((row) => ['pending', 'confirmed'].includes(row.status)).length,
    checkedIn: appointments.filter((row) => row.status === 'checked_in').length,
    queue: queue.filter((row) => ['waiting', 'called', 'in_consultation'].includes(row.status)).length,
  }), [appointments, queue]);

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div><p className="text-sm font-medium text-primary-700">Front desk · {today}</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Reception workspace</h1><p className="mt-1 text-sm text-slate-500">Today’s schedule, check-ins, and waiting room at a glance.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Today's reception metrics">
      {[[CalendarDays, 'Appointments today', counts.today], [Clock3, 'Awaiting arrival', counts.awaiting], [Users, 'Checked in', counts.checkedIn], [Activity, 'Active queue', counts.queue]].map(([Icon, label, value]) => <article className="card flex items-center gap-3 p-4" key={label}><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-50 text-primary-700"><Icon className="h-5 w-5"/></span><div><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-semibold text-slate-900">{loading ? '—' : value}</p></div></article>)}
    </section>
    <section className="grid gap-3 sm:grid-cols-3" aria-label="Reception quick actions">
      {can('patients.create') && <Link className="card flex items-center gap-3 p-4 hover:border-primary-200 hover:bg-primary-50" to="/clinic/patients"><UserPlus className="h-5 w-5 text-primary-700"/><span className="text-sm font-semibold text-slate-800">Register or find a patient</span></Link>}
      {can('appointments.create') && <Link className="card flex items-center gap-3 p-4 hover:border-primary-200 hover:bg-primary-50" to="/clinic/appointments"><CalendarDays className="h-5 w-5 text-primary-700"/><span className="text-sm font-semibold text-slate-800">Book an appointment</span></Link>}
      {can('queue.view') && <Link className="card flex items-center gap-3 p-4 hover:border-primary-200 hover:bg-primary-50" to="/clinic/queue"><Activity className="h-5 w-5 text-primary-700"/><span className="text-sm font-semibold text-slate-800">Open waiting queue</span></Link>}
    </section>
    <section className="card overflow-hidden"><div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5"><div><h2 className="font-semibold text-slate-900">Today’s appointments</h2><p className="mt-1 text-sm text-slate-500">Sorted by scheduled start time.</p></div>{loading && <LoadingSpinner/>}</div>
      {!loading && appointments.length === 0 ? <p className="p-6 text-sm text-slate-500">No appointments are scheduled for today.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Patient</th><th className="px-4 py-3">Doctor and branch</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-100">{appointments.map((row) => <tr key={row.id}><td className="whitespace-nowrap px-4 py-3">{time(row.startTime)}</td><td className="px-4 py-3"><span className="font-medium">{row.patient?.firstName} {row.patient?.lastName}</span><span className="block text-xs text-slate-500">{row.patient?.patientNumber}</span></td><td className="px-4 py-3">{row.doctor?.user?.name || 'Doctor'}<span className="block text-xs text-slate-500">{row.branch?.name || 'Branch'}</span></td><td className="px-4 py-3 capitalize">{row.status.replaceAll('_', ' ')}</td><td className="px-4 py-3 text-right">{row.status === 'confirmed' && can('appointments.update') ? <Button size="sm" disabled={busyId === row.id} onClick={() => checkIn(row)}>{busyId === row.id ? 'Checking in…' : 'Check in'}</Button> : row.status === 'checked_in' ? <Link className="text-sm font-medium text-primary-700 hover:underline" to="/clinic/queue">View queue</Link> : <span className="text-xs text-slate-400">—</span>}</td></tr>)}</tbody></table></div>}
    </section>
  </main>;
}
