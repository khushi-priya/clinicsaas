// import { useCallback, useEffect, useState } from 'react';
// import { Download, Eye, Pencil, Search, Users, X } from 'lucide-react';
// import Button from '../../components/common/Button';
// import ErrorMessage from '../../components/common/ErrorMessage';
// import LoadingSpinner from '../../components/common/LoadingSpinner';
// import SuccessMessage from '../../components/common/SuccessMessage';
// import { clinicService } from '../../services/clinicService';
// import { errorMessage } from '../../services/api';

// const statuses = ['all', 'active', 'inactive', 'pending', 'suspended'];
// const roleOptions = ['super_admin', 'clinic_owner', 'clinic_manager', 'branch_manager', 'doctor', 'receptionist', 'nurse', 'pharmacist', 'lab_technician', 'accountant', 'patient'];
// const date = (value) => value ? new Date(value).toLocaleDateString() : '—';
// const csv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

// export default function UsersManagement() {
//   const [items, setItems] = useState([]);
//   const [clinics, setClinics] = useState([]);
//   const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
//   const [filters, setFilters] = useState({ search: '', status: 'all', role: '', clinicId: '', from: '', to: '' });
//   const [submitted, setSubmitted] = useState(filters);
//   const [page, setPage] = useState(1);
//   const [loading, setLoading] = useState(true);
//   const [busyId, setBusyId] = useState(null);
//   const [error, setError] = useState('');
//   const [notice, setNotice] = useState('');
//   const [selected, setSelected] = useState(null);
//   const [detail, setDetail] = useState(null);
//   const [editing, setEditing] = useState(false);
//   const [editForm, setEditForm] = useState({ name: '', email: '', mobile: '' });
//   const [inviteOpen, setInviteOpen] = useState(false);
//   const [inviteBusy, setInviteBusy] = useState(false);
//   const [inviteOptions, setInviteOptions] = useState({ branches: [], roles: [] });
//   const [inviteForm, setInviteForm] = useState({ clinicId: '', roleId: '', branchIds: [], name: '', email: '', mobile: '', employmentType: '' });

//   const load = useCallback(async () => {
//     setLoading(true); setError('');
//     try {
//       const response = await clinicService.adminUsers({ ...submitted, clinicId: submitted.clinicId || undefined, role: submitted.role || undefined, from: submitted.from || undefined, to: submitted.to || undefined, search: submitted.search.trim() || undefined, page, limit: 20 });
//       setItems(response.data.users || []); setPagination(response.data.pagination || { page: 1, totalPages: 1, total: 0 });
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setLoading(false); }
//   }, [page, submitted]);

//   useEffect(() => { load(); }, [load]);
//   useEffect(() => { clinicService.adminClinics({ page: 1, limit: 100, status: 'all' }).then((res) => setClinics(res.data.clinics || [])).catch(() => {}); }, []);

//   const openDetails = async (user) => {
//     setSelected(user); setDetail(null); setEditing(false); setError('');
//     try { const response = await clinicService.adminUser(user.id); setDetail(response.data); }
//     catch (err) { setError(errorMessage(err)); }
//   };
//   const changeStatus = async (user, nextStatus) => {
//     const status = nextStatus || (user.status === 'active' ? 'inactive' : 'active');
//     if (!window.confirm(`${status === 'active' ? 'Activate' : 'Deactivate'} ${user.name}?`)) return;
//     setBusyId(user.id); setError(''); setNotice('');
//     try { await clinicService.setAdminUserStatus(user.id, status); setNotice(`${user.name} is now ${status}.`); await load(); if (selected?.id === user.id) await openDetails({ ...user, status }); }
//     catch (err) { setError(errorMessage(err)); }
//     finally { setBusyId(null); }
//   };
//   const saveUser = async (event) => {
//     event.preventDefault(); setBusyId(selected.id); setError(''); setNotice('');
//     try { const response = await clinicService.updateAdminUser(selected.id, { name: editForm.name, email: editForm.email.trim() || null, mobile: editForm.mobile.trim() || null }); setDetail(response.data); setEditing(false); setNotice('User details updated.'); await load(); }
//     catch (err) { setError(errorMessage(err)); }
//     finally { setBusyId(null); }
//   };
//   const remove = async (user) => {
//     if (!window.confirm(`Permanently delete ${user.name}? Accounts with clinic, patient, invitation or audit history cannot be deleted.`)) return;
//     setBusyId(user.id); setError(''); setNotice('');
//     try { await clinicService.deleteAdminUser(user.id); setNotice('User deleted.'); setSelected(null); await load(); }
//     catch (err) { setError(errorMessage(err)); }
//     finally { setBusyId(null); }
//   };
//   const exportUsers = async () => {
//     setBusyId('export'); setError('');
//     try {
//       let all = [];
//       for (let next = 1; next <= Math.ceil(pagination.total / 100); next += 1) {
//         // eslint-disable-next-line no-await-in-loop
//         const response = await clinicService.adminUsers({ ...submitted, clinicId: submitted.clinicId || undefined, role: submitted.role || undefined, from: submitted.from || undefined, to: submitted.to || undefined, search: submitted.search.trim() || undefined, page: next, limit: 100 });
//         all = all.concat(response.data.users || []);
//       }
//       const rows = [['ID', 'Name', 'Email', 'Mobile', 'Roles', 'Clinics', 'Status', 'Registered', 'Last login'], ...all.map((user) => [user.id, user.name, user.email, user.mobile, user.roles.map((r) => r.name).join('; '), user.clinics.map((c) => c.name).join('; '), user.status, user.createdAt, user.lastLoginAt])];
//       const blob = new Blob([rows.map((row) => row.map(csv).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
//       const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'clinicsuite-users.csv'; anchor.click(); URL.revokeObjectURL(url);
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setBusyId(null); }
//   };

//   const applyFilters = (event) => { event.preventDefault(); setPage(1); setSubmitted({ ...filters }); };

//   const selectInviteClinic = async (clinicId) => {
//     setInviteForm((old) => ({ ...old, clinicId, roleId: '', branchIds: [] }));
//     setInviteOptions({ branches: [], roles: [] });
//     if (!clinicId) return;
//     setInviteBusy(true); setError('');
//     try { const response = await clinicService.adminUserInviteOptions(clinicId); setInviteOptions(response.data); }
//     catch (err) { setError(errorMessage(err)); }
//     finally { setInviteBusy(false); }
//   };

//   const submitInvite = async (event) => {
//     event.preventDefault(); setInviteBusy(true); setError('');
//     try {
//       const response = await clinicService.inviteAdminUser({ ...inviteForm, clinicId: Number(inviteForm.clinicId), roleId: Number(inviteForm.roleId), branchIds: inviteForm.branchIds.map(Number), email: inviteForm.email.trim() || null, mobile: inviteForm.mobile.trim() || null });
//       setInviteOpen(false); setNotice(response.data.invitation.delivered ? 'Invitation sent to the new clinic user.' : 'User invitation was created, but delivery failed. Check email/SMS configuration and resend it from the clinic staff screen.');
//       await load();
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setInviteBusy(false); }
//   };

//   return <div className="space-y-6">
//     <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-teal-700">Platform management</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Users</h1><p className="mt-1 text-sm text-slate-600">Review platform accounts, their clinic roles, status and recent activity.</p></div><div className="flex gap-2"><Button onClick={() => { setInviteOpen(true); setError(''); }}>Invite clinic user</Button><Button variant="secondary" icon={Download} loading={busyId === 'export'} disabled={!pagination.total} onClick={exportUsers}>Export CSV</Button></div></header>
//     {error && <ErrorMessage>{error}</ErrorMessage>}{notice && <SuccessMessage>{notice}</SuccessMessage>}
//     {inviteOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submitInvite} className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="invite-user-title"><header className="flex justify-between"><div><h2 id="invite-user-title" className="text-xl font-bold">Invite clinic user</h2><p className="mt-1 text-sm text-slate-500">Uses the clinic’s existing secure invitation and password setup.</p></div><button type="button" onClick={() => setInviteOpen(false)} aria-label="Close invite form"><X className="h-5 w-5" /></button></header><ErrorMessage>{error}</ErrorMessage><label className="block text-sm font-medium">Clinic<select required className="field mt-1" value={inviteForm.clinicId} onChange={(e) => selectInviteClinic(e.target.value)}><option value="">Choose an active clinic</option>{clinics.filter((clinic) => clinic.status === 'approved' || clinic.status === 'active').map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></label>{inviteOptions.roles.length > 0 && <><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Role<select required className="field mt-1" value={inviteForm.roleId} onChange={(e) => setInviteForm({ ...inviteForm, roleId: e.target.value })}><option value="">Choose role</option>{inviteOptions.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="text-sm font-medium">Employment type<input className="field mt-1" maxLength={40} value={inviteForm.employmentType} onChange={(e) => setInviteForm({ ...inviteForm, employmentType: e.target.value })} placeholder="Full-time, part-time…" /></label><label className="text-sm font-medium">Name<input required minLength={2} className="field mt-1" value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })} /></label><label className="text-sm font-medium">Email<input type="email" className="field mt-1" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} /></label><label className="text-sm font-medium">Mobile<input className="field mt-1" value={inviteForm.mobile} onChange={(e) => setInviteForm({ ...inviteForm, mobile: e.target.value })} /></label></div><fieldset><legend className="mb-2 text-sm font-semibold">Assign at least one branch</legend><div className="grid gap-2 sm:grid-cols-2">{inviteOptions.branches.map((branch) => <label key={branch.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" checked={inviteForm.branchIds.includes(branch.id)} onChange={(e) => setInviteForm((old) => ({ ...old, branchIds: e.target.checked ? [...old.branchIds, branch.id] : old.branchIds.filter((id) => id !== branch.id) }))} />{branch.name}</label>)}</div></fieldset></>}{inviteForm.clinicId && !inviteBusy && !inviteOptions.roles.length && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">This clinic has no active employee roles or branches available.</p>}<footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" loading={inviteBusy} disabled={!inviteForm.roleId || !inviteForm.branchIds.length || (!inviteForm.email.trim() && !inviteForm.mobile.trim())}>Send invitation</Button></footer></form></div>}
//     <form onSubmit={applyFilters} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
//       <label className="text-xs font-semibold text-slate-600 lg:col-span-2">Search<input className="field mt-1" placeholder="Name, email or mobile" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></label>
//       <label className="text-xs font-semibold text-slate-600">Status<select className="field mt-1" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>{statuses.map((value) => <option key={value} value={value}>{value === 'all' ? 'All statuses' : value}</option>)}</select></label>
//       <label className="text-xs font-semibold text-slate-600">Role<select className="field mt-1" value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}><option value="">All roles</option>{roleOptions.map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}</select></label>
//       <label className="text-xs font-semibold text-slate-600">Clinic<select className="field mt-1" value={filters.clinicId} onChange={(e) => setFilters({ ...filters, clinicId: e.target.value })}><option value="">All clinics</option>{clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></label>
//       <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold text-slate-600">Registered from<input className="field mt-1" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></label><label className="text-xs font-semibold text-slate-600">to<input className="field mt-1" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></label></div>
//       <div className="flex items-end"><Button type="submit" icon={Search}>Apply filters</Button></div>
//     </form>
//     <section className="card overflow-hidden">
//       {loading ? <div className="p-10"><LoadingSpinner /></div> : items.length === 0 ? <div className="p-12 text-center"><Users className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-3 font-semibold text-slate-800">No users found</h2><p className="mt-1 text-sm text-slate-500">Try changing your search or filters.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Role / clinic</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Registered</th><th className="px-4 py-3">Last login</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((user) => <tr key={user.id}><td className="px-4 py-3"><span className="font-semibold text-slate-900">{user.name}</span><span className="block text-xs text-slate-500">ID {user.id}</span></td><td className="px-4 py-3">{user.email || '—'}<span className="block text-xs text-slate-500">{user.mobile || '—'}</span></td><td className="max-w-64 px-4 py-3">{user.roles.length ? user.roles.map((role, index) => <div className="text-xs" key={`${role.slug}-${role.clinicId || index}`}><span className="font-medium text-slate-700">{role.name}</span>{role.clinicName && <span className="text-slate-500"> · {role.clinicName}</span>}</div>) : <span className="text-slate-400">No assigned role</span>}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${user.status === 'active' ? 'bg-emerald-50 text-emerald-700' : user.status === 'suspended' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'}`}>{user.status}</span></td><td className="px-4 py-3">{date(user.createdAt)}</td><td className="px-4 py-3">{date(user.lastLoginAt)}</td><td className="px-4 py-3"><div className="flex justify-end gap-1"><button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={`View ${user.name}`} onClick={() => openDetails(user)}><Eye className="h-4 w-4" /></button><button className="rounded-lg px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50" disabled={busyId === user.id} onClick={() => changeStatus(user)}>{user.status === 'active' ? 'Deactivate' : 'Activate'}</button><button className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50" disabled={busyId === user.id} onClick={() => remove(user)}>Delete</button>{user.status === 'active' && <button className="rounded-lg px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50" disabled={busyId === user.id} onClick={() => changeStatus(user, 'suspended')}>Suspend</button>}</div></td></tr>)}</tbody></table></div>}
//       <footer className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>{pagination.total} users · Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button variant="secondary" size="sm" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</Button></div></footer>
//     </section>
//     {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><section className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="user-detail-title"><header className="flex items-start justify-between border-b border-slate-100 p-5"><div><h2 id="user-detail-title" className="text-xl font-bold text-slate-900">{detail?.user?.name || selected.name}</h2><p className="mt-1 text-sm text-slate-500">Account details and administrative activity</p></div><button onClick={() => setSelected(null)} aria-label="Close details"><X className="h-5 w-5" /></button></header><div className="px-5 pt-4"><ErrorMessage>{error}</ErrorMessage></div>{!detail ? <div className="p-8"><LoadingSpinner /></div> : <div className="space-y-5 p-5">{editing ? <form onSubmit={saveUser} className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Name<input required minLength={2} className="field mt-1" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></label><label className="text-sm font-medium">Email<input type="email" className="field mt-1" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></label><label className="text-sm font-medium">Mobile<input className="field mt-1" value={mobileDigits(editForm.mobile)} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} /></label><div className="flex items-end gap-2"><Button type="submit" loading={busyId === selected.id}>Save</Button><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button></div></form> : <><div className="grid gap-4 sm:grid-cols-3">{[['Email', detail.user.email || '—'], ['Mobile', detail.user.mobile || '—'], ['Status', detail.user.status], ['Created', date(detail.user.createdAt)], ['Last login', date(detail.user.lastLoginAt)], ['Email verified', detail.user.emailVerifiedAt ? 'Yes' : 'No']].map(([label, value]) => <div key={label}><p className="text-xs font-semibold uppercase text-slate-500">{label}</p><p className="mt-1 text-sm text-slate-900">{value}</p></div>)}</div><section><h3 className="font-semibold">Roles and clinic access</h3>{detail.roles.length ? <ul className="mt-2 space-y-2">{detail.roles.map((role, index) => <li key={`${role.id}-${role.clinic?.id || index}`} className="rounded-xl bg-slate-50 p-3 text-sm"><strong>{role.name}</strong>{role.clinic && <span className="text-slate-600"> · {role.clinic.name} ({role.membershipStatus})</span>}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No roles assigned.</p>}{detail.branches.length > 0 && <p className="mt-2 text-sm text-slate-600">Branch access: {detail.branches.map((branch) => `${branch.clinicName} — ${branch.name}`).join(', ')}</p>}</section><section><h3 className="font-semibold">Recent activity</h3>{detail.activity.length ? <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">{detail.activity.map((item) => <li key={item.id} className="rounded-lg border border-slate-100 p-3 text-sm"><span className="font-medium">{item.action.replaceAll('.', ' ')}</span><span className="ml-2 text-xs text-slate-500">{date(item.createdAt)}{item.clinicName ? ` · ${item.clinicName}` : ''}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No activity recorded.</p>}</section><div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><Button variant="secondary" icon={Pencil} onClick={() => { setEditForm({ name: detail.user.name, email: detail.user.email || '', mobile: mobileDigits(detail.user.mobile || '') }); setEditing(true); }}>Edit contact</Button><Button onClick={() => changeStatus({ ...selected, status: detail.user.status })}>{detail.user.status === 'active' ? 'Deactivate account' : 'Activate account'}</Button></div></>}</div>}</section></div>}
//   </div>;
// }


import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Pencil, Search, Users, X, Filter, Trash2 } from 'lucide-react';

import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';

import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
import StatusToggle from '../../components/common/StatusToggle';
import { mobileDigits, sanitizeMobileInput } from '../../utils/validators';

const statuses = ['all', 'active', 'inactive', 'pending', 'suspended'];

const roleOptions = [
  'super_admin',
  'clinic_owner',
  'clinic_manager',
  'branch_manager',
  'doctor',
  'receptionist',
  'nurse',
  'pharmacist',
  'lab_technician',
  'accountant',
  'patient',
];

const date = (value) =>
  value ? new Date(value).toLocaleDateString() : '—';

const csv = (value) =>
  `"${String(value ?? '').replaceAll('"', '""')}"`;

const initialFilters = {
  search: '',
  status: 'all',
  role: '',
  clinicId: '',
  from: '',
  to: '',
};

export default function UsersManagement() {
  const [items, setItems] = useState([]);
  const [clinics, setClinics] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  // Filters
  const [filters, setFilters] = useState(initialFilters);
  const [submitted, setSubmitted] = useState(initialFilters);
  const [filterOpen, setFilterOpen] = useState(false);

  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // User details
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(false);

  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    mobile: '',
  });

  // Invitation
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);

  const [inviteOptions, setInviteOptions] = useState({
    branches: [],
    roles: [],
  });

  const [inviteForm, setInviteForm] = useState({
    clinicId: '',
    roleId: '',
    branchIds: [],
    name: '',
    email: '',
    mobile: '',
    employmentType: '',
  });

  // --------------------------------------------------
  // LOAD USERS
  // --------------------------------------------------

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await clinicService.adminUsers({
        ...submitted,
        clinicId: submitted.clinicId || undefined,
        role: submitted.role || undefined,
        from: submitted.from || undefined,
        to: submitted.to || undefined,
        search: submitted.search.trim() || undefined,
        page,
        limit: 20,
      });

      setItems(response.data.users || []);

      setPagination(
        response.data.pagination || {
          page: 1,
          totalPages: 1,
          total: 0,
        }
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, submitted]);

  useEffect(() => {
    load();
  }, [load]);

  // --------------------------------------------------
  // LOAD CLINICS FOR FILTERS AND INVITATION
  // --------------------------------------------------

  useEffect(() => {
    clinicService
      .adminClinics({
        page: 1,
        limit: 100,
        status: 'all',
      })
      .then((res) => {
        setClinics(res.data.clinics || []);
      })
      .catch(() => {});
  }, []);

  // --------------------------------------------------
  // APPLY FILTERS
  // --------------------------------------------------

  const applyFilters = (event) => {
    event.preventDefault();

    setPage(1);
    setSubmitted({ ...filters });
    setFilterOpen(false);
  };

  // --------------------------------------------------
  // CLEAR FILTERS
  // --------------------------------------------------

  const clearFilters = () => {
    const cleared = { ...initialFilters };

    setFilters(cleared);
    setSubmitted(cleared);
    setPage(1);
    setFilterOpen(false);
  };

  // --------------------------------------------------
  // OPEN USER DETAILS
  // --------------------------------------------------

  const openDetails = async (user) => {
    setSelected(user);
    setDetail(null);
    setEditing(false);
    setError('');

    try {
      const response = await clinicService.adminUser(user.id);
      setDetail(response.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // --------------------------------------------------
  // CHANGE USER STATUS
  // --------------------------------------------------

  const changeStatus = async (user, nextStatus) => {
    const status =
      nextStatus ||
      (user.status === 'active' ? 'inactive' : 'active');

    setBusyId(user.id);
    setError('');
    setNotice('');

    try {
      await clinicService.setAdminUserStatus(user.id, status);

      setNotice(`${user.name} is now ${status}.`);

      await load();

      if (selected?.id === user.id) {
        await openDetails({
          ...user,
          status,
        });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  // --------------------------------------------------
  // UPDATE USER
  // --------------------------------------------------

  const saveUser = async (event) => {
    event.preventDefault();

    setBusyId(selected.id);
    setError('');
    setNotice('');

    try {
      const response = await clinicService.updateAdminUser(
        selected.id,
        {
          name: editForm.name,
          email: editForm.email.trim() || null,
          mobile: editForm.mobile.trim() || null,
        }
      );

      setDetail(response.data);
      setEditing(false);
      setNotice('User details updated.');

      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  // --------------------------------------------------
  // DELETE USER
  // --------------------------------------------------

  const remove = async (user) => {
    if (
      !window.confirm(
        `Permanently delete ${user.name}? Accounts with clinic, patient, invitation or audit history cannot be deleted.`
      )
    ) {
      return;
    }

    setBusyId(user.id);
    setError('');
    setNotice('');

    try {
      await clinicService.deleteAdminUser(user.id);

      setNotice('User deleted.');
      setSelected(null);

      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  // --------------------------------------------------
  // EXPORT CSV
  // --------------------------------------------------

  const exportUsers = async () => {
    setBusyId('export');
    setError('');

    try {
      let all = [];

      for (
        let next = 1;
        next <= Math.ceil(pagination.total / 100);
        next += 1
      ) {
        // eslint-disable-next-line no-await-in-loop
        const response = await clinicService.adminUsers({
          ...submitted,
          clinicId: submitted.clinicId || undefined,
          role: submitted.role || undefined,
          from: submitted.from || undefined,
          to: submitted.to || undefined,
          search: submitted.search.trim() || undefined,
          page: next,
          limit: 100,
        });

        all = all.concat(response.data.users || []);
      }

      const rows = [
        [
          'ID',
          'Name',
          'Email',
          'Mobile',
          'Roles',
          'Clinics',
          'Status',
          'Registered',
          'Last login',
        ],
        ...all.map((user) => [
          user.id,
          user.name,
          user.email,
          user.mobile,
          user.roles.map((r) => r.name).join('; '),
          user.clinics.map((c) => c.name).join('; '),
          user.status,
          user.createdAt,
          user.lastLoginAt,
        ]),
      ];

      const blob = new Blob(
        [rows.map((row) => row.map(csv).join(',')).join('\r\n')],
        { type: 'text/csv;charset=utf-8' }
      );

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');

      anchor.href = url;
      anchor.download = 'clinicsuite-users.csv';
      anchor.click();

      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  // --------------------------------------------------
  // SELECT INVITATION CLINIC
  // --------------------------------------------------

  const selectInviteClinic = async (clinicId) => {
    setInviteForm((old) => ({
      ...old,
      clinicId,
      roleId: '',
      branchIds: [],
    }));

    setInviteOptions({
      branches: [],
      roles: [],
    });

    if (!clinicId) return;

    setInviteBusy(true);
    setError('');

    try {
      const response =
        await clinicService.adminUserInviteOptions(clinicId);

      setInviteOptions(response.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setInviteBusy(false);
    }
  };

  // --------------------------------------------------
  // SEND INVITATION
  // --------------------------------------------------

  const submitInvite = async (event) => {
    event.preventDefault();
    if (inviteForm.mobile && !/^\d{10}$/.test(inviteForm.mobile)) {
      setError('Mobile number must contain exactly 10 digits.');
      return;
    }

    setInviteBusy(true);
    setError('');

    try {
      const response = await clinicService.inviteAdminUser({
        ...inviteForm,
        clinicId: Number(inviteForm.clinicId),
        roleId: Number(inviteForm.roleId),
        branchIds: inviteForm.branchIds.map(Number),
        email: inviteForm.email.trim() || null,
        mobile: inviteForm.mobile.trim() || null,
      });

      setInviteOpen(false);

      setNotice(
        response.data.invitation.delivered
          ? 'Invitation sent to the new clinic user.'
          : 'User invitation was created, but delivery failed. Check email/SMS configuration and resend it from the clinic staff screen.'
      );

      setInviteForm({
        clinicId: '',
        roleId: '',
        branchIds: [],
        name: '',
        email: '',
        mobile: '',
        employmentType: '',
      });

      setInviteOptions({
        branches: [],
        roles: [],
      });

      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setInviteBusy(false);
    }
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-teal-700">
            Platform management
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Users
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Review platform accounts, their clinic roles, status and recent
            activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">

          {/* APPLY FILTERS BUTTON */}

          <Button
            variant="secondary"
            icon={Filter}
            onClick={() => {
              setFilterOpen(true);
              setError('');
            }}
          >
            Apply Filters
          </Button>

          {/* INVITE CLINIC USER BUTTON */}

          <Button
            onClick={() => {
              setInviteOpen(true);
              setError('');
            }}
          >
            Invite clinic user
          </Button>

          {/* EXPORT BUTTON */}

          <Button
            variant="secondary"
            icon={Download}
            loading={busyId === 'export'}
            disabled={!pagination.total}
            onClick={exportUsers}
          >
            Export CSV
          </Button>
        </div>
      </header>

      {error && <ErrorMessage>{error}</ErrorMessage>}

      {notice && <SuccessMessage>{notice}</SuccessMessage>}

      {/* ============================================= */}
      {/* FILTER POPUP */}
      {/* ============================================= */}

      {filterOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setFilterOpen(false);
            }
          }}
        >
          <form
            onSubmit={applyFilters}
            className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-filter-title"
          >
            {/* FILTER HEADER */}

            <header className="flex items-start justify-between">
              <div>
                <h2
                  id="user-filter-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Filter users
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Choose criteria to narrow down the users list.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {/* SEARCH */}

            <div className="space-y-4">

              <label className="block text-sm font-medium text-slate-700">
                Search

                <input
                  className="field mt-1"
                  placeholder="Name, email or mobile"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      search: e.target.value,
                    })
                  }
                />
              </label>

              {/* STATUS AND ROLE */}

              <div className="grid gap-4 sm:grid-cols-2">

                <label className="text-sm font-medium text-slate-700">
                  Status

                  <select
                    className="field mt-1"
                    value={filters.status}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        status: e.target.value,
                      })
                    }
                  >
                    {statuses.map((value) => (
                      <option key={value} value={value}>
                        {value === 'all' ? 'All statuses' : value}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Role

                  <select
                    className="field mt-1"
                    value={filters.role}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        role: e.target.value,
                      })
                    }
                  >
                    <option value="">All roles</option>

                    {roleOptions.map((role) => (
                      <option key={role} value={role}>
                        {role.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>

              </div>

              {/* CLINIC */}

              <label className="block text-sm font-medium text-slate-700">
                Clinic

                <select
                  className="field mt-1"
                  value={filters.clinicId}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      clinicId: e.target.value,
                    })
                  }
                >
                  <option value="">All clinics</option>

                  {clinics.map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* DATE RANGE */}

              <div className="grid gap-4 sm:grid-cols-2">

                <label className="text-sm font-medium text-slate-700">
                  Registered from

                  <input
                    className="field mt-1"
                    type="date"
                    value={filters.from}
                    max={filters.to || undefined}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        from: e.target.value,
                      })
                    }
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Registered to

                  <input
                    className="field mt-1"
                    type="date"
                    value={filters.to}
                    min={filters.from || undefined}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        to: e.target.value,
                      })
                    }
                  />
                </label>

              </div>
            </div>

            {/* FILTER FOOTER */}

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">

              <Button
                type="button"
                variant="secondary"
                onClick={clearFilters}
              >
                Clear filters
              </Button>

              <div className="flex gap-2">

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setFilterOpen(false)}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  icon={Search}
                >
                  Apply Filters
                </Button>

              </div>
            </footer>

          </form>
        </div>
      )}

      {/* ============================================= */}
      {/* INVITE CLINIC USER POPUP */}
      {/* ============================================= */}

      {inviteOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">

          <form
            onSubmit={submitInvite}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-user-title"
          >

            <header className="flex justify-between">
              <div>
                <h2
                  id="invite-user-title"
                  className="text-xl font-bold"
                >
                  Invite clinic user
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Uses the clinic’s existing secure invitation and password
                  setup.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close invite form"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {error && <ErrorMessage>{error}</ErrorMessage>}

            {/* CLINIC */}

            <label className="block text-sm font-medium">
              Clinic

              <select
                required
                className="field mt-1"
                value={inviteForm.clinicId}
                onChange={(e) => selectInviteClinic(e.target.value)}
              >
                <option value="">Choose an active clinic</option>

                {clinics
                  .filter(
                    (clinic) =>
                      clinic.status === 'approved' ||
                      clinic.status === 'active'
                  )
                  .map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.name}
                    </option>
                  ))}
              </select>
            </label>

            {inviteBusy && (
              <div className="py-3">
                <LoadingSpinner />
              </div>
            )}

            {/* ROLE AND EMPLOYEE DETAILS */}

            {inviteOptions.roles.length > 0 && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">

                  <label className="text-sm font-medium">
                    Role

                    <select
                      required
                      className="field mt-1"
                      value={inviteForm.roleId}
                      onChange={(e) =>
                        setInviteForm({
                          ...inviteForm,
                          roleId: e.target.value,
                        })
                      }
                    >
                      <option value="">Choose role</option>

                      {inviteOptions.roles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-sm font-medium">
                    Employment type

                    <input
                      className="field mt-1"
                      maxLength={40}
                      value={inviteForm.employmentType}
                      onChange={(e) =>
                        setInviteForm({
                          ...inviteForm,
                          employmentType: e.target.value,
                        })
                      }
                      placeholder="Full-time, part-time…"
                    />
                  </label>

                  <label className="text-sm font-medium">
                    Name

                    <input
                      required
                      minLength={2}
                      className="field mt-1"
                      value={inviteForm.name}
                      onChange={(e) =>
                        setInviteForm({
                          ...inviteForm,
                          name: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label className="text-sm font-medium">
                    Email

                    <input
                      type="email"
                      className="field mt-1"
                      value={inviteForm.email}
                      onChange={(e) =>
                        setInviteForm({
                          ...inviteForm,
                          email: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label className="text-sm font-medium">
                    Mobile

                    <input
                      className="field mt-1"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      pattern="[0-9]{10}"
                      placeholder="10-digit mobile number"
                      value={inviteForm.mobile}
                      onChange={(e) =>
                        setInviteForm({
                          ...inviteForm,
                          mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                        })
                      }
                    />
                    <span className="mt-1 block text-xs text-slate-500">{inviteForm.mobile.length}/10 digits</span>
                  </label>

                </div>

                {/* BRANCH ACCESS */}

                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">
                    Assign at least one branch
                  </legend>

                  <div className="grid gap-2 sm:grid-cols-2">

                    {inviteOptions.branches.map((branch) => (
                      <label
                        key={branch.id}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={inviteForm.branchIds.includes(branch.id)}
                          onChange={(e) =>
                            setInviteForm((old) => ({
                              ...old,
                              branchIds: e.target.checked
                                ? [...old.branchIds, branch.id]
                                : old.branchIds.filter(
                                    (id) => id !== branch.id
                                  ),
                            }))
                          }
                        />

                        {branch.name}
                      </label>
                    ))}

                  </div>
                </fieldset>
              </>
            )}

            {inviteForm.clinicId &&
              !inviteBusy &&
              !inviteOptions.roles.length && (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                  This clinic has no active employee roles or branches
                  available.
                </p>
              )}

            {/* INVITATION FOOTER */}

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">

              <Button
                type="button"
                variant="secondary"
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                loading={inviteBusy}
                disabled={
                  !inviteForm.roleId ||
                  !inviteForm.branchIds.length ||
                  (!inviteForm.email.trim() &&
                    !inviteForm.mobile.trim())
                }
              >
                Send invitation
              </Button>

            </footer>

          </form>
        </div>
      )}

      {/* ============================================= */}
      {/* USERS TABLE */}
      {/* ============================================= */}

      <section className="card overflow-hidden">

        {loading ? (
          <div className="p-10">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />

            <h2 className="mt-3 font-semibold text-slate-800">
              No users found
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full min-w-[1050px] text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Role / clinic</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3">Last login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">

                {items.map((user) => (
                  <tr key={user.id}>

                    {/* USER */}

                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-900">
                        {user.name}
                      </span>

                      <span className="block text-xs text-slate-500">
                        ID {user.id}
                      </span>
                    </td>

                    {/* CONTACT */}

                    <td className="px-4 py-3">
                      {user.email || '—'}

                      <span className="block text-xs text-slate-500">
                        {user.mobile || '—'}
                      </span>
                    </td>

                    {/* ROLE AND CLINIC */}

                    <td className="max-w-64 px-4 py-3">
                      {user.roles.length ? (
                        user.roles.map((role, index) => (
                          <div
                            className="text-xs"
                            key={`${role.slug}-${role.clinicId || index}`}
                          >
                            <span className="font-medium text-slate-700">
                              {role.name}
                            </span>

                            {role.clinicName && (
                              <span className="text-slate-500">
                                {' '}· {role.clinicName}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <span className="text-slate-400">
                          No assigned role
                        </span>
                      )}
                    </td>

                    {/* STATUS */}

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusToggle active={user.status === 'active'} disabled={busyId === user.id} label={`${user.name} account`} onChange={() => changeStatus(user)} />
                        <span className={`text-xs font-semibold capitalize ${user.status === 'active' ? 'text-emerald-700' : user.status === 'suspended' ? 'text-rose-700' : 'text-slate-500'}`}>{user.status}</span>
                      </div>
                    </td>

                    {/* REGISTERED */}

                    <td className="px-4 py-3">
                      {date(user.createdAt)}
                    </td>

                    {/* LAST LOGIN */}

                    <td className="px-4 py-3">
                      {date(user.lastLoginAt)}
                    </td>

                    {/* ACTIONS */}

                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">

                        <button
                          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                          aria-label={`View ${user.name}`}
                          onClick={() => openDetails(user)}
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        <button
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          title="Delete user"
                          aria-label={`Delete ${user.name}`}
                          disabled={busyId === user.id}
                          onClick={() => remove(user)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>

                        {user.status === 'active' && (
                          <button
                            className="rounded-lg px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50"
                            disabled={busyId === user.id}
                            onClick={() =>
                              changeStatus(user, 'suspended')
                            }
                          >
                            Suspend
                          </button>
                        )}

                      </div>
                    </td>

                  </tr>
                ))}

              </tbody>
            </table>

          </div>
        )}

        {/* PAGINATION */}

        <footer className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600">

          <span>
            {pagination.total} users · Page {pagination.page} of{' '}
            {pagination.totalPages}
          </span>

          <div className="flex gap-2">

            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>

          </div>
        </footer>

      </section>

      {/* ============================================= */}
      {/* USER DETAILS POPUP */}
      {/* ============================================= */}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <section
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-detail-title"
          >

            {/* DETAILS HEADER */}

            <header className="flex items-start justify-between border-b border-slate-100 p-5">

              <div>
                <h2
                  id="user-detail-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {detail?.user?.name || selected.name}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Account details and administrative activity
                </p>
              </div>

              <button
                onClick={() => setSelected(null)}
                aria-label="Close details"
              >
                <X className="h-5 w-5" />
              </button>

            </header>

            <div className="px-5 pt-4">
              {error && <ErrorMessage>{error}</ErrorMessage>}
            </div>

            {!detail ? (
              <div className="p-8">
                <LoadingSpinner />
              </div>
            ) : (
              <div className="space-y-5 p-5">

                {/* EDIT USER FORM */}

                {editing ? (
                  <form
                    onSubmit={saveUser}
                    className="grid gap-3 sm:grid-cols-2"
                  >

                    <label className="text-sm font-medium">
                      Name

                      <input
                        required
                        minLength={2}
                        className="field mt-1"
                        value={editForm.name}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            name: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label className="text-sm font-medium">
                      Email

                      <input
                        type="email"
                        className="field mt-1"
                        value={editForm.email}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            email: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label className="text-sm font-medium">
                      Mobile

                      <input
                        className="field mt-1"
                        value={mobileDigits(editForm.mobile)}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            mobile: sanitizeMobileInput(e.target.value),
                          })
                        }
                      />
                    </label>

                    <div className="flex items-end gap-2">

                      <Button
                        type="submit"
                        loading={busyId === selected.id}
                      >
                        Save
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setEditing(false)}
                      >
                        Cancel
                      </Button>

                    </div>

                  </form>
                ) : (
                  <>
                    {/* USER INFORMATION */}

                    <div className="grid gap-4 sm:grid-cols-3">

                      {[
                        ['Email', detail.user.email || '—'],
                        ['Mobile', detail.user.mobile || '—'],
                        ['Status', detail.user.status],
                        ['Created', date(detail.user.createdAt)],
                        ['Last login', date(detail.user.lastLoginAt)],
                        [
                          'Email verified',
                          detail.user.emailVerifiedAt ? 'Yes' : 'No',
                        ],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <p className="text-xs font-semibold uppercase text-slate-500">
                            {label}
                          </p>

                          <p className="mt-1 text-sm text-slate-900">
                            {value}
                          </p>
                        </div>
                      ))}

                    </div>

                    {/* ROLES AND CLINIC ACCESS */}

                    <section>
                      <h3 className="font-semibold">
                        Roles and clinic access
                      </h3>

                      {detail.roles.length ? (
                        <ul className="mt-2 space-y-2">

                          {detail.roles.map((role, index) => (
                            <li
                              key={`${role.id}-${role.clinic?.id || index}`}
                              className="rounded-xl bg-slate-50 p-3 text-sm"
                            >
                              <strong>{role.name}</strong>

                              {role.clinic && (
                                <span className="text-slate-600">
                                  {' '}· {role.clinic.name} (
                                  {role.membershipStatus})
                                </span>
                              )}
                            </li>
                          ))}

                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-slate-500">
                          No roles assigned.
                        </p>
                      )}

                      {detail.branches.length > 0 && (
                        <p className="mt-2 text-sm text-slate-600">
                          Branch access:{' '}
                          {detail.branches
                            .map(
                              (branch) =>
                                `${branch.clinicName} — ${branch.name}`
                            )
                            .join(', ')}
                        </p>
                      )}
                    </section>

                    {/* RECENT ACTIVITY */}

                    <section>
                      <h3 className="font-semibold">
                        Recent activity
                      </h3>

                      {detail.activity.length ? (
                        <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">

                          {detail.activity.map((item) => (
                            <li
                              key={item.id}
                              className="rounded-lg border border-slate-100 p-3 text-sm"
                            >
                              <span className="font-medium">
                                {item.action.replaceAll('.', ' ')}
                              </span>

                              <span className="ml-2 text-xs text-slate-500">
                                {date(item.createdAt)}
                                {item.clinicName
                                  ? ` · ${item.clinicName}`
                                  : ''}
                              </span>
                            </li>
                          ))}

                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-slate-500">
                          No activity recorded.
                        </p>
                      )}
                    </section>

                    {/* DETAILS ACTIONS */}

                    <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">

                      <Button
                        variant="secondary"
                        icon={Pencil}
                        onClick={() => {
                          setEditForm({
                            name: detail.user.name,
                            email: detail.user.email || '',
                            mobile: mobileDigits(detail.user.mobile || ''),
                          });

                          setEditing(true);
                        }}
                      >
                        Edit contact
                      </Button>

                      <Button
                        onClick={() =>
                          changeStatus({
                            ...selected,
                            status: detail.user.status,
                          })
                        }
                      >
                        {detail.user.status === 'active'
                          ? 'Deactivate account'
                          : 'Activate account'}
                      </Button>

                    </div>
                  </>
                )}

              </div>
            )}

          </section>
        </div>
      )}

    </div>
  );
}
