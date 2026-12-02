'use strict';

const h = require('../helpers');

const clinicPayload = (over = {}) => ({
  clinic: { name: 'Sunrise Clinic', speciality: 'General', email: 'info@sunrise.test', mobile: '9800000001', address: '1 Main St', city: 'Pune', state: 'MH', country: 'India', postalCode: '411001' },
  owner: { name: 'Dr Owner', email: 'owner@sunrise.test', mobile: '9800000002', password: 'Own3r#Passw0rd', confirmPassword: 'Own3r#Passw0rd' },
  ...over,
});

beforeAll(async () => { await h.resetDb(); });

describe('clinic registration', () => {
  test('cannot complete before OTP verification', async () => {
    const c = h.client();
    expect((await c.post('/register/clinic', clinicPayload())).status).toBe(200);
    const early = await c.post('/register/clinic/complete', {});
    expect(early.status).toBe(400);
    expect(early.body.code).toBe('OTP_NOT_VERIFIED');
    expect(await h.models.Clinic.count()).toBe(0);
  });

  test('full flow creates clinic, owner, owner membership, branch and audit event in one transaction', async () => {
    const c = h.client();
    expect((await c.post('/register/clinic', clinicPayload())).status).toBe(200);
    await h.skipCooldown();
    const otp = h.lastOtp('owner@sunrise.test');
    expect((await c.post('/auth/verify-otp', { identifier: 'owner@sunrise.test', purpose: 'registration', otp })).status).toBe(200);
    const done = await c.post('/register/clinic/complete', {});
    expect(done.status).toBe(201);
    expect(done.body.data.awaitingApproval).toBe(true);
    expect(done.body.data.clinic.status).toBe('pending'); // not auto-activated while approval is required
    const createdClinic = await h.models.Clinic.findByPk(done.body.data.clinic.id);
    expect(createdClinic.triageEnabled).toBe(true); // preserve the existing required-triage default

    const owner = await h.models.User.findOne({ where: { email: 'owner@sunrise.test' } });
    expect(owner.status).toBe('inactive');
    expect(owner.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(owner.passwordHash).not.toContain('Own3r');
    const m = await h.models.ClinicMembership.findOne({ where: { userId: owner.id }, include: [{ model: h.models.Role, as: 'role' }] });
    expect(m.role.slug).toBe('clinic_owner');
    expect(m.status).toBe('active');
    const request = await h.models.ClinicApprovalRequest.findOne({ where: { clinicId: m.clinicId } });
    expect(request.status).toBe('pending');
    expect(await h.models.Branch.count({ where: { clinicId: m.clinicId } })).toBe(1);
    const [logs] = await h.sequelize.query("SELECT id FROM audit_logs WHERE action = 'clinic.registered'");
    expect(logs).toHaveLength(1);

    // OTP is single-use: registration cannot be completed a second time
    expect((await c.post('/register/clinic/complete', {})).status).toBe(400);
  });

  test('pending clinic: the owner cannot use clinic features until a super admin approves it', async () => {
    const pending = await h.loginAs('owner@sunrise.test', 'Own3r#Passw0rd');
    expect(pending.res.status).toBe(403);
    expect(pending.res.body.code).toBe('ACCOUNT_INACTIVE');

    await h.seedSuperAdmin();
    const sa = await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin');
    const clinic = await h.models.Clinic.findOne();
    const approvalRequest = await h.models.ClinicApprovalRequest.findOne({ where: { clinicId: clinic.id } });
    const overview = await sa.c.get('/super-admin/dashboard');
    expect(overview.status).toBe(200);
    expect(overview.body.data.stats.pendingRequests).toBe(1);
    expect((await sa.c.get('/super-admin/clinic-requests')).body.data.requests).toHaveLength(1);
    const approve = await sa.c.post(`/super-admin/clinic-requests/${approvalRequest.id}/approve`, {});
    expect(approve.status).toBe(200);
    expect((await h.models.ClinicApprovalRequest.findByPk(approvalRequest.id)).status).toBe('approved');
    expect((await h.models.User.findOne({ where: { email: 'owner@sunrise.test' } })).status).toBe('active');

    const ok = await h.loginAs('owner@sunrise.test', 'Own3r#Passw0rd');
    expect(ok.res.status).toBe(200);
    expect(ok.res.body.data.dashboardPath).toBe('/clinic/dashboard');

    // suspending the clinic locks everybody out again
    await sa.c.patch(`/super-admin/clinics/${clinic.id}/suspend`, { reason: 'Temporary review hold' });
    expect((await ok.c.get('/clinic/employees')).status).toBe(403);
    expect((await h.loginAs('owner@sunrise.test', 'Own3r#Passw0rd')).res.body.code).toBe('CLINIC_SUSPENDED');
  });

  test('a rejected registration records its reason and cannot log in', async () => {
    const c = h.client();
    const payload = clinicPayload({
      clinic: { ...clinicPayload().clinic, name: 'Harbor Clinic', email: 'info@harbor.test', mobile: '9800000031' },
      owner: { name: 'Harbor Owner', email: 'owner@harbor.test', mobile: '9800000032', password: 'Own3r#Passw0rd', confirmPassword: 'Own3r#Passw0rd' },
    });
    await c.post('/register/clinic', payload);
    await h.skipCooldown();
    await c.post('/auth/verify-otp', { identifier: 'owner@harbor.test', purpose: 'registration', otp: h.lastOtp('owner@harbor.test') });
    await c.post('/register/clinic/complete', {});
    await h.seedSuperAdmin();
    const sa = await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin');
    const request = await h.models.ClinicApprovalRequest.findOne({ where: { status: 'pending' } });
    const response = await sa.c.post(`/super-admin/clinic-requests/${request.id}/reject`, { reason: 'Registration information could not be verified' });
    expect(response.status).toBe(200);
    expect((await h.models.ClinicApprovalRequest.findByPk(request.id)).rejectionReason).toBe('Registration information could not be verified');
    expect((await h.models.Clinic.findByPk(request.clinicId)).status).toBe('rejected');
    expect((await h.models.User.findOne({ where: { email: 'owner@harbor.test' } })).status).toBe('inactive');
    expect((await h.loginAs('owner@harbor.test', 'Own3r#Passw0rd')).res.status).toBe(403);
  });

  test('duplicate email and mobile are rejected; duplicate clinic names get unique slugs', async () => {
    const c = h.client();
    const dupEmail = await c.post('/register/clinic', clinicPayload());
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.code).toBe('EMAIL_TAKEN');

    const dupMobile = await c.post('/register/clinic', clinicPayload({
      owner: { name: 'Other', email: 'other@sunrise.test', mobile: '9800000002', password: 'Own3r#Passw0rd', confirmPassword: 'Own3r#Passw0rd' },
    }));
    expect(dupMobile.status).toBe(409);
    expect(dupMobile.body.code).toBe('MOBILE_TAKEN');

    const c2 = h.client();
    await c2.post('/register/clinic', clinicPayload({
      owner: { name: 'Second', email: 'second@sunrise.test', mobile: '9800000003', password: 'Own3r#Passw0rd', confirmPassword: 'Own3r#Passw0rd' },
    }));
    await h.skipCooldown();
    await c2.post('/auth/verify-otp', { identifier: 'second@sunrise.test', purpose: 'registration', otp: h.lastOtp('second@sunrise.test') });
    expect((await c2.post('/register/clinic/complete', {})).status).toBe(201);
    const slugs = (await h.models.Clinic.findAll()).map((x) => x.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toEqual(expect.arrayContaining(['sunrise-clinic', 'sunrise-clinic-2']));
  });

  test('client cannot choose a role: super_admin / roleId / status fields are rejected', async () => {
    const c = h.client();
    for (const extra of [{ role: 'super_admin' }, { roleId: 1 }, { status: 'active' }]) {
      const body = clinicPayload();
      body.owner = { ...body.owner, email: 'x@sunrise.test', mobile: '9800000009', ...extra };
      // eslint-disable-next-line no-await-in-loop
      expect((await c.post('/register/clinic', body)).status).toBe(400);
    }
    expect((await c.post('/register/clinic', { ...clinicPayload(), role: 'super_admin' })).status).toBe(400);
  });

  test('weak password and mismatched confirmation are rejected', async () => {
    const c = h.client();
    const weak = clinicPayload();
    weak.owner = { ...weak.owner, email: 'w@sunrise.test', mobile: '9800000010', password: 'weak', confirmPassword: 'weak' };
    expect((await c.post('/register/clinic', weak)).status).toBe(400);
    const mismatch = clinicPayload();
    mismatch.owner = { ...mismatch.owner, email: 'm@sunrise.test', mobile: '9800000011', confirmPassword: 'Different#Pass1' };
    expect((await c.post('/register/clinic', mismatch)).status).toBe(400);
  });

  test('transaction rolls back completely when a later step fails', async () => {
    const before = { c: await h.models.Clinic.count(), u: await h.models.User.count(), m: await h.models.ClinicMembership.count() };
    const c = h.client();
    const body = clinicPayload({
      clinic: { ...clinicPayload().clinic, name: 'Rollback Clinic' },
      owner: { name: 'Roll Back', email: 'roll@sunrise.test', mobile: '9800000020', password: 'Own3r#Passw0rd', confirmPassword: 'Own3r#Passw0rd' },
    });
    await c.post('/register/clinic', body);
    await h.skipCooldown();
    await c.post('/auth/verify-otp', { identifier: 'roll@sunrise.test', purpose: 'registration', otp: h.lastOtp('roll@sunrise.test') });

    const spy = jest.spyOn(h.models.ClinicMembership, 'create').mockRejectedValueOnce(new Error('boom'));
    const res = await c.post('/register/clinic/complete', {});
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.body.message).not.toMatch(/boom/); // internals never leak
    expect({ c: await h.models.Clinic.count(), u: await h.models.User.count(), m: await h.models.ClinicMembership.count() }).toEqual(before);

    // the verified OTP was rolled back too, so the user can simply retry
    const retry = await c.post('/register/clinic/complete', {});
    expect(retry.status).toBe(201);
  });
});

describe('patient registration', () => {
  const patient = (over = {}) => ({ name: 'Pat Ient', mobile: '9811111111', email: 'pat@example.com', password: 'Pat1ent#Pass', confirmPassword: 'Pat1ent#Pass', dateOfBirth: '1990-05-01', gender: 'female', ...over });

  test('registers, verifies mobile, creates patient identity (no clinic membership) and signs in', async () => {
    const c = h.client();
    expect((await c.post('/register/patient', patient())).status).toBe(200);
    expect((await c.post('/register/patient/complete', {})).status).toBe(400); // not verified yet
    await h.skipCooldown();
    await c.post('/auth/verify-otp', { identifier: '9811111111', purpose: 'registration', otp: h.lastOtp('+919811111111') });
    const done = await c.post('/register/patient/complete', {});
    expect(done.status).toBe(201);
    expect(done.body.data.isPatient).toBe(true);
    expect(done.body.data.memberships).toEqual([]);
    expect(done.body.data.dashboardPath).toBe('/patient/dashboard');
    const user = await h.models.User.findOne({ where: { mobile: '+919811111111' } });
    expect(await h.models.ClinicMembership.count({ where: { userId: user.id } })).toBe(0);
    expect(await h.models.PatientProfile.count({ where: { userId: user.id } })).toBe(1);
    // the new session is already authenticated
    expect((await c.get('/auth/me')).status).toBe(200);
  });

  test.each(['+919833333333', '919844444444'])('accepts an Indian mobile in %s format and stores its canonical number', async (mobile) => {
    const c = h.client();
    const started = await c.post('/register/patient', patient({ mobile, email: null }));
    expect(started.status).toBe(200);
    const canonical = mobile.endsWith('3333333') ? '+919833333333' : '+919844444444';
    expect(started.body.data.verification.identifier).toBe(canonical);
  });

  test('rejects malformed Indian mobile numbers before starting registration', async () => {
    const c = h.client();
    for (const mobile of ['+9198765432', '9198765432100', '1234567890']) {
      // eslint-disable-next-line no-await-in-loop
      expect((await c.post('/register/patient', patient({ mobile, email: null }))).status).toBe(400);
    }
  });

  test('a patient cannot register as clinic owner or employee, or smuggle a role', async () => {
    const c = h.client();
    for (const extra of [{ role: 'clinic_owner' }, { roleId: 3 }, { clinicId: 1 }, { clinic: { name: 'X' } }]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await c.post('/register/patient', patient({ mobile: '9822222222', email: 'p2@example.com', ...extra }));
      expect(r.status).toBe(400);
    }
    const { c: pc, res } = await h.loginAs('pat@example.com', 'Pat1ent#Pass', 'patient');
    expect(res.status).toBe(200);
    // patient session has no clinic access at all
    expect((await pc.get('/clinic/employees')).status).toBe(403);
    expect((await pc.get('/clinic/roles')).status).toBe(403);
    expect((await h.loginAs('pat@example.com', 'Pat1ent#Pass', 'staff')).res.status).toBe(403);
  });

  test('duplicate mobile is rejected', async () => {
    const c = h.client();
    expect((await c.post('/register/patient', patient())).status).toBe(409);
  });

  test('patient OTP login works and responds generically for unknown numbers', async () => {
    const c = h.client();
    const unknown = await c.post('/auth/send-otp', { identifier: '9899999999', purpose: 'login' });
    expect(unknown.status).toBe(200);
    expect(h.lastOtp('+919899999999')).toBeNull();
    await c.post('/auth/send-otp', { identifier: '9811111111', purpose: 'login' });
    const otp = h.lastOtp('+919811111111');
    const login = await c.post('/auth/verify-otp', { identifier: '9811111111', purpose: 'login', otp });
    expect(login.status).toBe(200);
    expect(login.body.data.dashboardPath).toBe('/patient/dashboard');
  });

  test('clinic-created pending patient activates through OTP and can enter the Patient Portal', async () => {
    const { clinic, branch, owner } = await h.createTenant('Activation Clinic', 'activation');
    const { c: ownerClient, res: ownerLogin } = await h.loginAs(owner.email);
    expect(ownerLogin.status).toBe(200);
    const mobile = '+919833333222';
    const created = await ownerClient.post('/clinic/operations/patients', {
      firstName: 'Clinic', lastName: 'Created', phone: '9833333222', email: 'clinic.created@example.test', branchId: branch.id,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.activation.status).toBe('pending');

    let user = await h.models.User.findByPk(created.body.data.userId);
    expect(user.status).toBe('pending');
    expect(user.passwordHash).toBeNull();
    const clinicPatient = await h.models.ClinicPatient.findOne({ where: { clinicId: clinic.id, userId: user.id } });
    expect(clinicPatient.id).toBe(created.body.data.id);
    expect(clinicPatient.status).toBe('active'); // clinic workflow is usable before portal activation
    expect(h.lastOtp(mobile)).toMatch(/^\d{6}$/);

    const cooldown = await ownerClient.post(`/clinic/operations/patients/${clinicPatient.id}/resend-activation`, {});
    expect(cooldown.status).toBe(429);
    expect(cooldown.body.code).toBe('OTP_COOLDOWN');
    await h.skipCooldown();
    const resent = await ownerClient.post(`/clinic/operations/patients/${clinicPatient.id}/resend-activation`, {});
    expect(resent.status).toBe(200);

    const patientClient = h.client();
    const login = await patientClient.post('/auth/verify-otp', { identifier: mobile, purpose: 'login', otp: h.lastOtp(mobile) });
    expect(login.status).toBe(200);
    expect(login.body.data.dashboardPath).toBe('/patient/dashboard');
    user = await h.models.User.findByPk(user.id);
    expect(user.status).toBe('active');
    expect(user.mobileVerifiedAt).toBeTruthy();
    expect((await patientClient.get('/auth/me')).status).toBe(200);
  });
});
