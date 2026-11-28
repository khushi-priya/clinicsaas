'use strict';

const path = require('path');
const dotenv = require('dotenv');
// Resolve the backend environment file from this module, not the process working directory.
// This works both from `backend/` and when the server is launched from the repository root.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
const requestedNodeEnv = process.env.NODE_ENV || 'development';
if (requestedNodeEnv === 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env.test'), override: true });
  // Test code and test migrations are pinned to this database, regardless of .env values.
  process.env.DB_NAME = 'clinic_saas_test';
  process.env.DB_PORT = '3307';
}

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};
const int = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const nodeEnv = requestedNodeEnv;
const isProd = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const REQUIRED = ['DB_HOST', 'DB_NAME', 'DB_USER', 'SESSION_SECRET', 'FRONTEND_URL'];

function validateEnvironment() {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`
    );
  }
  const secret = process.env.SESSION_SECRET;
  if (secret.length < 32) {
    const msg = 'SESSION_SECRET must be at least 32 characters. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"';
    if (isProd) throw new Error(msg);
    // eslint-disable-next-line no-console
    console.warn(`[env] WARNING: ${msg}`);
  }
  if (isProd && !process.env.SMTP_HOST) {
    // eslint-disable-next-line no-console
    console.warn('[env] WARNING: SMTP_HOST is not set. Emails (OTP, invitations, resets) cannot be delivered in production.');
  }
  if (process.env.PATIENT_VERIFICATION !== 'email' && (!process.env.SMS_PROVIDER || (process.env.SMS_PROVIDER === 'webhook' && (!process.env.SMS_API_URL || !process.env.SMS_API_KEY)))) {
    // eslint-disable-next-line no-console
    console.warn('[env] WARNING: Patient registration uses phone verification, but SMS delivery is not configured. Development codes are printed in this terminal; configure SMS_PROVIDER=webhook, SMS_API_URL and SMS_API_KEY to reach real phones.');
  }
}

const env = {
  nodeEnv,
  isProd,
  isTest,
  port: int(process.env.PORT, 5000),
  db: {
    host: process.env.DB_HOST,
    port: int(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
  },
  session: {
    secret: process.env.SESSION_SECRET,
    cookieName: process.env.SESSION_COOKIE_NAME || 'clinic.sid',
    maxAgeMs: int(process.env.SESSION_MAX_AGE_HOURS, 8) * 60 * 60 * 1000,
    sameSite: process.env.SESSION_SAME_SITE || 'lax',
    secureCookie: isProd ? bool(process.env.SESSION_COOKIE_SECURE, true) : false,
  },
  frontendUrl: process.env.FRONTEND_URL,
  corsOrigins: (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  trustProxy: bool(process.env.TRUST_PROXY, false),
  bcryptRounds: int(process.env.BCRYPT_ROUNDS, 12),
  otp: {
    expiryMinutes: int(process.env.OTP_EXPIRY_MINUTES, 5),
    resendCooldownSeconds: int(process.env.OTP_RESEND_COOLDOWN_SECONDS, 60),
    maxAttempts: int(process.env.OTP_MAX_ATTEMPTS, 5),
    // how long a verified OTP stays usable to finish registration
    verifiedWindowMinutes: int(process.env.OTP_VERIFIED_WINDOW_MINUTES, 30),
  },
  passwordResetExpiryMinutes: int(process.env.PASSWORD_RESET_EXPIRY_MINUTES, 15),
  invitationExpiryHours: int(process.env.INVITATION_EXPIRY_HOURS, 48),
  security: {
    maxFailedLogins: int(process.env.MAX_FAILED_LOGINS, 5),
    lockMinutes: int(process.env.ACCOUNT_LOCK_MINUTES, 15),
  },
  features: {
    requireMobileVerification: bool(process.env.REQUIRE_MOBILE_VERIFICATION, false),
    patientOtpLogin: bool(process.env.PATIENT_OTP_LOGIN_ENABLED, true),
    // 'mobile' | 'email'  – channel a patient must verify when registering
    patientVerification: process.env.PATIENT_VERIFICATION === 'email' ? 'email' : 'mobile',
    // When false, new clinics are "pending" until a super admin approves them.
    clinicAutoApprove: bool(process.env.CLINIC_AUTO_APPROVE, false),
  },
  defaultCountryCode: process.env.DEFAULT_COUNTRY_CODE || '+91',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: int(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || '',
  },
  sms: {
    provider: process.env.SMS_PROVIDER || '',
    apiUrl: process.env.SMS_API_URL || '',
    apiKey: process.env.SMS_API_KEY || '',
    senderId: process.env.SMS_SENDER_ID || '',
  },
  rateLimit: {
    disabled: bool(process.env.RATE_LIMIT_DISABLED, false),
  },
  superAdmin: {
    email: process.env.SUPER_ADMIN_EMAIL || '',
    password: process.env.SUPER_ADMIN_PASSWORD || '',
    name: process.env.SUPER_ADMIN_NAME || '',
    mobile: process.env.SUPER_ADMIN_MOBILE || '',
  },
};

module.exports = { env, validateEnvironment };
