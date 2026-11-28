import { useCallback, useEffect, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const LIMIT = 25;
const ACTIONS = [
  'branch.created', 'branch.updated', 'branch.deactivated', 'branch.reactivated', 'branch.manager.assigned',
  'employee.invited', 'employee.updated', 'employee.status.changed', 'role.created', 'role.updated', 'role.permissions.changed',
  'clinic.profile.updated', 'clinic.settings.updated', 'clinic.working_hours.updated', 'billing.settings.updated', 'billing.invoice.created', 'billing.invoice.payment_recorded', 'doctor.profile.updated',
  'consultation.draft.created', 'consultation.draft.updated', 'consultation.finalized', 'vitals.recorded',
  'medical_document.uploaded', 'medical_document.deleted',
];

export default function AuditLogs() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filters, setFilters] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setLoading(true);
    clinicService.auditLogs({ page, limit: LIMIT, ...filters }).then((res) => { setItems(res.data.items); setTotal(res.data.total); setError(''); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [page, filters]);
  useEffect(() => { load(); }, [load]);
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  return <div className="space-y-6">
    <header><div className="flex items-center gap-2"><Activity className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Audit logs</h1></div><p className="mt-1 text-sm text-slate-500">Read-only administrative events recorded for your clinic.</p></header>
    <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(event) => { event.preventDefault(); setPage(1); setFilters({ action: action || undefined, from: from || undefined, to: to || undefined }); }}>
      <label className="text-xs font-medium text-slate-600">Action<select className="field mt-1 min-w-56" value={action} onChange={(event) => setAction(event.target.value)}><option value="">All actions</option>{ACTIONS.map((value) => <option value={value} key={value}>{value.replaceAll('.', ' ')}</option>)}</select></label>
      <label className="text-xs font-medium text-slate-600">From<input className="field mt-1" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label className="text-xs font-medium text-slate-600">To<input className="field mt-1" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      <Button type="submit" variant="secondary" icon={Search}>Filter</Button>
    </form>
    <ErrorMessage>{error}</ErrorMessage>
    <div className="card overflow-x-auto">
      {loading ? <LoadingSpinner /> : error ? <p className="p-8 text-center text-sm text-red-700">Audit logs could not be loaded.</p> : items.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">No audit events match these filters.</p> : <table className="min-w-full divide-y divide-slate-100"><thead className="bg-slate-50"><tr><th className="th">Date and time</th><th className="th">Actor</th><th className="th">Action</th><th className="th">Resource</th><th className="th">Reference</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id}><td className="td whitespace-nowrap">{new Date(item.createdAt).toLocaleString()}</td><td className="td">{item.actor}</td><td className="td capitalize">{item.action.replaceAll('.', ' ')}</td><td className="td">{item.resourceType || '—'}</td><td className="td">{item.resourceId || '—'}</td></tr>)}</tbody></table>}
    </div>
    {!loading && pages > 1 && <div className="flex items-center justify-between text-sm text-slate-600"><span>Page {page} of {pages} · {total} events</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>Next</Button></div></div>}
  </div>;
}
