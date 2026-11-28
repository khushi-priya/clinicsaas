import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CalendarDays, ClipboardList, FilePlus2, RefreshCw, Save, Stethoscope } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());
const emptyForm = () => ({ speciality: '', chiefComplaints: '', symptoms: '', examinationFindings: '', diagnoses: '', treatmentPlan: '', doctorObservations: '', followUpDate: '', followUpRecommendations: '', shareWithPatient: false });
const toForm = (row) => ({ speciality: row.speciality || '', chiefComplaints: row.chiefComplaints || '', symptoms: (row.symptoms || []).join('\n'), examinationFindings: row.examinationFindings || '', diagnoses: (row.diagnoses || []).map((d) => d.name).join('\n'), treatmentPlan: row.treatmentPlan || '', doctorObservations: row.doctorObservations || '', followUpDate: row.followUpDate || '', followUpRecommendations: row.followUpRecommendations || '', shareWithPatient: Boolean(row.shareWithPatient) });
const toPayload = (form) => ({ speciality: form.speciality || null, chiefComplaints: form.chiefComplaints || null, symptoms: form.symptoms.split('\n').map((s) => s.trim()).filter(Boolean), examinationFindings: form.examinationFindings || null, diagnoses: form.diagnoses.split('\n').map((name) => name.trim()).filter(Boolean).map((name) => ({ name })), treatmentPlan: form.treatmentPlan || null, doctorObservations: form.doctorObservations || null, followUpDate: form.followUpDate || null, followUpRecommendations: form.followUpRecommendations || null, shareWithPatient: form.shareWithPatient });

export default function DoctorWorkspace() {
  const { auth } = useAuth(); const { can } = usePermissions();
  const [appointments, setAppointments] = useState([]); const [queue, setQueue] = useState([]); const [consultations, setConsultations] = useState([]);
  const [labOrders, setLabOrders] = useState([]); const [labTests, setLabTests] = useState([]); const [selectedLabTests, setSelectedLabTests] = useState([]); const [labPriority, setLabPriority] = useState('routine'); const [labNotes, setLabNotes] = useState('');
  const [active, setActive] = useState(null); const [form, setForm] = useState(emptyForm()); const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [a, q, c, l, t] = await Promise.all([
        can('appointments.view') ? clinicService.appointments({ date: today() }) : Promise.resolve({ data: [] }),
        can('queue.view') ? clinicService.queue({ date: today() }) : Promise.resolve({ data: [] }),
        clinicService.consultations({ page: 1, limit: 100 }),
        can('lab.orders.view') ? clinicService.labOrders() : Promise.resolve({ data: [] }),
        can('lab.catalogue.view') ? clinicService.labCatalogue() : Promise.resolve({ data: [] }),
      ]);
      setAppointments(a.data || []); setQueue(q.data || []); setConsultations(c.data?.items || []); setLabOrders(l.data || []); setLabTests(t.data || []);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [can]);
  useEffect(() => { load(); }, [load]);
  const consultationByAppointment = useMemo(() => new Map(consultations.map((c) => [c.appointmentId, c])), [consultations]);
  const queueByAppointment = useMemo(() => new Map(queue.map((item) => [item.appointmentId, item])), [queue]);
  const startConsultation = async (appointment) => {
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await clinicService.createConsultation({ appointmentId: appointment.id, branchId: appointment.branchId, templateKey: 'general_medicine', templateVersion: 1, templateData: {} });
      const row = result.data.consultation; setActive({ ...row, patient: appointment.patient, appointment: { id: appointment.id, appointmentDate: appointment.appointmentDate, startTime: appointment.startTime } }); setForm(toForm(row)); setHistory(null); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const openConsultation = async (row) => {
    setActive(row); setForm(toForm(row)); setHistory(null); setError(''); setNotice('');
    if (can('medical_records.history.view')) {
      try { const result = await clinicService.patientMedicalHistory(row.patientId); setHistory(result.data); }
      catch (e) { setError(errorMessage(e)); }
    }
  };
  const saveDraft = async () => {
    if (!active || active.status !== 'draft') return;
    setSaving(true); setError(''); setNotice('');
    try { const result = await clinicService.updateConsultation(active.id, toPayload(form)); const updated = { ...active, ...result.data.consultation }; setActive(updated); setForm(toForm(updated)); setNotice('Consultation draft saved.'); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const finalize = async () => {
    if (!active || active.status !== 'draft') return;
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await clinicService.updateConsultation(active.id, toPayload(form));
      const result = await clinicService.finalizeConsultation(saved.data.consultation.id);
      const finalized = { ...active, ...result.data.consultation }; setActive(finalized); setForm(toForm(finalized)); setNotice('Consultation finalized. The clinical note is now read-only.'); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const createLabOrder = async () => {
    if (!active || !selectedLabTests.length) return;
    setSaving(true); setError(''); setNotice('');
    try { await clinicService.createLabOrder({ consultationId: active.id, branchId: active.branchId, testIds: selectedLabTests.map(Number), priority: labPriority, notes: labNotes || undefined }); setSelectedLabTests([]); setLabNotes(''); setNotice('Laboratory order placed and sent to the clinic laboratory queue.'); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const pending = appointments.filter((a) => a.status === 'checked_in' && queueByAppointment.get(a.id)?.status === 'in_consultation' && !consultationByAppointment.has(a.id));
  const drafts = consultations.filter((c) => c.status === 'draft'); const finalized = consultations.filter((c) => c.status === 'finalized'); const pendingLabOrders = labOrders.filter((order) => !['completed','cancelled'].includes(order.status));
  const readOnly = active?.status === 'finalized' || !can('consultations.update');
  const field = (key, label, { textarea = false, rows = 3, type = 'text', placeholder = '' } = {}) => <label className="block text-sm font-medium text-slate-700">{label}{textarea ? <textarea className="field mt-1 min-h-24" rows={rows} disabled={readOnly} value={form[key]} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })}/> : <input className="field mt-1" type={type} disabled={readOnly} value={form[key]} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })}/>}</label>;
  const patientName = (row) => `${row.patient?.firstName || ''} ${row.patient?.lastName || ''}`.trim() || 'Patient';
  const selectRow = (row) => <button type="button" key={row.id} onClick={() => openConsultation(row)} className={`w-full rounded-xl border p-3 text-left transition ${active?.id === row.id ? 'border-primary-300 bg-primary-50' : 'border-slate-200 hover:bg-slate-50'}`}><span className="flex items-center justify-between gap-2"><span className="font-medium text-slate-900">{patientName(row)}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">{row.status}</span></span><span className="mt-1 block text-xs text-slate-500">{row.patient?.patientNumber} · {row.appointment?.appointmentDate} · {row.speciality || 'Consultation'}</span></button>;

  return <div className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-sm font-medium text-primary-700">{auth?.activeClinic?.name || 'Clinic'}</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Doctor workspace</h1><p className="mt-1 text-sm text-slate-500">Review today's assigned visits and document patient encounters.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    {loading && !appointments.length && !consultations.length ? <LoadingSpinner/> : <>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><article className="card p-4"><CalendarDays className="h-5 w-5 text-primary-700"/><p className="mt-2 text-sm text-slate-500">Today's visits</p><p className="text-2xl font-semibold">{appointments.length}</p></article><article className="card p-4"><ClipboardList className="h-5 w-5 text-amber-600"/><p className="mt-2 text-sm text-slate-500">Ready for consultation</p><p className="text-2xl font-semibold">{pending.length}</p></article><article className="card p-4"><Stethoscope className="h-5 w-5 text-emerald-700"/><p className="mt-2 text-sm text-slate-500">Draft notes</p><p className="text-2xl font-semibold">{drafts.length}</p></article>{can('lab.orders.view') && <article className="card p-4"><Activity className="h-5 w-5 text-blue-700"/><p className="mt-2 text-sm text-slate-500">Open lab orders</p><p className="text-2xl font-semibold">{pendingLabOrders.length}</p></article>}</section>
      <section className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="card space-y-5 p-4"><div><h2 className="font-semibold text-slate-900">Ready to see</h2><p className="mt-1 text-xs text-slate-500">Patients checked in and moved into your consultation queue.</p><div className="mt-3 space-y-2">{pending.length ? pending.map((a) => <article key={a.id} className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3"><p className="font-medium">{patientName(a)}</p><p className="mt-1 text-xs text-slate-600">{a.patient?.patientNumber} · {a.startTime?.slice(0,5)} · {a.branch?.name}</p>{can('consultations.create') && <Button className="mt-3 w-full" size="sm" icon={FilePlus2} loading={saving} onClick={() => startConsultation(a)}>Start consultation</Button>}</article>) : <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">No patients are currently waiting in your consultation queue.</p>}</div></div>
          <div><h2 className="font-semibold text-slate-900">Draft consultations</h2><div className="mt-3 space-y-2">{drafts.length ? drafts.map(selectRow) : <p className="text-sm text-slate-500">No saved drafts.</p>}</div></div>
          <div><h2 className="font-semibold text-slate-900">Recent finalized notes</h2><div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{finalized.slice(0,30).map(selectRow)}{!finalized.length && <p className="text-sm text-slate-500">No finalized notes yet.</p>}</div></div>
        </aside>
        <main className="card min-w-0 p-5">
          {!active ? <div className="grid min-h-72 place-items-center text-center"><div><Stethoscope className="mx-auto h-10 w-10 text-primary-600"/><h2 className="mt-3 text-lg font-semibold">Select or start a consultation</h2><p className="mt-1 max-w-md text-sm text-slate-500">A consultation can be started after the patient has checked in and reception has moved them into the doctor queue.</p></div></div> : <div className="space-y-5"><header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{readOnly ? 'Finalized consultation' : 'Clinical encounter'}</p><h2 className="mt-1 text-xl font-semibold">{patientName(active)} · {active.patient?.patientNumber || ''}</h2><p className="mt-1 text-sm text-slate-500">{active.appointment?.appointmentDate || ''} · {active.appointment?.startTime?.slice(0,5) || ''} · {active.speciality || 'Consultation'}</p></div>{!readOnly && <div className="flex gap-2"><Button type="button" variant="secondary" icon={Save} disabled={saving || !can('consultations.update')} loading={saving} onClick={saveDraft}>Save draft</Button>{can('consultations.finalize') && <Button type="button" disabled={saving} loading={saving} onClick={finalize}>Finalize</Button>}</div>}</header>
            {field('speciality','Speciality',{placeholder:'e.g. General medicine'})}
            {field('chiefComplaints','Chief complaints',{textarea:true,rows:3})}
            <div className="grid gap-4 md:grid-cols-2">{field('symptoms','Symptoms',{textarea:true,placeholder:'One symptom per line'})}{field('examinationFindings','Examination findings',{textarea:true})}</div>
            {field('diagnoses','Diagnoses',{textarea:true,placeholder:'One diagnosis per line'})}
            {field('treatmentPlan','Treatment plan',{textarea:true,rows:4})}
            <div className="grid gap-4 md:grid-cols-2">{field('doctorObservations','Doctor observations',{textarea:true})}{field('followUpRecommendations','Follow-up recommendations',{textarea:true})}</div>
            <div className="flex flex-wrap items-center gap-4"><label className="text-sm font-medium text-slate-700">Follow-up date<input className="field mt-1" type="date" disabled={readOnly} value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate:e.target.value })}/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.shareWithPatient} disabled={readOnly} onChange={(e) => setForm({ ...form, shareWithPatient:e.target.checked })}/> Share finalized summary with patient portal</label></div>
            {can('lab.orders.create') && can('lab.catalogue.view') && active.status === 'draft' && <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-4"><div className="flex items-center gap-2"><Activity className="h-4 w-4 text-blue-700"/><h3 className="font-semibold text-slate-900">Order laboratory tests</h3></div><p className="mt-1 text-xs text-slate-600">Orders are linked to this patient, branch, and consultation.</p><div className="mt-3 grid gap-3 md:grid-cols-2"><label className="text-sm font-medium">Tests<select multiple className="field mt-1 min-h-28" value={selectedLabTests} disabled={saving} onChange={(e) => setSelectedLabTests(Array.from(e.target.selectedOptions, (option) => option.value))}>{labTests.filter((test) => test.status === 'active').map((test) => <option key={test.id} value={test.id}>{test.name}{test.category ? ` · ${test.category}` : ''}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">Use Ctrl or Command to select multiple tests.</span></label><div className="space-y-3"><label className="block text-sm font-medium">Priority<select className="field mt-1" value={labPriority} disabled={saving} onChange={(e) => setLabPriority(e.target.value)}><option value="routine">Routine</option><option value="urgent">Urgent</option><option value="stat">STAT</option></select></label><label className="block text-sm font-medium">Clinical note<textarea className="field mt-1" rows={3} maxLength={2000} disabled={saving} value={labNotes} onChange={(e) => setLabNotes(e.target.value)}/></label><Button type="button" size="sm" loading={saving} disabled={!selectedLabTests.length} onClick={createLabOrder}>Place lab order</Button></div></div></section>}
            {active?.patientId && labOrders.filter((order) => order.patientId === active.patientId).length > 0 && <section className="rounded-xl border border-slate-200 p-4"><h3 className="font-semibold">Patient laboratory orders</h3><div className="mt-2 space-y-2">{labOrders.filter((order) => order.patientId === active.patientId).slice(0,5).map((order) => <article key={order.id} className="rounded-lg bg-slate-50 p-3"><p className="text-sm font-medium">{order.items?.map((item) => item.test?.name).filter(Boolean).join(', ') || 'Lab order'}</p><p className="mt-1 text-xs capitalize text-slate-500">{order.status?.replaceAll('_',' ')} · {order.priority} · {new Date(order.createdAt).toLocaleDateString()}</p>{order.items?.filter((item) => item.result?.report?.status === 'finalized').map((item) => <div key={item.id} className="mt-2 border-t border-slate-200 pt-2 text-sm"><span className="font-medium">{item.test?.name}: </span>{item.result?.value || 'See report'} {item.result?.unit || ''}<span className="ml-2 text-xs capitalize text-emerald-700">Report finalized</span></div>)}</article>)}</div></section>}
            {history && <section className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary-700"/><h3 className="font-semibold">Patient history</h3></div><div className="mt-3 grid gap-3 sm:grid-cols-2">{[['Allergies',history.patient?.allergies],['Conditions',history.patient?.existingConditions],['Current medications',history.patient?.currentMedications]].map(([label,items]) => <p className="text-sm" key={label}><span className="font-medium">{label}: </span>{items?.length ? items.join(', ') : 'None recorded'}</p>)}</div><h4 className="mt-4 text-sm font-semibold">Previous finalized consultations</h4>{history.consultations?.filter((c) => c.id !== active.id).slice(0,5).map((c) => <article className="mt-2 border-t border-slate-200 pt-2 text-sm" key={c.id}><p className="font-medium">{new Date(c.finalizedAt).toLocaleDateString()} · {c.speciality || 'Consultation'}</p><p className="text-slate-600">{c.diagnoses?.map((d) => d.name).join(', ') || c.chiefComplaints || 'No summary available'}</p></article>)}{!history.consultations?.length && <p className="mt-1 text-sm text-slate-500">No prior finalized encounters.</p>}</section>}
          </div>}
        </main>
      </section>
    </>}
  </div>;
}
