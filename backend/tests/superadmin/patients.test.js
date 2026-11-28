'use strict';

const h = require('../helpers');

describe('Super Admin patient management', () => {
  let admin; let patient;
  beforeAll(async () => {
    await h.resetDb();
    await h.seedSuperAdmin();
    admin = (await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin')).c;
    patient = await h.createUser({ name: 'Managed Patient', email: 'managed-patient@test.com', mobile: '+919876543210' });
    const role = await h.role('patient');
    await h.models.UserPlatformRole.create({ userId: patient.id, roleId: role.id });
    await h.models.PatientProfile.create({ userId: patient.id, dateOfBirth: '1990-05-01', gender: 'female' });
  });

  test('lists patient accounts with a stable patient code and verification state', async () => {
    const response = await admin.get('/super-admin/patients?search=Managed');
    expect(response.status).toBe(200);
    expect(response.body.data.items).toEqual(expect.arrayContaining([expect.objectContaining({ id: patient.id, patientCode: `CS-P-${String(patient.id).padStart(8, '0')}`, mobile: patient.mobile })]));
  });

  test('updates patient profile and contact, suspends and reactivates the account', async () => {
    const updated = await admin.patch(`/super-admin/patients/${patient.id}`, { name: 'Updated Patient', gender: 'other', dateOfBirth: '1991-02-03' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ name: 'Updated Patient', patientProfile: { gender: 'other', dateOfBirth: '1991-02-03' } });
    expect((await admin.patch(`/super-admin/patients/${patient.id}/status`, { status: 'suspended' })).body.data.status).toBe('suspended');
    expect((await admin.patch(`/super-admin/patients/${patient.id}/status`, { status: 'active' })).body.data.status).toBe('active');
  });

  test('keeps non-patient accounts outside the patient registry', async () => {
    const owner = await h.createUser({ name: 'Not a Patient', email: 'not-patient@test.com' });
    expect((await admin.get('/super-admin/patients?search=Not%20a%20Patient')).body.data.pagination.total).toBe(0);
    expect((await admin.get(`/super-admin/patients/${owner.id}`)).status).toBe(404);
  });
});
