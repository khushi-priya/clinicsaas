'use strict';

const h = require('../helpers');

describe('Super Admin clinic staff management', () => {
  let admin; let clinic; let branch; let otherBranch; let doctorRole; let membershipId;
  beforeAll(async () => {
    await h.resetDb();
    await h.seedSuperAdmin();
    admin = (await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin')).c;
    ({ clinic, branch } = await h.createClinic('Staff Platform Clinic'));
    ({ branch: otherBranch } = await h.createClinic('Staff Other Tenant'));
    doctorRole = await h.role('doctor');
  });

  test('invites staff, scopes branches to the chosen tenant and returns role/access details', async () => {
    const response = await admin.post('/super-admin/staff', {
      clinicId: clinic.id, roleId: doctorRole.id, branchIds: [branch.id], name: 'Platform Staff Doctor', email: 'platform-staff-doctor@test.com', employmentType: 'full_time',
    });
    expect(response.status).toBe(201);
    membershipId = response.body.data.membershipId;
    const member = await h.models.ClinicMembership.findByPk(membershipId);
    expect(member).toMatchObject({ clinicId: clinic.id, roleId: doctorRole.id, status: 'pending' });
    expect(await h.models.UserBranch.count({ where: { userId: member.userId, clinicId: clinic.id, branchId: branch.id } })).toBe(1);
    expect((await admin.get(`/super-admin/staff?clinicId=${clinic.id}&roleId=${doctorRole.id}&status=pending`)).body.data.items).toEqual(expect.arrayContaining([expect.objectContaining({ id: membershipId, clinic: expect.objectContaining({ id: clinic.id }), branches: expect.arrayContaining([expect.objectContaining({ id: branch.id })]) })]));
    const details = await admin.get(`/super-admin/staff/${membershipId}`);
    expect(details.status).toBe(200);
    expect(details.body.data.staff.role.slug).toBe('doctor');
    expect((await h.models.DoctorProfile.findOne({ where: { membershipId } })).clinicId).toBe(clinic.id);
    expect((await admin.patch(`/super-admin/staff/${membershipId}`, { branchIds: [otherBranch.id] })).status).toBe(400);
  });

  test('updates role/branches, supports status transitions and rotates or revokes pending invites', async () => {
    const updated = await admin.patch(`/super-admin/staff/${membershipId}`, { employmentType: 'visiting', branchIds: [branch.id] });
    expect(updated.status).toBe(200);
    expect(updated.body.data.staff.employmentType).toBe('visiting');
    expect((await admin.post(`/super-admin/staff/${membershipId}/resend-invitation`)).status).toBe(200);
    const current = await h.models.ClinicMembership.findByPk(membershipId);
    await current.update({ status: 'active' });
    expect((await admin.patch(`/super-admin/staff/${membershipId}/status`, { status: 'suspended' })).body.data.staff.status).toBe('suspended');
    expect((await admin.patch(`/super-admin/staff/${membershipId}/status`, { status: 'active' })).body.data.staff.status).toBe('active');
    const removed = await admin.del(`/super-admin/staff/${membershipId}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data.staff.status).toBe('removed');
    expect(await h.models.UserBranch.count({ where: { userId: current.userId, clinicId: clinic.id } })).toBe(0);

    const pending = await admin.post('/super-admin/staff', { clinicId: clinic.id, roleId: doctorRole.id, branchIds: [branch.id], name: 'Pending Staff User', email: 'pending-staff@test.com' });
    expect(pending.status).toBe(201);
    expect((await admin.post(`/super-admin/staff/${pending.body.data.membershipId}/revoke-invitation`)).status).toBe(200);
    expect((await h.models.ClinicMembership.findByPk(pending.body.data.membershipId)).status).toBe('removed');
  });

  test('non Super Admin access is forbidden', async () => {
    const owner = (await h.createTenant('Staff Permission Tenant', 'staff-permission')).owner;
    const staffClient = (await h.loginAs(owner.email)).c;
    expect((await staffClient.get('/super-admin/staff')).status).toBe(403);
  });
});
