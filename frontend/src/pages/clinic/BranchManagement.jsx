import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CalendarDays, Clock3, Edit3, MapPin, Plus, Search, Users } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import BusinessAddressLookup from '../../components/clinic/BusinessAddressLookup';
import { employeeService } from '../../services/employeeService';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';
import { mobileDigits, sanitizeMobileInput } from '../../utils/validators';

const LIMIT = 20;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const empty = { name: '', branchCode: '', branchType: '', email: '', phone: '', address: '', addressLine2: '', postalCode: '', city: '', state: '', country: '', managerUserId: '' };
const localDate = (value) => value ? new Date(value).toLocaleDateString() : '—';

function Status({ value }) {
  const active = value === 'active';
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{active ? 'Active' : 'Inactive'}</span>;
}

export function BranchList() {
  const { can } = usePermissions();
  const [data, setData] = useState({ branches: [], total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    clinicService.manageBranches({ page, limit: LIMIT, search: query, city: cityQuery, status: status || undefined, sortBy, sortOrder })
      .then((r) => { setData(r.data); setError(''); })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, query, cityQuery, status, sortBy, sortOrder]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (branch) => {
    const next = branch.status === 'active' ? 'inactive' : 'active';
    const action = next === 'inactive' ? 'Deactivate' : 'Reactivate';
    if (!window.confirm(`${action} ${branch.name}? Existing employee assignments and records will be preserved.`)) return;
    try {
      await clinicService.setBranchStatus(branch.id, next);
      setNotice(`${branch.name} is now ${next}.`);
      load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const pages = Math.max(1, Math.ceil(data.total / LIMIT));
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold text-slate-900">Branch Management</h1><p className="mt-1 text-sm text-slate-500">{data.total} branch{data.total === 1 ? '' : 'es'} in this clinic</p></div>{can('branches.create') && <Link to="/clinic/branches/new"><Button icon={Plus}>Add branch</Button></Link>}</div>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); setCityQuery(city.trim()); }}>
      <label className="min-w-52 flex-1 text-xs font-medium text-slate-600">Search<input className="field mt-1" placeholder="Name, code, contact or address" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <label className="text-xs font-medium text-slate-600">City<input className="field mt-1 w-40" placeholder="Any city" value={city} onChange={(e) => setCity(e.target.value)} /></label>
      <label className="text-xs font-medium text-slate-600">Status<select className="field mt-1 w-36" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
      <label className="text-xs font-medium text-slate-600">Sort<select className="field mt-1 w-36" value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option value="name">Name</option><option value="branchCode">Branch code</option><option value="city">City</option><option value="status">Status</option><option value="createdAt">Created date</option></select></label>
      <button type="button" className="field w-auto" onClick={() => setSortOrder((v) => v === 'asc' ? 'desc' : 'asc')} aria-label="Toggle sort direction">{sortOrder === 'asc' ? 'Ascending' : 'Descending'}</button>
      <Button type="submit" variant="secondary" icon={Search}>Search</Button>
    </form>
    <div className="card overflow-x-auto">
      {loading ? <LoadingSpinner /> : error ? <div className="p-8 text-center text-sm text-red-700">Branches could not be loaded. Use Search to retry.</div> : data.branches.length === 0 ? <div className="grid place-items-center gap-2 p-12 text-center"><Building2 className="h-9 w-9 text-slate-300" aria-hidden /><p className="font-medium text-slate-700">No branches found</p><p className="text-sm text-slate-500">Add a branch to manage another clinic location.</p></div> : <table className="min-w-full divide-y divide-slate-100">
        <thead className="bg-slate-50"><tr><th className="th">Branch</th><th className="th">Contact</th><th className="th">Address</th><th className="th">Manager</th><th className="th">Doctors</th><th className="th">Employees</th><th className="th">Status</th><th className="th">Created</th><th className="th">Actions</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{data.branches.map((b) => <tr key={b.id}>
          <td className="td"><Link to={`/clinic/branches/${b.id}`} className="font-medium text-primary-700 hover:underline">{b.name}</Link><div className="text-xs text-slate-500">{b.branchCode}{b.branchType ? ` · ${b.branchType}` : ''}</div></td>
          <td className="td">{b.email || '—'}<div className="text-xs text-slate-500">{b.phone || '—'}</div></td><td className="td">{[b.address, b.city, b.state, b.postalCode, b.country].filter(Boolean).join(', ') || '—'}</td>
          <td className="td">{b.manager?.name || '—'}</td><td className="td">{b.doctors}</td><td className="td">{b.employees}</td><td className="td"><Status value={b.status} /></td><td className="td">{localDate(b.createdAt)}</td>
          <td className="td"><div className="flex gap-2">{can('branches.update') && <><Link to={`/clinic/branches/${b.id}/edit`}><Button size="sm" variant="secondary" icon={Edit3}>Edit</Button></Link><Button size="sm" variant="secondary" disabled={loading} onClick={() => toggle(b)}>{b.status === 'active' ? 'Deactivate' : 'Activate'}</Button></>}</div></td>
        </tr>)}</tbody>
      </table>}
    </div>
    {!loading && pages > 1 && <div className="flex items-center justify-between text-sm text-slate-600"><span>Page {page} of {pages}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((v) => v + 1)}>Next</Button></div></div>}
  </div>;
}

export function BranchForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [employees, setEmployees] = useState([]);
  const [hours, setHours] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    Promise.all([
      employeeService.list({ status: 'active', page: 1, limit: 100 }),
      editing ? clinicService.branch(id) : Promise.resolve({ data: null }),
    ]).then(([team, response]) => {
      const activeEmployees = team.data.items.filter((employee) => employee.userStatus === 'active' && employee.status === 'active');
      setEmployees(activeEmployees);
      if (response.data?.branch) {
        const branch = response.data.branch;
        setForm({ ...empty, ...branch, phone: branch.phone || '', email: branch.email || '', managerUserId: branch.managerUserId ? String(branch.managerUserId) : '' });
        setHours(branch.workingHours || []);
        setHolidays((branch.holidays || []).map((h) => ({ date: h.date, name: h.name })));
      }
    }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [id, editing]);

  const set = (key) => (event) => setForm((old) => ({ ...old, [key]: key === 'phone' ? sanitizeMobileInput(event.target.value) : event.target.value }));
  const day = (dayOfWeek) => hours.find((h) => h.dayOfWeek === dayOfWeek) || { dayOfWeek, sessions: [] };
  const changeDay = (dayOfWeek, fn) => setHours((current) => {
    const next = current.filter((h) => h.dayOfWeek !== dayOfWeek);
    const updated = fn(day(dayOfWeek));
    if (updated.sessions.length) next.push(updated);
    return next;
  });

  const submit = async (e) => {
    e.preventDefault(); setSaving(true); setError(''); setErrors({});
    const body = {
      name: form.name.trim(), branchType: form.branchType || '', email: form.email || '', phone: form.phone || '',
      address: form.address || '', addressLine2: form.addressLine2 || '', postalCode: form.postalCode || '',
      city: form.city || '', state: form.state || '', country: form.country || '',
      managerUserId: form.managerUserId ? Number(form.managerUserId) : null,
      workingHours: hours,
      holidays: holidays.filter((h) => h.date && h.name.trim()),
      ...(!editing && { branchCode: form.branchCode.trim().toUpperCase() }),
    };
    try {
      const response = editing ? await clinicService.updateBranch(id, body) : await clinicService.createBranch(body);
      navigate(`/clinic/branches/${response.data.branch.id}`, { replace: true });
    } catch (err) { setErrors(fieldErrors(err)); setError(errorMessage(err)); }
    finally { setSaving(false); }
  };

  if (loading) return <LoadingSpinner />;
  return <div className="space-y-5">
    <Link to={editing ? `/clinic/branches/${id}` : '/clinic/branches'} className="inline-flex items-center gap-2 text-sm text-primary-700 hover:underline"><ArrowLeft className="h-4 w-4" />Back to branches</Link>
    <div><h1 className="text-2xl font-semibold text-slate-900">{editing ? 'Edit branch' : 'Add branch'}</h1><p className="mt-1 text-sm text-slate-500">Branch records remain attached to this clinic. Clinic ownership cannot be changed here.</p></div>
    <ErrorMessage>{error}</ErrorMessage>
    <form onSubmit={submit} className="space-y-6">
      <section className="card space-y-4 p-5"><h2 className="font-semibold text-slate-900">Basic information</h2><div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-slate-700">Branch name<input className="field mt-1" required minLength={2} value={form.name} onChange={set('name')} /></label>
        <label className="text-sm text-slate-700">Branch code<input className="field mt-1 uppercase" required disabled={editing} value={form.branchCode} onChange={set('branchCode')} maxLength={30} /></label>
        <label className="text-sm text-slate-700">Branch type<input className="field mt-1" value={form.branchType} onChange={set('branchType')} /></label>
        <label className="text-sm text-slate-700">Email<input className="field mt-1" type="email" value={form.email} onChange={set('email')} /></label>
        <label className="text-sm text-slate-700">Phone<input className="field mt-1" type="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" value={mobileDigits(form.phone)} onChange={set('phone')} placeholder="10-digit phone number" /></label>
        <label className="text-sm text-slate-700">Branch manager<select className="field mt-1" value={form.managerUserId} onChange={set('managerUserId')}><option value="">No manager assigned</option>{employees.map((employee) => <option key={employee.userId} value={employee.userId}>{employee.name} · {employee.role.name}</option>)}</select><span className="mt-1 block text-xs text-slate-500">Managers must have branch and employee view permissions. Assignments never grant extra permissions.</span></label>
      </div></section>
      <section className="card space-y-4 p-5"><h2 className="font-semibold text-slate-900">Address</h2><div className="grid gap-4 sm:grid-cols-2">
        <BusinessAddressLookup onSelect={(result) => setForm((current) => ({ ...current, address: result.address.line1 || result.displayName, city: result.address.city, state: result.address.state, postalCode: result.address.postalCode, country: result.address.country }))} />
        <label className="text-sm text-slate-700 sm:col-span-2">Address line 1<input className="field mt-1" value={form.address || ''} onChange={set('address')} /></label>
        <label className="text-sm text-slate-700 sm:col-span-2">Address line 2<input className="field mt-1" value={form.addressLine2 || ''} onChange={set('addressLine2')} /></label>
        <label className="text-sm text-slate-700">Postal code<input className="field mt-1" value={form.postalCode || ''} onChange={set('postalCode')} /></label>
        <label className="text-sm text-slate-700">City<input className="field mt-1" value={form.city || ''} onChange={set('city')} /></label>
        <label className="text-sm text-slate-700">State<input className="field mt-1" value={form.state || ''} onChange={set('state')} /></label>
        <label className="text-sm text-slate-700">Country<input className="field mt-1" value={form.country || ''} onChange={set('country')} /></label>
      </div></section>
      <section className="card space-y-4 p-5"><div><h2 className="font-semibold text-slate-900">Weekly working hours</h2><p className="mt-1 text-sm text-slate-500">Leave a day without sessions to mark it closed. Multiple sessions can be added; overlaps are rejected.</p></div>
        <div className="space-y-3">{DAYS.map((label, dayOfWeek) => { const current = day(dayOfWeek); return <div className="rounded-xl border border-slate-200 p-3" key={label}>
          <div className="flex items-center justify-between"><label className="flex items-center gap-2 text-sm font-medium text-slate-800"><input type="checkbox" checked={current.sessions.length > 0} onChange={(e) => changeDay(dayOfWeek, (v) => ({ ...v, sessions: e.target.checked ? [{ startTime: '09:00', endTime: '17:00' }] : [] }))} />{label}</label>{current.sessions.length > 0 && <button type="button" className="text-xs font-medium text-primary-700 hover:underline" onClick={() => changeDay(dayOfWeek, (v) => ({ ...v, sessions: [...v.sessions, { startTime: '13:00', endTime: '17:00' }] }))}>Add session</button>}</div>
          {current.sessions.map((session, i) => <div className="mt-2 flex items-center gap-2" key={`${label}-${i}`}><label className="text-xs text-slate-500">Opens<input className="field mt-1" type="time" value={session.startTime} onChange={(e) => changeDay(dayOfWeek, (v) => ({ ...v, sessions: v.sessions.map((s, j) => j === i ? { ...s, startTime: e.target.value } : s) }))} /></label><label className="text-xs text-slate-500">Closes<input className="field mt-1" type="time" value={session.endTime} onChange={(e) => changeDay(dayOfWeek, (v) => ({ ...v, sessions: v.sessions.map((s, j) => j === i ? { ...s, endTime: e.target.value } : s) }))} /></label>{current.sessions.length > 1 && <button className="mt-4 text-xs text-red-700 hover:underline" type="button" onClick={() => changeDay(dayOfWeek, (v) => ({ ...v, sessions: v.sessions.filter((_, j) => j !== i) }))}>Remove</button>}</div>)}
        </div>; })}</div>
      </section>
      <section className="card space-y-4 p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Special holidays</h2><p className="mt-1 text-sm text-slate-500">Weekly holidays are days without working sessions above.</p></div><Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => setHolidays((items) => [...items, { date: '', name: '' }])}>Add holiday</Button></div>
        {holidays.length === 0 ? <p className="text-sm text-slate-500">No special holidays configured.</p> : holidays.map((holiday, i) => <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]" key={i}><label className="text-xs text-slate-500">Date<input className="field mt-1" type="date" value={holiday.date} onChange={(e) => setHolidays((items) => items.map((h, j) => j === i ? { ...h, date: e.target.value } : h))} /></label><label className="text-xs text-slate-500">Holiday name<input className="field mt-1" value={holiday.name} onChange={(e) => setHolidays((items) => items.map((h, j) => j === i ? { ...h, name: e.target.value } : h))} /></label><button type="button" className="self-end pb-2 text-xs text-red-700 hover:underline" onClick={() => setHolidays((items) => items.filter((_, j) => j !== i))}>Remove</button></div>)}
      </section>
      <ErrorMessage>{Object.values(errors).filter(Boolean).join(' ')}</ErrorMessage>
      <div className="flex gap-3"><Button type="submit" loading={saving}>{editing ? 'Save branch' : 'Create branch'}</Button><Link to={editing ? `/clinic/branches/${id}` : '/clinic/branches'}><Button type="button" variant="secondary">Cancel</Button></Link></div>
    </form>
  </div>;
}

export function BranchDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { can } = usePermissions();
  const load = useCallback(() => clinicService.branch(id).then((r) => { setData(r.data); setError(''); }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false)), [id]);
  useEffect(() => { load(); }, [load]);
  const branch = data?.branch;
  const managerHistory = data?.managerHistory || [];
  const weeks = useMemo(() => branch?.effectiveWorkingHours || branch?.workingHours || [], [branch]);

  const toggle = async () => {
    const next = branch.status === 'active' ? 'inactive' : 'active';
    const action = next === 'inactive' ? 'Deactivate' : 'Reactivate';
    if (!window.confirm(`${action} ${branch.name}? Existing assignments and records will be preserved.`)) return;
    try { await clinicService.setBranchStatus(branch.id, next); await load(); }
    catch (e) { setError(errorMessage(e)); }
  };
  if (loading) return <LoadingSpinner />;
  if (!branch) return <div className="space-y-4"><ErrorMessage>{error}</ErrorMessage><Link to="/clinic/branches" className="text-primary-700">Back to branches</Link></div>;
  return <div className="space-y-6">
    <Link to="/clinic/branches" className="inline-flex items-center gap-2 text-sm text-primary-700 hover:underline"><ArrowLeft className="h-4 w-4" />All branches</Link>
    <ErrorMessage>{error}</ErrorMessage>
    <section className="card p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-3"><Building2 className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">{branch.name}</h1><Status value={branch.status} /></div><p className="mt-2 text-sm text-slate-500">{branch.branchCode}{branch.branchType ? ` · ${branch.branchType}` : ''} · Created {localDate(branch.createdAt)}</p></div><div className="flex gap-2">{can('branches.update') && <><Link to={`/clinic/branches/${id}/edit`}><Button variant="secondary" icon={Edit3}>Edit branch</Button></Link><Button variant={branch.status === 'active' ? 'danger' : 'primary'} onClick={toggle}>{branch.status === 'active' ? 'Deactivate' : 'Reactivate'}</Button></>}</div></div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><div className="flex gap-3"><MapPin className="h-5 w-5 text-slate-400" /><div className="text-sm">{[branch.address, branch.addressLine2, branch.city, branch.state, branch.postalCode, branch.country].filter(Boolean).join(', ') || 'No address provided'}</div></div><div className="text-sm"><div>{branch.email || 'No branch email'}</div><div className="mt-1 text-slate-500">{branch.phone || 'No branch phone'}</div></div><div className="text-sm"><p className="text-slate-500">Branch manager</p><p className="mt-1 font-medium text-slate-900">{branch.manager?.name || 'Not assigned'}</p>{branch.manager?.email && <p className="text-slate-500">{branch.manager.email}</p>}</div></div>
    </section>
    <section className="grid gap-4 sm:grid-cols-2"><article className="card p-5"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-primary-700" /><h2 className="font-semibold">Assigned employees ({branch.employees.length})</h2></div>{branch.employees.length ? <ul className="mt-4 divide-y divide-slate-100">{branch.employees.map((person) => <li key={person.membershipId} className="py-2 text-sm"><span className="font-medium">{person.name}</span><span className="ml-2 text-slate-500">{person.roleName || person.role}</span></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No active employees assigned to this branch.</p>}</article><article className="card p-5"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-emerald-700" /><h2 className="font-semibold">Assigned doctors ({branch.doctors.length})</h2></div>{branch.doctors.length ? <ul className="mt-4 divide-y divide-slate-100">{branch.doctors.map((doctor) => <li key={doctor.membershipId} className="py-2 text-sm"><span className="font-medium">{doctor.name}</span><span className="ml-2 text-slate-500">{doctor.email}</span></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No active doctors assigned to this branch.</p>}</article></section>
    <section className="grid gap-4 lg:grid-cols-2"><article className="card p-5"><div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-primary-700" /><h2 className="font-semibold">Weekly working hours</h2></div><p className="mt-1 text-xs text-slate-500">{branch.workingHoursSource === 'clinic' ? 'Using clinic default hours; saving branch hours creates an override.' : branch.workingHoursSource === 'branch' ? 'Branch-specific hours override clinic defaults.' : 'No clinic or branch hours are configured.'}</p><div className="mt-4 space-y-2">{DAYS.map((name, dayOfWeek) => { const row = weeks.find((h) => h.dayOfWeek === dayOfWeek); return <div className="flex justify-between border-b border-slate-100 py-2 text-sm" key={name}><span>{name}</span><span className="text-slate-600">{row?.sessions?.length ? row.sessions.map((s) => `${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}`).join(', ') : 'Closed'}</span></div>; })}</div></article><article className="card p-5"><div className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary-700" /><h2 className="font-semibold">Special holidays</h2></div>{branch.holidays.length ? <ul className="mt-4 space-y-2">{branch.holidays.map((h) => <li className="flex justify-between border-b border-slate-100 py-2 text-sm" key={h.id}><span>{h.name}</span><span className="text-slate-500">{h.date}</span></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No special holidays configured.</p>}</article></section>
    <section className="card p-5"><h2 className="font-semibold">Manager assignment history</h2>{managerHistory.length ? <div className="mt-3 space-y-2">{managerHistory.map((row, i) => <p key={i} className="text-sm text-slate-600">{row.manager?.name || 'Manager'} · {localDate(row.startedAt)} – {row.endedAt ? localDate(row.endedAt) : 'Current'}</p>)}</div> : <p className="mt-3 text-sm text-slate-500">No manager assignment history.</p>}</section>
    <section className="card p-5"><h2 className="font-semibold">Recent branch appointments</h2>{data.appointments?.items?.length ? <div className="mt-3 overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Date & time','Patient','Doctor','Status'].map((heading) => <th className="px-3 py-2" key={heading}>{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{data.appointments.items.map((appointment) => <tr key={appointment.id}><td className="px-3 py-2">{appointment.appointmentDate} · {appointment.startTime.slice(0, 5)}</td><td className="px-3 py-2">{appointment.patient?.firstName} {appointment.patient?.lastName}</td><td className="px-3 py-2">{appointment.doctor?.user?.name || '—'}</td><td className="px-3 py-2 capitalize">{appointment.status.replaceAll('_', ' ')}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-slate-500">No appointments have been booked at this branch.</p>}</section>
    <section className="card p-5"><h2 className="font-semibold">Branch activity</h2>{data.activity.length ? <ul className="mt-3 space-y-2">{data.activity.map((a, i) => <li className="text-sm text-slate-600" key={i}>{a.action.replaceAll('.', ' ')} · {localDate(a.at)} · {a.actor}</li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No branch activity recorded.</p>}</section>
  </div>;
}
