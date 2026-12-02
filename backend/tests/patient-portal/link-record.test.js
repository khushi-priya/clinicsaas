'use strict';

const h = require('../helpers');

let tenantA; let tenantB; let patientSequence = 0;

async function createPortalPatient({ dob = '1991-02-03', mobile, email, verified = true, missingDob = false } = {}) {
  const sequence = ++patientSequence;
  const actualMobile = mobile === undefined ? `987650${String(sequence).padStart(4, '0')}` : mobile;
  const user = await h.createUser({ name: `Claim Patient ${sequence}`, mobile: actualMobile, email: email || `claim-${sequence}@test.com` });
  await user.update({ mobileVerifiedAt: verified && user.mobile ? new Date() : null, emailVerifiedAt: verified && user.email ? new Date() : null });
  const role = await h.role('patient');
  await h.models.UserPlatformRole.create({ userId: user.id, roleId: role.id });
  await h.models.PatientProfile.create({ userId: user.id, dateOfBirth: missingDob ? null : dob, gender: 'female' });
  const client = h.client();
  const login = await client.post('/auth/login', { identifier: user.email || user.mobile, password: h.PASSWORD, portal: 'patient' });
  if (login.status !== 200) throw new Error(`Patient login failed: ${login.status} ${login.body.message}`);
  return { user, client };
}

async function createClinicPatient(tenant, patientNumber, { dob = '1991-02-03', phone = '9876543210', email = null, userId = null, status = 'active' } = {}) {
  return h.models.ClinicPatient.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientNumber, firstName: 'Claim', lastName: 'Patient', dateOfBirth: dob, gender: 'female', phone, email, userId, status, createdBy: tenant.owner.id });
}

beforeAll(async () => {
  await h.resetDb();
  tenantA = await h.createTenant('Record Claim Clinic A', 'record-claim-a');
  tenantB = await h.createTenant('Record Claim Clinic B', 'record-claim-b');
});

test('links the clinic-specific Patient ID with trimmed, case-normalized input and returns clinic identity', async () => {
  const { user, client } = await createPortalPatient({ mobile: '+919876543210' });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-A-00ABCDEF1234', { phone: '9876543210' });
  const response = await client.post('/patient/portal/records/link', { patientNumber: `  ${row.patientNumber.toLowerCase()}  `, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(200);
  expect(response.body.data.linkedRecord).toMatchObject({ clinicId: tenantA.clinic.id, clinicName: tenantA.clinic.name, patientNumber: row.patientNumber });
  expect(response.body.data.linkedClinics).toEqual(expect.arrayContaining([expect.objectContaining({ clinicId: tenantA.clinic.id, patientNumber: row.patientNumber })]));
  expect(await row.reload()).toMatchObject({ userId: user.id });
  expect(await h.models.ClinicPatient.count({ where: { clinicId: tenantA.clinic.id, userId: user.id } })).toBe(1);
  expect(await h.models.AuditLog.count({ where: { userId: user.id, clinicId: tenantA.clinic.id, action: 'patient.portal.record.linked' } })).toBe(1);
});

test('DATEONLY Date instances keep the intended calendar date without timezone shifts', async () => {
  const { user, client } = await createPortalPatient({ dob: '2000-11-27' });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-DATEONLY-UTC', { dob: new Date('2000-11-27T00:00:00.000Z'), phone: user.mobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '2000-11-27' });
  expect(response.status).toBe(200);
  expect((await row.reload()).userId).toBe(user.id);
});

test('rejects a wrong date of birth with a clear verification error', async () => {
  const { user, client } = await createPortalPatient();
  const row = await createClinicPatient(tenantA, 'P-CLAIM-WRONG-DOB', { phone: user.mobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1992-02-03' });
  expect(response.status).toBe(400);
  expect(response.body.code).toBe('CLINIC_DOB_MISMATCH');
});

test('rejects a clinic DOB that differs from the saved global profile DOB', async () => {
  const { user, client } = await createPortalPatient();
  const row = await createClinicPatient(tenantA, 'P-CLAIM-CLINIC-DOB', { dob: '1990-02-03', phone: user.mobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(400);
  expect(response.body.code).toBe('CLINIC_DOB_MISMATCH');
  expect(response.body.message).toMatch(/date of birth does not match the clinic record/i);
});

test('reports an invalid clinic Patient ID without exposing a patient record', async () => {
  const { client } = await createPortalPatient();
  const response = await client.post('/patient/portal/records/link', { patientNumber: 'P-NOT-FOUND-0001', dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(404);
  expect(response.body.code).toBe('PATIENT_ID_NOT_FOUND');
  expect(response.body.data).toBeUndefined();
});

test('requires the global patient profile DOB to be saved first, then allows linking after profile save', async () => {
  const { user, client } = await createPortalPatient({ missingDob: true });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-MISSING-DOB', { phone: user.mobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(400);
  expect(response.body.code).toBe('PROFILE_DOB_REQUIRED');
  expect(response.body.message).toMatch(/add your date of birth in my profile and save it/i);
  const saved = await client.patch('/patient/portal/profile', { dateOfBirth: '1991-02-03' });
  expect(saved.status).toBe(200);
  const linked = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(linked.status).toBe(200);
});

test('does not accept an unverified mobile or email as proof of identity', async () => {
  const { user, client } = await createPortalPatient({ verified: false });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-UNVERIFIED', { phone: user.mobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(400);
  expect(response.body.code).toBe('VERIFIED_CONTACT_REQUIRED');
});

test.each([
  ['+91 account mobile matches clinic 10-digit mobile', '+919876543230', '9876543230'],
  ['10-digit account mobile matches clinic +91 mobile', '9876543231', '+919876543231'],
])('normalizes Indian mobile formats: %s', async (_label, accountMobile, clinicMobile) => {
  const { user, client } = await createPortalPatient({ mobile: accountMobile });
  const row = await createClinicPatient(tenantA, `P-CLAIM-MOBILE-${patientSequence}`, { phone: clinicMobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(200);
  expect((await row.reload()).userId).toBe(user.id);
});

test('matches a verified email address after case normalization', async () => {
  const { user, client } = await createPortalPatient({ mobile: null, email: 'Verified.Email@test.com' });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-EMAIL', { phone: null, email: 'verified.email@TEST.com' });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(200);
  expect((await row.reload()).userId).toBe(user.id);
});

test('reports contact mismatch before stale portal DOB when the entered DOB matches the clinic', async () => {
  const { client } = await createPortalPatient({ dob: '1990-01-01' });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-CONTACT-BEFORE-DOB', { dob: '1991-02-03', phone: '9876500000' });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(400);
  expect(response.body.code).toBe('VERIFIED_CONTACT_MISMATCH');
});

test('reports a global profile DOB mismatch when contact matches but the saved DOB differs', async () => {
  const { user, client } = await createPortalPatient({ dob: '1990-01-01' });
  const row = await createClinicPatient(tenantA, 'P-CLAIM-PROFILE-DOB', { dob: '1991-02-03', phone: user.mobile });
  const response = await client.post('/patient/portal/records/link', { patientNumber: row.patientNumber, dateOfBirth: '1991-02-03' });
  expect(response.status).toBe(400);
  expect(response.body.code).toBe('PROFILE_DOB_MISMATCH');
});

test('distinguishes a record already linked to this account from one linked to another account', async () => {
  const { user, client } = await createPortalPatient();
  const own = await createClinicPatient(tenantA, 'P-CLAIM-ALREADY-OWN', { userId: user.id, phone: user.mobile });
  const ownResponse = await client.post('/patient/portal/records/link', { patientNumber: own.patientNumber, dateOfBirth: '1991-02-03' });
  expect(ownResponse.status).toBe(409);
  expect(ownResponse.body.code).toBe('RECORD_ALREADY_LINKED_TO_YOU');

  const other = await createPortalPatient();
  const theirs = await createClinicPatient(tenantA, 'P-CLAIM-ALREADY-OTHER', { userId: other.user.id, phone: user.mobile });
  const otherResponse = await client.post('/patient/portal/records/link', { patientNumber: theirs.patientNumber, dateOfBirth: '1991-02-03' });
  expect(otherResponse.status).toBe(409);
  expect(otherResponse.body.code).toBe('RECORD_LINKED_TO_ANOTHER_ACCOUNT');
});

test('duplicate linking is rejected and the same patient can link records at multiple clinics', async () => {
  const { user, client } = await createPortalPatient();
  const first = await createClinicPatient(tenantA, 'P-CLAIM-MULTI-A', { phone: user.mobile });
  const second = await createClinicPatient(tenantB, 'P-CLAIM-MULTI-B', { phone: user.mobile });
  const linkedFirst = await client.post('/patient/portal/records/link', { patientNumber: first.patientNumber, dateOfBirth: '1991-02-03' });
  expect(linkedFirst.status).toBe(200);
  const duplicate = await client.post('/patient/portal/records/link', { patientNumber: first.patientNumber, dateOfBirth: '1991-02-03' });
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.code).toBe('RECORD_ALREADY_LINKED_TO_YOU');
  const linkedSecond = await client.post('/patient/portal/records/link', { patientNumber: second.patientNumber, dateOfBirth: '1991-02-03' });
  expect(linkedSecond.status).toBe(200);
  expect(await h.models.ClinicPatient.count({ where: { userId: user.id } })).toBe(2);
});

test('rejects a verified-contact mismatch and inactive clinic records', async () => {
  const { client } = await createPortalPatient();
  const wrongContact = await createClinicPatient(tenantA, 'P-CLAIM-WRONG-CONTACT', { phone: '9876500000' });
  const contactResponse = await client.post('/patient/portal/records/link', { patientNumber: wrongContact.patientNumber, dateOfBirth: '1991-02-03' });
  expect(contactResponse.status).toBe(400);
  expect(contactResponse.body.code).toBe('VERIFIED_CONTACT_MISMATCH');

  const inactive = await createClinicPatient(tenantA, 'P-CLAIM-INACTIVE', { status: 'inactive' });
  const unavailable = await client.post('/patient/portal/records/link', { patientNumber: inactive.patientNumber, dateOfBirth: '1991-02-03' });
  expect(unavailable.status).toBe(404);
  expect(unavailable.body.code).toBe('CLINIC_RECORD_UNAVAILABLE');
});
