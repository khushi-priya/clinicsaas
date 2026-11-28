'use strict';

const crypto = require('crypto');
const { env } = require('../config/environment');

const INVITATION_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

/** Cryptographically secure URL-safe random token (plain value is only ever emailed / returned once). */
function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/** SHA-256 of a high-entropy token. Only the hash is stored. */
function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function isInvitationToken(token) {
  return typeof token === 'string' && INVITATION_TOKEN_PATTERN.test(token);
}

/** Uniformly distributed six digit OTP using crypto.randomInt. */
function generateOtp(length = 6) {
  let out = '';
  for (let i = 0; i < length; i += 1) out += crypto.randomInt(0, 10).toString();
  return out;
}

/**
 * OTPs have little entropy, so they are hashed with HMAC-SHA256 using a server secret and bound
 * to the identifier and purpose. An OTP issued for one purpose can never verify another.
 */
function hashOtp(otp, identifier, purpose) {
  return crypto
    .createHmac('sha256', env.session.secret)
    .update(`${purpose}:${identifier}:${otp}`)
    .digest('hex');
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(String(a), 'hex');
  const bufB = Buffer.from(String(b), 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = { generateToken, hashToken, isInvitationToken, generateOtp, hashOtp, safeEqualHex };
