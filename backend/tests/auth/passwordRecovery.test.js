'use strict';

const h = require('../helpers');
const { env } = require('../../src/config/environment');

const EMAIL = 'doc.reset@test.com';
let user;

beforeAll(async () => {
  await h.resetDb();
  const t = await h.createTenant('Reset Clinic', 'reset');
  user = await h.createUser({ email: EMAIL });
  await h.addMember(t.clinic, user, 'doctor');
});

async function requestOtp(c) {
  return c.post('/auth/forgot-password', { identifier: EMAIL });
}

describe('forgot / verify / reset', () => {
  test('forgot-password gives the same generic answer for existing and unknown accounts', async () => {
    const c = h.client();
    const known = await requestOtp(c);
    const unknown = await c.post('/auth/forgot-password', { identifier: 'ghost@test.com' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
    expect(known.body.message).toBe('If an eligible account exists, password reset instructions have been sent.');
    expect(h.lastOtp(EMAIL)).toMatch(/^\d{6}$/);
    expect(h.lastOtp('ghost@test.com')).toBeNull();
  });

  test('only a hash of the OTP is stored', async () => {
    const otp = h.lastOtp(EMAIL);
    const [rows] = await h.sequelize.query('SELECT otpHash FROM otp_verifications ORDER BY id DESC LIMIT 1');
    expect(rows[0].otpHash).toHaveLength(64);
    expect(rows[0].otpHash).not.toContain(otp);
  });

  test('resend cooldown is enforced but looks identical to the caller', async () => {
    const c = h.client();
    const before = h.lastOtp(EMAIL);
    const res = await requestOtp(c);
    expect(res.status).toBe(200);
    expect(h.lastOtp(EMAIL)).toBe(before); // no second message was sent
    // the OTP endpoint used by registration reports the cooldown explicitly
    await c.post('/auth/send-otp', { identifier: 'new.person@test.com', purpose: 'registration' });
    const again = await c.post('/auth/send-otp', { identifier: 'new.person@test.com', purpose: 'registration' });
    expect(again.status).toBe(429);
    expect(again.body.code).toBe('OTP_COOLDOWN');
  });

  test('invalid OTP is rejected and attempts are limited', async () => {
    const c = h.client();
    const real = h.lastOtp(EMAIL);
    const wrong = real === '000000' ? '111111' : '000000';
    for (let i = 0; i < env.otp.maxAttempts; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const r = await c.post('/auth/verify-reset-otp', { identifier: EMAIL, otp: wrong });
      expect(r.status).toBe(400);
    }
    // after max attempts the code is burned, even the correct one no longer works
    const r = await c.post('/auth/verify-reset-otp', { identifier: EMAIL, otp: real });
    expect(r.status).toBe(400);
  });

  test('an OTP issued for another purpose cannot reset a password', async () => {
    const c = h.client();
    await h.skipCooldown();
    await c.post('/auth/send-otp', { identifier: EMAIL, purpose: 'registration' });
    const otp = h.lastOtp(EMAIL);
    const r = await c.post('/auth/verify-reset-otp', { identifier: EMAIL, otp });
    expect(r.status).toBe(400);
  });

  test('expired OTP is rejected', async () => {
    const c = h.client();
    await h.skipCooldown();
    await requestOtp(c);
    const otp = h.lastOtp(EMAIL);
    await h.sequelize.query("UPDATE otp_verifications SET expiresAt = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE purpose = 'password_reset'");
    const r = await c.post('/auth/verify-reset-otp', { identifier: EMAIL, otp });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('OTP_EXPIRED');
  });

  test('full flow: correct OTP, single use, reset, token single use, old sessions invalidated', async () => {
    const oldSession = await h.loginAs(EMAIL);
    expect((await oldSession.c.get('/auth/me')).status).toBe(200);

    const c = h.client();
    await h.skipCooldown();
    await requestOtp(c);
    const otp = h.lastOtp(EMAIL);

    const verified = await c.post('/auth/verify-reset-otp', { identifier: EMAIL, otp });
    expect(verified.status).toBe(200);
    const { resetToken } = verified.body.data;

    // OTP cannot be reused
    expect((await c.post('/auth/verify-reset-otp', { identifier: EMAIL, otp })).status).toBe(400);

    // weak / mismatched passwords
    expect((await c.post('/auth/reset-password', { resetToken, newPassword: 'weak', confirmPassword: 'weak' })).status).toBe(400);
    expect((await c.post('/auth/reset-password', { resetToken, newPassword: 'Br4nd#NewPass1', confirmPassword: 'Different#1' })).status).toBe(400);
    // bogus token
    expect((await c.post('/auth/reset-password', { resetToken: 'f'.repeat(64), newPassword: 'Br4nd#NewPass1', confirmPassword: 'Br4nd#NewPass1' })).status).toBe(400);

    const done = await c.post('/auth/reset-password', { resetToken, newPassword: 'Br4nd#NewPass1', confirmPassword: 'Br4nd#NewPass1' });
    expect(done.status).toBe(200);

    // reused reset token
    const reuse = await c.post('/auth/reset-password', { resetToken, newPassword: 'An0ther#Pass22', confirmPassword: 'An0ther#Pass22' });
    expect(reuse.status).toBe(400);
    expect(reuse.body.code).toBe('RESET_TOKEN_INVALID');

    // previous session is dead, new password works, old one does not
    expect((await oldSession.c.get('/auth/me')).status).toBe(401);
    expect((await h.loginAs(EMAIL, 'Br4nd#NewPass1')).res.status).toBe(200);
    expect((await h.loginAs(EMAIL, h.PASSWORD)).res.status).toBe(401);

    const [logs] = await h.sequelize.query("SELECT action FROM audit_logs WHERE action = 'auth.password.reset_completed'");
    expect(logs.length).toBe(1);
  });

  test('reset token is stored hashed', async () => {
    const [rows] = await h.sequelize.query('SELECT tokenHash FROM password_reset_tokens LIMIT 1');
    expect(rows[0].tokenHash).toHaveLength(64);
  });
});
