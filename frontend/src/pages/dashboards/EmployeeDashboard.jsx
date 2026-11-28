import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, ArrowRight, Building2, RefreshCw, Stethoscope, Users, ShieldCheck, Settings2, Tags, Receipt, ClipboardList } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const navigation = [
  { permission: 'employees.view', label: 'Employees', to: '/clinic/employees', icon: Users },
  { permission: 'branches.view', label: 'Branches', to: '/clinic/branches', icon: Building2 },
  { permission: 'employees.view', label: 'Doctors', to: '/clinic/doctors', icon: Stethoscope },
  { permission: 'roles.view', label: 'Roles & permissions', to: '/clinic/roles', icon: ShieldCheck },
  { permission: 'clinic.settings.view', label: 'Clinic profile', to: '/clinic/profile', icon: Settings2 },
  { permission: 'services.view', label: 'Services & packages', to: '/clinic/services', icon: Tags },
  { permission: 'billing.view', label: 'Billing configuration', to: '/clinic/billing-settings', icon: Receipt },
  { permission: 'audit.view', label: 'Audit activity', to: '/clinic/audit-logs', icon: ClipboardList },
];

function Metric({ label, item, icon: Icon }) {
  if (!item?.available) return null;
  return <article className="card p-5"><div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold text-slate-900">{Number(item.value).toLocaleString()}</p></div><Icon className="h-5 w-5 text-primary-700" aria-hidden /></div></article>;
}

export default function EmployeeDashboard({ title = 'Team dashboard' }) {
  const { auth } = useAuth(); const { can } = usePermissions(); const [params, setParams] = useSearchParams();
  const branchId = params.get('branchId') || '';
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const load = useCallback(() => {
    setLoading(true);
    clinicService.dashboardOverview(branchId ? { branchId } : {}).then((r) => { setData(r.data); setError(''); }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [branchId]);
  useEffect(() => { load(); }, [load]);
  const links = navigation.filter((item) => can(item.permission));
  const name = auth?.user?.name?.trim().split(/\s+/)[0] || 'there';
  if (loading && !data) return <LoadingSpinner />;
  return <div className="space-y-6">
    <header className="card flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6"><div><p className="text-sm font-medium text-primary-700">{data?.clinic?.name || auth?.activeClinic?.name}</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">{title}</h1><p className="mt-1 text-sm text-slate-500">Welcome back, {name}.</p></div><div className="flex items-end gap-3">{data?.branchScope?.branches?.length > 0 && <label className="text-xs font-medium text-slate-600">Branch<select className="field mt-1 min-w-40" aria-label="Filter dashboard by branch" value={branchId} onChange={(e) => setParams(e.target.value ? { branchId: e.target.value } : {})}>{data.branchScope.allBranches && <option value="">All branches</option>}{data.branchScope.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>}<Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></div></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Available clinic metrics">
      {can('employees.view') && <Metric label="Active employees" item={data?.metrics?.activeEmployees} icon={Users} />}
      {can('employees.view') && <Metric label="Active doctors" item={data?.metrics?.activeDoctors} icon={Stethoscope} />}
      {!data?.metrics?.activeEmployees?.available && !links.length && <p className="card p-5 text-sm text-slate-600">There are no dashboard metrics available for your current permissions.</p>}
    </section>
    {links.length > 0 && <section className="card p-5 sm:p-6"><h2 className="font-semibold text-slate-900">Quick access</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{links.map(({ label, to, icon: Icon }) => <Link key={to} to={to} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 hover:border-primary-200 hover:bg-primary-50"><Icon className="h-5 w-5 text-primary-700" /><span className="flex-1 text-sm font-medium">{label}</span><ArrowRight className="h-4 w-4 text-slate-400" /></Link>)}</div></section>}
    {can('appointments.view') && <section className="card p-5"><h2 className="font-semibold text-slate-900">Appointments</h2><p className="mt-2 text-sm text-slate-600">Appointment records and live scheduling are not available yet.</p></section>}
    {data?.recentActivity?.available && <section className="card p-5 sm:p-6"><div className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary-700" /><h2 className="font-semibold text-slate-900">Recent activity</h2></div>{data.recentActivity.items.length ? <ul className="mt-4 divide-y divide-slate-100">{data.recentActivity.items.map((item) => <li key={item.id} className="flex justify-between gap-3 py-3"><div><p className="text-sm font-medium capitalize text-slate-800">{item.description}</p><p className="mt-1 text-xs text-slate-500">{item.actor}{item.branch ? ` · ${item.branch}` : ''}</p></div><time className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</time></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No activity recorded for this scope yet.</p>}</section>}
  </div>;
}
