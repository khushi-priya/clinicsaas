'use strict';
// Runs before app modules are loaded. Base credentials may come from .env; test DB config is pinned.
const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env.test'), override: true });
process.env.NODE_ENV = 'test';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = '3307';
process.env.DB_NAME = 'clinic_saas_test';
process.env.SESSION_SECRET = 'test-secret-test-secret-test-secret-test-secret';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.BCRYPT_ROUNDS = '4';
process.env.RATE_LIMIT_DISABLED = 'true';
process.env.CLINIC_AUTO_APPROVE = 'false';
process.env.REQUIRE_MOBILE_VERIFICATION = 'false';
process.env.PATIENT_VERIFICATION = 'mobile';
process.env.SUPER_ADMIN_EMAIL = 'root-admin@example.com';
process.env.SUPER_ADMIN_MOBILE = '+919800000099';
process.env.SUPER_ADMIN_PASSWORD = 'Sup3r#Admin!Pass';
// Integration tests must never contact real email/SMS providers from development .env.
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASSWORD = '';
process.env.SMTP_FROM = '';
process.env.SMS_PROVIDER = '';
process.env.SMS_API_URL = '';
process.env.SMS_API_KEY = '';
process.env.SMS_SENDER_ID = '';
