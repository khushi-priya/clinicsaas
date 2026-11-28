'use strict';

const h = require('../helpers');
const totp = require('../../src/utils/totp');

const ADMIN = process.env.SUPER_ADMIN_EMAIL;
const PASS = process.env.SUPER_ADMIN_PASSWORD;
let secret;

beforeAll(async () => {
  await h.resetDb();
  await h.seedSuperAdmin();
  await h.createTenant('ABC Clinic', 'abc');
});

describe('TOTP primitive', () => {
  test('matches the RFC 6238 SHA-1 test vector (secret "12345678901234567890", T=59 -> 94287082 => 287082)', () => {
    const s = totp.base32Encode(Buffer.from('12345678901234567890'));
    expect(totp.generate(s, 59 * 1000)).toBe('287082');
    expect(totp.generate(s, 1111111109 * 1000)).toBe('081804');
  });
});

describe('MFA enrolment', () => {
  test('only super admins can enrol; staff are refused', async () => {
    const { c } = await h.loginAs('owner.abc@test.com');
    expect((await c.post('/auth/mfa/setup')).status).toBe(403);
  });

  test('setup -> wrong code rejected -> correct code enables; secret stored encrypted', async () => {
    const sa = await h.loginAs(ADMIN, PASS, 'admin');
    const setup = await sa.c.post('/auth/mfa/setup');
    expect(setup.status).toBe(200);
    secret = setup.body.data.secret;
    expect(setup.body.data.otpauthUrl).toContain(`secret=${secret}`);
    expect((await sa.c.post('/auth/mfa/enable', { code: '000000' })).status).toBe(400);
    const ok = await sa.c.post('/auth/mfa/enable', { code: totp.generate(secret) });
    expect(ok.status).toBe(200);
    const [rows] = await h.sequelize.query('SELECT mfaSecret, mfaEnabledAt FROM users WHERE email = ?', { replacements: [ADMIN] });
    expect(rows[0].mfaEnabledAt).not.toBeNull();
    expect(rows[0].mfaSecret).not.toContain(secret); // encrypted at rest
    // user JSON never exposes the secret
    const me = await sa.c.get('/auth/me');
    expect(me.body.data.user.mfaEnabled).toBe(true);
    expect(JSON.stringify(me.body)).not.toContain('mfaSecret');
  });
});

describe('MFA login', () => {
  test('password alone no longer opens an admin session', async () => {
    const c = h.client();
    const res = await c.post('/auth/login', { identifier: ADMIN, password: PASS, portal: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.data.mfaRequired).toBe(true);
    expect(res.body.data.user).toBeUndefined();
    expect((await c.get('/auth/me')).status).toBe(401);
    expect((await c.get('/admin/clinics')).status).toBe(401);
  });

  test('wrong code is refused; the right code logs in once and can never be replayed', async () => {
    await h.sequelize.query('UPDATE users SET mfaLastStep = 0 WHERE email = ?', { replacements: [ADMIN] });
    const code = totp.generate(secret);

    const first = h.client();
    await first.post('/auth/login', { identifier: ADMIN, password: PASS, portal: 'admin' });
    expect((await first.post('/auth/mfa/verify', { code: code === '123456' ? '654321' : '123456' })).status).toBe(400);
    expect((await first.post('/auth/mfa/verify', { code })).status).toBe(200);

    const replay = h.client();
    await replay.post('/auth/login', { identifier: ADMIN, password: PASS, portal: 'admin' });
    const res = await replay.post('/auth/mfa/verify', { code });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('MFA_CODE_INVALID');
    expect((await replay.get('/auth/me')).status).toBe(401);
  });

  test('a valid current code logs in and the session reaches admin APIs', async () => {
    const c = h.client();
    await c.post('/auth/login', { identifier: ADMIN, password: PASS, portal: 'admin' });
    await h.sequelize.query('UPDATE users SET mfaLastStep = 0 WHERE email = ?', { replacements: [ADMIN] });
    const res = await c.post('/auth/mfa/verify', { code: totp.generate(secret) });
    expect(res.status).toBe(200);
    expect(res.body.data.dashboardPath).toBe('/super-admin/dashboard');
    expect((await c.get('/admin/clinics')).status).toBe(200);
  });

  test('five wrong codes burn the challenge; even the right code then fails', async () => {
    const c = h.client();
    await c.post('/auth/login', { identifier: ADMIN, password: PASS, portal: 'admin' });
    await h.sequelize.query('UPDATE users SET mfaLastStep = 0 WHERE email = ?', { replacements: [ADMIN] });
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      expect((await c.post('/auth/mfa/verify', { code: '000000' })).status).toBe(400);
    }
    const res = await c.post('/auth/mfa/verify', { code: totp.generate(secret) });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('MFA_SESSION_EXPIRED');
  });

  test('verify without a prior password step is refused', async () => {
    const res = await h.client().post('/auth/mfa/verify', { code: totp.generate(secret) });
    expect(res.status).toBe(401);
  });

  test('wrong password never reaches the MFA prompt', async () => {
    const res = await h.client().post('/auth/login', { identifier: ADMIN, password: 'Wrong#Pass123', portal: 'admin' });
    expect(res.status).toBe(401);
    expect(res.body.data).toBeUndefined();
  });

  test('disable requires password and a fresh code', async () => {
    const sa = h.client();
    await sa.post('/auth/login', { identifier: ADMIN, password: PASS, portal: 'admin' });
    await h.sequelize.query('UPDATE users SET mfaLastStep = 0 WHERE email = ?', { replacements: [ADMIN] });
    await sa.post('/auth/mfa/verify', { code: totp.generate(secret) });
    expect((await sa.post('/auth/mfa/disable', { password: 'Wrong#Pass123', code: totp.generate(secret) })).status).toBe(400);
    await h.sequelize.query('UPDATE users SET mfaLastStep = 0 WHERE email = ?', { replacements: [ADMIN] });
    expect((await sa.post('/auth/mfa/disable', { password: PASS, code: totp.generate(secret) })).status).toBe(200);
    const plain = await h.loginAs(ADMIN, PASS, 'admin');
    expect(plain.res.body.data.mfaRequired).toBeUndefined();
    expect(plain.res.body.data.isSuperAdmin).toBe(true);
  });
});
