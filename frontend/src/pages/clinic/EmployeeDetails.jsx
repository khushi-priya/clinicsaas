import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { MapPin, Pause, Pencil, Play } from 'lucide-react';
import EmployeeStatusBadge from '../../components/employees/EmployeeStatusBadge';
import InvitationStatus from '../../components/employees/InvitationStatus';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PermissionGuard from '../../components/common/PermissionGuard';
import { employeeService } from '../../services/employeeService';
import { errorMessage } from '../../services/api';

export default function EmployeeDetails() {
  const { id } = useParams();
  const location = useLocation();
  const [emp, setEmp] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => employeeService.get(id).then((r) => setEmp(r.data.employee)).catch((e) => setError(errorMessage(e))), [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, ok) => {
    setBusy(true); setError(''); setNotice('');
    try { const res = await fn(); setEmp(res.data.employee); setNotice(ok); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  if (!emp && !error) return <LoadingSpinner />;
  if (!emp) return <ErrorMessage>{error}</ErrorMessage>;

  return (
    <div className="space-y-6">
      <Link to="/clinic/employees" className="text-sm text-primary-700 hover:underline">← All employees</Link>
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3"><h1 className="text-2xl font-semibold text-slate-900">{emp.name}</h1><EmployeeStatusBadge status={emp.status} /></div>
            <p className="mt-1 text-sm text-slate-500">{emp.email}{emp.email && emp.mobile ? ' · ' : ''}{emp.mobile}</p>
          </div>
          <PermissionGuard permission="employees.update">
            <div className="flex flex-wrap gap-2">
              {emp.status !== 'removed' && <Link to={`/clinic/employees/${emp.id}/edit`}><Button variant="secondary" icon={Pencil}>Edit</Button></Link>}
              {emp.status === 'active' && <Button variant="secondary" icon={Pause} disabled={busy} onClick={() => window.confirm(`Suspend ${emp.name}? They lose access immediately.`) && act(() => employeeService.setStatus(emp.id, 'suspended'), 'Employee suspended')}>Suspend</Button>}
              {emp.status === 'suspended' && <Button icon={Play} disabled={busy} onClick={() => act(() => employeeService.setStatus(emp.id, 'active'), 'Employee reactivated')}>Reactivate</Button>}
            </div>
          </PermissionGuard>
        </div>
        <dl className="mt-6 grid gap-5 sm:grid-cols-3">
          <div><dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt><dd className="mt-1 text-sm font-medium text-slate-900">{emp.role.name}</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-slate-500">Employment</dt><dd className="mt-1 text-sm font-medium capitalize text-slate-900">{emp.employmentType ? emp.employmentType.replace('_', ' ') : '—'}</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-slate-500">Joined</dt><dd className="mt-1 text-sm font-medium text-slate-900">{emp.joinedAt ? new Date(emp.joinedAt).toLocaleDateString() : 'Not yet'}</dd></div>
        </dl>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Branch access</h2>
          {emp.branches.length ? <ul className="flex flex-wrap gap-2">{emp.branches.map((b) => <li key={b.id} className="inline-flex items-center gap-1 rounded-full bg-mist px-3 py-1 text-xs font-medium text-slate-700"><MapPin className="h-3 w-3" />{b.name}</li>)}</ul> : <p className="text-sm text-slate-500">No branches assigned.</p>}
        </section>
        <section className="card p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Invitation</h2>
          <InvitationStatus employee={emp} busy={busy}
            onResend={() => act(async () => { const r = await employeeService.resendInvitation(emp.id); return r; }, 'Invitation re-sent')}
            onRevoke={() => window.confirm('Revoke this invitation?') && act(() => employeeService.revokeInvitation(emp.id), 'Invitation revoked')} />
        </section>
      </div>
    </div>
  );
}
