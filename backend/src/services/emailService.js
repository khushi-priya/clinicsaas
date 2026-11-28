'use strict';

const nodemailer = require('nodemailer');
const { env } = require('../config/environment');

// Development / test outbox. Never exposed through any API.
const outbox = [];
let transporter;

function getTransporter() {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.password } : undefined,
    });
  }
  return transporter;
}

/**
 * Provider abstraction for email.
 *  - SMTP configured      -> real delivery through nodemailer
 *  - not configured, dev  -> message printed to the server console + kept in memory outbox
 *  - not configured, prod -> NOT delivered (error logged without message content)
 */
async function sendEmail({ to, subject, text, html }) {
  const smtp = getTransporter();
  if (smtp) {
    await smtp.sendMail({ from: env.smtp.from || env.smtp.user, to, subject, text, html });
    return { delivered: true, mode: 'smtp' };
  }
  if (env.isProd) {
    // eslint-disable-next-line no-console
    console.error('[email] SMTP is not configured - message was not delivered');
    return { delivered: false, mode: 'none' };
  }
  outbox.push({ channel: 'email', to, subject, text, at: new Date() });
  if (outbox.length > 200) outbox.shift();
  if (!env.isTest) {
    // eslint-disable-next-line no-console
    console.log(`\n[DEV EMAIL - SMTP not configured]\n  to: ${to}\n  subject: ${subject}\n  ${text.replace(/\n/g, '\n  ')}\n`);
  }
  return { delivered: true, mode: 'console' };
}

module.exports = { sendEmail, outbox };
