import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Banknote, Building2, CalendarDays, CheckCircle2, Clock3, GitBranch, HeartPulse, ShieldCheck, UserRound, Users, UsersRound, XCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const stats = [
  ['totalClinics', 'Total Clinics', Building2, 'text-slate-700', 'bg-slate-100'],
  ['pendingRequests', 'Pending Approval', Clock3, 'text-amber-700', 'bg-amber-50'],
  ['approvedClinics', 'Approved Clinics', CheckCircle2, 'text-emerald-700', 'bg-emerald-50'],
  ['rejectedClinics', 'Rejected Clinics', XCircle, 'text-red-700', 'bg-red-50'],
  ['suspendedClinics', 'Suspended Clinics', ShieldCheck, 'text-orange-700', 'bg-orange-50'],
  ['activeClinics', 'Active Clinics', Activity, 'text-teal-700', 'bg-teal-50'],
  ['totalUsers', 'Total Users', Users, 'text-indigo-700', 'bg-indigo-50'],
  ['totalClinicAdministrators', 'Clinic Administrators', UserRound, 'text-primary-700', 'bg-primary-50'],
  ['totalClinicStaff', 'Total Clinic Staff', UsersRound, 'text-cyan-700', 'bg-cyan-50'],
  ['totalPatients', 'Total Patients', HeartPulse, 'text-rose-700', 'bg-rose-50'],
  ['totalBranches', 'Total Branches', GitBranch, 'text-violet-700', 'bg-violet-50'],
  ['activeSubscriptions', 'Active Subscriptions', Banknote, 'text-emerald-700', 'bg-emerald-50'],
];

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function rangeParams(filter) {
  if (filter.period === 'custom') {
    const start = new Date(`${filter.startDate}T00:00:00`);
    const end = new Date(`${filter.endDate}T00:00:00`);
    end.setDate(end.getDate() + 1);
    return { period: 'custom', startDate: start.toISOString(), endDate: end.toISOString() };
  }
  const end = new Date();
  const start = new Date(end);
  start.setHours(0, 0, 0, 0);
  if (filter.period === '7d') start.setDate(start.getDate() - 6);
  if (filter.period === '30d') start.setDate(start.getDate() - 29);
  const until = filter.period === 'today' ? new Date(start.getTime() + 24 * 60 * 60 * 1000) : end;
  return { period: filter.period, startDate: start.toISOString(), endDate: until.toISOString() };
}

const date = (value) => value ? new Date(value).toLocaleDateString() : '—';
const dateTime = (value) => value ? new Date(value).toLocaleString() : '—';
const statusClass = (status) => status === 'approved' ? 'bg-emerald-50 text-emerald-700' : status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700';

export default function SuperAdminDashboard() {
  const { auth } = useAuth();
  const today = localDateKey(new Date());
  const monthStart = new Date(); monthStart.setDate(monthStart.getDate() - 29);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draftPeriod, setDraftPeriod] = useState('30d');
  const [draftStart, setDraftStart] = useState(localDateKey(monthStart));
  const [draftEnd, setDraftEnd] = useState(today);
  const [filter, setFilter] = useState({ period: '30d' });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    clinicService.superAdminDashboard(rangeParams(filter))
      .then((result) => { if (active) { setData(result.data); setError(''); } })
      .catch((err) => { if (active) setError(errorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter, refreshKey]);

  useEffect(() => {
    const refresh = () => setRefreshKey((value) => value + 1);
    window.addEventListener('clinic-requests:updated', refresh);
    return () => window.removeEventListener('clinic-requests:updated', refresh);
  }, []);

  const applyFilters = (event) => {
    event.preventDefault();
    if (draftPeriod === 'custom') {
      if (!draftStart || !draftEnd || draftStart > draftEnd) {
        setError('Choose a valid custom date range.');
        return;
      }
      setFilter({ period: 'custom', startDate: draftStart, endDate: draftEnd });
      return;
    }
    setFilter({ period: draftPeriod });
  };

  return (
    <div className="space-y-7">
      <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#123b50] px-6 py-7 text-white shadow-xl shadow-[#123b50]/10 sm:px-8 sm:py-9">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_88%_15%,rgba(91,193,189,.32),transparent_42%),linear-gradient(120deg,#123b50,#16485d)]" />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#9bdad5]">ClinicSuite platform</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome, {auth?.user?.name || 'Super Admin'}</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-200">A clear view of clinic registrations, approvals and platform activity.</p></div>
          <div className="grid gap-1 rounded-2xl border border-white/15 bg-white/[.08] px-4 py-3 text-sm backdrop-blur"><span className="font-semibold">{auth?.user?.email || 'Platform administrator'}</span><span className="text-xs capitalize text-slate-300">{auth?.user?.status || 'Active account'}</span></div>
        </div>
      </section>

      <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={applyFilters}>
        <label className="min-w-48 flex-1 text-xs font-semibold text-slate-600">Dashboard period
          <select className="field mt-1" value={draftPeriod} onChange={(event) => setDraftPeriod(event.target.value)}>
            <option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="custom">Custom date range</option>
          </select>
        </label>
        {draftPeriod === 'custom' && <>
          <label className="text-xs font-semibold text-slate-600">From<input className="field mt-1" type="date" value={draftStart} onChange={(event) => setDraftStart(event.target.value)} required /></label>
          <label className="text-xs font-semibold text-slate-600">To<input className="field mt-1" type="date" value={draftEnd} onChange={(event) => setDraftEnd(event.target.value)} required /></label>
        </>}
        <Button type="submit" icon={CalendarDays}>Apply dates</Button>
        {loading && data && <span className="pb-2 text-xs text-slate-500" role="status">Updating dashboard…</span>}
      </form>

      <ErrorMessage>{error}</ErrorMessage>
      {loading && !data ? <LoadingSpinner /> : data && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {stats.map(([key, label, Icon, color, bg]) => {
              const value = data.stats[key];
              return <article className="card group relative flex items-center gap-4 overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg" key={key}>
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${bg} ${color}`}><Icon className="h-5 w-5" aria-hidden /></span>
                <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">{value == null ? '—' : Number(value).toLocaleString()}</p></div>
              </article>;
            })}
          </section>

          <div className="grid items-start gap-5 xl:grid-cols-5">
            <section className="card overflow-hidden xl:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div><h2 className="font-semibold text-slate-900">Recent Clinic Requests</h2><p className="mt-1 text-sm text-slate-500">Pending applications in the selected period</p></div>
                <Link to="/super-admin/clinic-requests" className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline">View all requests <ArrowRight className="h-4 w-4" /></Link>
              </div>
              {!data.recentRequests?.length ? <p className="p-8 text-center text-sm text-slate-500">There are no pending clinic requests in this period.</p> : <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100">
                  <thead className="bg-slate-50"><tr><th className="th">Clinic</th><th className="th">Owner</th><th className="th">Email / mobile</th><th className="th">Speciality</th><th className="th">Registered</th><th className="th">Status</th><th className="th">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{data.recentRequests.map((clinic) => <tr key={clinic.requestId}>
                    <td className="td font-medium text-slate-900">{clinic.name}</td><td className="td">{clinic.owner?.name || '—'}</td><td className="td">{clinic.email || '—'}<div className="text-xs text-slate-500">{clinic.owner?.mobile || clinic.mobile || '—'}</div></td><td className="td">{clinic.speciality || '—'}</td><td className="td">{date(clinic.createdAt)}</td><td className="td"><span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusClass(clinic.approvalRequest?.status)}`}>{clinic.approvalRequest?.status}</span></td><td className="td"><Link className="whitespace-nowrap text-sm font-medium text-primary-700 hover:underline" to={`/super-admin/clinic-requests?request=${clinic.requestId}`}>Review request</Link></td>
                  </tr>)}</tbody>
                </table>
              </div>}
              <div className="border-t border-slate-100 px-5 py-4"><Link to="/super-admin/clinic-requests"><Button size="sm" variant="secondary">Open clinic requests</Button></Link></div>
            </section>

            <section className="card overflow-hidden xl:col-span-2">
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf5f7] text-[#087e8b]"><Activity className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Recent Platform Activity</h2><p className="mt-1 text-xs text-slate-500">Recorded administrative and clinic events</p></div></div>
              {!data.activity?.length ? <p className="p-6 text-sm text-slate-500">No platform activity was recorded in this period.</p> : <ul className="divide-y divide-slate-100">{data.activity.map((item) => <li key={item.id} className="flex gap-3 px-5 py-4"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#39a9a3]" /><div className="min-w-0"><p className="text-sm font-medium text-slate-800">{item.label}</p><p className="mt-1 truncate text-xs text-slate-500">{[item.clinicName, item.actorName && `by ${item.actorName}`].filter(Boolean).join(' · ') || 'Platform event'}</p><time className="mt-1 block text-[11px] text-slate-400" dateTime={item.createdAt}>{dateTime(item.createdAt)}</time></div></li>)}</ul>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
