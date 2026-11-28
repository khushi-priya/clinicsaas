'use strict';

const h = require('../helpers');
const { hashToken } = require('../../src/utils/tokenGenerator');

let t; let owner;

beforeAll(async () => {
  await h.resetDb();
  t = await h.createTenant('ABC Clinic', 'abc');
  owner = (await h.loginAs('owner.abc@test.com')).c;
});

const invite = (c, over = {}) => c.post('/clinic/employees', { name: 'New Nurse', email: 'nurse.new@test.com', roleId: undefined, branchIds: [], ...over });

describe('employee invitation', () => {
  test('owner creates an invitation; only a token hash is stored; membership is pending', async () => {
    const nurse = await h.role('nurse');
    const res = await invite(owner, { roleId: nurse.id, branchIds: [t.branch.id], employmentType: 'full_time' });
    expect(res.status).toBe(201);
    expect(res.body.data.employee.status).toBe('pending');
    expect(res.body.data.employee.branches.map((b) => b.id)).toEqual([t.branch.id]);
    const token = h.lastInviteToken('nurse.new@test.com');
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const invitationUrl = new URL(res.body.data.invitationUrl);
    expect(invitationUrl.pathname).toBe('/accept-invitation');
    expect(invitationUrl.searchParams.get('token')).toBe(token);
    expect(invitationUrl.searchParams.get('token')).toMatch(/^[a-f0-9]{64}$/);
    const [rows] = await h.sequelize.query('SELECT tokenHash FROM invitations');
    expect(rows[0].tokenHash).not.toBe(token);
    expect(rows[0].tokenHash).toHaveLength(64);
    expect(rows[0].tokenHash).toBe(hashToken(token));
    // not able to log in before accepting
    expect((await h.loginAs('nurse.new@test.com')).res.status).toBe(401);
  });

  test('verify endpoint exposes only masked contact details', async () => {
    const token = h.lastInviteToken('nurse.new@test.com');
    const v = await h.client().get(`/invitations/verify/${token}`);
    expect(v.status).toBe(200);
    expect(v.body.data.clinicName).toBe('ABC Clinic');
    expect(v.body.data.email).not.toBe('nurse.new@test.com');
    expect(v.body.data.requiresPassword).toBe(true);
    expect(v.body.data.inviteeName).toBe('New Nurse');
    expect(v.body.data.roleName).toBe('Nurse');
    expect((await h.client().get(`/invitations/verify/${token.toUpperCase()}`)).status).toBe(200);
    expect((await h.client().get(`/invitations/verify/${'a'.repeat(64)}`)).status).toBe(404);
  });

  test('accept: weak password rejected, valid accepted, token cannot be reused, login works with correct branch', async () => {
    const token = h.lastInviteToken('nurse.new@test.com');
    const c = h.client();
    expect((await c.post('/invitations/accept', { token, password: 'weak', confirmPassword: 'weak' })).status).toBe(400);
    expect((await c.post('/invitations/accept', { token, password: 'Nurse#Passw0rd1', confirmPassword: 'Different#1' })).status).toBe(400);
    const ok = await c.post('/invitations/accept', { token, password: 'Nurse#Passw0rd1', confirmPassword: 'Nurse#Passw0rd1' });
    expect(ok.status).toBe(200);

    const reuse = await c.post('/invitations/accept', { token, password: 'Hacker#Passw0rd1', confirmPassword: 'Hacker#Passw0rd1' });
    expect(reuse.status).toBe(410);
    expect(reuse.body.code).toBe('INVITATION_USED');
    expect((await h.client().get(`/invitations/verify/${token}`)).body.code).toBe('INVITATION_USED');

    const login = await h.loginAs('nurse.new@test.com', 'Nurse#Passw0rd1');
    expect(login.res.status).toBe(200);
    expect(login.res.body.data.activeMembership.roleSlug).toBe('nurse');
    expect(login.res.body.data.memberships[0].branches.map((b) => b.id)).toEqual([t.branch.id]);
    expect(login.res.body.data.branchAccess.branchIds).toEqual([t.branch.id]);
    const savedInvitation = await h.models.Invitation.findOne({ where: { email: 'nurse.new@test.com' } });
    expect(savedInvitation.status).toBe('accepted');
    expect(savedInvitation.acceptedAt).toBeTruthy();
  });

  test('expired invitation is rejected', async () => {
    const doctor = await h.role('doctor');
    await invite(owner, { name: 'Exp', email: 'exp@test.com', roleId: doctor.id });
    const token = h.lastInviteToken('exp@test.com');
    await h.sequelize.query("UPDATE invitations SET expiresAt = DATE_SUB(NOW(), INTERVAL 1 HOUR) WHERE email = 'exp@test.com'");
    const res = await h.client().post('/invitations/accept', { token, password: 'Exp1red#Pass99', confirmPassword: 'Exp1red#Pass99' });
    expect(res.status).toBe(410);
    expect(res.body.code).toBe('INVITATION_EXPIRED');
    const verify = await h.client().get(`/invitations/verify/${token}`);
    expect(verify.body.code).toBe('INVITATION_EXPIRED');
  });

  test('missing and malformed tokens are rejected explicitly', async () => {
    const noToken = await h.client().post('/invitations/accept', { password: 'Valid#Passw0rd9', confirmPassword: 'Valid#Passw0rd9' });
    expect(noToken.status).toBe(400);
    expect(noToken.body.message).toMatch(/token/i);
    expect((await h.client().get('/invitations/verify/not-a-token')).status).toBe(400);
  });

  test('two simultaneous accepts can activate an invitation only once', async () => {
    const doctor = await h.role('doctor');
    await invite(owner, { name: 'Concurrent Doctor', email: 'concurrent@test.com', roleId: doctor.id, branchIds: [t.branch.id] });
    const token = h.lastInviteToken('concurrent@test.com');
    const makeClient = async () => {
      const client = h.client();
      await client.post('/auth/refresh-csrf');
      return client;
    };
    const [first, second] = await Promise.all([makeClient(), makeClient()]);
    const submits = await Promise.all([
      first.post('/invitations/accept', { token, password: 'Concurrent#Pass9', confirmPassword: 'Concurrent#Pass9' }),
      second.post('/invitations/accept', { token, password: 'Concurrent#Pass9', confirmPassword: 'Concurrent#Pass9' }),
    ]);
    expect(submits.map((result) => result.status).sort()).toEqual([200, 410]);
    const login = await h.loginAs('concurrent@test.com', 'Concurrent#Pass9');
    expect(login.res.status).toBe(200);
    expect(login.res.body.data.dashboardPath).toBe('/doctor/dashboard');
  });

  test('cancelled invitations return a specific state error', async () => {
    const doctor = await h.role('doctor');
    await invite(owner, { name: 'Cancelled Doctor', email: 'cancelled@test.com', roleId: doctor.id, branchIds: [t.branch.id] });
    const token = h.lastInviteToken('cancelled@test.com');
    await h.models.Invitation.update({ status: 'cancelled' }, { where: { email: 'cancelled@test.com' } });
    const res = await h.client().post('/invitations/accept', { token, password: 'Cancelled#Pass9', confirmPassword: 'Cancelled#Pass9' });
    expect(res.status).toBe(410);
    expect(res.body.code).toBe('INVITATION_CANCELLED');
  });

  test('revoked invitation is rejected, and resend invalidates the previous link', async () => {
    const doctor = await h.role('doctor');
    const created = await invite(owner, { name: 'Rev', email: 'rev@test.com', roleId: doctor.id });
    const id = created.body.data.employee.id;
    const first = h.lastInviteToken('rev@test.com');

    const resend = await owner.post(`/clinic/employees/${id}/resend-invitation`);
    expect(resend.status).toBe(200);
    const second = h.lastInviteToken('rev@test.com');
    expect(second).not.toBe(first);
    expect(new URL(resend.body.data.invitationUrl).searchParams.get('token')).toBe(second);
    expect((await h.client().post('/invitations/accept', { token: first, password: 'Rev0ked#Pass99', confirmPassword: 'Rev0ked#Pass99' })).body.code).toBe('INVITATION_REVOKED');
    expect((await h.client().get(`/invitations/verify/${first}`)).body.code).toBe('INVITATION_REVOKED');

    const revoke = await owner.post(`/clinic/employees/${id}/revoke-invitation`);
    expect(revoke.status).toBe(200);
    const res = await h.client().post('/invitations/accept', { token: second, password: 'Rev0ked#Pass99', confirmPassword: 'Rev0ked#Pass99' });
    expect(res.status).toBe(410);
    expect(res.body.code).toBe('INVITATION_REVOKED');
  });

  test('unauthorised users cannot invite (receptionist lacks employees.create; anonymous gets 401)', async () => {
    const doctor = await h.role('doctor');
    const rec = (await h.loginAs('reception.abc@test.com')).c;
    expect((await invite(rec, { email: 'x1@test.com', roleId: doctor.id })).status).toBe(403);
    expect((await invite(h.client(), { email: 'x2@test.com', roleId: doctor.id })).status).toBe(401);
  });

  test('invalid role assignment: owner role, super_admin, patient, unknown, inactive', async () => {
    const ownerRole = await h.role('clinic_owner');
    const sa = await h.role('super_admin');
    const patient = await h.role('patient');
    for (const r of [ownerRole.id, sa.id, patient.id, 999999]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await invite(owner, { email: `bad${r}@test.com`, roleId: r });
      expect([400, 403]).toContain(res.status);
    }
    expect(await h.models.ClinicMembership.count({ where: { roleId: ownerRole.id } })).toBe(1); // still only the original owner
  });

  test('a manager cannot invite someone with MORE authority than themselves (owner role / above-authority role)', async () => {
    const mgr = await h.createUser({ email: 'mgr.abc@test.com' });
    await h.addMember(t.clinic, mgr, 'clinic_manager', { branches: [t.branch] });
    const m = (await h.loginAs('mgr.abc@test.com')).c;
    // accountant holds reports.export + subscription.view; clinic_manager has both -> allowed
    const acct = await h.role('accountant');
    expect((await invite(m, { email: 'acct@test.com', roleId: acct.id })).status).toBe(201);
    // custom role with roles.delete (manager lacks it) must be refused
    const strong = await owner.post('/clinic/roles', { name: 'Role Admin', permissions: ['roles.delete', 'roles.view'] });
    expect(strong.status).toBe(201);
    const res = await invite(m, { email: 'above@test.com', roleId: strong.body.data.role.id });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PRIVILEGE_ESCALATION');
  });

  test('branch assignment validation: foreign / unknown branches are refused', async () => {
    const other = await h.createClinic('Other Clinic');
    const nurse = await h.role('nurse');
    const res = await invite(owner, { email: 'br@test.com', roleId: nurse.id, branchIds: [other.branch.id] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_BRANCH');
  });

  test('employee status management: suspend revokes access immediately, activate restores it', async () => {
    const e = (await h.loginAs('doctor.abc@test.com')).c;
    expect((await e.get('/clinic/roles')).status).toBe(403); // doctor has no role permissions
    const doc = await h.models.ClinicMembership.findOne({ where: { userId: t.doctor.id } });
    expect((await owner.patch(`/clinic/employees/${doc.id}/status`, { status: 'suspended' })).status).toBe(200);
    const after = await e.get('/clinic/employees');
    expect(after.status).toBe(403);
    expect(after.body.code).toBe('MEMBERSHIP_INACTIVE');
    expect((await h.loginAs('doctor.abc@test.com')).res.status).toBe(403);
    expect((await owner.patch(`/clinic/employees/${doc.id}/status`, { status: 'active' })).status).toBe(200);
    expect((await h.loginAs('doctor.abc@test.com')).res.status).toBe(200);
  });

  test('owner cannot be suspended or have their role changed by others, nor change own status', async () => {
    const mgr = (await h.loginAs('mgr.abc@test.com')).c;
    expect((await mgr.patch(`/clinic/employees/${t.ownerM.id}/status`, { status: 'suspended' })).status).toBe(403);
    expect((await owner.patch(`/clinic/employees/${t.ownerM.id}/status`, { status: 'suspended' })).status).toBe(403);
    const doctor = await h.role('doctor');
    expect((await owner.patch(`/clinic/employees/${t.ownerM.id}`, { roleId: doctor.id })).status).toBe(403);
  });

  test('another clinic cannot inspect or manage this employee invitation', async () => {
    const doctor = await h.role('doctor');
    const created = await invite(owner, { name: 'Tenant Doctor', email: 'tenant-doctor@test.com', roleId: doctor.id, branchIds: [t.branch.id] });
    const membershipId = created.body.data.employee.id;
    const token = h.lastInviteToken('tenant-doctor@test.com');
    const other = await h.createTenant('Other Invitation Clinic', 'other-invitation');
    const otherOwner = (await h.loginAs('owner.other-invitation@test.com')).c;

    expect((await otherOwner.get(`/clinic/employees/${membershipId}`)).status).toBe(404);
    expect((await otherOwner.post(`/clinic/employees/${membershipId}/resend-invitation`)).status).toBe(404);
    expect((await otherOwner.post(`/clinic/employees/${membershipId}/revoke-invitation`)).status).toBe(404);
    const verified = await h.client().get(`/invitations/verify/${token}`);
    expect(verified.status).toBe(200);
    expect(verified.body.data.clinicName).toBe(t.clinic.name);
    expect(verified.body.data.clinicName).not.toBe(other.clinic.name);
    expect((await h.models.Invitation.findOne({ where: { userId: created.body.data.employee.userId } })).status).toBe('pending');
  });
});
