'use strict';

const { z } = require('zod');
const { parseIdentifier, normalizeEmail, normalizeMobile, isEmail, isMobile } = require('../utils/identifiers');

const trimmed = (max, label = 'Value') => z.string({ required_error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const identifier = z
  .string({ required_error: 'Email or mobile number is required' })
  .trim()
  .min(1, 'Email or mobile number is required')
  .max(190)
  .refine((v) => v.includes('@') ? parseIdentifier(v)?.type === 'email' : /^\d{10}$/.test(v), 'Enter a valid email address or 10-digit mobile number');

const email = z
  .string()
  .trim()
  .max(190)
  .transform((v) => normalizeEmail(v))
  .refine((v) => isEmail(v), 'Enter a valid email address');

const mobile = z
  .string()
  .trim()
  .regex(/^\d{10}$/, 'Enter a 10-digit mobile number')
  .transform((v) => normalizeMobile(v))
  .refine((v) => isMobile(v), 'Enter a valid 10-digit mobile number');

const optionalEmail = z.preprocess((v) => (v === '' || v === null ? undefined : v), email.optional());
const optionalMobile = z.preprocess((v) => (v === '' || v === null ? undefined : v), mobile.optional());
const optionalTenDigitPhone = z.preprocess((v) => (v === '' ? undefined : v), z.string().trim().regex(/^\d{10}$/, 'Enter a 10-digit phone number').nullable().optional());

const password = z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(200);
const otp = z.string({ required_error: 'Code is required' }).trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
const id = z.coerce.number().int().positive();

module.exports = { z, trimmed, identifier, email, mobile, optionalEmail, optionalMobile, optionalTenDigitPhone, password, otp, id };
