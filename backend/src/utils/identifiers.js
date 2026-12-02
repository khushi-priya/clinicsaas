'use strict';

const { env } = require('../config/environment');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^\+[1-9]\d{6,14}$/;

function normalizeEmail(value) {
  if (value === undefined || value === null) return null;
  const v = String(value).trim().toLowerCase();
  return v === '' ? null : v;
}

/**
 * Normalises a mobile number to E.164-like form ("+<digits>").
 * - strips spaces, dashes, brackets
 * - "00" prefix becomes "+"
 * - a bare 10 digit number gets the configured default country code
 */
function normalizeMobile(value) {
  if (value === undefined || value === null) return null;
  let v = String(value).trim().replace(/[\s\-().]/g, '');
  if (v === '') return null;
  if (v.startsWith('00')) v = `+${v.slice(2)}`;
  if (!v.startsWith('+')) {
    if (/^\d{10}$/.test(v)) v = `${env.defaultCountryCode}${v}`;
    else if (/^91\d{10}$/.test(v)) v = `+${v}`;
    else if (/^\d+$/.test(v)) v = `+${v}`;
  }
  return v;
}

const isEmail = (v) => typeof v === 'string' && EMAIL_RE.test(v);
const isMobile = (v) => {
  if (typeof v !== 'string' || !MOBILE_RE.test(v)) return false;
  // Indian numbers must contain exactly ten national digits and begin with 6–9.
  if (v.startsWith('+91')) return /^\+91[6-9]\d{9}$/.test(v);
  return true;
};

function isValidMobileInput(value) {
  return isMobile(normalizeMobile(value));
}

/** Classifies a login / OTP identifier. Returns { type, value } or null. */
function parseIdentifier(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  if (text.includes('@')) {
    const email = normalizeEmail(text);
    return isEmail(email) ? { type: 'email', value: email } : null;
  }
  const mobile = normalizeMobile(text);
  return isMobile(mobile) ? { type: 'mobile', value: mobile } : null;
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function maskEmail(email) {
  if (!email) return null;
  const [name, domain] = email.split('@');
  return `${name.slice(0, 1)}${'*'.repeat(Math.max(name.length - 1, 2))}@${domain}`;
}

function maskMobile(mobile) {
  if (!mobile) return null;
  return `${mobile.slice(0, 3)}${'*'.repeat(Math.max(mobile.length - 5, 3))}${mobile.slice(-2)}`;
}

module.exports = {
  normalizeEmail,
  normalizeMobile,
  parseIdentifier,
  isEmail,
  isMobile,
  isValidMobileInput,
  slugify,
  maskEmail,
  maskMobile,
};
