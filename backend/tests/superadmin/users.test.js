'use strict';

const h = require('../helpers');

describe('Super Admin user management', () => {
  let admin; let owner;
  beforeAll(async () => {
    await h.resetDb();
    await h.seedSuperAdmin();
    admin = (await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin')).c;
    owner = (await h.createTenant('User Management Clinic', 'user-management')).owner;
  });

  test('searches/filter users, returns safe role associations and details without credential fields', async () => {
    const response = await admin.get('/super-admin/users?role=clinic_owner&search=user-management');
    expect(response.status).toBe(200);
    expect(response.body.data.users).toEqual(expect.arrayContaining([expect.objectContaining({ name: owner.name, roles: expect.arrayContaining([expect.objectContaining({ slug: 'clinic_owner', clinicName: 'User Management Clinic' })]) })]));
    expect(response.body.data.users[0]).not.toHaveProperty('passwordHash');
    const details = await admin.get(`/super-admin/users/${owner.id}`);
    expect(details.status).toBe(200);
    expect(details.body.data.user).not.toHaveProperty('passwordHash');
    expect(details.body.data.roles[0].clinic.name).toBe('User Management Clinic');
  });

  test('updates contact details, changes account status and safely deletes only unreferenced users', async () => {
    const changed = await admin.patch(`/super-admin/users/${owner.id}`, { name: 'Updated Clinic Owner' });
    expect(changed.status).toBe(200);
    expect(changed.body.data.user.name).toBe('Updated Clinic Owner');
    expect((await admin.patch(`/super-admin/users/${owner.id}/status`, { status: 'suspended' })).body.data.status).toBe('suspended');
    expect((await admin.patch(`/super-admin/users/${owner.id}/status`, { status: 'active' })).body.data.status).toBe('active');
    const orphan = await h.createUser({ name: 'Orphan Account', email: 'orphan-user@test.com' });
    expect((await admin.del(`/super-admin/users/${orphan.id}`)).status).toBe(200);
    expect(await h.models.User.findByPk(orphan.id)).toBeNull();
    expect((await admin.del(`/super-admin/users/${owner.id}`)).status).toBe(409);
  });

  test('cannot deactivate own or last active Super Admin and non-admins cannot list users', async () => {
    const adminUser = await h.models.User.findOne({ where: { email: process.env.SUPER_ADMIN_EMAIL } });
    const response = await admin.patch(`/super-admin/users/${adminUser.id}/status`, { status: 'inactive' });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CANNOT_DISABLE_SELF');
    const staff = (await h.loginAs(owner.email)).c;
    expect((await staff.get('/super-admin/users')).status).toBe(403);
  });

  test('invites a clinic-scoped employee through the existing branch and invitation workflow', async () => {
    const { clinic, branch } = await h.createClinic('User Invite Clinic');
    const doctorRole = await h.role('doctor');
    const options = await admin.get(`/super-admin/clinics/${clinic.id}/user-options`);
    expect(options.status).toBe(200);
    expect(options.body.data.roles.some((role) => role.id === doctorRole.id)).toBe(true);
    const response = await admin.post('/super-admin/users/invite', {
      clinicId: clinic.id, roleId: doctorRole.id, branchIds: [branch.id],
      name: 'Invited Clinic Doctor', email: 'invited-doctor-users@test.com', employmentType: 'Full-time',
    });
    expect(response.status).toBe(201);
    const membership = await h.models.ClinicMembership.findByPk(response.body.data.membershipId);
    expect(membership).toMatchObject({ clinicId: clinic.id, roleId: doctorRole.id, status: 'pending' });
    expect(await h.models.UserBranch.count({ where: { userId: response.body.data.userId, clinicId: clinic.id, branchId: branch.id } })).toBe(1);
    expect(await h.models.Invitation.count({ where: { userId: response.body.data.userId, status: 'pending' } })).toBe(1);
  });
});
