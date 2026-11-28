import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Users } from 'lucide-react';
import EmployeeTable from '../../components/employees/EmployeeTable';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PermissionGuard from '../../components/common/PermissionGuard';
import { employeeService } from '../../services/employeeService';
import { errorMessage } from '../../services/api';

const LIMIT = 15;

export default function EmployeeList() {
  const [data, setData] = useState({ items: [], total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setLoading(true);
    employeeService.list({ page, limit: LIMIT, ...(query && { search: query }), ...(status && { status }) })
      .then((r) => { if (live) { setData(r.data); setError(''); } })
      .catch((e) => live && setError(errorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [page, query, status]);

  const pages = Math.max(1, Math.ceil(data.total / LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-slate-900">Employees</h1><p className="mt-1 text-sm text-slate-500">{data.total} team member{data.total === 1 ? '' : 's'}</p></div>
        <PermissionGuard permission="employees.create"><Link to="/clinic/employees/create"><Button icon={Plus}>Add employee</Button></Link></PermissionGuard>
      </div>
      <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }} role="search">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input className="field pl-10" placeholder="Search name, email or mobile" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search employees" />
        </div>
        <select className="field w-auto" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="Filter by status">
          <option value="">All statuses</option><option value="active">Active</option><option value="pending">Invited</option><option value="suspended">Suspended</option><option value="removed">Removed</option>
        </select>
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="card overflow-hidden">
        {loading ? <LoadingSpinner /> : data.items.length === 0 ? (
          <div className="grid place-items-center gap-2 p-12 text-center"><Users className="h-8 w-8 text-slate-300" aria-hidden /><p className="font-medium text-slate-700">No employees found</p><p className="text-sm text-slate-500">Try a different search, or invite your first team member.</p></div>
        ) : <EmployeeTable employees={data.items} />}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Page {page} of {pages}</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button></div>
        </div>
      )}
    </div>
  );
}
