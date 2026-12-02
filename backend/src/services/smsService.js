'use strict';

const { env } = require('../config/environment');
const { outbox } = require('./emailService');
const { AppError } = require('../utils/errors');

/**
 * Provider abstraction for SMS. Providers are small functions registered below.
 *  - "webhook": POSTs { to, message, senderId } as JSON to SMS_API_URL with "Authorization: Bearer SMS_API_KEY".
 *               Point it at your gateway / a thin adapter for Twilio, MSG91, etc.
 *  - not configured, dev: printed to the console and kept in the in-memory outbox.
 *  - not configured, prod: not delivered (logged without content).
 */
const providers = {
  async webhook({ to, message }) {
    if (!env.sms.apiUrl || !env.sms.apiKey) throw new Error('SMS_API_URL / SMS_API_KEY not set');
    const res = await fetch(env.sms.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.sms.apiKey}` },
      body: JSON.stringify({ to, message, senderId: env.sms.senderId || undefined }),
    });
    if (!res.ok) throw new Error(`SMS gateway responded with ${res.status}`);
  },
};

async function sendSms({ to, message }) {
  const provider = providers[env.sms.provider];
  if (provider) {
    if (env.sms.provider === 'webhook' && (!env.sms.apiUrl || !env.sms.apiKey)) {
      throw new AppError(503, 'SMS delivery is not configured. Set SMS_API_URL and SMS_API_KEY on the backend.', { code: 'SMS_NOT_CONFIGURED' });
    }
    try {
      await provider({ to, message });
    } catch (_err) {
      // Never return provider response bodies or credentials to the client or logs.
      throw new AppError(502, 'The SMS provider could not deliver the verification code. Please try again.', { code: 'SMS_DELIVERY_FAILED' });
    }
    return { delivered: true, mode: env.sms.provider };
  }
  if (env.nodeEnv === 'development') {
    // eslint-disable-next-line no-console
    console.log(`\n[DEV SMS - provider not configured]\n  to: ${to}\n  ${message}\n`);
    return { delivered: true, mode: 'console' };
  }
  if (env.isProd) throw new AppError(503, 'SMS delivery is not configured. Set SMS_PROVIDER=webhook, SMS_API_URL and SMS_API_KEY on the backend.', { code: 'SMS_NOT_CONFIGURED' });
  if (env.isTest) {
    outbox.push({ channel: 'sms', to, text: message, at: new Date() });
    if (outbox.length > 200) outbox.shift();
    return { delivered: false, mode: 'test-outbox' };
  }
  throw new AppError(503, 'SMS delivery is not configured.', { code: 'SMS_NOT_CONFIGURED' });
}

module.exports = { sendSms };
