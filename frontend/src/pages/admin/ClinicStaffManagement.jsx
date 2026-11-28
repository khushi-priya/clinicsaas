import { useCallback, useEffect, useState } from 'react';
import { Building2, Eye, Pencil, Plus, Search, Users, X } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
import { sanitizeMobileInput } from '../../utils/validators';

const date = (value) => value ? new Date(value).toLocaleDateString() : '—';
const emptyInvite = { clinicId: '', roleId: '', branchIds: [], name: '', email: '', mobile: '', employmentType: '' };

export default function ClinicStaffManagement() {
  const [clinics, setClinics] = useState([]);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: 'all', clinicId: '', branchId: '', roleId: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState(emptyInvite);
  const [options, setOptions] = useState({ branches: [], roles: [] });
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({ name: '', roleId: '', branchIds: [], employmentType: '', doctorProfile: { qualifications: '', specialities: '', registrationNumber: '', experienceYears: '', biography: '' } });

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await clinicService.adminStaff({ ...filters, page, limit: 20, clinicId: filters.clinicId || undefined, roleId: filters.roleId || undefined, search: filters.search.trim() || undefined });
      setItems(response.data.items || []); setPagination(response.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); }
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { clinicService.adminClinics({ page: 1, limit: 100, status: 'all' }).then((res) => setClinics(res.data.clinics || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!filters.clinicId) { setOptions({ branches: [], roles: [] }); return; }
    clinicService.adminUserInviteOptions(filters.clinicId).then(setOptions).catch(() => setOptions({ branches: [], roles: [] }));
  }, [filters.clinicId]);

  const loadOptions = async (clinicId) => {
    if (!clinicId) { setOptions({ branches: [], roles: [] }); return; }
    const response = await clinicService.adminUserInviteOptions(clinicId);
    setOptions(response.data);
  };
  const openDetails = async (staff) => {
    setSelectedId(staff.id); setDetail(null); setEditing(false); setError('');
    try {
      const [response] = await Promise.all([clinicService.adminStaffMember(staff.id), loadOptions(staff.clinic?.id)]);
      setDetail(response.data);
    } catch (err) { setError(errorMessage(err)); }
  };
  const openInvite = () => { setInvite(emptyInvite); setOptions({ branches: [], roles: [] }); setInviteOpen(true); setError(''); setNotice(''); };
  const chooseInviteClinic = async (clinicId) => {
    setInvite((old) => ({ ...old, clinicId, roleId: '', branchIds: [] }));
    setOptions({ branches: [], roles: [] });
    if (!clinicId) return;
    setBusy(true); setError('');
    try { await loadOptions(clinicId); } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  const submitInvite = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await clinicService.inviteAdminStaff({ ...invite, clinicId: Number(invite.clinicId), roleId: Number(invite.roleId), branchIds: invite.branchIds, email: invite.email.trim() || null, mobile: invite.mobile.trim() || null });
      setInviteOpen(false);
      setNotice(result.data.invitation?.delivered ? 'Staff invitation sent.' : 'Staff invitation created, but delivery failed. Check email/SMS settings and resend it here.');
      await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  const startEdit = () => {
    const doctor = detail.staff.doctorProfile || {};
    setEdit({ name: detail.staff.name, roleId: String(detail.staff.role.id), branchIds: detail.staff.branches.map((branch) => branch.id), employmentType: detail.staff.employmentType || '', doctorProfile: { qualifications: doctor.qualifications || '', specialities: (doctor.specialities || []).join(', '), registrationNumber: doctor.registrationNumber || '', experienceYears: doctor.experienceYears ?? '', biography: doctor.biography || '' } });
    setEditing(true);
  };
  const saveEdit = async (event) => {
    event.preventDefault(); setBusyId(selectedId); setError('');
    try {
      const selectedRole = options.roles.find((role) => role.id === Number(edit.roleId));
      const body = { name: edit.name, roleId: Number(edit.roleId), branchIds: edit.branchIds, employmentType: edit.employmentType || null };
      if (selectedRole?.slug === 'doctor') body.doctorProfile = { ...edit.doctorProfile, qualifications: edit.doctorProfile.qualifications.trim() || null, specialities: edit.doctorProfile.specialities.split(',').map((item) => item.trim()).filter(Boolean), registrationNumber: edit.doctorProfile.registrationNumber.trim() || null, experienceYears: edit.doctorProfile.experienceYears === '' ? null : Number(edit.doctorProfile.experienceYears), biography: edit.doctorProfile.biography.trim() || null };
      const response = await clinicService.updateAdminStaff(selectedId, body);
      setDetail(response.data); setEditing(false); setNotice('Staff details updated.'); await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusyId(null); }
  };
  const act = async (id, operation, successText) => {
    setBusyId(id); setError(''); setNotice('');
    try { const result = await operation(); if (result?.data?.staff) setDetail(result.data); setNotice(successText); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusyId(null); }
  };
  const changeStatus = (staff, status) => {
    if (!window.confirm(`${status === 'suspended' ? 'Suspend' : 'Reactivate'} ${staff.name} in ${staff.clinic.name}?`)) return;
    return act(staff.id, () => clinicService.setAdminStaffStatus(staff.id, status), `${staff.name} status updated.`);
  };

  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-teal-700">Platform management</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Clinic staff</h1><p className="mt-1 text-sm text-slate-600">Manage clinic employee invitations, roles, branch access and account status across tenants.</p></div><Button icon={Plus} onClick={openInvite}>Invite staff</Button></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}{notice && <SuccessMessage>{notice}</SuccessMessage>}
    <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); setPage(1); load(); }}>
      <label className="text-xs font-semibold text-slate-600 lg:col-span-2">Search staff<input className="field mt-1" placeholder="Name, email or mobile" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></label>
      <label className="text-xs font-semibold text-slate-600">Clinic<select className="field mt-1" value={filters.clinicId} onChange={(e) => setFilters({ ...filters, clinicId: e.target.value, branchId: '', roleId: '' })}><option value="">All clinics</option>{clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Branch<select className="field mt-1" value={filters.branchId} disabled={!filters.clinicId} onChange={(e) => setFilters({ ...filters, branchId: e.target.value })}><option value="">All branches</option>{options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Status<select className="field mt-1" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>{['all', 'pending', 'active', 'suspended', 'removed'].map((status) => <option key={status} value={status}>{status === 'all' ? 'All active records' : status}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Role<select className="field mt-1" value={filters.roleId} onChange={(e) => setFilters({ ...filters, roleId: e.target.value })}><option value="">All roles</option>{options.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-5"><Button type="submit" icon={Search}>Apply filters</Button><Button type="button" variant="secondary" onClick={() => { setFilters({ search: '', status: 'all', clinicId: '', branchId: '', roleId: '' }); setPage(1); }}>Reset</Button></div>
    </form>
    <section className="card overflow-hidden">
      {loading ? <div className="p-10"><LoadingSpinner /></div> : !items.length ? <div className="p-12 text-center"><Users className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-3 font-semibold text-slate-800">No clinic staff found</h2><p className="mt-1 text-sm text-slate-500">Try another filter or invite a team member.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Clinic and branch</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Employment</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Invitation</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((staff) => <tr key={staff.id}><td className="px-4 py-3"><strong className="text-slate-900">{staff.name}</strong><span className="block text-xs text-slate-500">{staff.email || staff.mobile || 'No contact'} · #{staff.id}</span></td><td className="px-4 py-3"><span className="font-medium">{staff.clinic?.name}</span><span className="block text-xs text-slate-500">{staff.branches.map((branch) => branch.name).join(', ') || 'No branch'}</span></td><td className="px-4 py-3">{staff.role?.name}</td><td className="px-4 py-3 capitalize">{staff.employmentType?.replaceAll('_', ' ') || '—'}</td><td className="px-4 py-3">{date(staff.joinedAt)}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${staff.status === 'active' ? 'bg-emerald-50 text-emerald-700' : staff.status === 'suspended' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>{staff.status}</span></td><td className="px-4 py-3 capitalize">{staff.invitation?.status || '—'}</td><td className="px-4 py-3"><div className="flex justify-end gap-1"><button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={`View ${staff.name}`} onClick={() => openDetails(staff)}><Eye className="h-4 w-4" /></button>{staff.status === 'active' && <button className="rounded-lg px-2 py-1 text-xs text-red-700 hover:bg-red-50" disabled={busyId === staff.id} onClick={() => changeStatus(staff, 'suspended')}>Suspend</button>}{staff.status === 'suspended' && <button className="rounded-lg px-2 py-1 text-xs text-teal-700 hover:bg-teal-50" disabled={busyId === staff.id} onClick={() => changeStatus(staff, 'active')}>Reactivate</button>}{staff.status === 'pending' && <button className="rounded-lg px-2 py-1 text-xs text-amber-800 hover:bg-amber-50" disabled={busyId === staff.id} onClick={() => act(staff.id, () => clinicService.resendAdminStaffInvitation(staff.id), 'Invitation resent.')}>Resend</button>}</div></td></tr>)}</tbody></table></div>}
      <footer className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>{pagination.total} employees · Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button></div></footer>
    </section>

    {inviteOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submitInvite} className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="staff-invite-title"><header className="flex justify-between"><div><h2 id="staff-invite-title" className="text-xl font-bold">Invite clinic staff</h2><p className="mt-1 text-sm text-slate-500">The employee will receive a secure invitation to set up or access their account.</p></div><button type="button" onClick={() => setInviteOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button></header><ErrorMessage>{error}</ErrorMessage><label className="block text-sm font-medium">Clinic<select required className="field mt-1" value={invite.clinicId} onChange={(e) => chooseInviteClinic(e.target.value)}><option value="">Choose active clinic</option>{clinics.filter((clinic) => clinic.status === 'approved' || clinic.status === 'active').map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></label>{invite.clinicId && <><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Role<select required className="field mt-1" value={invite.roleId} onChange={(e) => setInvite({ ...invite, roleId: e.target.value })}><option value="">Choose role</option>{options.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="text-sm font-medium">Employment type<select className="field mt-1" value={invite.employmentType} onChange={(e) => setInvite({ ...invite, employmentType: e.target.value })}><option value="">Choose type</option>{['full_time', 'part_time', 'contract', 'visiting', 'intern'].map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}</select></label><label className="text-sm font-medium">Employee name<input required minLength={2} className="field mt-1" value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></label><label className="text-sm font-medium">Email<input type="email" className="field mt-1" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></label><label className="text-sm font-medium">Mobile<input className="field mt-1" type="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" value={invite.mobile} onChange={(e) => setInvite({ ...invite, mobile: sanitizeMobileInput(e.target.value) })} /></label></div><fieldset><legend className="mb-2 text-sm font-semibold">Assign branches</legend><div className="grid gap-2 sm:grid-cols-2">{options.branches.map((branch) => <label key={branch.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" checked={invite.branchIds.includes(branch.id)} onChange={(e) => setInvite((old) => ({ ...old, branchIds: e.target.checked ? [...old.branchIds, branch.id] : old.branchIds.filter((id) => id !== branch.id) }))} />{branch.name}</label>)}</div></fieldset></>}<footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" loading={busy} disabled={!invite.roleId || !invite.branchIds.length || (!invite.email.trim() && !invite.mobile.trim())}>Send invitation</Button></footer></form></div>}

    {selectedId && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"><section className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="staff-details-title"><header className="flex justify-between border-b border-slate-100 p-5"><div><h2 id="staff-details-title" className="text-xl font-bold">{detail?.staff.name || 'Staff details'}</h2><p className="mt-1 text-sm text-slate-500">Clinic employee, branch access and activity</p></div><button onClick={() => setSelectedId(null)} aria-label="Close"><X className="h-5 w-5" /></button></header><div className="p-5"><ErrorMessage>{error}</ErrorMessage>{!detail ? <LoadingSpinner /> : editing ? <form onSubmit={saveEdit} className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Name<input className="field mt-1" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} disabled={detail.staff.userStatus !== 'pending'} /></label><label className="text-sm font-medium">Role<select className="field mt-1" value={edit.roleId} onChange={(e) => setEdit({ ...edit, roleId: e.target.value })}>{options.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="text-sm font-medium">Employment type<select className="field mt-1" value={edit.employmentType} onChange={(e) => setEdit({ ...edit, employmentType: e.target.value })}><option value="">Not set</option>{['full_time', 'part_time', 'contract', 'visiting', 'intern'].map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}</select></label><fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-semibold">Branch assignment</legend><div className="grid gap-2 sm:grid-cols-2">{options.branches.map((branch) => <label key={branch.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" checked={edit.branchIds.includes(branch.id)} onChange={(e) => setEdit((old) => ({ ...old, branchIds: e.target.checked ? [...old.branchIds, branch.id] : old.branchIds.filter((id) => id !== branch.id) }))} />{branch.name}</label>)}</div></fieldset>{options.roles.find((role) => role.id === Number(edit.roleId))?.slug === 'doctor' && <fieldset className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4 sm:col-span-2 sm:grid-cols-2"><legend className="px-2 text-sm font-semibold text-blue-950">Doctor information</legend><label className="text-sm font-medium">Qualifications<input className="field mt-1" value={edit.doctorProfile.qualifications} onChange={(e) => setEdit((old) => ({ ...old, doctorProfile: { ...old.doctorProfile, qualifications: e.target.value } }))} /></label><label className="text-sm font-medium">Specialities<input className="field mt-1" placeholder="Cardiology, General medicine" value={edit.doctorProfile.specialities} onChange={(e) => setEdit((old) => ({ ...old, doctorProfile: { ...old.doctorProfile, specialities: e.target.value } }))} /></label><label className="text-sm font-medium">Registration number<input className="field mt-1" value={edit.doctorProfile.registrationNumber} onChange={(e) => setEdit((old) => ({ ...old, doctorProfile: { ...old.doctorProfile, registrationNumber: e.target.value } }))} /></label><label className="text-sm font-medium">Experience in years<input type="number" min="0" max="80" className="field mt-1" value={edit.doctorProfile.experienceYears} onChange={(e) => setEdit((old) => ({ ...old, doctorProfile: { ...old.doctorProfile, experienceYears: e.target.value } }))} /></label><label className="text-sm font-medium sm:col-span-2">Biography<textarea rows="3" maxLength="5000" className="field mt-1" value={edit.doctorProfile.biography} onChange={(e) => setEdit((old) => ({ ...old, doctorProfile: { ...old.doctorProfile, biography: e.target.value } }))} /></label></fieldset>}
<div className="flex gap-2 sm:col-span-2"><Button type="submit" loading={busyId === selectedId}>Save changes</Button><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button></div></form> : <div className="space-y-5"><section className="grid gap-4 sm:grid-cols-3">{[['Clinic', detail.staff.clinic?.name], ['Email', detail.staff.email], ['Mobile', detail.staff.mobile], ['Role', detail.staff.role?.name], ['Employment', detail.staff.employmentType?.replaceAll('_', ' ')], ['Status', detail.staff.status], ['Joined', date(detail.staff.joinedAt)], ['Invitation', detail.staff.invitation?.status], ['Last login', date(detail.staff.lastLoginAt)]].map(([label, value]) => <div key={label}><p className="text-xs font-semibold uppercase text-slate-500">{label}</p><p className="mt-1 text-sm capitalize text-slate-900">{value || '—'}</p></div>)}</section><section><h3 className="font-semibold">Branches</h3><p className="mt-1 text-sm text-slate-600">{detail.staff.branches.map((branch) => `${branch.name} (${branch.branchCode})`).join(', ') || 'No branch assignment'}</p></section>{detail.staff.doctorProfile && <section className="rounded-xl bg-blue-50 p-4"><h3 className="font-semibold text-blue-950">Doctor information</h3><p className="mt-2 text-sm text-blue-900">Qualifications: {detail.staff.doctorProfile.qualifications || '—'} · Specialities: {(detail.staff.doctorProfile.specialities || []).join(', ') || '—'} · Registration: {detail.staff.doctorProfile.registrationNumber || '—'} · Experience: {detail.staff.doctorProfile.experienceYears ?? '—'} years</p></section>}{detail.staff.doctorProfile && (detail.staff.doctorSchedules.length > 0 || detail.staff.doctorBranchSettings.length > 0) && <section className="rounded-xl border border-blue-100 p-4"><h3 className="font-semibold text-blue-950">Availability and consultation</h3>{detail.staff.doctorBranchSettings.map((setting) => <p key={`setting-${setting.id}`} className="mt-2 text-sm text-slate-700">{setting.branch || 'Branch'}: consultation fee {setting.consultationFee ?? 'not set'} � {setting.slotMinutes} min slots</p>)}{detail.staff.doctorSchedules.map((slot) => <p key={`schedule-${slot.id}`} className="mt-1 text-sm text-slate-700">{slot.branch || 'Branch'} � {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][slot.dayOfWeek]}: {slot.startTime}�{slot.endTime}</p>)}</section>}
<section><h3 className="font-semibold">Activity history</h3>{detail.activity.length ? <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto">{detail.activity.map((entry) => <li key={entry.id} className="rounded-lg border border-slate-100 p-3 text-sm"><strong>{entry.action.replaceAll('.', ' ')}</strong><span className="ml-2 text-xs text-slate-500">{entry.actor || 'System'} · {date(entry.createdAt)}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No activity recorded.</p>}</section><footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><Button variant="secondary" icon={Pencil} onClick={startEdit} disabled={detail.staff.status === 'removed'}>Edit</Button>{detail.staff.status === 'active' && <Button variant="danger" onClick={() => changeStatus(detail.staff, 'suspended')}>Suspend access</Button>}{detail.staff.status === 'suspended' && <Button onClick={() => changeStatus(detail.staff, 'active')}>Reactivate access</Button>}{detail.staff.status !== 'pending' && detail.staff.status !== 'removed' && <Button variant="danger" onClick={() => window.confirm("Remove this employee's access from this clinic? Their account and other clinic access will remain.") && act(selectedId, () => clinicService.removeAdminStaffAccess(selectedId), 'Staff access removed.')}>Remove access</Button>}{detail.staff.status === 'pending' && <><Button variant="secondary" onClick={() => act(selectedId, () => clinicService.resendAdminStaffInvitation(selectedId), 'Invitation resent.')}>Resend invitation</Button><Button variant="danger" onClick={() => window.confirm('Revoke this pending invitation?') && act(selectedId, () => clinicService.revokeAdminStaffInvitation(selectedId), 'Invitation revoked.')}>Revoke invitation</Button></>}</footer></div>}</div></section></div>}
  </div>;
}
