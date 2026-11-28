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

  test('registers under one clinic and branch without creating or verifying a portal account', async () => {
    const response = await admin.post('/super-admin/clinic-patients', body());
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ clinicId: clinic.id, branchId: branch.id, firstName: 'Test', lastName: 'Registration Patient', phone: '+919876543210', clinic: { id: clinic.id }, branch: { id: branch.id } });
    expect(response.body.data.patientNumber).toMatch(/^P-\d+-[A-F0-9]{12}$/);
    expect(response.body.data).not.toHaveProperty('medicalHistory');
    expect(await h.models.User.count({ where: { mobile: '+919876543210' } })).toBe(0);
    expect(await h.models.ClinicPatient.count({ where: { clinicId: clinic.id, branchId: branch.id } })).toBe(1);
    const unrelated = await h.createTenant('Registration Isolation Tenant', 'registration-isolation');
    const unrelatedClinic = (await h.loginAs(unrelated.owner.email)).c;
    const unrelatedPatients = await unrelatedClinic.get('/clinic/operations/patients');
    expect(unrelatedPatients.status).toBe(200);
    expect(unrelatedPatients.body.data.items).toHaveLength(0);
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
