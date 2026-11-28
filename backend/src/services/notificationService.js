'use strict';

const { env } = require('../config/environment');
const { sendEmail } = require('./emailService');
const { sendSms } = require('./smsService');
const { isEmail } = require('../utils/identifiers');

const PURPOSE_TEXT = {
  registration: 'complete your registration',
  login: 'log in',
  password_reset: 'reset your password',
  email_verification: 'verify your email address',
  mobile_verification: 'verify your mobile number',
};

/** Delivers an OTP over email or SMS depending on the identifier. Failures never bubble to the caller. */
async function sendOtp({ identifier, purpose, otp }) {
  const action = PURPOSE_TEXT[purpose] || 'continue';
  const minutes = env.otp.expiryMinutes;
  const message = `Your verification code to ${action} is ${otp}. It expires in ${minutes} minutes. Do not share it with anyone.`;
  try {
    if (isEmail(identifier)) {
      return await sendEmail({ to: identifier, subject: 'Your verification code', text: message });
    }
    return await sendSms({ to: identifier, message });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[notification] OTP delivery failed:', err.message);
    return { delivered: false, mode: 'unavailable' };
  }
}

async function sendInvitation({ email, mobile, clinicName, roleName, inviterName, link, expiresAt }) {
  const text =
    `${inviterName} invited you to join ${clinicName} as ${roleName}.\n` +
    `Set up your account: ${link}\nThis link expires on ${expiresAt.toUTCString()}.`;
  try {
    if (email) await sendEmail({ to: email, subject: `You're invited to join ${clinicName}`, text });
    else if (mobile) await sendSms({ to: mobile, message: text });
    else return { delivered: false };
    return { delivered: true };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[notification] invitation delivery failed:', err.message);
    return { delivered: false };
  }
}

async function sendClinicReview({ email, clinicName, outcome, reason = null }) {
  if (!email) return { delivered: false };
  const approved = outcome === 'approved';
  const text = approved
    ? `${clinicName} has been approved. You can now log in to your clinic workspace.`
    : `${clinicName} registration was rejected.${reason ? ` Reason: ${reason}` : ''}`;
  try {
    await sendEmail({
      to: email,
      subject: approved ? `${clinicName} registration approved` : `${clinicName} registration update`,
      text,
    });
    return { delivered: true };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[notification] clinic review delivery failed:', err.message);
    return { delivered: false };
  }
}

module.exports = { sendOtp, sendInvitation, sendClinicReview };
