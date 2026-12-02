'use strict';

const h = require('../helpers');

let tenant; let otherTenant; let owner; let doctor; let nurse; let otherOwner; let otherNurse; let receptionist; let consultationId;
const testTimeZone = () => tenant?.clinic?.timeZone || (String(tenant?.clinic?.country || '').toLowerCase() === 'india' ? 'Asia/Kolkata' : 'UTC');
const testToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: testTimeZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

beforeAll(async () => {
  await h.resetDb();
  tenant = await h.createTenant('Clinical Clinic', 'clinical');
  otherTenant = await h.createTenant('Other Clinical Clinic', 'otherclinical');
  owner = (await h.loginAs('owner.clinical@test.com')).c;
  doctor = (await h.loginAs('doctor.clinical@test.com')).c;
  const nurseUser = await h.createUser({ name: 'Clinical Nurse', email: 'nurse.clinical@test.com' });
  await h.addMember(tenant.clinic, nurseUser, 'nurse', { branches: [tenant.branch] });
  nurse = (await h.loginAs('nurse.clinical@test.com')).c;
  const otherNurseUser = await h.createUser({ name: 'Other Clinic Nurse', email: 'nurse.otherclinical@test.com' });
  await h.addMember(otherTenant.clinic, otherNurseUser, 'nurse', { branches: [otherTenant.branch] });
  otherNurse = (await h.loginAs('nurse.otherclinical@test.com')).c;
  const receptionistUser = await h.createUser({ name: 'Limited Receptionist', email: 'limited-reception.clinical@test.com' });
  await h.addMember(tenant.clinic, receptionistUser, 'receptionist', { branches: [tenant.branch] });
  receptionist = (await h.loginAs('limited-reception.clinical@test.com')).c;
  otherOwner = (await h.loginAs('owner.otherclinical@test.com')).c;
});

afterAll(async () => { await h.sequelize.close(); });

describe('clinical consultation routes and validation', () => {
  test('tomorrow appointments stay out of today queue and cannot be checked in before the clinic window', async () => {
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'FUTURE-QUEUE-1', firstName: 'Future', lastName: 'Patient', createdBy: tenant.owner.id });
    const nextDate = new Date(`${testToday()}T00:00:00.000Z`);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const appointmentDate = nextDate.toISOString().slice(0, 10);
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate, startTime: '11:00:00', endTime: '11:15:00', status: 'confirmed', createdBy: tenant.owner.id });
    const response = await owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('APPOINTMENT_CHECKIN_TOO_EARLY');
    expect((await nurse.get('/clinic/operations/queue')).body.data.some((entry) => entry.appointmentId === appointment.id)).toBe(false);
    expect(await h.models.ClinicQueueEntry.count({ where: { clinicId: tenant.clinic.id, appointmentId: appointment.id } })).toBe(0);

    const nearStart = new Date(Date.now() + 10 * 60000);
    const timeParts = (date) => new Intl.DateTimeFormat('en-GB', { timeZone: testTimeZone(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    const startParts = timeParts(nearStart); const endParts = timeParts(new Date(nearStart.getTime() + 15 * 60000));
    const part = (parts, type) => parts.find((value) => value.type === type)?.value;
    const allowedDate = `${part(startParts, 'year')}-${part(startParts, 'month')}-${part(startParts, 'day')}`;
    const allowedTime = `${part(startParts, 'hour')}:${part(startParts, 'minute')}:00`;
    const allowedEnd = `${part(endParts, 'hour')}:${part(endParts, 'minute')}:00`;
    const secondPatient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'WINDOW-QUEUE-1', firstName: 'Window', lastName: 'Patient', createdBy: tenant.owner.id });
    const permitted = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: secondPatient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate: allowedDate, startTime: allowedTime, endTime: allowedEnd, status: 'confirmed', createdBy: tenant.owner.id });
    const checkIn = await owner.patch(`/clinic/operations/appointments/${permitted.id}/status`, { status: 'checked_in' });
    expect(checkIn.status).toBe(200);
    expect(checkIn.body.data.checkedInAt).toBeTruthy();
    expect((await h.models.ClinicQueueEntry.findOne({ where: { appointmentId: permitted.id } })).status).toBe('waiting_for_nurse');
  });

  test('undo deactivates the queue, restores prior status, preserves token, and reuses one entry on valid check-in', async () => {
    const nextDate = new Date(`${testToday()}T00:00:00.000Z`);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const futureDate = nextDate.toISOString().slice(0, 10);
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'UNDO-QUEUE-1', firstName: 'Undo', lastName: 'Patient', createdBy: tenant.owner.id });
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate: futureDate, startTime: '11:00:00', endTime: '11:15:00', status: 'checked_in', checkedInAt: new Date(), preCheckInStatus: 'booked', createdBy: tenant.owner.id });
    const entry = await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: futureDate, tokenNumber: 777, status: 'cancelled' });
    await h.models.AuditLog.create({ userId: tenant.owner.id, clinicId: tenant.clinic.id, action: 'appointment.premature_check_in_reversed', entityType: 'appointment', entityId: String(appointment.id) });

    const undone = await owner.patch(`/clinic/operations/appointments/${appointment.id}/undo-premature-check-in`);
    expect(undone.status).toBe(200);
    const restored = await h.models.ClinicAppointment.findByPk(appointment.id);
    expect(restored).toMatchObject({ status: 'booked', checkedInAt: null, preCheckInStatus: null });
    const inactive = await h.models.ClinicQueueEntry.findByPk(entry.id);
    expect(inactive).toMatchObject({ status: 'inactive', tokenNumber: 777 });
    expect((await nurse.get(`/clinic/operations/queue?date=${futureDate}`)).body.data.some((row) => row.appointmentId === appointment.id)).toBe(false);

    // Simulate the calendar reaching the appointment day while retaining the original queue token.
    await appointment.update({ appointmentDate: testToday(), startTime: '00:00:00', endTime: '00:15:00' });
    await inactive.update({ queueDate: testToday() });
    const recheckedIn = await owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' });
    expect(recheckedIn.status).toBe(200);
    const activeAgain = await h.models.ClinicQueueEntry.findByPk(entry.id);
    expect(activeAgain).toMatchObject({ status: 'waiting_for_nurse', tokenNumber: 777 });
    expect(await h.models.ClinicQueueEntry.count({ where: { clinicId: tenant.clinic.id, appointmentId: appointment.id } })).toBe(1);
    expect((await h.models.ClinicAppointment.findByPk(appointment.id)).preCheckInStatus).toBe('booked');
    expect((await owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' })).status).toBe(400);
    expect(await h.models.ClinicQueueEntry.count({ where: { clinicId: tenant.clinic.id, appointmentId: appointment.id } })).toBe(1);
  });

  test('actual appointment cancellation remains distinct and records a cancelled queue state', async () => {
    const nextDate = new Date(`${testToday()}T00:00:00.000Z`);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const appointmentDate = nextDate.toISOString().slice(0, 10);
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'CANCEL-QUEUE-1', firstName: 'Cancelled', lastName: 'Patient', createdBy: tenant.owner.id });
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate, startTime: '12:00:00', endTime: '12:15:00', status: 'confirmed', createdBy: tenant.owner.id });
    const entry = await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: appointmentDate, tokenNumber: 778, status: 'waiting_for_nurse' });

    const cancelled = await owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'cancelled' });
    expect(cancelled.status).toBe(200);
    expect((await h.models.ClinicAppointment.findByPk(appointment.id)).status).toBe('cancelled');
    expect(await h.models.ClinicQueueEntry.findByPk(entry.id)).toMatchObject({ status: 'cancelled', tokenNumber: 778 });
    expect((await owner.get(`/clinic/operations/queue?date=${appointmentDate}`)).body.data.find((row) => row.appointmentId === appointment.id)?.status).toBe('cancelled');
  });

  test('validates pagination and lists consultations without schema errors', async () => {
    const ok = await owner.get('/clinic/consultations?page=1&limit=100');
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ items: [], total: 0, page: 1, limit: 100 });

    const invalid = await owner.get('/clinic/consultations?page=0&limit=101');
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
    expect(invalid.body.errors[0].field).toMatch(/page|limit/);
  });

  test('doctor can create and update a draft only for an assigned in-consultation appointment', async () => {
    const patientResponse = await owner.post('/clinic/operations/patients', { firstName: 'Clinical', lastName: 'Test Patient' });
    expect(patientResponse.status).toBe(201);
    const patientId = patientResponse.body.data.id;
    const appointment = await h.models.ClinicAppointment.create({
      clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId, doctorMembershipId: tenant.doctorM.id,
      appointmentDate: '2026-12-10', startTime: '10:00:00', endTime: '10:15:00', status: 'checked_in', createdBy: tenant.owner.id,
    });
    await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: '2026-12-10', tokenNumber: 1, status: 'ready_for_doctor' });

    const created = await doctor.post('/clinic/consultations', { appointmentId: appointment.id, branchId: tenant.branch.id, chiefComplaints: 'Persistent headache' });
    expect(created.status).toBe(201);
    consultationId = created.body.data.consultation.id;
    expect((await h.models.ClinicQueueEntry.findOne({ where: { appointmentId: appointment.id } })).status).toBe('in_consultation');

    const updated = await doctor.patch(`/clinic/consultations/${consultationId}`, { treatmentPlan: 'Hydration and follow-up' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.consultation.treatmentPlan).toBe('Hydration and follow-up');
    const savedPrescription = await doctor.post(`/clinic/consultations/${consultationId}/prescriptions`, { medicines: [{ medicineName: 'Paracetamol', strength: '500 mg', dosage: '1 tablet', route: 'oral', frequency: 'twice daily', duration: '3 days', quantity: '6', foodInstructions: 'after_food', instructions: 'Take with water' }], notes: 'For headache' });
    expect(savedPrescription.status).toBe(201);
    expect(savedPrescription.body.data.prescription).toMatchObject({ consultationId, patientId, medicines: [expect.objectContaining({ medicineName: 'Paracetamol', strength: '500 mg' })] });
    expect((await doctor.get(`/clinic/consultations/${consultationId}/prescriptions`)).body.data.prescriptions).toHaveLength(1);
    expect((await doctor.patch('/clinic/consultations/not-an-id', { treatmentPlan: 'Invalid ID' })).status).toBe(400);

    const visibleToDoctor = await doctor.get('/clinic/consultations?page=1&limit=100');
    expect(visibleToDoctor.status).toBe(200);
    expect(visibleToDoctor.body.data.items.map((row) => row.id)).toContain(consultationId);
    const ownerOverview = await owner.get('/clinic/consultations?page=1&limit=100');
    expect(ownerOverview.status).toBe(200);
    const operationalConsultation = ownerOverview.body.data.items.find((row) => row.id === consultationId);
    expect(operationalConsultation.status).toBe('draft');
    expect(operationalConsultation).not.toHaveProperty('chiefComplaints');
    expect(operationalConsultation).not.toHaveProperty('diagnoses');
    const hiddenFromOtherTenant = await otherOwner.get('/clinic/consultations?page=1&limit=100');
    expect(hiddenFromOtherTenant.status).toBe(200);
    expect(hiddenFromOtherTenant.body.data.items).toHaveLength(0);
  });

  test('nurses can view appointments and complete triage before doctor consultation', async () => {
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'NURSE-TEST-1', firstName: 'Queue', lastName: 'Patient', createdBy: tenant.owner.id });
    const appointmentDate = testToday();
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate, startTime: '00:00:00', endTime: '00:15:00', status: 'booked', createdBy: tenant.owner.id });
    const appointments = await nurse.get(`/clinic/operations/appointments?date=${appointmentDate}`);
    expect(appointments.status).toBe(200);
    expect(appointments.body.data.some((row) => row.patientId === patient.id)).toBe(true);
    expect((await nurse.get('/clinic/operations/appointment-options')).status).toBe(403);
    const beforeReceptionCheckIn = await nurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, heartRate: 72 });
    expect(beforeReceptionCheckIn.status).toBe(400);
    expect(beforeReceptionCheckIn.body.message).toBe('Please check in this appointment at reception before recording vitals.');
    expect((await owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'confirmed' })).status).toBe(200);
    const checkInAttempts = await Promise.all([
      owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' }),
      owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' }),
    ]);
    expect(checkInAttempts.map((response) => response.status).sort()).toEqual([200, 400]);
    const queue = await nurse.get(`/clinic/operations/queue?date=${appointmentDate}`);
    const entry = queue.body.data.find((row) => row.appointmentId === appointment.id);
    expect(entry.status).toBe('waiting_for_nurse');
    expect((await h.models.ClinicAppointment.findByPk(appointment.id)).status).toBe('checked_in');
    expect((await nurse.patch(`/clinic/operations/queue/${entry.id}/status`, { status: 'triage_in_progress' })).status).toBe(200);
    const startedEntry = await h.models.ClinicQueueEntry.findByPk(entry.id);
    expect(startedEntry.triageStartedBy).toBe((await h.models.User.findOne({ where: { email: 'nurse.clinical@test.com' } })).id);
    expect(startedEntry.triageStartedAt).toBeTruthy();
    const triageDraft = await nurse.put(`/clinic/appointments/${appointment.id}/triage`, { chiefComplaint: 'Sore throat', symptoms: 'Pain swallowing for two days', allergyStatus: 'allergies_present', allergyDetails: 'Penicillin; rash', currentMedications: 'None reported', medicalHistory: 'Asthma', surgicalHistory: '', observations: 'Alert and oriented' });
    expect(triageDraft.status).toBe(200);
    expect(triageDraft.body.data.triage).toMatchObject({ appointmentId: appointment.id, clinicId: tenant.clinic.id, branchId: tenant.branch.id, allergyStatus: 'allergies_present' });
    expect(await h.models.ClinicQueueEntry.count({ where: { clinicId: tenant.clinic.id, appointmentId: appointment.id } })).toBe(1);
    const readyWithoutVitals = await nurse.patch(`/clinic/operations/queue/${entry.id}/status`, { status: 'ready_for_doctor' });
    expect(readyWithoutVitals.status).toBe(400);
    expect(readyWithoutVitals.body.code).toBe('VITALS_REQUIRED_FOR_TRIAGE');
    expect((await nurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, notes: 'No measurements entered' })).status).toBe(400);
    expect((await nurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, oxygenSaturation: 101 })).status).toBe(400);
    expect((await receptionist.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, heartRate: 72 })).status).toBe(403);
    expect((await otherNurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: otherTenant.branch.id, appointmentId: appointment.id, heartRate: 72 })).status).toBe(404);
    const firstVitals = await nurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, heartRate: 80 });
    expect(firstVitals.status).toBe(201);
    expect(firstVitals.body.data.vitals).toMatchObject({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: String(patient.id), appointmentId: appointment.id, recordedBy: (await h.models.User.findOne({ where: { email: 'nurse.clinical@test.com' } })).id });
    const secondVitals = await nurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, bloodGlucose: 100, weightKg: 70, heightCm: 175 });
    expect(secondVitals.status).toBe(201);
    expect(Number(secondVitals.body.data.vitals.bmi)).toBeCloseTo(22.86, 1);
    expect((await nurse.patch(`/clinic/operations/queue/${entry.id}/status`, { status: 'ready_for_doctor' })).status).toBe(200);
    const receptionistAppointments = await receptionist.get(`/clinic/operations/appointments?date=${appointmentDate}`);
    expect(receptionistAppointments.status).toBe(200);
    expect(receptionistAppointments.body.data.find((row) => row.id === appointment.id).queueEntry.status).toBe('ready_for_doctor');
    const doctorHistory = await doctor.get(`/clinic/patients/${patient.id}/medical-history`);
    expect(doctorHistory.status).toBe(200);
    expect(doctorHistory.body.data.vitals).toHaveLength(2);
    expect(doctorHistory.body.data.vitals[0].recorder.name).toBe('Clinical Nurse');
    const doctorQueue = await doctor.get(`/clinic/operations/queue?date=${appointmentDate}`);
    const doctorQueueEntry = doctorQueue.body.data.find((row) => row.appointmentId === appointment.id);
    expect(doctorQueueEntry.appointment.vitals[0].recorder.name).toBe('Clinical Nurse');
    expect(doctorQueueEntry.appointment.vitals[0].appointmentId).toBe(appointment.id);
    expect(doctorQueueEntry.appointment.triageRecord).toMatchObject({ chiefComplaint: 'Sore throat', symptoms: 'Pain swallowing for two days', allergyStatus: 'allergies_present', status: 'completed' });
    const started = await doctor.post('/clinic/consultations', { appointmentId: appointment.id, branchId: tenant.branch.id, chiefComplaints: 'Seasonal allergy' });
    expect(started.status).toBe(201);
    expect((await h.models.ClinicQueueEntry.findByPk(entry.id)).status).toBe('in_consultation');
  });

  test('rejects and audits an inconsistent triage queue entry for an unchecked appointment', async () => {
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'NURSE-CONFLICT-1', firstName: 'Conflict', lastName: 'Patient', createdBy: tenant.owner.id });
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate: '2026-12-13', startTime: '11:00:00', endTime: '11:15:00', status: 'booked', createdBy: tenant.owner.id });
    const entry = await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: appointment.appointmentDate, tokenNumber: 1, status: 'triage_in_progress' });

    const vitals = await nurse.post(`/clinic/patients/${patient.id}/vitals`, { branchId: tenant.branch.id, appointmentId: appointment.id, heartRate: 74 });
    expect(vitals.status).toBe(409);
    expect(vitals.body.code).toBe('APPOINTMENT_QUEUE_STATUS_CONFLICT');
    expect(vitals.body.message).toMatch(/queue shows this appointment in triage/i);
    expect(await h.models.ClinicVital.count({ where: { appointmentId: appointment.id } })).toBe(0);
    expect(await h.models.AuditLog.count({ where: { clinicId: tenant.clinic.id, action: 'vitals.appointment_queue_status_conflict', entityId: String(appointment.id) } })).toBe(1);

    const transition = await nurse.patch(`/clinic/operations/queue/${entry.id}/status`, { status: 'ready_for_doctor' });
    expect(transition.status).toBe(409);
    expect(transition.body.code).toBe('APPOINTMENT_QUEUE_STATUS_CONFLICT');
    expect((await h.models.ClinicQueueEntry.findByPk(entry.id)).status).toBe('triage_in_progress');
  });

  test('checked-in patients enter the doctor queue directly when clinic triage is disabled', async () => {
    await h.models.Clinic.update({ triageEnabled: false }, { where: { id: tenant.clinic.id } });
    try {
      const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'NO-TRIAGE-1', firstName: 'Direct', lastName: 'Queue', createdBy: tenant.owner.id });
      const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate: testToday(), startTime: '00:00:00', endTime: '00:15:00', status: 'booked', createdBy: tenant.owner.id });
      expect((await owner.patch(`/clinic/operations/appointments/${appointment.id}/status`, { status: 'checked_in' })).status).toBe(200);
      const entry = await h.models.ClinicQueueEntry.findOne({ where: { appointmentId: appointment.id } });
      expect(entry.status).toBe('ready_for_doctor');
      const created = await doctor.post('/clinic/consultations', { appointmentId: appointment.id, branchId: tenant.branch.id, chiefComplaints: 'Walk-in follow-up' });
      expect(created.status).toBe(201);
      expect((await h.models.ClinicQueueEntry.findByPk(entry.id)).status).toBe('in_consultation');
    } finally {
      await h.models.Clinic.update({ triageEnabled: true }, { where: { id: tenant.clinic.id } });
    }
  });

  test('doctor dashboard feeds hide visits assigned to another doctor', async () => {
    const otherDoctorUser = await h.createUser({ name: 'Other Doctor', email: 'other-doctor.clinical@test.com' });
    const otherDoctorMembership = await h.addMember(tenant.clinic, otherDoctorUser, 'doctor', { branches: [tenant.branch] });
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'OTHER-DR-1', firstName: 'Other', lastName: 'Doctor Patient', createdBy: tenant.owner.id });
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: otherDoctorMembership.id, appointmentDate: '2026-12-12', startTime: '12:00:00', endTime: '12:15:00', status: 'checked_in', createdBy: tenant.owner.id });
    const entry = await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: appointment.appointmentDate, tokenNumber: 40, status: 'ready_for_doctor' });

    const appointments = await doctor.get(`/clinic/operations/appointments?date=${appointment.appointmentDate}`);
    const queue = await doctor.get(`/clinic/operations/queue?date=${appointment.appointmentDate}`);
    const consultations = await doctor.get('/clinic/consultations?page=1&limit=100');
    expect(appointments.status).toBe(200);
    expect(queue.status).toBe(200, JSON.stringify(queue.body));
    expect(consultations.status).toBe(200);
    expect(appointments.body.data.map((row) => row.id)).not.toContain(appointment.id);
    expect(queue.body.data.map((row) => row.id)).not.toContain(entry.id);
    expect(consultations.body.data.items.map((row) => row.appointmentId)).not.toContain(appointment.id);
  });

  test('reception books a real follow-up appointment linked to the finalized consultation', async () => {
    const patient = await h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber: 'FOLLOW-UP-1', firstName: 'Follow', lastName: 'Up', createdBy: tenant.owner.id });
    const appointment = await h.models.ClinicAppointment.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id, appointmentDate: '2026-12-10', startTime: '09:00:00', endTime: '09:15:00', status: 'checked_in', createdBy: tenant.owner.id });
    const queue = await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: appointment.appointmentDate, tokenNumber: 50, status: 'ready_for_doctor' });
    const started = await doctor.post('/clinic/consultations', { appointmentId: appointment.id, branchId: tenant.branch.id, chiefComplaints: 'Follow-up required' });
    const id = started.body.data.consultation.id;
    expect((await doctor.patch(`/clinic/consultations/${id}`, { followUpDate: '2026-12-17', followUpRecommendations: 'Review symptoms' })).status).toBe(200);
    expect((await doctor.post(`/clinic/consultations/${id}/finalize`, {})).status).toBe(200);
    await h.models.DoctorProfile.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id, specialities: ['General'] });
    await h.models.DoctorBranchSetting.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id, branchId: tenant.branch.id, slotMinutes: 15 });
    await h.models.DoctorSchedule.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id, branchId: tenant.branch.id, dayOfWeek: 4, startTime: '09:00:00', endTime: '12:00:00' });
    const recommendations = await owner.get('/clinic/follow-up-recommendations');
    expect(recommendations.status).toBe(200);
    expect(recommendations.body.data.items.some((row) => row.id === id)).toBe(true);
    const booked = await owner.post(`/clinic/consultations/${id}/follow-up-appointments`, { appointmentDate: '2026-12-17', startTime: '10:00', durationMinutes: 15 });
    expect(booked.status).toBe(201);
    expect(booked.body.data.appointment).toMatchObject({ appointmentType: 'follow_up', followUpOfConsultationId: id, patientId: patient.id, doctorMembershipId: tenant.doctorM.id });
  });

  test('branch restrictions remain enforced and finalized notes cannot be changed', async () => {
    const restrictedBranch = await h.models.Branch.create({ clinicId: tenant.clinic.id, name: 'Restricted Branch', branchCode: 'REST' });
    expect((await doctor.get(`/clinic/consultations?branchId=${restrictedBranch.id}`)).status).toBe(403);

    expect((await owner.post(`/clinic/consultations/${consultationId}/finalize`, {})).status).toBe(403);
    const finalized = await doctor.post(`/clinic/consultations/${consultationId}/finalize`, {});
    expect(finalized.status).toBe(200);
    expect(finalized.body.data.consultation.status).toBe('finalized');
    const update = await doctor.patch(`/clinic/consultations/${consultationId}`, { chiefComplaints: 'Changed after finalize' });
    expect(update.status).toBe(400);
    expect((await otherOwner.post(`/clinic/consultations/${consultationId}/finalize`, {})).status).toBe(403);
  });
});

test('validateRequest rejects invalid schema configuration at route construction', () => {
  const validateRequest = require('../../src/middleware/validateRequest');
  expect(() => validateRequest(undefined, 'query')).toThrow(/expected a schema with safeParse\(\)/);
});
