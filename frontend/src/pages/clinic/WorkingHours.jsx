// import { useEffect, useState } from 'react';
// import { CalendarDays, Clock3, Plus, Save } from 'lucide-react';
// import Button from '../../components/common/Button';
// import ErrorMessage from '../../components/common/ErrorMessage';
// import LoadingSpinner from '../../components/common/LoadingSpinner';
// import SuccessMessage from '../../components/common/SuccessMessage';
// import { clinicService } from '../../services/clinicService';
// import { errorMessage, fieldErrors } from '../../services/api';
// import { usePermissions } from '../../hooks/usePermissions';

// const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// const defaultHours = DAYS.map((_, dayOfWeek) => ({ dayOfWeek, sessions: [] }));

// export default function WorkingHours() {
//   const { can } = usePermissions();
//   const editable = can('clinic.settings.update');
//   const [workingHours, setWorkingHours] = useState(defaultHours);
//   const [holidays, setHolidays] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState('');
//   const [errors, setErrors] = useState({});
//   const [notice, setNotice] = useState('');
//   useEffect(() => {
//     clinicService.workingHours().then((res) => { setWorkingHours(res.data.workingHours); setHolidays(res.data.holidays.map((row) => ({ ...row, endDate: row.endDate || '' }))); })
//       .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
//   }, []);
//   const updateDay = (dayOfWeek, updater) => setWorkingHours((old) => old.map((row) => row.dayOfWeek === dayOfWeek ? updater(row) : row));
//   const addSession = (dayOfWeek) => updateDay(dayOfWeek, (row) => ({ ...row, sessions: [...row.sessions, { startTime: '09:00', endTime: '17:00' }] }));
//   const submit = async (event) => {
//     event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
//     const body = { workingHours, holidays: holidays.map(({ startDate, endDate, name, kind }) => ({ startDate, endDate: endDate || undefined, name, kind })) };
//     try { const res = await clinicService.updateWorkingHours(body); setWorkingHours(res.data.workingHours); setHolidays(res.data.holidays.map((row) => ({ ...row, endDate: row.endDate || '' }))); setNotice('Clinic hours and holidays saved.'); }
//     catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
//     finally { setSaving(false); }
//   };
//   if (loading) return <LoadingSpinner />;
//   return <div className="mx-auto max-w-4xl space-y-6">
//     <header><div className="flex items-center gap-2"><Clock3 className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Working hours & holidays</h1></div><p className="mt-1 text-sm text-slate-500">Set clinic-wide hours. A branch with its own saved sessions uses those branch hours as an override.</p></header>
//     <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
//     <form onSubmit={submit} className="space-y-5">
//       <section className="card space-y-4 p-5"><div><h2 className="font-semibold text-slate-900">Weekly clinic hours</h2><p className="mt-1 text-sm text-slate-500">Closed days have no sessions. Add separate sessions around breaks.</p></div>
//         {workingHours.map((day) => <div className="rounded-xl border border-slate-200 p-4" key={day.dayOfWeek}>
//           <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-800">{DAYS[day.dayOfWeek]}</h3>{editable && <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => addSession(day.dayOfWeek)}>Add session</Button>}</div>
//           {day.sessions.length === 0 ? <p className="mt-2 text-sm text-slate-500">Closed</p> : <div className="mt-3 space-y-2">{day.sessions.map((session, index) => <div className="flex flex-wrap items-end gap-3" key={`${day.dayOfWeek}-${index}`}>
//             <label className="text-xs text-slate-600">Opens<input type="time" className="field mt-1" value={session.startTime.slice(0, 5)} onChange={(e) => updateDay(day.dayOfWeek, (row) => ({ ...row, sessions: row.sessions.map((item, i) => i === index ? { ...item, startTime: e.target.value } : item) }))} disabled={!editable}/></label>
//             <label className="text-xs text-slate-600">Closes<input type="time" className="field mt-1" value={session.endTime.slice(0, 5)} onChange={(e) => updateDay(day.dayOfWeek, (row) => ({ ...row, sessions: row.sessions.map((item, i) => i === index ? { ...item, endTime: e.target.value } : item) }))} disabled={!editable}/></label>
//             {editable && <button type="button" className="pb-2 text-sm text-red-700 hover:underline" onClick={() => updateDay(day.dayOfWeek, (row) => ({ ...row, sessions: row.sessions.filter((_, i) => i !== index) }))}>Remove</button>}
//           </div>)}</div>}
//         </div>)}
//         {errors.workingHours && <p className="text-sm text-red-600">{errors.workingHours}</p>}
//       </section>
//       <section className="card space-y-4 p-5"><div className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary-700" /><h2 className="font-semibold text-slate-900">Special holidays and closures</h2></div><p className="mt-1 text-sm text-slate-500">Use a date range for temporary closures. Overlapping ranges are rejected.</p></div>{editable && <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => setHolidays((old) => [...old, { startDate: '', endDate: '', name: '', kind: 'holiday' }])}>Add date</Button>}</div>
//         {holidays.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No special dates configured.</p> : holidays.map((holiday, index) => <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_auto]" key={holiday.id || index}>
//           <label className="text-xs text-slate-600">Start<input className="field mt-1" type="date" required value={holiday.startDate} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, startDate: e.target.value } : row))} disabled={!editable}/></label>
//           <label className="text-xs text-slate-600">End (optional)<input className="field mt-1" type="date" value={holiday.endDate || ''} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, endDate: e.target.value } : row))} disabled={!editable}/></label>
//           <label className="text-xs text-slate-600">Name<input className="field mt-1" required value={holiday.name} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, name: e.target.value } : row))} disabled={!editable}/></label>
//           <label className="text-xs text-slate-600">Type<select className="field mt-1" value={holiday.kind} onChange={(e) => setHolidays((old) => old.map((row, i) => i === index ? { ...row, kind: e.target.value } : row))} disabled={!editable}><option value="holiday">Holiday</option><option value="closure">Temporary closure</option></select></label>
//           {editable && <button type="button" className="self-end pb-2 text-sm text-red-700 hover:underline" onClick={() => setHolidays((old) => old.filter((_, i) => i !== index))}>Remove</button>}
//         </div>)}
//         {errors.holidays && <p className="text-sm text-red-600">{errors.holidays}</p>}
//       </section>
//       <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Appointment booking validates the clinic and branch hours, doctor schedules, holidays and existing bookings before saving.</p>
//       {editable && <div className="flex justify-end"><Button type="submit" loading={saving} icon={Save}>Save hours</Button></div>}
//     </form>
//   </div>;
// }


import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Clock3,
  Plus,
  Save,
  X,
  Trash2,
} from 'lucide-react';

import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const defaultHours = DAYS.map((_, dayOfWeek) => ({
  dayOfWeek,
  sessions: [],
}));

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

  const [hoursModalOpen, setHoursModalOpen] = useState(false);

  useEffect(() => {
    clinicService
      .workingHours()
      .then((res) => {
        setWorkingHours(res.data.workingHours || defaultHours);

        setHolidays(
          (res.data.holidays || []).map((row) => ({
            ...row,
            endDate: row.endDate || '',
          })),
        );
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const updateDay = (dayOfWeek, updater) => {
    setWorkingHours((old) =>
      old.map((row) =>
        row.dayOfWeek === dayOfWeek ? updater(row) : row,
      ),
    );
  };

  const addSession = (dayOfWeek) => {
    updateDay(dayOfWeek, (row) => ({
      ...row,
      sessions: [
        ...row.sessions,
        {
          startTime: '09:00',
          endTime: '17:00',
        },
      ],
    }));
  };

  const updateSession = (dayOfWeek, index, key, value) => {
    updateDay(dayOfWeek, (row) => ({
      ...row,
      sessions: row.sessions.map((session, i) =>
        i === index
          ? { ...session, [key]: value }
          : session,
      ),
    }));
  };

  const removeSession = (dayOfWeek, index) => {
    updateDay(dayOfWeek, (row) => ({
      ...row,
      sessions: row.sessions.filter((_, i) => i !== index),
    }));
  };

  const addHoliday = () => {
    setHolidays((old) => [
      ...old,
      {
        startDate: '',
        endDate: '',
        name: '',
        kind: 'holiday',
      },
    ]);
  };

  const updateHoliday = (index, key, value) => {
    setHolidays((old) =>
      old.map((row, i) =>
        i === index ? { ...row, [key]: value } : row,
      ),
    );
  };

  const removeHoliday = (index) => {
    setHolidays((old) => old.filter((_, i) => i !== index));
  };

  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');
    setErrors({});

    const body = {
      workingHours,
      holidays: holidays.map(
        ({ startDate, endDate, name, kind }) => ({
          startDate,
          endDate: endDate || undefined,
          name,
          kind,
        }),
      ),
    };

    try {
      const res = await clinicService.updateWorkingHours(body);

      setWorkingHours(res.data.workingHours || defaultHours);

      setHolidays(
        (res.data.holidays || []).map((row) => ({
          ...row,
          endDate: row.endDate || '',
        })),
      );

      setNotice('Clinic hours and holidays saved.');
      setHoursModalOpen(false);
    } catch (e) {
      setErrors(fieldErrors(e));
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const formatTime = (time) => {
    if (!time) return '';
    return time.slice(0, 5);
  };

  return (
    <div className="w-full max-w-none space-y-6">

      {/* Page header */}
      <header>
        <div className="flex items-center gap-2">
          <Clock3 className="h-6 w-6 text-primary-700" />

          <h1 className="text-2xl font-semibold text-slate-900">
            Working hours & holidays
          </h1>
        </div>

        <p className="mt-1 text-sm text-slate-500">
          Set clinic-wide hours. A branch with its own saved sessions
          uses those branch hours as an override.
        </p>
      </header>

      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>

      {/* Weekly hours */}
      <section className="card w-full space-y-4 p-5 sm:p-6">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-900">
              Weekly clinic hours
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Set your regular opening hours for each day of the week.
            </p>
          </div>

          {editable && (
            <Button
              type="button"
              icon={Save}
              onClick={() => {
                setError('');
                setErrors({});
                setHoursModalOpen(true);
              }}
            >
              Save hours
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {workingHours.map((day) => (
            <div
              key={day.dayOfWeek}
              className="flex min-h-28 flex-col justify-between rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800">
                  {DAYS[day.dayOfWeek]}
                </h3>

                {day.sessions.length > 0 ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    Open
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                    Closed
                  </span>
                )}
              </div>

              {day.sessions.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No sessions configured
                </p>
              ) : (
                <div className="mt-3 space-y-1.5">
                  {day.sessions.map((session, index) => (
                    <p
                      key={`${day.dayOfWeek}-${index}`}
                      className="flex items-center gap-2 text-sm text-slate-600"
                    >
                      <Clock3 className="h-3.5 w-3.5 text-primary-600" />

                      {formatTime(session.startTime)} –{' '}
                      {formatTime(session.endTime)}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Special holidays */}
      <section className="card w-full space-y-4 p-5 sm:p-6">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary-700" />

              <h2 className="font-semibold text-slate-900">
                Special holidays and closures
              </h2>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              Use a date range for temporary closures. Overlapping
              ranges are rejected.
            </p>
          </div>

          {editable && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={Plus}
              onClick={addHoliday}
            >
              Add date
            </Button>
          )}
        </div>

        {holidays.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
            No special dates configured.
          </p>
        ) : (
          <div className="space-y-3">
            {holidays.map((holiday, index) => (
              <div
                className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_auto]"
                key={holiday.id || index}
              >
                <label className="text-xs font-medium text-slate-600">
                  Start date

                  <input
                    className="field mt-1"
                    type="date"
                    required
                    value={holiday.startDate}
                    onChange={(e) =>
                      updateHoliday(index, 'startDate', e.target.value)
                    }
                    disabled={!editable}
                  />
                </label>

                <label className="text-xs font-medium text-slate-600">
                  End date (optional)

                  <input
                    className="field mt-1"
                    type="date"
                    value={holiday.endDate || ''}
                    onChange={(e) =>
                      updateHoliday(index, 'endDate', e.target.value)
                    }
                    disabled={!editable}
                  />
                </label>

                <label className="text-xs font-medium text-slate-600">
                  Holiday name

                  <input
                    className="field mt-1"
                    required
                    value={holiday.name}
                    onChange={(e) =>
                      updateHoliday(index, 'name', e.target.value)
                    }
                    disabled={!editable}
                    placeholder="e.g. Diwali"
                  />
                </label>

                <label className="text-xs font-medium text-slate-600">
                  Type

                  <select
                    className="field mt-1"
                    value={holiday.kind}
                    onChange={(e) =>
                      updateHoliday(index, 'kind', e.target.value)
                    }
                    disabled={!editable}
                  >
                    <option value="holiday">Holiday</option>
                    <option value="closure">Temporary closure</option>
                  </select>
                </label>

                {editable && (
                  <button
                    type="button"
                    className="flex items-center gap-1 self-end pb-2 text-sm font-medium text-red-700 hover:text-red-800"
                    onClick={() => removeHoliday(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {errors.holidays && (
          <p className="text-sm text-red-600">{errors.holidays}</p>
        )}

        {editable && holidays.length > 0 && (
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <Button
              type="button"
              icon={Save}
              loading={saving}
              onClick={submit}
            >
              Save holidays
            </Button>
          </div>
        )}
      </section>

      {/* Booking information */}
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm leading-6 text-blue-900">
          Appointment booking validates the clinic and branch hours,
          doctor schedules, holidays and existing bookings before saving.
        </p>
      </div>

      {/* Weekly hours popup */}
      {hoursModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setHoursModalOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hours-modal-title"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >

            {/* Modal header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="hours-modal-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  Edit weekly clinic hours
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Configure opening and closing times for each day.
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setHoursModalOpen(false)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
                aria-label="Close popup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal content */}
            <form
              onSubmit={submit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-3 overflow-y-auto p-5 sm:p-6">

                <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
                  Add multiple sessions when your clinic closes for
                  breaks, for example 9:00 AM–1:00 PM and 2:00 PM–6:00 PM.
                  A day with no sessions is considered closed.
                </div>

                {errors.workingHours && (
                  <p className="text-sm text-red-600">
                    {errors.workingHours}
                  </p>
                )}

                {workingHours.map((day) => (
                  <div
                    key={day.dayOfWeek}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-800">
                          {DAYS[day.dayOfWeek]}
                        </h3>

                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            day.sessions.length
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {day.sessions.length ? 'Open' : 'Closed'}
                        </span>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        icon={Plus}
                        onClick={() => addSession(day.dayOfWeek)}
                      >
                        Add session
                      </Button>
                    </div>

                    {day.sessions.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-500">
                        This clinic is closed on {DAYS[day.dayOfWeek]}.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {day.sessions.map((session, index) => (
                          <div
                            key={`${day.dayOfWeek}-${index}`}
                            className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3"
                          >
                            <label className="min-w-[130px] flex-1 text-xs font-medium text-slate-600">
                              Opens

                              <input
                                type="time"
                                required
                                className="field mt-1 bg-white"
                                value={formatTime(session.startTime)}
                                onChange={(e) =>
                                  updateSession(
                                    day.dayOfWeek,
                                    index,
                                    'startTime',
                                    e.target.value,
                                  )
                                }
                              />
                            </label>

                            <label className="min-w-[130px] flex-1 text-xs font-medium text-slate-600">
                              Closes

                              <input
                                type="time"
                                required
                                className="field mt-1 bg-white"
                                value={formatTime(session.endTime)}
                                onChange={(e) =>
                                  updateSession(
                                    day.dayOfWeek,
                                    index,
                                    'endTime',
                                    e.target.value,
                                  )
                                }
                              />
                            </label>

                            <button
                              type="button"
                              onClick={() =>
                                removeSession(day.dayOfWeek, index)
                              }
                              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Modal footer */}
              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => setHoursModalOpen(false)}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  loading={saving}
                  icon={Save}
                >
                  Save hours
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
