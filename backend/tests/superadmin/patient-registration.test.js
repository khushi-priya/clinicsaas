'use strict';

const h = require('../helpers');

describe('Super Admin clinic patient registration', () => {
  let admin; let clinic; let branch; let otherBranch;
  beforeAll(async () => {
    await h.resetDb();
    await h.seedSuperAdmin();
    admin = (await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin')).c;
    ({ clinic, branch } = await h.createClinic('Registration Tenant'));
    ({ branch: otherBranch } = await h.createClinic('Other Patient Tenant'));
  });

  const body = (overrides = {}) => ({ clinicId: clinic.id, branchId: branch.id, fullName: 'Test Registration Patient', gender: 'female', dateOfBirth: '1994-03-15', mobile: '9876543210', email: 'clinic-patient@example.test', address: '12 Test Road', bloodGroup: 'O+', emergencyContactMobile: '9876501234', ...overrides });

  test('loads only active branches for the selected clinic', async () => {
    const response = await admin.get(`/super-admin/clinics/${clinic.id}/branches`);
    expect(response.status).toBe(200);
    expect(response.body.data.branches).toEqual([expect.objectContaining({ id: branch.id, name: 'Main Branch' })]);
    expect(response.body.data.branches.some((item) => item.id === otherBranch.id)).toBe(false);
  });

  test('creates a pending global identity and one clinic association without verifying contact details', async () => {
    const response = await admin.post('/super-admin/clinic-patients', body());
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ clinicId: clinic.id, branchId: branch.id, firstName: 'Test', lastName: 'Registration Patient', phone: '+919876543210', clinic: { id: clinic.id }, branch: { id: branch.id } });
    expect(response.body.data.patientNumber).toMatch(/^P-\d+-[A-F0-9]{12}$/);
    expect(response.body.data).not.toHaveProperty('medicalHistory');
    const user = await h.models.User.findOne({ where: { mobile: '+919876543210' } });
    expect(user).toMatchObject({ name: 'Test Registration Patient', status: 'pending', mobileVerifiedAt: null });
    expect(await h.models.PatientProfile.findOne({ where: { userId: user.id } })).toMatchObject({ gender: 'female', dateOfBirth: '1994-03-15' });
    expect(await h.models.ClinicPatient.findOne({ where: { clinicId: clinic.id, branchId: branch.id } })).toMatchObject({ userId: user.id });
    expect(await h.models.ClinicPatient.count({ where: { clinicId: clinic.id, branchId: branch.id } })).toBe(1);
    const unrelated = await h.createTenant('Registration Isolation Tenant', 'registration-isolation');
    const unrelatedClinic = (await h.loginAs(unrelated.owner.email)).c;
    const unrelatedPatients = await unrelatedClinic.get('/clinic/operations/patients');
    expect(unrelatedPatients.status).toBe(200);
    expect(unrelatedPatients.body.data.items).toHaveLength(0);
  });

  test('Super Admin can create a global-only patient without assigning an arbitrary clinic', async () => {
    const response = await admin.post('/super-admin/patients/register', { name: 'Global Only Patient', mobile: '9876543220', gender: 'unspecified' });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ name: 'Global Only Patient', status: 'pending', verificationStatus: 'pending' });
    expect(await h.models.ClinicPatient.count({ where: { userId: response.body.data.userId } })).toBe(0);
    expect((await admin.get(`/super-admin/patients?search=${response.body.data.patientCode}`)).body.data.items).toEqual(expect.arrayContaining([expect.objectContaining({ id: response.body.data.userId })]));
  });

  test('clinic owner lookup links an existing global patient once and exposes identity-only fields', async () => {
    const tenant = await h.createTenant('Patient Linking Tenant', 'patient-linking');
    const clinicOwner = (await h.loginAs(tenant.owner.email)).c;
    const global = await admin.post('/super-admin/patients/register', { name: 'Linkable Global Patient', mobile: '9876543230', gender: 'female' });
    expect(global.status).toBe(201);
    const lookup = await clinicOwner.get('/clinic/operations/patients/global-lookup?q=9876543230');
    expect(lookup.status).toBe(200);
    expect(lookup.body.data.items).toEqual([expect.objectContaining({ id: global.body.data.userId, linkedToClinic: false })]);
    expect(lookup.body.data.items[0]).not.toHaveProperty('medicalHistory');
    const payload = { patientUserId: global.body.data.userId };
    const linked = await clinicOwner.post('/clinic/operations/patients/link', payload);
    expect(linked.status).toBe(201);
    const linkedAgain = await clinicOwner.post('/clinic/operations/patients/link', payload);
    expect(linkedAgain.status).toBe(201);
    expect(linkedAgain.body.data.id).toBe(linked.body.data.id);
    expect(await h.models.ClinicPatient.count({ where: { clinicId: tenant.clinic.id, userId: global.body.data.userId } })).toBe(1);
    const foreignOwner = (await h.createTenant('Other Patient Link Tenant', 'patient-link-foreign')).owner;
    const foreignClient = (await h.loginAs(foreignOwner.email)).c;
    const foreignLookup = await foreignClient.get('/clinic/operations/patients/global-lookup?q=9876543230');
    expect(foreignLookup.status).toBe(200);
    expect(foreignLookup.body.data.items[0]).toMatchObject({ id: global.body.data.userId, linkedToClinic: false });
    expect(foreignLookup.body.data.items[0]).not.toHaveProperty('clinicAssociations');
  });

  test('clinic staff registration creates a provisional global profile and clinic-scoped association', async () => {
    const tenant = await h.createTenant('Clinic Patient Registration Tenant', 'clinic-patient-registration');
    const clinicOwner = (await h.loginAs(tenant.owner.email)).c;
    const response = await clinicOwner.post('/clinic/operations/patients', {
      firstName: 'Walkin', lastName: 'Patient', phone: '9876543240', dateOfBirth: '1998-05-17', gender: 'other',
    });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ firstName: 'Walkin', lastName: 'Patient', verificationStatus: 'pending' });
    const user = await h.models.User.findOne({ where: { mobile: '+919876543240' } });
    expect(user).toMatchObject({ status: 'pending', mobileVerifiedAt: null });
    expect(await h.models.PatientProfile.findOne({ where: { userId: user.id } })).toMatchObject({ dateOfBirth: '1998-05-17', gender: 'other' });
    expect(await h.models.ClinicPatient.findOne({ where: { id: response.body.data.id } })).toMatchObject({ clinicId: tenant.clinic.id, userId: user.id });
  });

  test('rejects duplicates, invalid branch ownership and malformed mobile numbers', async () => {
    expect((await admin.post('/super-admin/clinic-patients', body())).status).toBe(409);
    const wrongBranch = await admin.post('/super-admin/clinic-patients', body({ mobile: '9876543211', branchId: otherBranch.id }));
    expect(wrongBranch.status).toBe(400);
    const invalidMobile = await admin.post('/super-admin/clinic-patients', body({ mobile: '+919876543211' }));
    expect(invalidMobile.status).toBe(400);
  });

  test('lists clinic registrations, supports status updates, and blocks non-admin access', async () => {
    const list = await admin.get('/super-admin/clinic-patients?search=Registration%20Patient');
    expect(list.status).toBe(200);
    const row = list.body.data.items[0];
    expect(row).toMatchObject({ clinicId: clinic.id, branchId: branch.id, clinic: { name: 'Registration Tenant' }, branch: { name: 'Main Branch' } });
    expect((await admin.patch(`/super-admin/clinic-patients/${row.id}/status`, { status: 'inactive' })).body.data.status).toBe('inactive');
    expect((await admin.get(`/super-admin/clinic-patients/${row.id}`)).body.data).not.toHaveProperty('medicalHistory');
    const owner = (await h.createTenant('Registration Auth Tenant', 'registration-auth')).owner;
    const staff = (await h.loginAs(owner.email)).c;
    expect((await staff.post('/super-admin/clinic-patients', body({ mobile: '9876501230' }))).status).toBe(403);
  });
});
