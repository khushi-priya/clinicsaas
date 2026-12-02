import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  RefreshCw,
  Search,
  Users,
  CalendarDays,
  X,
  PhoneCall,
  Play,
  Check,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  Eye,
} from "lucide-react";

import Button from "../../components/common/Button";
import ErrorMessage from "../../components/common/ErrorMessage";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import { errorMessage } from "../../services/api";
import api from "../../services/api";
import { clinicService } from "../../services/clinicService";
import { usePermissions } from "../../hooks/usePermissions";
import { sanitizeMobileInput } from "../../utils/validators";

const call = (promise) => promise.then((r) => r.data.data);

export default function ClinicOperations({ section = "patients" }) {
  const [params] = useSearchParams();
  const { can } = usePermissions();

  const [items, setItems] = useState([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [page, setPage] = useState(1);
  const [patientBranchFilter, setPatientBranchFilter] = useState('');
  const [patientStatusFilter, setPatientStatusFilter] = useState('');
  const [appointmentDateFilter, setAppointmentDateFilter] = useState(() => params.get('date') || '');
  const [patients, setPatients] = useState([]);
  const [branches, setBranches] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [followUps, setFollowUps] = useState([]);

  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingQueueId, setUpdatingQueueId] = useState(null);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsMessage, setSlotsMessage] = useState('Choose a branch, doctor and date to see available times.');

  const [form, setForm] = useState({});
  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [registrationStep, setRegistrationStep] = useState('lookup');
  const [globalPatientQuery, setGlobalPatientQuery] = useState('');
  const [globalPatientMatches, setGlobalPatientMatches] = useState([]);
  const [globalPatientSearching, setGlobalPatientSearching] = useState(false);
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [reschedulingAppointment, setReschedulingAppointment] = useState(null);
  const [patientDetail, setPatientDetail] = useState(null);
  const [patientDetailLoading, setPatientDetailLoading] = useState(false);
  const [activationNotice, setActivationNotice] = useState(null);
  const [activationBusy, setActivationBusy] = useState(false);
  const [medicalDocuments, setMedicalDocuments] = useState([]);
  const [documentFile, setDocumentFile] = useState(null);
  const [documentCategory, setDocumentCategory] = useState('other');
  const [documentVisible, setDocumentVisible] = useState(false);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [documentDate, setDocumentDate] = useState('');
  const [documentBranchId, setDocumentBranchId] = useState('');
  const [documentBusy, setDocumentBusy] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const selectedPatientId = params.get("patientId");

  useEffect(() => {
    setAppointmentDateFilter(params.get('date') || '');
  }, [params]);

  const load = async () => {
    setLoading(true);
    setError("");

    try {
      let rows;

      if (section === "patients") {
        const [patientResult, branchResult] = await Promise.all([
          call(api.get('/clinic/operations/patients', { params: { q: query, page, limit: 20, ...(patientBranchFilter ? { branchId: patientBranchFilter } : {}), ...(patientStatusFilter ? { status: patientStatusFilter } : {}) } })),
          can('patients.create') ? call(api.get('/clinic/operations/patients/registration-options')) : can('branches.view') ? clinicService.branches() : Promise.resolve({ data: { branches: [] } }),
        ]);
        rows = patientResult;
        setBranches(branchResult.branches || branchResult.data?.branches || []);
        setTotalPatients(patientResult.total || 0);
      } else if (section === "appointments") {
        rows = await call(
          api.get("/clinic/operations/appointments", {
            params: appointmentDateFilter ? { date: appointmentDateFilter } : {},
          }),
        );

        // Read-only roles can view appointments without having appointment-create
        // permission. Only load booking form data when the user can create one.
        if (can('appointments.create')) {
          const [options, patientResponse, followUpResponse] = await Promise.all([
            call(api.get("/clinic/operations/appointment-options")),
            call(api.get("/clinic/operations/patients", { params: { limit: 100 } })),
            call(api.get('/clinic/follow-up-recommendations')),
          ]);
          setBranches(options.branches || []);
          setDoctors(options.doctors || []);
          setPatients(patientResponse.items || []);
          setFollowUps(followUpResponse.items || []);
        } else {
          setBranches([]); setDoctors([]); setPatients([]); setFollowUps([]);
        }
      } else {
        rows = await call(
          api.get("/clinic/operations/queue", {
            params: { date: params.get("date") || today },
          }),
        );
      }

      setItems(rows.items || rows || []);
    } catch (e) {
      setItems([]);
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // Load data when the section, search query, or URL parameters change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, query, params, page, patientBranchFilter, patientStatusFilter, appointmentDateFilter]);

  // When Book appointment is clicked from a patient row,
  // automatically select that patient and open the booking popup.
  useEffect(() => {
    if (section === "appointments" && selectedPatientId) {
      setForm((old) => ({
        ...old,
        patientId: Number(selectedPatientId),
        appointmentDate: old.appointmentDate || today,
      }));
      setAppointmentModalOpen(true);
    }
  }, [section, selectedPatientId]);

  useEffect(() => {
    if (section !== 'appointments' || !appointmentModalOpen || !form.branchId || !form.doctorMembershipId || !form.appointmentDate) {
      setAvailableSlots([]);
      setSlotsLoading(false);
      return;
    }
    let current = true;
    setSlotsLoading(true); setAvailableSlots([]); setSlotsMessage('Loading available times...');
    clinicService.appointmentSlots({ branchId: form.branchId, doctorMembershipId: form.doctorMembershipId, date: form.appointmentDate, durationMinutes: form.durationMinutes || 15, ...(reschedulingAppointment ? { excludeAppointmentId: reschedulingAppointment.id } : {}) })
      .then((response) => {
        if (!current) return;
        const slots = response.data.slots || [];
        setAvailableSlots(slots);
        setSlotsMessage(response.data.reason || (slots.length ? '' : 'No appointment times are available for this selection.'));
        if (form.startTime && !slots.includes(form.startTime.slice(0, 5))) setForm((old) => ({ ...old, startTime: '' }));
      })
      .catch((e) => { if (current) setSlotsMessage(errorMessage(e)); })
      .finally(() => { if (current) setSlotsLoading(false); });
    return () => { current = false; };
  }, [section, appointmentModalOpen, form.branchId, form.doctorMembershipId, form.appointmentDate, form.durationMinutes, reschedulingAppointment]);

  const set = (key, value) => {
    setForm((old) => ({
      ...old,
      [key]: value,
    }));
  };

  const searchGlobalPatients = async (event) => {
    event?.preventDefault();
    setGlobalPatientSearching(true);
    setError('');
    try {
      const result = await call(api.get('/clinic/operations/patients/global-lookup', { params: { q: globalPatientQuery } }));
      setGlobalPatientMatches(result.items || []);
    } catch (e) { setGlobalPatientMatches([]); setError(errorMessage(e)); }
    finally { setGlobalPatientSearching(false); }
  };
  const linkGlobalPatient = async (patient) => {
    setSaving(true); setError('');
    try {
      await call(api.post('/clinic/operations/patients/link', { patientUserId: patient.id }));
      setPatientModalOpen(false); setGlobalPatientMatches([]); setGlobalPatientQuery(''); setRegistrationStep('lookup'); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const resendPatientActivation = async (patientId) => {
    setActivationBusy(true); setError('');
    try {
      const result = await clinicService.resendPatientActivation(patientId);
      setActivationNotice({ patientId, status: result.data.status, delivered: result.data.delivered, message: result.data.delivered ? `Activation code sent by ${result.data.channel}. The patient must verify it before logging in.` : 'The activation code could not be delivered. Please check the delivery configuration and try again.' });
    } catch (e) { setError(errorMessage(e)); }
    finally { setActivationBusy(false); }
  };

  const submit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");

    try {
      const { walkIn, ...appointmentForm } = form;
      const payload =
        section === "patients"
          ? form
          : {
              ...appointmentForm,
              appointmentDate: form.appointmentDate || today,
              durationMinutes: Number(form.durationMinutes || 15),
            };
      let createdPatient = null;

      if (section === 'appointments' && reschedulingAppointment) {
        await call(api.patch(`/clinic/operations/appointments/${reschedulingAppointment.id}/reschedule`, { appointmentDate: payload.appointmentDate, startTime: payload.startTime, durationMinutes: payload.durationMinutes }));
      } else if (section === 'appointments' && walkIn) {
        await call(api.post('/clinic/operations/appointments/walk-ins', { branchId: payload.branchId, patientId: payload.patientId, doctorMembershipId: payload.doctorMembershipId, reason: payload.reason }));
      } else if (section === 'appointments' && payload.followUpConsultationId) {
        await clinicService.bookFollowUpAppointment(payload.followUpConsultationId, { appointmentDate: payload.appointmentDate, startTime: payload.startTime, durationMinutes: payload.durationMinutes, reason: payload.reason });
      } else if (section === 'patients') {
        createdPatient = await call(api.post('/clinic/operations/patients', payload));
      } else {
        await call(api.post(`/clinic/operations/${section}`, payload));
      }

      setForm({});

      if (section === "patients") {
        setPatientModalOpen(false);
        setActivationNotice(createdPatient.activation ? {
          patientId: createdPatient.id,
          status: createdPatient.activation.status,
          delivered: createdPatient.activation.delivered,
          message: `Portal account: ${createdPatient.accountStatus || 'pending'} activation. ${createdPatient.activation.message || ''}`.trim(),
        } : null);
      } else {
        await call(api.post(`/clinic/operations/${section}`, payload));
      }
      if (section === "appointments") {
        setAppointmentModalOpen(false);
        setReschedulingAppointment(null);
      }

      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const updateQueue = async (entry, status) => {
    setError("");
    setUpdatingQueueId(entry.id);
    try {
      await call(api.patch(`/clinic/operations/queue/${entry.id}/status`, { status }));
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUpdatingQueueId(null);
    }
  };
  const updateAppointment = async (appointment, status) => {
    setError("");
    setUpdatingQueueId(`appointment-${appointment.id}`);
    try {
      await call(api.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status }));
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUpdatingQueueId(null);
    }
  };
  const undoPrematureCheckIn = async (appointment) => {
    setError("");
    setUpdatingQueueId(`appointment-${appointment.id}`);
    try {
      await call(api.patch(`/clinic/operations/appointments/${appointment.id}/undo-premature-check-in`));
      await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setUpdatingQueueId(null); }
  };
  const openReschedule = (appointment) => {
    const [startHour, startMinute] = appointment.startTime.slice(0, 5).split(':').map(Number);
    const [endHour, endMinute] = appointment.endTime.slice(0, 5).split(':').map(Number);
    setReschedulingAppointment(appointment);
    setForm({ patientId: appointment.patientId, branchId: appointment.branchId, doctorMembershipId: appointment.doctorMembershipId, appointmentDate: appointment.appointmentDate, startTime: '', durationMinutes: Math.max(5, (endHour * 60 + endMinute) - (startHour * 60 + startMinute)), reason: appointment.reason || '' });
    setAppointmentModalOpen(true);
  };
  const openPatient = async (patientId) => {
    setPatientDetail(null);
    setPatientDetailLoading(true);
    try {
      const data = await call(api.get(`/clinic/operations/patients/${patientId}`));
      if (can('medical_records.history.view')) {
        data.clinicalHistory = await call(api.get(`/clinic/patients/${patientId}/medical-history`));
      }
      if (can('medical_records.documents.view')) {
        const documentResponse = await clinicService.medicalDocuments({ patientId, limit: 100 });
        setMedicalDocuments(documentResponse.data?.items || []);
        const branchResponse = !data.branchId && can('branches.view') ? await clinicService.branches() : { data: { branches: [] } };
        const availableBranches = branchResponse.data?.branches || [];
        setBranches(availableBranches);
        setDocumentBranchId(String(data.branchId || availableBranches[0]?.id || ''));
      } else setMedicalDocuments([]);
      setPatientDetail(data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPatientDetailLoading(false);
    }
  };

  const submitMedicalDocument = async (event) => {
    event.preventDefault();
    if (!patientDetail || !documentFile || !documentBranchId) return;
    // React clears SyntheticEvent.currentTarget after the handler yields. Keep
    // the form reference before awaiting the upload so a successful request
    // cannot be reported as a failure while resetting the form.
    const formElement = event.currentTarget;
    setDocumentBusy(true); setError('');
    try {
      const formData = new FormData();
      formData.append('document', documentFile); formData.append('patientId', String(patientDetail.id)); formData.append('branchId', documentBranchId); formData.append('category', documentCategory); formData.append('patientVisible', String(documentVisible));
      formData.append('documentTitle', documentTitle || documentFile.name); if (documentDescription) formData.append('description', documentDescription); if (documentDate) formData.append('documentDate', documentDate);
      const result = await clinicService.uploadMedicalDocument(formData);
      setMedicalDocuments((rows) => [{ ...result.data, patient: { firstName: patientDetail.firstName, lastName: patientDetail.lastName, patientNumber: patientDetail.patientNumber }, branch: { id: documentBranchId, name: branches.find((branch) => String(branch.id) === String(documentBranchId))?.name } }, ...rows]); setDocumentFile(null); setDocumentTitle(''); setDocumentDescription(''); setDocumentDate(''); formElement.reset(); setDocumentVisible(false);
    } catch (e) { setError(errorMessage(e)); }
    finally { setDocumentBusy(false); }
  };
  const removeMedicalDocument = async (id) => {
    setDocumentBusy(true); setError('');
    try { await clinicService.deleteMedicalDocument(id); setMedicalDocuments((rows) => rows.filter((row) => row.id !== id)); }
    catch (e) { setError(errorMessage(e)); }
    finally { setDocumentBusy(false); }
  };
  const downloadMedicalDocument = async (doc) => {
    try { const response = await clinicService.downloadMedicalDocument(doc.id); const url = URL.createObjectURL(response.data); const anchor = document.createElement('a'); anchor.href = url; anchor.download = doc.originalFilename; anchor.click(); URL.revokeObjectURL(url); }
    catch (e) { setError(errorMessage(e)); }
  };
  const previewMedicalDocument = async (doc) => {
    try { const response = await clinicService.previewMedicalDocument(doc.id); const url = URL.createObjectURL(response.data); window.open(url, '_blank', 'noopener,noreferrer'); window.setTimeout(() => URL.revokeObjectURL(url), 60000); }
    catch (e) { setError(errorMessage(e)); }
  };

  const pageTitle =
    section === "patients"
      ? "Patients"
      : section === "appointments"
        ? "Appointments"
        : "Waiting queue";

  return (
    <main className="space-y-5">
      {/* Page header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-primary-700">
            Clinic operations
          </p>

          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            {pageTitle}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Clinic records are scoped to your active clinic and permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {section === "patients" && can("patients.create") && (
            <Button
              icon={Users}
              onClick={() => {
                setForm({});
                setRegistrationStep('lookup');
                setGlobalPatientQuery('');
                setGlobalPatientMatches([]);
                setPatientModalOpen(true);
              }}
            >
              Register Patient
            </Button>
          )}

          {/* Book appointment button beside Refresh */}
          {section === "appointments" && can("appointments.create") && (
            <Button
              icon={CalendarDays}
              onClick={() => {
                setReschedulingAppointment(null);
                setForm({
                  patientId: selectedPatientId
                    ? Number(selectedPatientId)
                    : "",
                  appointmentDate: today,
                });
                setAppointmentModalOpen(true);
              }}
            >
              Book appointment
            </Button>
          )}
          {section === "appointments" && can("appointments.create") && can("queue.update") && (
            <Button variant="secondary" icon={Users} onClick={() => { setReschedulingAppointment(null); setForm({ patientId: selectedPatientId ? Number(selectedPatientId) : '', appointmentDate: today, walkIn: true }); setAppointmentModalOpen(true); }}>
              Add walk-in
            </Button>
          )}

          <Button
            variant="secondary"
            icon={RefreshCw}
            disabled={loading}
            onClick={load}
          >
            Refresh
          </Button>
        </div>
      </header>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      {section === 'patients' && activationNotice && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status"><span>{activationNotice.message}</span>{activationNotice.status === 'pending' && activationNotice.patientId && can('patients.create') && <Button type="button" size="sm" variant="secondary" loading={activationBusy} onClick={() => resendPatientActivation(activationNotice.patientId)}>Resend activation code</Button>}</div>}

      {/* Register Patient Popup */}
      {section === "patients" && patientModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="register-patient-title"
            className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="register-patient-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  {registrationStep === 'lookup' ? 'Find existing patient' : 'Register new patient'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {registrationStep === 'lookup' ? 'Search the secure global patient directory before creating a new record.' : 'This will create a global patient account and link it to this clinic.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPatientModalOpen(false)}
                disabled={saving}
                aria-label="Close registration form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {registrationStep === 'lookup' ? <div className="space-y-4 p-5 sm:p-6">
              <form onSubmit={searchGlobalPatients} className="flex gap-2"><input className="field" value={globalPatientQuery} onChange={(e) => setGlobalPatientQuery(e.target.value)} placeholder="Search mobile, email, patient code, or name" aria-label="Search global patients"/><Button type="submit" icon={Search} disabled={globalPatientSearching || globalPatientQuery.trim().length < 2}>{globalPatientSearching ? 'Searching...' : 'Search'}</Button></form>
              {globalPatientMatches.length > 0 ? <div className="max-h-72 space-y-2 overflow-y-auto">{globalPatientMatches.map((patient) => <article key={patient.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="font-semibold text-slate-900">{patient.name}</p><p className="mt-1 text-xs text-slate-600">{patient.patientCode} · {patient.mobile || 'No mobile'} · {patient.email || 'No email'}</p><p className="mt-1 text-xs text-slate-500">{patient.mobileVerified ? 'Mobile verified' : 'Verification pending'}{patient.linkedToClinic ? ` · Already linked as ${patient.clinicPatientNumber}` : ''}</p></div>{patient.linkedToClinic ? <span className="text-sm font-medium text-emerald-700">Already linked</span> : <Button type="button" disabled={saving} onClick={() => linkGlobalPatient(patient)}>{saving ? 'Linking...' : 'Verify and link'}</Button>}</article>)}</div> : globalPatientQuery.trim().length >= 2 && !globalPatientSearching ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">No matching patient account found. You can register a new patient.</p> : <p className="text-sm text-slate-500">Search by a detail provided by the patient. Results contain identity information only.</p>}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" onClick={() => setPatientModalOpen(false)}>Cancel</Button><Button type="button" onClick={() => { setForm({}); setRegistrationStep('new'); }}>Register New Patient</Button></div>
            </div> : <form onSubmit={submit} className="space-y-5 p-5 sm:p-6">
              <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">A new patient gets a portal account in pending status. They can activate it by verifying a one-time code sent to their mobile or email, or request a code from Patient Login.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {branches.length > 0 && (
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-sm font-medium text-slate-700">Branch</span>
                    <select className="field" value={form.branchId || ""} onChange={(e) => set("branchId", e.target.value || undefined)}>
                      <option value="">Clinic-wide / not assigned</option>
                      {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                    </select>
                  </label>
                )}
                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">
                    First name *
                  </span>
                  <input
                    required
                    className="field"
                    placeholder="Enter first name"
                    value={form.firstName || ""}
                    onChange={(e) => set("firstName", e.target.value)}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">
                    Last name *
                  </span>
                  <input
                    required
                    className="field"
                    placeholder="Enter last name"
                    value={form.lastName || ""}
                    onChange={(e) => set("lastName", e.target.value)}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">
                    Phone
                  </span>
                  <input
                    className="field"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    placeholder="10-digit phone number"
                    value={form.phone || ""}
                    onChange={(e) => set("phone", sanitizeMobileInput(e.target.value))}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">
                    Email
                  </span>
                  <input
                    className="field"
                    type="email"
                    placeholder="Enter email address"
                    value={form.email || ""}
                    onChange={(e) => set("email", e.target.value)}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">
                    Date of birth
                  </span>
                  <input
                    className="field"
                    type="date"
                    value={form.dateOfBirth || ""}
                    onChange={(e) => set("dateOfBirth", e.target.value)}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">
                    Gender
                  </span>
                  <select
                    className="field"
                    value={form.gender || "unspecified"}
                    onChange={(e) => set("gender", e.target.value)}
                  >
                    <option value="unspecified">Not specified</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                </label>

                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-medium text-slate-700">
                    City
                  </span>
                  <input
                    className="field"
                    placeholder="Enter city"
                    value={form.city || ""}
                    onChange={(e) => set("city", e.target.value)}
                  />
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => setPatientModalOpen(false)}
                >
                  Cancel
                </Button>

                <Button type="submit" disabled={saving}>
                  {saving ? "Registering..." : "Register Patient"}
                </Button>
              </div>
            </form>}
          </section>
        </div>
      )}

      {section === "patients" && (patientDetailLoading || patientDetail) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !patientDetailLoading) setPatientDetail(null); }}>
          <section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="patient-profile-title">
            <header className="flex items-start justify-between border-b border-slate-100 p-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Patient profile</p><h2 id="patient-profile-title" className="mt-1 text-xl font-semibold">{patientDetail ? `${patientDetail.firstName} ${patientDetail.lastName}` : 'Loading patient...'}</h2>{patientDetail && <p className="mt-1 text-sm text-slate-500">{patientDetail.patientNumber}</p>}</div><button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close patient profile" disabled={patientDetailLoading} onClick={() => setPatientDetail(null)}><X className="h-5 w-5"/></button></header>
            {patientDetailLoading ? <div className="p-8"><LoadingSpinner/></div> : patientDetail && <div className="space-y-5 p-5">
              {patientDetail.portalAccount && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><div><p className="font-medium text-slate-800">Patient portal account: <span className="capitalize">{patientDetail.portalAccount.status}</span></p><p className="mt-1 text-xs text-slate-500">Mobile {patientDetail.portalAccount.mobileVerified ? 'verified' : 'not verified'} · Email {patientDetail.portalAccount.emailVerified ? 'verified' : 'not verified'}</p></div>{patientDetail.portalAccount.status === 'pending' && can('patients.create') && <Button type="button" size="sm" variant="secondary" loading={activationBusy} onClick={() => resendPatientActivation(patientDetail.id)}>Resend activation code</Button>}</div>}
              <section><h3 className="font-semibold text-slate-900">Contact and demographics</h3><dl className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Phone</dt><dd className="mt-0.5 text-slate-900">{patientDetail.phone || 'Not provided'}</dd></div><div><dt className="text-slate-500">Email</dt><dd className="mt-0.5 text-slate-900">{patientDetail.email || 'Not provided'}</dd></div><div><dt className="text-slate-500">Date of birth</dt><dd className="mt-0.5 text-slate-900">{patientDetail.dateOfBirth || 'Not provided'}</dd></div><div><dt className="text-slate-500">Gender  |  Blood group</dt><dd className="mt-0.5 capitalize text-slate-900">{patientDetail.gender || 'Not specified'}  |  {patientDetail.bloodGroup || 'Not provided'}</dd></div><div className="sm:col-span-2"><dt className="text-slate-500">Address</dt><dd className="mt-0.5 text-slate-900">{[patientDetail.address, patientDetail.city, patientDetail.district, patientDetail.state, patientDetail.postalCode].filter(Boolean).join(', ') || 'Not provided'}</dd></div><div><dt className="text-slate-500">Emergency contact</dt><dd className="mt-0.5 text-slate-900">{patientDetail.emergencyContactName || 'Not provided'}{patientDetail.emergencyContactPhone ? `  |  ${patientDetail.emergencyContactPhone}` : ''}</dd></div><div><dt className="text-slate-500">Status</dt><dd className="mt-0.5 capitalize text-slate-900">{patientDetail.status}</dd></div></dl></section>
              {can('medical_records.view') && <section><h3 className="font-semibold text-slate-900">Medical profile</h3><div className="mt-3 grid gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-4 text-sm sm:grid-cols-2">{[['Medical history',patientDetail.medicalHistory],['Surgical history',patientDetail.surgicalHistory],['Family history',patientDetail.familyHistory],['Allergies',(patientDetail.allergies || []).join(', ')],['Existing conditions',(patientDetail.existingConditions || []).join(', ')],['Current medications',(patientDetail.currentMedications || []).join(', ')]] .map(([label,value]) => <div key={label}><p className="font-medium text-slate-700">{label}</p><p className="mt-1 whitespace-pre-wrap text-slate-700">{value || 'None recorded.'}</p></div>)}</div></section>}
              {can('medical_records.documents.view') && <section><div className="flex items-center justify-between gap-3"><h3 className="font-semibold text-slate-900">Medical documents</h3><span className="text-xs text-slate-500">Private clinic files · up to 10 MB · PDF, JPG or PNG</span></div>{medicalDocuments.length ? <div className="mt-3 space-y-2">{medicalDocuments.map((doc) => <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3" key={doc.id}><div><p className="text-sm font-medium">{doc.originalFilename}</p><p className="mt-1 text-xs capitalize text-slate-500">{doc.category.replaceAll('_',' ')} · {new Date(doc.createdAt).toLocaleDateString()} · {doc.patientVisible ? 'Shared with patient' : 'Clinic only'}</p></div><div className="flex gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => downloadMedicalDocument(doc)}>Download</Button>{can('medical_records.documents.delete') && <Button type="button" size="sm" variant="secondary" disabled={documentBusy} onClick={() => removeMedicalDocument(doc.id)}>Delete</Button>}</div></article>)}</div> : <p className="mt-2 text-sm text-slate-500">No medical documents are attached to this patient.</p>}{can('medical_records.documents.upload') && <form onSubmit={submitMedicalDocument} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"><label className="text-sm font-medium">Document<input className="field mt-1" type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}/></label><label className="text-sm font-medium">Category<select className="field mt-1" value={documentCategory} onChange={(e) => setDocumentCategory(e.target.value)}>{[['medical_history','Medical history'],['lab_report','Lab report'],['imaging','Imaging'],['referral','Referral'],['insurance','Insurance'],['other','Other']].map(([value,label]) => <option value={value} key={value}>{label}</option>)}</select></label>{!patientDetail.branchId && <label className="text-sm font-medium">Branch<select className="field mt-1" required value={documentBranchId} onChange={(e) => setDocumentBranchId(e.target.value)}><option value="">Select branch</option>{branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>}<label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={documentVisible} onChange={(e) => setDocumentVisible(e.target.checked)}/> Share securely with the patient portal</label><div className="sm:col-span-2"><Button type="submit" loading={documentBusy} disabled={!documentFile || !documentBranchId}>Upload document</Button></div></form>}</section>}              {can('medical_records.history.view') && patientDetail.clinicalHistory && <><section><h3 className="font-semibold text-slate-900">Consultation history</h3>{patientDetail.clinicalHistory.consultations.length ? <div className="mt-3 space-y-3">{patientDetail.clinicalHistory.consultations.map((consultation) => <article key={consultation.id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium text-slate-800">{consultation.speciality || 'Consultation'}{consultation.diagnoses?.length ? `  |  ${consultation.diagnoses.map((item) => item.name).join(', ')}` : ''}</p><time className="text-xs text-slate-500">{consultation.finalizedAt ? new Date(consultation.finalizedAt).toLocaleString() : ''}</time></div>{consultation.chiefComplaints && <p className="mt-2 text-sm text-slate-600">{consultation.chiefComplaints}</p>}{consultation.treatmentPlan && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{consultation.treatmentPlan}</p>}</article>)}</div> : <p className="mt-2 text-sm text-slate-500">No finalized consultations recorded.</p>}</section><section><h3 className="font-semibold text-slate-900">Vitals history</h3>{patientDetail.clinicalHistory.vitals.length ? <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Recorded','Blood pressure','Heart rate','Temperature','Oxygen','Weight'].map((heading) => <th className="px-3 py-2" key={heading}>{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{patientDetail.clinicalHistory.vitals.map((vital) => <tr key={vital.id}><td className="px-3 py-2">{new Date(vital.recordedAt).toLocaleString()}</td><td className="px-3 py-2">{vital.systolicBloodPressure && vital.diastolicBloodPressure ? `${vital.systolicBloodPressure}/${vital.diastolicBloodPressure} mmHg` : '-'}</td><td className="px-3 py-2">{vital.heartRate ? `${vital.heartRate} bpm` : '-'}</td><td className="px-3 py-2">{vital.temperatureCelsius ? `${vital.temperatureCelsius}  deg C` : '-'}</td><td className="px-3 py-2">{vital.oxygenSaturation ? `${vital.oxygenSaturation}%` : '-'}</td><td className="px-3 py-2">{vital.weightKg ? `${vital.weightKg} kg` : '-'}</td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-slate-500">No vitals recorded.</p>}</section></>}
              {can('appointments.view') && <section><h3 className="font-semibold text-slate-900">Appointment history</h3>{patientDetail.appointments?.length ? <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Date & time','Doctor','Branch','Status'].map((x) => <th className="px-3 py-2" key={x}>{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{patientDetail.appointments.map((appointment) => <tr key={appointment.id}><td className="px-3 py-2">{appointment.appointmentDate}  |  {appointment.startTime.slice(0,5)}</td><td className="px-3 py-2">{appointment.doctor?.user?.name || '-'}</td><td className="px-3 py-2">{appointment.branch?.name || '-'}</td><td className="px-3 py-2 capitalize">{appointment.status.replaceAll('_',' ')}</td></tr>)}</tbody></table></div> : <p className="mt-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No appointment history is available for your branch access.</p>}</section>}
              <div className="flex justify-end">{can('appointments.create') && <Link to={`/clinic/appointments?patientId=${encodeURIComponent(patientDetail.id)}`}><Button icon={CalendarDays}>Book appointment</Button></Link>}</div>
            </div>}
          </section>
        </div>
      )}

      {/* Book appointment Popup */}
      {section === "appointments" &&
        (can("appointments.create") || (reschedulingAppointment && can("appointments.update"))) &&
        appointmentModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !saving) {
                setAppointmentModalOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="book-appointment-title"
              className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl"
            >
              {/* Popup header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2
                    id="book-appointment-title"
                    className="text-lg font-semibold text-slate-900"
                  >
                    {reschedulingAppointment ? 'Reschedule appointment' : form.walkIn ? 'Check in walk-in' : 'Book appointment'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {form.walkIn ? 'Select the patient, branch and doctor to add them to today’s waiting queue.' : reschedulingAppointment ? 'Choose a new available time. The appointment keeps its history.' : 'Select a patient, branch and doctor to schedule an appointment.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setAppointmentModalOpen(false)}
                  disabled={saving}
                  aria-label="Close appointment form"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Appointment form */}
              <form onSubmit={submit} className="space-y-5 p-5 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Patient */}
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-sm font-medium text-slate-700">
                      Select patient *
                    </span>
                    <select
                      required
                      className="field"
                      value={form.patientId || ""}
                      disabled={Boolean(reschedulingAppointment || form.followUpConsultationId)}
                      onChange={(e) =>
                        set("patientId", Number(e.target.value))
                      }
                    >
                      <option value="">Select patient</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.patientNumber}  |  {p.firstName} {p.lastName}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Branch */}
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Select branch *
                    </span>
                    <select
                      required
                      className="field"
                      value={form.branchId || ""}
                      disabled={Boolean(reschedulingAppointment || form.followUpConsultationId)}
                      onChange={(e) =>
                      setForm((old) => ({ ...old, branchId: Number(e.target.value), doctorMembershipId: '', startTime: '' }))
                      }
                    >
                      <option value="">Select branch</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Doctor */}
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Select doctor *
                    </span>
                    <select
                      required
                      className="field"
                      value={form.doctorMembershipId || ""}
                      disabled={Boolean(reschedulingAppointment || form.followUpConsultationId)}
                      onChange={(e) =>
                        set("doctorMembershipId", Number(e.target.value))
                      }
                    >
                      <option value="">Select doctor</option>
                      {doctors.filter((doctor) => !form.branchId || doctor.branchIds.includes(Number(form.branchId))).map((d) => (
                        <option key={d.membershipId} value={d.membershipId}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  {!form.walkIn && <>
                  {/* Appointment date */}
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Appointment date *
                    </span>
                    <input
                      required
                      className="field"
                      type="date"
                      min={today}
                      value={form.appointmentDate || today}
                      onChange={(e) =>
                        set("appointmentDate", e.target.value)
                      }
                    />
                  </label>

                  {/* Start time */}
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Start time *
                    </span>
                    <select required className="field" value={form.startTime || ''} disabled={slotsLoading || !availableSlots.length} onChange={(e) => set('startTime', e.target.value)}>
                      <option value="">{slotsLoading ? 'Finding available times...' : availableSlots.length ? 'Select an available time' : 'No times available'}</option>
                      {availableSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                    </select>
                    {slotsMessage && <span className="text-xs text-slate-500">{slotsMessage}</span>}
                  </label>

                  {/* Duration */}
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Duration (minutes)
                    </span>
                    <input
                      className="field"
                      type="number"
                      min="5"
                      max="240"
                      value={form.durationMinutes || 15}
                      onChange={(e) =>
                        set("durationMinutes", e.target.value)
                      }
                    />
                  </label>

                  {/* Visit reason */}
                  </>}
                  {/* Visit reason */}
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-sm font-medium text-slate-700">
                      Visit reason
                    </span>
                    <input
                      className="field"
                      placeholder="Enter visit reason"
                      value={form.reason || ""}
                      onChange={(e) => set("reason", e.target.value)}
                    />
                  </label>
                </div>

                {/* Popup actions */}
                <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => setAppointmentModalOpen(false)}
                  >
                    Cancel
                  </Button>

                  <Button type="submit" disabled={saving}>
                    {saving ? "Booking..." : "Book appointment"}
                  </Button>
                </div>
              </form>
            </section>
          </div>
        )}

      {/* Patient search */}
      {section === "patients" && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-64 flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input className="field pl-9" placeholder="Search name, patient ID, mobile or email" value={query} onChange={(e) => { setPage(1); setQuery(e.target.value); }} />
          </div>
          {branches.length > 0 && <select className="field w-auto min-w-48" aria-label="Filter patients by branch" value={patientBranchFilter} onChange={(e) => { setPage(1); setPatientBranchFilter(e.target.value); }}><option value="">All authorized branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select>}
          <select className="field w-auto min-w-40" aria-label="Filter patients by status" value={patientStatusFilter} onChange={(e) => { setPage(1); setPatientStatusFilter(e.target.value); }}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
          <span className="text-sm text-slate-500">{totalPatients} patient{totalPatients === 1 ? '' : 's'}</span>
        </div>
      )}

      {section === 'appointments' && <div className="flex flex-wrap items-end gap-3"><label className="text-sm font-medium text-slate-700">Appointment date<input className="field mt-1 w-auto" type="date" value={appointmentDateFilter} onChange={(event) => setAppointmentDateFilter(event.target.value)}/></label><Button type="button" variant="secondary" disabled={!appointmentDateFilter} onClick={() => setAppointmentDateFilter('')}>All dates</Button><p className="pb-2 text-sm text-slate-500">Leave the date empty to view appointments across all dates available to your clinic and branch access.</p></div>}

      {section === 'appointments' && can('appointments.create') && followUps.length > 0 && <section className="card p-5"><h2 className="font-semibold">Follow-up recommendations</h2><p className="mt-1 text-sm text-slate-500">Book a real appointment linked to the completed consultation.</p><div className="mt-3 divide-y divide-slate-100">{followUps.filter((item) => !item.followUpAppointments?.some((appointment) => !['cancelled','no_show'].includes(appointment.status))).map((item) => <article className="flex flex-wrap items-center justify-between gap-3 py-3" key={item.id}><div><p className="font-medium">{item.patient?.firstName} {item.patient?.lastName} · {item.patient?.patientNumber}</p><p className="text-xs text-slate-500">Recommended {item.followUpDate} · {item.branch?.name}{item.followUpRecommendations ? ` · ${item.followUpRecommendations}` : ''}</p></div><Button size="sm" variant="secondary" icon={CalendarDays} onClick={() => { setReschedulingAppointment(null); setForm({ followUpConsultationId: item.id, patientId: item.patientId, branchId: item.branchId, doctorMembershipId: item.doctorMembershipId, appointmentDate: item.followUpDate, reason: item.followUpRecommendations || 'Follow-up consultation' }); setAppointmentModalOpen(true); }}>Schedule follow-up</Button></article>)}</div></section>}

      {/* Records table */}
      <section className="card overflow-hidden">
        {loading ? (
          <div className="p-8">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No {section} found for this view.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {(section === "patients"
                    ? [
                        "Patient ID",
                        "Name",
                        "Mobile / Email",
                        "Demographics",
                        "Branch / Status",
                        "Last appointment",
                        "Visits",
                        "Registered",
                        "Action",
                      ]
                    : section === "appointments"
                      ? ["Time", "Patient", "Doctor", "Branch", "Status", "Actions"]
                      : ["Token", "Patient", "Doctor", "Branch", "Status", "Actions"]
                  ).map((heading) => (
                    <th className="whitespace-nowrap px-4 py-3" key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row.id || row.appointmentId}>
                    {section === "patients" ? (
                      <>
                        <td className="whitespace-nowrap px-4 py-3 font-medium">
                          {row.patientNumber}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          {row.firstName} {row.lastName}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3"><p>{row.phone || "-"}</p><p className="mt-1 text-xs text-slate-500">{row.email || "-"}</p></td>

                        <td className="whitespace-nowrap px-4 py-3"><p className="capitalize">{row.gender || 'unspecified'}</p><p className="mt-1 text-xs text-slate-500">{row.dateOfBirth ? `DOB ${row.dateOfBirth}` : 'DOB not provided'}</p></td>

                        <td className="whitespace-nowrap px-4 py-3"><p>{row.branchName || 'Branch not assigned'}</p><p className="mt-1 text-xs capitalize text-slate-500">{row.status}</p></td>

                        <td className="whitespace-nowrap px-4 py-3">{row.lastAppointment || 'No appointments'}</td>

                        <td className="whitespace-nowrap px-4 py-3">{row.totalAppointments}</td>

                        <td className="whitespace-nowrap px-4 py-3">
                          {new Date(row.createdAt).toLocaleDateString()}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2">
                          <Button type="button" size="sm" variant="secondary" icon={Eye} aria-label={`View ${row.firstName} ${row.lastName}`} onClick={() => openPatient(row.id)} />
                          {can("appointments.create") && (
                            <Link
                              to={`/clinic/appointments?patientId=${encodeURIComponent(
                                row.id,
                              )}`}
                            >
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                icon={CalendarDays}
                              >
                                Book appointment
                              </Button>
                            </Link>
                          )}
                          </div>
                        </td>
                      </>
                    ) : section === "appointments" ? (
                      <>
                        <td className="whitespace-nowrap px-4 py-3">
                          {row.appointmentDate || row.appointment?.appointmentDate || "-"}{" "}
                          {row.startTime?.slice(0, 5) || row.appointment?.startTime?.slice(0, 5) || ""}
                          {(row.appointmentType || row.appointment?.appointmentType) && <span className="mt-1 block text-xs capitalize text-slate-500">{(row.appointmentType || row.appointment?.appointmentType).replaceAll('_',' ')}</span>}
                        </td>

                        <td className="px-4 py-3">
                          {row.patient?.firstName || row.appointment?.patient?.firstName || "-"} {row.patient?.lastName || row.appointment?.patient?.lastName || ""}
                          {(row.patient?.patientNumber || row.appointment?.patient?.patientNumber) && <span className="mt-1 block text-xs text-slate-500">{row.patient?.patientNumber || row.appointment?.patient?.patientNumber}</span>}
                        </td>

                        <td className="px-4 py-3">
                          {row.doctor?.user?.name || row.appointment?.doctor?.user?.name || "-"}
                        </td>

                        <td className="px-4 py-3">
                          {row.branch?.name || row.appointment?.branch?.name || "-"}
                        </td>

                        <td className="px-4 py-3 capitalize">{["booked", "confirmed", "checked_in", "completed", "cancelled", "no_show"].includes(row.status) ? row.status.replaceAll("_", " ") : "Status unavailable"}{row.bookingSource && <span className="mt-1 block text-xs text-slate-500">Source: {row.bookingSource.replaceAll('_',' ')}</span>}{row.queueEntry?.status && <span className="mt-1 block text-xs text-slate-500">Queue: {row.queueEntry.status === 'inactive' ? 'check-in undone' : row.queueEntry.status.replaceAll("_", " ")} · Token {row.queueEntry.tokenNumber}</span>}</td>
                        <td className="px-4 py-3">
                          {can("appointments.update") && <div className="flex flex-wrap gap-2">
                            {['booked', 'confirmed'].includes(row.status) && <Button size="sm" variant="secondary" disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => openReschedule(row)}>Reschedule</Button>}
                            {["booked", "confirmed"].includes(row.status) && <>
                              {row.status === "booked" && <Button size="sm" variant="secondary" disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => updateAppointment(row, "confirmed")}>Confirm</Button>}
                              <Button size="sm" variant="secondary" disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => updateAppointment(row, "checked_in")}>Check in</Button>
                              <Button size="sm" variant="secondary" disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => updateAppointment(row, "cancelled")}>Cancel</Button>
                            </>}
                            {row.status === "confirmed" && <Button size="sm" variant="secondary" disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => updateAppointment(row, "no_show")}>No show</Button>}
                            {row.status === "checked_in" && <Button size="sm" icon={CheckCircle2} disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => updateAppointment(row, "completed")}>Complete</Button>}
                            {row.prematureCheckIn && <Button size="sm" variant="secondary" disabled={updatingQueueId === `appointment-${row.id}`} onClick={() => undoPrematureCheckIn(row)}>Undo premature check-in</Button>}
                          </div>}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 font-semibold">
                          {row.tokenNumber}
                        </td>

                        <td className="px-4 py-3">
                          {row.appointment?.patient?.firstName}{" "}
                          {row.appointment?.patient?.lastName}
                        </td>

                        <td className="px-4 py-3">{row.appointment?.doctor?.user?.name || "-"}</td>

                        <td className="px-4 py-3">{row.branch?.name || "-"}</td>

                        <td className="px-4 py-3">{row.status}</td>

                        <td className="px-4 py-3">
                          {can("queue.update") && <div className="flex flex-wrap gap-2">
                            {row.status === "waiting" && <Button size="sm" variant="secondary" icon={PhoneCall} disabled={updatingQueueId === row.id} onClick={() => updateQueue(row, "called")}>Call</Button>}
                            {row.status === "called" && <Button size="sm" variant="secondary" icon={Play} disabled={updatingQueueId === row.id} onClick={() => updateQueue(row, "in_consultation")}>Start</Button>}
                            {row.status === "in_consultation" && <Button size="sm" icon={Check} disabled={updatingQueueId === row.id} onClick={() => updateQueue(row, "completed")}>Complete</Button>}
                            {["waiting", "called"].includes(row.status) && <Button size="sm" variant="secondary" icon={SkipForward} disabled={updatingQueueId === row.id} onClick={() => updateQueue(row, "skipped")}>Skip</Button>}
                            {row.status === "skipped" && <Button size="sm" variant="secondary" icon={RotateCcw} disabled={updatingQueueId === row.id} onClick={() => updateQueue(row, "waiting")}>Recall</Button>}
                          </div>}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {section === 'patients' && !loading && totalPatients > 20 && <div className="flex items-center justify-between text-sm text-slate-600"><span>Page {page} of {Math.ceil(totalPatients / 20)}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= Math.ceil(totalPatients / 20)} onClick={() => setPage((current) => current + 1)}>Next</Button></div></div>}

      {section === "appointments" && items.length === 0 && (
        <p className="text-xs text-slate-500">
          Appointment slots are checked against clinic hours, doctor schedules,
          branch assignment and existing bookings.
        </p>
      )}
    </main>
  );
}
