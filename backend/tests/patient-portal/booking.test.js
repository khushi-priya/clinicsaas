'use strict';

const h = require('../helpers');

let clinicA; let clinicB; let ownerA; let ownerB; let receptionistA; let unassignedReceptionist; let patientClient; let patientUser;
const appointmentDate = '2027-03-01';

async function publishAndConfigure(tenant) {
  await tenant.clinic.update({ websitePublished: true });
  await h.models.DoctorProfile.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id, specialities: ['General'] });
  await h.models.DoctorBranchSetting.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id, branchId: tenant.branch.id, slotMinutes: 15 });
  await h.models.DoctorSchedule.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id, branchId: tenant.branch.id, dayOfWeek: 1, startTime: '09:00:00', endTime: '12:00:00' });
}

beforeAll(async () => {
  await h.resetDb();
  clinicA = await h.createTenant('Portal Clinic A', 'portal-a');
  clinicB = await h.createTenant('Portal Clinic B', 'portal-b');
  await publishAndConfigure(clinicA);
  await publishAndConfigure(clinicB);
  ownerA = (await h.loginAs('owner.portal-a@test.com')).c;
  ownerB = (await h.loginAs('owner.portal-b@test.com')).c;
  receptionistA = (await h.loginAs('reception.portal-a@test.com')).c;
  const branchlessReceptionUser = await h.createUser({ name: 'Unassigned Receptionist', email: 'reception.unassigned@test.com' });
  await h.addMember(clinicA.clinic, branchlessReceptionUser, 'receptionist');
  unassignedReceptionist = (await h.loginAs('reception.unassigned@test.com')).c;

  patientClient = h.client();
  const started = await patientClient.post('/register/patient', {
    name: 'Portal Patient', mobile: '9876543210', email: 'portal.patient@test.com',
    password: 'Pat1ent#Pass', confirmPassword: 'Pat1ent#Pass', dateOfBirth: '1991-02-03', gender: 'female',
  });
  if (started.status !== 200) throw new Error(`Patient registration failed: ${started.status} ${started.body.message}`);
  await h.skipCooldown();
  const verified = await patientClient.post('/auth/verify-otp', { identifier: '9876543210', purpose: 'registration', otp: h.lastOtp('+919876543210') });
  if (verified.status !== 200) throw new Error(`Patient OTP verification failed: ${verified.status} ${verified.body.message}`);
  const completed = await patientClient.post('/register/patient/complete', {});
  if (completed.status !== 201) throw new Error(`Patient account creation failed: ${completed.status} ${completed.body.message}`);
  await patientClient.post('/auth/logout', {});
  const login = await patientClient.post('/auth/login', { identifier: '9876543210', password: 'Pat1ent#Pass', portal: 'patient' });
  if (login.status !== 200) throw new Error(`Patient login failed: ${login.status} ${login.body.message}`);
  patientUser = await h.models.User.findOne({ where: { email: 'portal.patient@test.com' } });
});

test('public patient bookings create one clinic record per clinic and flow to each owner dashboard', async () => {
  expect(patientUser).toBeTruthy();
  expect(await h.models.ClinicPatient.count({ where: { userId: patientUser.id } })).toBe(0);

  const book = (clinic, branch, doctorMembershipId, startTime) => patientClient.post('/patient/portal/appointments', {
    clinicSlug: clinic.slug,
    branchId: branch.id,
    doctorMembershipId,
    appointmentDate,
    startTime,
    durationMinutes: 15,
    reason: 'Routine consultation',
  });

  const first = await book(clinicA.clinic, clinicA.branch, clinicA.doctorM.id, '09:00');
  expect(first.status).toBe(201);
  const clinicAPatientId = first.body.data.appointment.patientId;
  const retrySameSlot = await book(clinicA.clinic, clinicA.branch, clinicA.doctorM.id, '09:00');
  expect(retrySameSlot.status).toBe(409);

  const [second, third] = await Promise.all([
    book(clinicA.clinic, clinicA.branch, clinicA.doctorM.id, '09:15'),
    book(clinicA.clinic, clinicA.branch, clinicA.doctorM.id, '09:30'),
  ]);
  expect(second.status).toBe(201);
  expect(third.status).toBe(201);
  expect(second.body.data.appointment.patientId).toBe(clinicAPatientId);
  expect(third.body.data.appointment.patientId).toBe(clinicAPatientId);
  expect(await h.models.ClinicPatient.count({ where: { clinicId: clinicA.clinic.id, userId: patientUser.id } })).toBe(1);

  const crossClinic = await book(clinicB.clinic, clinicB.branch, clinicB.doctorM.id, '09:00');
  expect(crossClinic.status).toBe(201);
  const clinicBPatientId = crossClinic.body.data.appointment.patientId;
  expect(clinicBPatientId).not.toBe(clinicAPatientId);
  expect(await h.models.ClinicPatient.count({ where: { userId: patientUser.id } })).toBe(2);

  const patientsA = await ownerA.get('/clinic/operations/patients?q=Portal%20Patient');
  expect(patientsA.status).toBe(200);
  expect(patientsA.body.data.total).toBe(1);
  expect(patientsA.body.data.items[0]).toMatchObject({
    id: clinicAPatientId, patientNumber: expect.stringMatching(/^P-/),
    firstName: 'Portal', lastName: 'Patient', phone: '+919876543210',
    branchId: clinicA.branch.id, branchName: 'Main Branch', status: 'active',
    totalAppointments: 3, lastAppointment: appointmentDate,
  });
  const previousDate = new Date(`${appointmentDate}T12:00:00Z`);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);
  const previousDateString = previousDate.toISOString().slice(0, 10);
  const filteredOut = await ownerA.get(`/clinic/operations/appointments?date=${previousDateString}`);
  expect(filteredOut.status).toBe(200);
  expect(filteredOut.body.data).toHaveLength(0); // an explicit day filter applies to all booking sources

  // The appointments page defaults to all dates, so a future patient booking
  // remains visible while the clinic team is looking at today's appointments.
  const appointmentsA = await ownerA.get('/clinic/operations/appointments');
  expect(appointmentsA.status).toBe(200);
  expect(appointmentsA.body.data).toHaveLength(3);
  expect(appointmentsA.body.data.every((appointment) => appointment.patientId === clinicAPatientId)).toBe(true);
  const portalBooking = appointmentsA.body.data.find((appointment) => appointment.id === first.body.data.appointment.id);
  expect(portalBooking).toMatchObject({ clinicId: clinicA.clinic.id, patientId: clinicAPatientId, branchId: clinicA.branch.id, appointmentDate, status: 'booked', appointmentType: 'new_consultation', bookingSource: 'patient_portal' });
  expect(portalBooking.patient.patientNumber).toBe(patientsA.body.data.items[0].patientNumber);

  const receptionistAppointments = await receptionistA.get('/clinic/operations/appointments');
  expect(receptionistAppointments.status).toBe(200);
  expect(receptionistAppointments.body.data.some((appointment) => appointment.id === portalBooking.id)).toBe(true);
  const inaccessibleBranchAppointments = await unassignedReceptionist.get('/clinic/operations/appointments');
  expect(inaccessibleBranchAppointments.status).toBe(200);
  expect(inaccessibleBranchAppointments.body.data).toHaveLength(0);
  expect((await ownerB.get('/clinic/operations/appointments')).body.data.some((appointment) => appointment.id === portalBooking.id)).toBe(false);

  const confirmed = await ownerA.patch(`/clinic/operations/appointments/${portalBooking.id}/status`, { status: 'confirmed' });
  expect(confirmed.status).toBe(200);

  const patientsB = await ownerB.get('/clinic/operations/patients?q=Portal%20Patient');
  expect(patientsB.body.data.items).toHaveLength(1);
  expect(patientsB.body.data.items[0].id).toBe(clinicBPatientId);
  expect((await ownerA.get(`/clinic/operations/patients/${clinicBPatientId}`)).status).toBe(404);

  const portalAppointments = await patientClient.get('/patient/portal/appointments');
  expect(portalAppointments.status).toBe(200);
  expect([...portalAppointments.body.data.upcoming, ...portalAppointments.body.data.previous]).toHaveLength(4);
  const patientViewOfBooking = [...portalAppointments.body.data.upcoming, ...portalAppointments.body.data.previous].find((appointment) => appointment.id === portalBooking.id);
  expect(patientViewOfBooking).toMatchObject({ status: 'confirmed', appointmentType: 'new_consultation', appointmentDate, bookingReference: `APT-${String(portalBooking.id).padStart(8, '0')}`, bookingSource: 'patient_portal' });

  const consultation = await h.models.ClinicConsultation.create({
    clinicId: clinicA.clinic.id, branchId: clinicA.branch.id, appointmentId: first.body.data.appointment.id,
    patientId: clinicAPatientId, doctorMembershipId: clinicA.doctorM.id, status: 'finalized',
    shareWithPatient: true, templateData: {}, diagnoses: [{ name: 'Test diagnosis' }], finalizedAt: new Date(), createdBy: clinicA.owner.id,
  });
  await h.models.ClinicPrescription.create({
    clinicId: clinicA.clinic.id, branchId: clinicA.branch.id, patientId: clinicAPatientId,
    consultationId: consultation.id, doctorMembershipId: clinicA.doctorM.id,
    medicines: [{ medicineName: 'Example medicine', dosage: '1 tablet', frequency: 'Once daily', duration: '5 days' }],
    status: 'active', createdBy: clinicA.owner.id,
  });
  const portalRecords = await patientClient.get('/patient/portal/records');
  expect(portalRecords.status).toBe(200);
  expect(portalRecords.body.data.prescriptions).toHaveLength(1);
  expect(portalRecords.body.data.prescriptions[0]).toMatchObject({ clinicId: clinicA.clinic.id, patientId: clinicAPatientId, consultationId: consultation.id });
  expect(portalRecords.body.data.prescriptions[0].medicines[0].medicineName).toBe('Example medicine');
});
