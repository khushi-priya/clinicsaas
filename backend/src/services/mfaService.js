'use strict';

const crypto = require('crypto');
const { env } = require('../config/environment');
const { UserPlatformRole, Role } = require('../models');
const totp = require('../utils/totp');
const passwords = require('./passwordService');
const audit = require('./auditService');
const { badRequest, forbidden, unauthorized } = require('../utils/errors');
const { AUDIT, SYSTEM_ROLE } = require('../utils/constants');

const PENDING_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

// TOTP secrets are encrypted at rest (AES-256-GCM). Set MFA_ENCRYPTION_KEY to decouple it from SESSION_SECRET.
const key = () => crypto.createHash('sha256').update(`mfa:${process.env.MFA_ENCRYPTION_KEY || env.session.secret}`).digest();

function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}

function decrypt(blob) {
  const [iv, tag, enc] = blob.split('.').map((p) => Buffer.from(p, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

async function isSuperAdmin(userId) {
  const rows = await UserPlatformRole.findAll({ where: { userId }, include: [{ model: Role, as: 'role' }] });
  return rows.some((r) => r.role && r.role.slug === SYSTEM_ROLE.SUPER_ADMIN && r.role.isActive);
}

/** Checks a code against the user's stored secret; on success records the step so it cannot be replayed. */
async function checkUserCode(user, code) {
  if (!user.mfaSecret) return false;
  const step = totp.verify(decrypt(user.mfaSecret), code, { lastStep: user.mfaLastStep });
  if (step === null) return false;
  await user.update({ mfaLastStep: step });
  return true;
}

async function setup(req, user) {
  if (!(await isSuperAdmin(user.id))) throw forbidden('MFA is available to platform administrators only', { code: 'MFA_NOT_AVAILABLE' });
  if (user.mfaEnabledAt) throw badRequest('MFA is already enabled. Disable it first to re-enrol.', { code: 'MFA_ALREADY_ENABLED' });
  const secret = totp.generateSecret();
  req.session.mfaSetupSecret = secret; // kept server-side until confirmed
  return { secret, otpauthUrl: totp.otpauthUrl({ secret, account: user.email || `user-${user.id}` }) };
}

async function enable(req, user, code) {
  const secret = req.session.mfaSetupSecret;
  if (!secret) throw badRequest('Start MFA setup first', { code: 'MFA_SETUP_REQUIRED' });
  const step = totp.verify(secret, code);
  if (step === null) throw badRequest('Incorrect code', { code: 'MFA_CODE_INVALID' });
  await user.update({ mfaSecret: encrypt(secret), mfaEnabledAt: new Date(), mfaLastStep: step });
  delete req.session.mfaSetupSecret;
  await audit.log({ userId: user.id, action: AUDIT.MFA_ENABLED, entityType: 'user', entityId: user.id, req });
}

async function disable(req, user, { password, code }) {
  if (!user.mfaEnabledAt) throw badRequest('MFA is not enabled', { code: 'MFA_NOT_ENABLED' });
  if (!(await passwords.comparePassword(password, user.passwordHash)) || !(await checkUserCode(user, code))) {
    throw badRequest('Password or code is incorrect', { code: 'MFA_DISABLE_FAILED' });
  }
  await user.update({ mfaSecret: null, mfaEnabledAt: null, mfaLastStep: null });
  await audit.log({ userId: user.id, action: AUDIT.MFA_DISABLED, entityType: 'user', entityId: user.id, req });
}

/** Login step 2. `pending` lives in the server-side session, created only after the password was verified. */
async function consumeChallenge(req, user, code) {
  const pending = req.session.mfaPending;
  if (!pending || !user || pending.userId !== user.id || Date.now() - pending.at > PENDING_TTL_MS) {
    delete req.session.mfaPending;
    throw unauthorized('Your verification has expired. Please log in again.', { code: 'MFA_SESSION_EXPIRED' });
  }
  if (pending.attempts >= MAX_ATTEMPTS) {
    delete req.session.mfaPending;
    throw unauthorized('Too many incorrect codes. Please log in again.', { code: 'MFA_SESSION_EXPIRED' });
  }
  if (!(await checkUserCode(user, code))) {
    req.session.mfaPending = { ...pending, attempts: pending.attempts + 1 };
    await audit.log({ userId: user.id, action: AUDIT.MFA_FAILED, entityType: 'user', entityId: user.id, req });
    throw badRequest('Incorrect code', { code: 'MFA_CODE_INVALID' });
  }
  return pending;
}

module.exports = { setup, enable, disable, consumeChallenge, isSuperAdmin };
