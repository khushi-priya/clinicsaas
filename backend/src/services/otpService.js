'use strict';

const { Op } = require('sequelize');
const { env } = require('../config/environment');
const { OTPVerification } = require('../models');
const { generateOtp, hashOtp, safeEqualHex } = require('../utils/tokenGenerator');
const { badRequest, tooMany, AppError } = require('../utils/errors');
const notifications = require('./notificationService');

const minutes = (n) => n * 60 * 1000;

/**
 * Issues a new OTP. Older active OTPs for the same identifier+purpose are invalidated.
 * Throws 429 OTP_COOLDOWN when asked again before the resend cooldown elapsed.
 * The plain OTP is delivered through the notification provider and is never returned or logged here.
 */
async function issue({ identifier, purpose, userId = null, transaction } = {}) {
  const now = new Date();
  const latest = await OTPVerification.findOne({
    where: { identifier, purpose },
    order: [['id', 'DESC']],
    transaction,
  });
  if (latest) {
    const elapsed = (now.getTime() - new Date(latest.createdAt).getTime()) / 1000;
    if (elapsed < env.otp.resendCooldownSeconds) {
      const retryAfter = Math.max(1, Math.ceil(env.otp.resendCooldownSeconds - elapsed));
      throw tooMany(`Please wait ${retryAfter} seconds before requesting another code`, {
        code: 'OTP_COOLDOWN',
        errors: [{ retryAfterSeconds: retryAfter }],
      });
    }
  }

  await OTPVerification.update(
    { consumedAt: now },
    { where: { identifier, purpose, consumedAt: null }, transaction }
  );

  const otp = generateOtp(6);
  const expiresAt = new Date(now.getTime() + minutes(env.otp.expiryMinutes));
  const delivery = await notifications.sendOtp({ identifier, purpose, otp });
  if (delivery.delivered === false && !env.isTest) {
    throw new AppError(503, 'The verification code could not be delivered. Please check the delivery configuration and try again.', { code: 'OTP_DELIVERY_FAILED' });
  }
  await OTPVerification.create(
    { userId, identifier, purpose, otpHash: hashOtp(otp, identifier, purpose), expiresAt },
    { transaction }
  );
  return {
    expiresAt,
    expiresInSeconds: env.otp.expiryMinutes * 60,
    resendAfterSeconds: env.otp.resendCooldownSeconds,
    delivered: delivery.delivered !== false,
    deliveryMode: delivery.mode || (delivery.delivered === false ? 'unavailable' : 'provider'),
  };
}

/**
 * Verifies an OTP for identifier+purpose. A successful check marks the row verified (single use:
 * the same code cannot be verified twice). Wrong guesses are counted; after OTP_MAX_ATTEMPTS the code is burned.
 */
async function verify({ identifier, purpose, otp }) {
  const now = new Date();
  const row = await OTPVerification.findOne({
    where: { identifier, purpose, consumedAt: null, verifiedAt: null },
    order: [['id', 'DESC']],
  });
  if (!row) {
    throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
  }
  if (new Date(row.expiresAt) < now) {
    await row.update({ consumedAt: now });
    throw badRequest('This code has expired. Please request a new one.', { code: 'OTP_EXPIRED' });
  }
  if (row.attempts >= env.otp.maxAttempts) {
    await row.update({ consumedAt: now });
    throw tooMany('Too many incorrect attempts. Please request a new code.', { code: 'OTP_ATTEMPTS_EXCEEDED' });
  }

  // Count the attempt first (atomically) so parallel guesses cannot dodge the limit.
  await row.increment('attempts');
  const attempts = row.attempts + 1;

  if (!safeEqualHex(row.otpHash, hashOtp(otp, identifier, purpose))) {
    if (attempts >= env.otp.maxAttempts) await row.update({ consumedAt: now });
    throw badRequest('Incorrect code', {
      code: 'OTP_INVALID',
      errors: [{ attemptsRemaining: Math.max(0, env.otp.maxAttempts - attempts) }],
    });
  }

  await row.update({ verifiedAt: now });
  return row;
}

/** Marks a previously verified OTP as used. Throws if identifier was not verified recently. */
async function consumeVerified({ identifier, purpose, transaction }) {
  const cutoff = new Date(Date.now() - minutes(env.otp.verifiedWindowMinutes));
  const row = await OTPVerification.findOne({
    where: { identifier, purpose, consumedAt: null, verifiedAt: { [Op.gte]: cutoff } },
    order: [['id', 'DESC']],
    transaction,
    ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  if (!row) {
    throw badRequest(`Please verify ${identifier} before continuing`, { code: 'OTP_NOT_VERIFIED' });
  }
  const [claimed] = await OTPVerification.update(
    { consumedAt: new Date() },
    { where: { id: row.id, consumedAt: null }, transaction }
  );
  if (!claimed) throw badRequest('This verification code has already been used. Request a new one.', { code: 'OTP_INVALID' });
  return row;
}

/** Non-consuming check used before starting a transaction. */
async function isVerified({ identifier, purpose }) {
  const cutoff = new Date(Date.now() - minutes(env.otp.verifiedWindowMinutes));
  const row = await OTPVerification.findOne({
    where: { identifier, purpose, consumedAt: null, verifiedAt: { [Op.gte]: cutoff } },
  });
  return Boolean(row);
}

module.exports = { issue, verify, consumeVerified, isVerified };
