'use strict';

const crypto = require('crypto');

// RFC 6238 TOTP (HMAC-SHA1, 30 s step, 6 digits) - compatible with Google Authenticator, Authy, 1Password, etc.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP = 30;

function base32Encode(buf) {
  let bits = 0; let value = 0; let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str) {
  let bits = 0; let value = 0; const out = [];
  for (const ch of String(str).replace(/=+$/, '').toUpperCase()) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error('Invalid base32');
    value = (value << 5) | idx; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

const generateSecret = () => base32Encode(crypto.randomBytes(20));

function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const bin = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(bin % 1000000).padStart(6, '0');
}

const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP);
const generate = (secret, now = Date.now()) => codeAt(secret, currentStep(now));

/**
 * Returns the matched time step (number) or null. Accepts +-1 step of clock drift.
 * Callers store the step and reject anything <= the last used step, so a code cannot be replayed.
 */
function verify(secret, code, { now = Date.now(), window = 1, lastStep = null } = {}) {
  if (!/^\d{6}$/.test(String(code))) return null;
  const step = currentStep(now);
  for (let w = -window; w <= window; w += 1) {
    const candidate = step + w;
    if (lastStep !== null && candidate <= Number(lastStep)) continue; // eslint-disable-line no-continue
    const expected = Buffer.from(codeAt(secret, candidate));
    if (crypto.timingSafeEqual(expected, Buffer.from(String(code)))) return candidate;
  }
  return null;
}

const otpauthUrl = ({ secret, account, issuer = 'ClinicSuite' }) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP}`;

module.exports = { generateSecret, generate, verify, otpauthUrl, base32Encode, base32Decode };
