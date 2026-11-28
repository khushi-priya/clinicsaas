'use strict';

const { env } = require('../config/environment');
const { outbox } = require('./emailService');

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
    await provider({ to, message });
    return { delivered: true, mode: env.sms.provider };
  }
  if (env.isProd) {
    // eslint-disable-next-line no-console
    console.error('[sms] SMS_PROVIDER is not configured - message was not delivered');
    return { delivered: false, mode: 'none' };
  }
  outbox.push({ channel: 'sms', to, text: message, at: new Date() });
  if (outbox.length > 200) outbox.shift();
  if (!env.isTest) {
    // eslint-disable-next-line no-console
    console.log(`\n[DEV SMS - provider not configured]\n  to: ${to}\n  ${message}\n`);
  }
  // Console delivery is useful in development but does not reach the recipient's phone.
  return { delivered: false, mode: 'console' };
}

module.exports = { sendSms };
