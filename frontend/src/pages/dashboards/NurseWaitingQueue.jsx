import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Stethoscope } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api, { errorMessage } from '../../services/api';

const activeStatuses = new Set(['waiting_for_nurse', 'triage_in_progress']);
const duration = (value) => {
  if (!value) return '—';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
};

export default function NurseWaitingQueue() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await api.get('/clinic/operations/queue');
      setEntries((response.data.data || []).filter((entry) => activeStatuses.has(entry.status)));
    } catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const startTriage = async (entry) => {
    setBusyId(entry.id); setError('');
    try { await api.patch(`/clinic/operations/queue/${entry.id}/status`, { status: 'triage_in_progress' }); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusyId(null); }
  };
  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-sm font-medium text-primary-700">Nursing care</p><h1 className="mt-1 text-2xl font-semibold">Waiting Queue</h1><p className="mt-1 text-sm text-slate-500">Appointments waiting for nurse triage or currently being triaged in your authorized branches.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <section className="card overflow-hidden">{loading ? <div className="p-8"><LoadingSpinner/></div> : entries.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Token','Patient','Appointment','Doctor','Branch','Checked in','Waiting','Status','Action'].map((heading) => <th className="px-4 py-3" key={heading}>{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{entries.map((entry) => {
      const appt = entry.appointment || {}; const patient = appt.patient || {}; const name = [patient.firstName, patient.lastName].filter(Boolean).join(' ') || 'Patient';
      return <tr key={entry.id}><td className="px-4 py-3 font-semibold">{entry.tokenNumber}</td><td className="px-4 py-3"><span className="block font-medium">{name}</span><span className="text-xs text-slate-500">{patient.patientNumber || '—'}</span></td><td className="px-4 py-3">{appt.appointmentDate} {appt.startTime?.slice(0, 5)}</td><td className="px-4 py-3">{appt.doctor?.user?.name || 'Unassigned'}</td><td className="px-4 py-3">{entry.branch?.name || '—'}</td><td className="px-4 py-3">{appt.checkedInAt ? new Date(appt.checkedInAt).toLocaleTimeString() : '—'}</td><td className="px-4 py-3">{duration(appt.checkedInAt)}</td><td className="px-4 py-3 capitalize">{entry.status.replaceAll('_', ' ')}</td><td className="px-4 py-3"><div className="flex gap-2">{entry.status === 'waiting_for_nurse' && <Button size="sm" disabled={Boolean(busyId)} loading={busyId === entry.id} onClick={() => startTriage(entry)}>Start triage</Button>}<Link className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50" to={`/clinic/consultations?appointmentId=${entry.appointmentId}`}><Stethoscope className="h-4 w-4"/>Open triage</Link></div></td></tr>;
    })}</tbody></table></div> : <p className="p-8 text-center text-sm text-slate-500">No appointments are waiting for nurse triage today.</p>}</section>
  </main>;
}
