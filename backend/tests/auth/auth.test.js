'use strict';

const h = require('../helpers');
const { env } = require('../../src/config/environment');

let t; let admin;

beforeAll(async () => {
  await h.resetDb();
  await h.seedSuperAdmin();
  t = await h.createTenant('ABC Clinic', 'abc');
  admin = process.env.SUPER_ADMIN_EMAIL;
});

describe('login', () => {
  test('valid login returns safe user, memberships, permissions and never a hash', async () => {
    const { res } = await h.loginAs('owner.abc@test.com');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.activeClinic.id).toBe(t.clinic.id); // single membership -> auto selected
    expect(res.body.data.permissions).toContain('employees.create');
    expect(res.body.data.dashboardPath).toBe('/clinic/dashboard');
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/passwordHash|\$2[aby]\$/);
  });

  test('mobile login works and normalises the number', async () => {
    await h.models.User.update({ mobile: '+919876500001' }, { where: { email: 'doctor.abc@test.com' } });
    const { res } = await h.loginAs('9876500001');
    expect(res.status).toBe(200);
    expect(res.body.data.dashboardPath).toBe('/doctor/dashboard');
  });

  test('invalid password and unknown identifier return the identical generic error', async () => {
    const bad = await h.loginAs('owner.abc@test.com', 'Wrong#Pass123');
    const unknown = await h.loginAs('ghost@test.com', 'Wrong#Pass123');
    expect(bad.res.status).toBe(401);
    expect(unknown.res.status).toBe(401);
    expect(bad.res.body.message).toBe('Invalid credentials');
    expect(unknown.res.body.message).toBe(bad.res.body.message);
    expect(unknown.res.body.code).toBe(bad.res.body.code);
  });

  test('suspended account cannot log in', async () => {
    const u = await h.createUser({ email: 'sus@test.com', status: 'suspended' });
    await h.addMember(t.clinic, u, 'nurse');
    const { res } = await h.loginAs('sus@test.com');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_SUSPENDED');
  });

  test('account locks after repeated failures, even for the right password', async () => {
    const u = await h.createUser({ email: 'lock@test.com' });
    await h.addMember(t.clinic, u, 'nurse');
    for (let i = 0; i < env.security.maxFailedLogins; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await h.loginAs('lock@test.com', 'Wrong#Pass123');
    }
    const { res } = await h.loginAs('lock@test.com');
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('ACCOUNT_LOCKED');
    await u.reload();
    expect(u.lockedUntil).not.toBeNull();
  });

  test('successful login resets failed attempts', async () => {
    const u = await h.createUser({ email: 'reset@test.com' });
    await h.addMember(t.clinic, u, 'nurse');
    await h.loginAs('reset@test.com', 'Wrong#Pass123');
    await h.loginAs('reset@test.com', 'Wrong#Pass123');
    await u.reload();
    expect(u.failedLoginAttempts).toBe(2);
    await h.loginAs('reset@test.com');
    await u.reload();
    expect(u.failedLoginAttempts).toBe(0);
  });

  test('rejects unknown body fields (role / clinic / permissions cannot be supplied by the client)', async () => {
    const c = h.client();
    const res = await c.post('/auth/login', { identifier: 'owner.abc@test.com', password: h.PASSWORD, role: 'super_admin', clinicId: 999 });
    expect(res.status).toBe(400);
  });

  test('login without CSRF token is rejected', async () => {
    const c = h.client();
    const res = await c.post('/auth/login', { identifier: 'owner.abc@test.com', password: h.PASSWORD }, { noCsrf: true });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_INVALID');
  });

  test('clinic owner cannot enter the admin portal; super admin cannot use the patient portal', async () => {
    const owner = await h.loginAs('owner.abc@test.com', h.PASSWORD, 'admin');
    expect(owner.res.status).toBe(403);
    expect(owner.res.body.code).toBe('PORTAL_NOT_ALLOWED');
    const patientPortal = await h.loginAs(admin, process.env.SUPER_ADMIN_PASSWORD, 'patient');
    expect(patientPortal.res.status).toBe(403);
  });

  test('super admin logs in through the admin portal and reaches admin APIs; clinic owner cannot', async () => {
    const sa = await h.loginAs(admin, process.env.SUPER_ADMIN_PASSWORD, 'admin');
    expect(sa.res.status).toBe(200);
    expect(sa.res.body.data.dashboardPath).toBe('/super-admin/dashboard');
    const list = await sa.c.get('/admin/clinics');
    expect(list.status).toBe(200);
    const owner = await h.loginAs('owner.abc@test.com');
    expect((await owner.c.get('/admin/clinics')).status).toBe(403);
    // The shared login derives the admin portal from the database role.
    const saStaff = await h.loginAs(admin, process.env.SUPER_ADMIN_PASSWORD, 'staff');
    expect(saStaff.res.status).toBe(200);
    expect(saStaff.res.body.data.portal).toBe('admin');
    expect(saStaff.res.body.data.dashboardPath).toBe('/super-admin/dashboard');
    expect((await saStaff.c.get('/admin/clinics')).status).toBe(200);
  });

  test('staff login does not let a patient in', async () => {
    const p = await h.createUser({ email: 'pat@test.com' });
    await h.models.UserPlatformRole.create({ userId: p.id, roleId: (await h.role('patient')).id });
    const staff = await h.loginAs('pat@test.com', h.PASSWORD, 'staff');
    expect(staff.res.status).toBe(403);
    const ok = await h.loginAs('pat@test.com', h.PASSWORD, 'patient');
    expect(ok.res.status).toBe(200);
    expect(ok.res.body.data.memberships).toEqual([]);
    expect(ok.res.body.data.permissions).toEqual([]);
  });
});

describe('session', () => {
  test('/me requires authentication and returns the authenticated user', async () => {
    const anon = h.client();
    expect((await anon.get('/auth/me')).status).toBe(401);
    const { c } = await h.loginAs('owner.abc@test.com');
    const me = await c.get('/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('owner.abc@test.com');
  });

  test('session id rotates on login (no session fixation)', async () => {
    const c = h.client();
    await c.post('/auth/refresh-csrf'); // pre-login session
    const before = c.cookie();
    const res = await c.post('/auth/login', { identifier: 'owner.abc@test.com', password: h.PASSWORD });
    expect(res.status).toBe(200);
    expect(c.cookie()).not.toBe(before);
  });

  test('logout destroys the session', async () => {
    const { c } = await h.loginAs('owner.abc@test.com');
    expect((await c.post('/auth/logout')).status).toBe(200);
    expect((await c.get('/auth/me')).status).toBe(401);
  });

  test('session expiry: a removed / expired server-side session is rejected', async () => {
    const { c } = await h.loginAs('owner.abc@test.com');
    expect((await c.get('/auth/me')).status).toBe(200);
    await h.sequelize.query('UPDATE sessions SET expires = 1');
    await new Promise((r) => setTimeout(r, 50));
    await h.sequelize.query('DELETE FROM sessions');
    expect((await c.get('/auth/me')).status).toBe(401);
  });

  test('suspending the account takes effect on the very next request', async () => {
    const u = await h.createUser({ email: 'later@test.com' });
    await h.addMember(t.clinic, u, 'nurse');
    const { c } = await h.loginAs('later@test.com');
    expect((await c.get('/auth/me')).status).toBe(200);
    await u.update({ status: 'suspended' });
    const res = await c.get('/auth/me');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_SUSPENDED');
  });

  test('change password rotates session, keeps this device, signs out others', async () => {
    const u = await h.createUser({ email: 'chg@test.com' });
    await h.addMember(t.clinic, u, 'nurse');
    const a = await h.loginAs('chg@test.com');
    const b = await h.loginAs('chg@test.com');
    const res = await a.c.post('/auth/change-password', { currentPassword: h.PASSWORD, newPassword: 'N3w#Password99', confirmPassword: 'N3w#Password99' });
    expect(res.status).toBe(200);
    expect((await a.c.get('/auth/me')).status).toBe(200);
    expect((await b.c.get('/auth/me')).status).toBe(401);
    expect((await h.loginAs('chg@test.com', 'N3w#Password99')).res.status).toBe(200);
    const bad = await a.c.post('/auth/change-password', { currentPassword: 'nope', newPassword: 'N3w#Password99', confirmPassword: 'N3w#Password99' });
    expect(bad.status).toBe(400);
  });
});

describe('rate limiting', () => {
  test('login endpoint is rate limited', async () => {
    env.rateLimit.disabled = false;
    try {
      const c = h.client();
      let last;
      for (let i = 0; i < 25; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        last = await c.post('/auth/login', { identifier: `nobody${i}@test.com`, password: 'Wrong#Pass123' });
      }
      expect(last.status).toBe(429);
      expect(last.body.code).toBe('RATE_LIMITED');
    } finally {
      env.rateLimit.disabled = true;
    }
  });
});
