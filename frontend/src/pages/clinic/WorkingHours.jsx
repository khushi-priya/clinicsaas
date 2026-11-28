import { useEffect, useState } from 'react';
import { CalendarDays, Clock3, Plus, Save } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const defaultHours = DAYS.map((_, dayOfWeek) => ({ dayOfWeek, sessions: [] }));

export default function WorkingHours() {
  const { can } = usePermissions();
  const editable = can('clinic.settings.update');
  const [workingHours, setWorkingHours] = useState(defaultHours);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  useEffect(() => {
    clinicService.workingHours().then((res) => { setWorkingHours(res.data.workingHours); setHolidays(res.data.holidays.map((row) => ({ ...row, endDate: row.endDate || '' }))); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, []);
  const updateDay = (dayOfWeek, updater) => setWorkingHours((old) => old.map((row) => row.dayOfWeek === dayOfWeek ? updater(row) : row));
  const addSession = (dayOfWeek) => updateDay(dayOfWeek, (row) => ({ ...row, sessions: [...row.sessions, { startTime: '09:00', endTime: '17:00' }] }));
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
    const body = { workingHours, holidays: holidays.map(({ startDate, endDate, name, kind }) => ({ startDate, endDate: endDate || undefined, name, kind })) };
    try { const res = await clinicService.updateWorkingHours(body); setWorkingHours(res.data.workingHours); setHolidays(res.data.holidays.map((row) => ({ ...row, endDate: row.endDate || '' }))); setNotice('Clinic hours and holidays saved.'); }
    catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  if (loading) return <LoadingSpinner />;
  return <div className="mx-auto max-w-4xl space-y-6">
    <header><div className="flex items-center gap-2"><Clock3 className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Working hours & holidays</h1></div><p className="mt-1 text-sm text-slate-500">Set clinic-wide hours. A branch with its own saved sessions uses those branch hours as an override.</p></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    <form onSubmit={submit} className="space-y-5">
      <section className="card space-y-4 p-5"><div><h2 className="font-semibold text-slate-900">Weekly clinic hours</h2><p className="mt-1 text-sm text-slate-500">Closed days have no sessions. Add separate sessions around breaks.</p></div>
        {workingHours.map((day) => <div className="rounded-xl border border-slate-200 p-4" key={day.dayOfWeek}>
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-800">{DAYS[day.dayOfWeek]}</h3>{editable && <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => addSession(day.dayOfWeek)}>Add session</Button>}</div>
          {day.sessions.length === 0 ? <p className="mt-2 text-sm text-slate-500">Closed</p> : <div className="mt-3 space-y-2">{day.sessions.map((session, index) => <div className="flex flex-wrap items-end gap-3" key={`${day.dayOfWeek}-${index}`}>
            <label className="text-xs text-slate-600">Opens<input type="time" className="field mt-1" value={session.startTime.slice(0, 5)} onChange={(e) => updateDay(day.dayOfWeek, (row) => ({ ...row, sessions: row.sessions.map((item, i) => i === index ? { ...item, startTime: e.target.value } : item) }))} disabled={!editable}/></label>
            <label className="text-xs text-slate-600">Closes<input type="time" className="field mt-1" value={session.endTime.slice(0, 5)} onChange={(e) => updateDay(day.dayOfWeek, (row) => ({ ...row, sessions: row.sessions.map((item, i) => i === index ? { ...item, endTime: e.target.value } : item) }))} disabled={!editable}/></label>
            {editable && <button type="button" className="pb-2 text-sm text-red-700 hover:underline" onClick={() => updateDay(day.dayOfWeek, (row) => ({ ...row, sessions: row.sessions.filter((_, i) => i !== index) }))}>Remove</button>}
          </div>)}</div>}
        </div>)}
        {errors.workingHours && <p className="text-sm text-red-600">{errors.workingHours}</p>}
      </section>
      <section className="card space-y-4 p-5"><div className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary-700" /><h2 className="font-semibold text-slate-900">Special holidays and closures</h2></div><p className="mt-1 text-sm text-slate-500">Use a date range for temporary closures. Overlapping ranges are rejected.</p></div>{editable && <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => setHolidays((old) => [...old, { startDate: '', endDate: '', name: '', kind: 'holiday' }])}>Add date</Button>}</div>
        {holidays.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No special dates configured.</p> : holidays.map((holiday, index) => <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_auto]" key={holiday.id || index}>
          <label className="text-xs text-slate-600">Start<input className="field mt-1" type="date" required value={holiday.startDate} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, startDate: e.target.value } : row))} disabled={!editable}/></label>
          <label className="text-xs text-slate-600">End (optional)<input className="field mt-1" type="date" value={holiday.endDate || ''} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, endDate: e.target.value } : row))} disabled={!editable}/></label>
          <label className="text-xs text-slate-600">Name<input className="field mt-1" required value={holiday.name} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, name: e.target.value } : row))} disabled={!editable}/></label>
          <label className="text-xs text-slate-600">Type<select className="field mt-1" value={holiday.kind} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, kind: e.target.value } : row))} disabled={!editable}><option value="holiday">Holiday</option><option value="closure">Temporary closure</option></select></label>
          {editable && <button type="button" className="self-end pb-2 text-sm text-red-700 hover:underline" onClick={() => setHolidays((old) => old.filter((_, i) => i !== index))}>Remove</button>}
        </div>)}
        {errors.holidays && <p className="text-sm text-red-600">{errors.holidays}</p>}
      </section>
      <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Appointment booking validates the clinic and branch hours, doctor schedules, holidays and existing bookings before saving.</p>
      {editable && <div className="flex justify-end"><Button type="submit" loading={saving} icon={Save}>Save hours</Button></div>}
    </form>
  </div>;
}
