'use strict';

const h = require('../helpers');

describe('Super Admin clinic category management', () => {
  let admin;
  beforeAll(async () => {
    await h.resetDb();
    await h.seedSuperAdmin();
    admin = (await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin')).c;
  });

  test('lists seeded categories and exposes active categories publicly', async () => {
    const response = await admin.get('/super-admin/categories');
    expect(response.status).toBe(200);
    expect(response.body.data.items).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Dental Clinic', status: 'active' })]));
    const publicResponse = await h.client().get('/public/specialities');
    expect(publicResponse.status).toBe(200);
    expect(publicResponse.body.data.some((item) => item.name === 'Dental Clinic')).toBe(true);
  });

  test('creates, edits, deactivates, then deletes an unused category', async () => {
    const suffix = Date.now();
    const created = await admin.post('/super-admin/categories', { name: `Cardiology ${suffix}`, description: 'Heart care', icon: 'HeartPulse' });
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    expect(created.body.data.code).toBe(`cardiology-${suffix}`);
    expect((await admin.patch(`/super-admin/categories/${id}`, { description: 'Updated description' })).status).toBe(200);
    expect((await admin.patch(`/super-admin/categories/${id}/status`, { status: 'inactive' })).body.data.status).toBe('inactive');
    expect((await h.client().get('/public/specialities')).body.data.some((item) => item.id === id)).toBe(false);
    expect((await admin.del(`/super-admin/categories/${id}`)).status).toBe(200);
  });

  test('refuses deletion while clinics reference a category and protects admin routes', async () => {
    const category = await h.models.ClinicCategory.findOne({ where: { code: 'dental-clinic' } });
    const { clinic } = await h.createClinic('Category Linked Clinic');
    await h.models.ClinicSpeciality.create({ clinicId: clinic.id, categoryId: category.id });
    const response = await admin.del(`/super-admin/categories/${category.id}`);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CATEGORY_IN_USE');
    const owner = (await h.createTenant('Category Permissions Tenant', 'category-permissions')).owner;
    const staff = (await h.loginAs(owner.email)).c;
    expect((await staff.get('/super-admin/categories')).status).toBe(403);
  });

  test('Super Admin clinic detail and edit endpoints use clinic IDs and write an audit event', async () => {
    const { clinic } = await h.createClinic('Admin Editable Clinic');
    const details = await admin.get(`/super-admin/clinics/${clinic.id}`);
    expect(details.status).toBe(200);
    expect(details.body.data.clinic.id).toBe(clinic.id);
    expect(details.body.data.clinic.counts.branches).toBe(1);
    const updated = await admin.patch(`/super-admin/clinics/${clinic.id}`, { name: 'Admin Updated Clinic', city: 'Pune' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.clinic).toMatchObject({ name: 'Admin Updated Clinic', city: 'Pune' });
    expect(await h.models.AuditLog.count({ where: { clinicId: clinic.id, action: 'clinic.updated' } })).toBe(1);
  });

  test('manual clinic creation opens a pending tenant and invites its owner', async () => {
    const category = await h.models.ClinicCategory.findOne({ where: { code: 'general-physician' } });
    const response = await admin.post('/super-admin/clinics', {
      clinic: { name: 'Manually Added Clinic', email: 'office@manual-clinic.test', city: 'Pune', country: 'India' },
      owner: { name: 'Manual Owner', email: 'manual-owner@test.com' },
      specialityIds: [category.id],
    });
    expect(response.status).toBe(201);
    const clinicId = response.body.data.clinic.id;
    expect(response.body.data.clinic.status).toBe('pending');
    expect(response.body.data.clinic.counts.branches).toBe(1);
    expect(await h.models.ClinicMembership.count({ where: { clinicId, status: 'pending' } })).toBe(1);
    expect(await h.models.Invitation.count({ where: { clinicId, status: 'pending' } })).toBe(1);
    expect(await h.models.AuditLog.count({ where: { clinicId, action: 'clinic.created' } })).toBe(1);
  });
});
