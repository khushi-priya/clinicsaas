import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock3, Search, Stethoscope, UserRound } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

const LIMIT = 20;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function DoctorList() {
  const { can } = usePermissions();
  const [data, setData] = useState({ items: [], total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setLoading(true);
    clinicService.doctors({ page, limit: LIMIT, search: query || undefined }).then((res) => { setData(res.data); setError(''); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [page, query]);
  useEffect(() => { load(); }, [load]);
  const pages = Math.max(1, Math.ceil(data.total / LIMIT));
  return <div className="space-y-6">
    <header><div className="flex items-center gap-2"><Stethoscope className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Doctor management</h1></div><p className="mt-1 text-sm text-slate-500">Professional profiles are attached to existing doctor employee accounts.</p></header>
    <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}><label className="min-w-56 flex-1 text-xs font-medium text-slate-600">Search doctors<input className="field mt-1" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or mobile" /></label><Button type="submit" variant="secondary" icon={Search}>Search</Button></form>
    <ErrorMessage>{error}</ErrorMessage>
    <div className="card overflow-x-auto">{loading ? <LoadingSpinner /> : error ? <p className="p-8 text-center text-sm text-red-700">Doctor records could not be loaded.</p> : data.items.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">No doctor accounts found in the branches you can access.</p> : <table className="min-w-full divide-y divide-slate-100"><thead className="bg-slate-50"><tr><th className="th">Doctor</th><th className="th">Qualification</th><th className="th">Specialities</th><th className="th">Branches</th><th className="th">Status</th><th className="th">Profile</th></tr></thead><tbody className="divide-y divide-slate-100">{data.items.map((doctor) => <tr key={doctor.membershipId}><td className="td"><p className="font-medium text-slate-900">{doctor.name}</p><p className="text-xs text-slate-500">{doctor.email || doctor.mobile}</p></td><td className="td">{doctor.profile?.qualifications || 'Not set'}</td><td className="td">{doctor.profile?.specialities?.join(', ') || 'Not set'}</td><td className="td">{doctor.branches.map((b) => b.name).join(', ') || '—'}</td><td className="td"><span className={`rounded-full px-2.5 py-1 text-xs ${doctor.membershipStatus === 'active' && doctor.accountStatus === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{doctor.membershipStatus === 'active' ? doctor.accountStatus : doctor.membershipStatus}</span></td><td className="td">{can('employees.update') && can('doctor_schedule.manage') ? <Link to={`/clinic/doctors/${doctor.membershipId}`} className="font-medium text-primary-700 hover:underline">{doctor.profile ? 'Edit profile & schedule' : 'Complete profile'}</Link> : <span className="text-slate-400">View only</span>}</td></tr>)}</tbody></table>}</div>
    {!loading && pages > 1 && <div className="flex items-center justify-between text-sm text-slate-600"><span>Page {page} of {pages} · {data.total} doctors</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>Next</Button></div></div>}
  </div>;
}

export function DoctorProfileForm() {
  const { membershipId } = useParams();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [branches, setBranches] = useState([]);
  const [branchIds, setBranchIds] = useState([]);
  const [profile, setProfile] = useState({ qualifications: '', specialities: '', registrationNumber: '', experienceYears: '', biography: '' });
  const [settings, setSettings] = useState({});
  const [schedules, setSchedules] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [leaveForm, setLeaveForm] = useState({ branchId: '', startDate: '', endDate: '', reason: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    Promise.all([clinicService.doctor(membershipId), clinicService.branches()]).then(([doctorResponse, branchResponse]) => {
      const current = doctorResponse.data.doctor;
      setDoctor(current);
      setBranches(branchResponse.data.branches.filter((b) => b.status === 'active'));
      setBranchIds(current.branches.filter((b) => b.status === 'active').map((b) => b.id));
      setProfile({
        qualifications: current.profile?.qualifications || '',
        specialities: (current.profile?.specialities || []).join(', '),
        registrationNumber: current.profile?.registrationNumber || '',
        experienceYears: current.profile?.experienceYears ?? '',
        biography: current.profile?.biography || '',
      });
      const nextSettings = {};
      current.branchSettings.forEach((setting) => { nextSettings[setting.branchId] = { consultationFee: setting.consultationFee ?? '', slotMinutes: setting.slotMinutes }; });
      setSettings(nextSettings);
      setSchedules(current.schedules.map((session) => ({ ...session })));
      setLeaves(current.leaves || []);
    }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [membershipId]);

  const selectedBranches = useMemo(() => branches.filter((branch) => branchIds.includes(branch.id)), [branches, branchIds]);
  const updateSetting = (branchId, key, value) => setSettings((old) => ({ ...old, [branchId]: { consultationFee: '', slotMinutes: 15, ...old[branchId], [key]: value } }));
  const sessionsFor = (branchId, dayOfWeek) => schedules.filter((row) => row.branchId === branchId && row.dayOfWeek === dayOfWeek);
  const updateSession = (branchId, dayOfWeek, sessionIndex, key, value) => setSchedules((old) => old.map((row) => row.branchId === branchId && row.dayOfWeek === dayOfWeek && row.sessionIndex === sessionIndex ? { ...row, [key]: value } : row));
  const addSession = (branchId, dayOfWeek) => setSchedules((old) => [...old, { branchId, dayOfWeek, sessionIndex: Math.max(-1, ...old.filter((row) => row.branchId === branchId && row.dayOfWeek === dayOfWeek).map((row) => row.sessionIndex)) + 1, startTime: '09:00', endTime: '17:00', slotMinutes: Number(settings[branchId]?.slotMinutes) || 15 }]);
  const removeSession = (target) => setSchedules((old) => old.filter((row) => row !== target));
  const addLeave = async () => {
    if (!leaveForm.branchId || !leaveForm.startDate || !leaveForm.endDate) { setError('Choose a branch and leave dates before adding leave.'); return; }
    setSaving(true); setError(''); setNotice(''); setErrors({});
    try {
      const response = await clinicService.createDoctorLeave(membershipId, { ...leaveForm, branchId: Number(leaveForm.branchId) });
      setDoctor(response.data.doctor); setLeaves(response.data.doctor.leaves || []);
      setLeaveForm((old) => ({ branchId: old.branchId, startDate: '', endDate: '', reason: '' }));
      setNotice('Doctor leave added. Appointment booking is blocked on these dates.');
    } catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const cancelLeave = async (leaveId) => {
    setSaving(true); setError(''); setNotice('');
    try { const response = await clinicService.cancelDoctorLeave(membershipId, leaveId); setDoctor(response.data.doctor); setLeaves(response.data.doctor.leaves || []); setNotice('Doctor leave cancelled.'); }
    catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
    const body = {
      ...profile,
      specialities: profile.specialities.split(',').map((value) => value.trim()).filter(Boolean),
      experienceYears: profile.experienceYears === '' ? null : Number(profile.experienceYears),
      branchIds,
      branchSettings: branchIds.map((branchId) => ({ branchId, consultationFee: settings[branchId]?.consultationFee === '' || settings[branchId]?.consultationFee === undefined ? null : Number(settings[branchId].consultationFee), slotMinutes: Number(settings[branchId]?.slotMinutes) || 15 })),
      schedules: selectedBranches.flatMap((branch) => DAYS.map((_, dayOfWeek) => ({ branchId: branch.id, dayOfWeek, sessions: sessionsFor(branch.id, dayOfWeek).map(({ startTime, endTime, slotMinutes }) => ({ startTime, endTime, slotMinutes })) })).filter((row) => row.sessions.length)),
    };
    try { const response = await clinicService.updateDoctor(membershipId, body); setDoctor(response.data.doctor); setNotice('Doctor profile and schedules saved.'); }
    catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  if (loading) return <LoadingSpinner />;
  if (!doctor) return <div className="space-y-3"><ErrorMessage>{error || 'Doctor not found.'}</ErrorMessage><Link to="/clinic/doctors" className="text-sm text-primary-700">Back to doctors</Link></div>;
  return <div className="mx-auto max-w-5xl space-y-6">
    <Link to="/clinic/doctors" className="inline-flex items-center gap-2 text-sm text-primary-700 hover:underline"><ArrowLeft className="h-4 w-4" />Back to doctors</Link>
    <header><div className="flex items-center gap-2"><UserRound className="h-6 w-6 text-primary-700" /><div><h1 className="text-2xl font-semibold text-slate-900">{doctor.name}</h1><p className="text-sm text-slate-500">{doctor.email || doctor.mobile} · Existing doctor employee account</p></div></div></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    <form onSubmit={submit} className="space-y-5">
      <section className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="font-semibold text-slate-900 sm:col-span-2">Professional profile</h2>
        <label className="text-sm text-slate-700">Qualifications<input className="field mt-1" value={profile.qualifications} onChange={(e) => setProfile((old) => ({ ...old, qualifications: e.target.value }))} maxLength={255} /></label>
        <label className="text-sm text-slate-700">Specialities (comma separated)<input className="field mt-1" value={profile.specialities} onChange={(e) => setProfile((old) => ({ ...old, specialities: e.target.value }))} placeholder="Cardiology, General medicine" /></label>
        <label className="text-sm text-slate-700">Registration number<input className="field mt-1" value={profile.registrationNumber} onChange={(e) => setProfile((old) => ({ ...old, registrationNumber: e.target.value }))} maxLength={100} /></label>
        <label className="text-sm text-slate-700">Experience (years)<input className="field mt-1" type="number" min="0" max="80" value={profile.experienceYears} onChange={(e) => setProfile((old) => ({ ...old, experienceYears: e.target.value }))} /></label>
        <label className="text-sm text-slate-700 sm:col-span-2">Professional biography<textarea className="field mt-1 min-h-24" value={profile.biography} onChange={(e) => setProfile((old) => ({ ...old, biography: e.target.value }))} maxLength={3000} /></label>
      </section>
      <section className="card space-y-4 p-5"><div><h2 className="font-semibold text-slate-900">Branch assignments and consultation settings</h2><p className="mt-1 text-sm text-slate-500">Only branches you can access appear here. Removing an assignment does not remove the employee account.</p></div>
        {branches.length === 0 ? <p className="text-sm text-slate-500">No active branches are available to your account.</p> : <div className="space-y-3">{branches.map((branch) => { const checked = branchIds.includes(branch.id); return <div className="rounded-xl border border-slate-200 p-3" key={branch.id}>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-800"><input type="checkbox" checked={checked} onChange={(e) => setBranchIds((old) => e.target.checked ? [...old, branch.id] : old.filter((id) => id !== branch.id))} />{branch.name} <span className="text-xs font-normal text-slate-500">{branch.branchCode}</span></label>
          {checked && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm text-slate-700">Consultation fee<input className="field mt-1" type="number" min="0" step="0.01" value={settings[branch.id]?.consultationFee ?? ''} onChange={(e) => updateSetting(branch.id, 'consultationFee', e.target.value)} placeholder="Not configured" /></label><label className="text-sm text-slate-700">Slot duration (minutes)<input className="field mt-1" type="number" min="5" max="240" value={settings[branch.id]?.slotMinutes || 15} onChange={(e) => updateSetting(branch.id, 'slotMinutes', Number(e.target.value))} /></label></div>}
        </div>; })}</div>}
        {errors.branchIds && <p className="text-sm text-red-600">{errors.branchIds}</p>}
      </section>
      <section className="card space-y-4 p-5"><div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-primary-700" /><div><h2 className="font-semibold text-slate-900">Doctor schedules by branch</h2><p className="mt-1 text-sm text-slate-500">Doctor schedules combine with clinic and branch hours when appointment availability is checked.</p></div></div>
        {selectedBranches.length === 0 ? <p className="text-sm text-slate-500">Assign at least one branch to configure a schedule.</p> : selectedBranches.map((branch) => <div className="space-y-3 border-t border-slate-100 pt-4" key={branch.id}><h3 className="font-medium text-slate-800">{branch.name}</h3>{DAYS.map((day, dayOfWeek) => { const sessions = sessionsFor(branch.id, dayOfWeek); return <div className="rounded-lg bg-slate-50 p-3" key={day}><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-700">{day}</span><button type="button" className="text-xs font-medium text-primary-700 hover:underline" onClick={() => addSession(branch.id, dayOfWeek)}>Add time</button></div>{sessions.length === 0 ? <p className="mt-1 text-xs text-slate-500">Not available</p> : sessions.map((session, index) => <div className="mt-2 flex flex-wrap items-end gap-3" key={`${day}-${session.sessionIndex}`}><label className="text-xs text-slate-600">From<input type="time" className="field mt-1" value={session.startTime.slice(0, 5)} onChange={(e) => updateSession(branch.id, dayOfWeek, session.sessionIndex, 'startTime', e.target.value)} /></label><label className="text-xs text-slate-600">To<input type="time" className="field mt-1" value={session.endTime.slice(0, 5)} onChange={(e) => updateSession(branch.id, dayOfWeek, session.sessionIndex, 'endTime', e.target.value)} /></label><button type="button" className="pb-2 text-xs text-red-700" onClick={() => removeSession(session)}>Remove</button><span className="pb-2 text-xs text-slate-500">Session {index + 1}</span></div>)}</div>; })}</div>)}
        {errors.schedules && <p className="text-sm text-red-600">{errors.schedules}</p>}
      </section>
      <section className="card space-y-4 p-5"><div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-amber-700"/><div><h2 className="font-semibold text-slate-900">Doctor leave</h2><p className="mt-1 text-sm text-slate-500">Active leave blocks new appointments at the selected branch. Leave cannot be added over existing bookings.</p></div></div>
        <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm text-slate-700">Branch<select className="field mt-1" required value={leaveForm.branchId} onChange={(e) => setLeaveForm((old) => ({ ...old, branchId: e.target.value }))}><option value="">Select branch</option>{selectedBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
          <label className="text-sm text-slate-700">From<input className="field mt-1" type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm((old) => ({ ...old, startDate: e.target.value }))}/></label>
          <label className="text-sm text-slate-700">To<input className="field mt-1" type="date" min={leaveForm.startDate || undefined} required value={leaveForm.endDate} onChange={(e) => setLeaveForm((old) => ({ ...old, endDate: e.target.value }))}/></label>
          <label className="text-sm text-slate-700">Reason (optional)<input className="field mt-1" maxLength={500} value={leaveForm.reason} onChange={(e) => setLeaveForm((old) => ({ ...old, reason: e.target.value }))}/></label>
          <div className="sm:col-span-2 lg:col-span-4"><Button type="button" loading={saving} disabled={!selectedBranches.length} onClick={addLeave}>Add leave</Button></div>
        </div>
        {errors.startDate && <p className="text-sm text-red-600">{errors.startDate}</p>}{errors.endDate && <p className="text-sm text-red-600">{errors.endDate}</p>}{errors.branchId && <p className="text-sm text-red-600">{errors.branchId}</p>}
        {leaves.length ? <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Branch','Leave dates','Reason','Status','Action'].map((title) => <th className="px-3 py-2" key={title}>{title}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{leaves.map((leave) => <tr key={leave.id}><td className="px-3 py-2">{branches.find((branch) => branch.id === leave.branchId)?.name || `Branch ${leave.branchId}`}</td><td className="px-3 py-2">{leave.startDate}{leave.endDate !== leave.startDate ? ` – ${leave.endDate}` : ''}</td><td className="px-3 py-2">{leave.reason || '—'}</td><td className="px-3 py-2 capitalize">{leave.status}</td><td className="px-3 py-2">{leave.status === 'active' && <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => cancelLeave(leave.id)}>Cancel leave</Button>}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No leave has been recorded for this doctor.</p>}
      </section>
      <div className="flex justify-end"><Button type="submit" loading={saving}>Save doctor profile</Button></div>
    </form>
  </div>;
}

