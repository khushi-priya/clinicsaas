'use strict';

const authService = require('../services/authService');
const otpService = require('../services/otpService');
const mfaService = require('../services/mfaService');
const sessions = require('../services/sessionService');
const authenticate = require('../middleware/authenticate');
const requireAccountActive = require('../middleware/requireAccountActive');
const { success, asyncHandler } = require('../utils/responseHandler');
const { badRequest } = require('../utils/errors');
const { parseIdentifier } = require('../utils/identifiers');
const { OTP_PURPOSE } = require('../utils/constants');
const { env } = require('../config/environment');

const run = (middleware, req, res) =>
  new Promise((resolve, reject) => middleware(req, res, (err) => (err ? reject(err) : resolve())));

const refreshCsrf = (req, res) => {
  return success(res, { message: 'CSRF token issued', data: { csrfToken: sessions.ensureCsrfToken(req) } });
};

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req, req.body);
  if (result.mfaRequired) {
    return success(res, { message: 'Verification code required', data: { mfaRequired: true, csrfToken: result.csrfToken } });
  }
  return success(res, { message: 'Login successful', data: { ...result.state, csrfToken: result.csrfToken } });
});

const mfaVerify = asyncHandler(async (req, res) => {
  const { state, csrfToken } = await authService.verifyMfaLogin(req, req.body);
  return success(res, { message: 'Login successful', data: { ...state, csrfToken } });
});

const mfaSetup = asyncHandler(async (req, res) => success(res, { data: await mfaService.setup(req, req.user) }));

const mfaEnable = asyncHandler(async (req, res) => {
  await mfaService.enable(req, req.user, req.body.code);
  return success(res, { message: 'Two-factor authentication enabled' });
});

const mfaDisable = asyncHandler(async (req, res) => {
  await mfaService.disable(req, req.user, req.body);
  return success(res, { message: 'Two-factor authentication disabled' });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req, res);
  return success(res, { message: 'Logged out' });
});

const me = asyncHandler(async (req, res) => {
  const state = await authService.buildAuthState(req.user, req.session);
  return success(res, { data: { ...authService.publicState(state), csrfToken: sessions.ensureCsrfToken(req) } });
});

const listClinics = asyncHandler(async (req, res) => {
  const state = await authService.buildAuthState(req.user, req.session);
  return success(res, { data: { memberships: state.memberships, activeClinicId: state.activeClinic ? state.activeClinic.id : null } });
});

const selectClinic = asyncHandler(async (req, res) => {
  const { state, csrfToken } = await authService.selectClinic(req, req.user, req.body.clinicId);
  return success(res, { message: 'Clinic selected', data: { ...state, csrfToken } });
});

const permissions = asyncHandler(async (req, res) => {
  const state = await authService.buildAuthState(req.user, req.session);
  return success(res, {
    data: { permissions: state.permissions, activeClinic: state.activeClinic, activeMembership: state.activeMembership, branchAccess: state.branchAccess },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { csrfToken } = await authService.changePassword(req, req.user, req.body);
  return success(res, { message: 'Password changed. Other devices have been signed out.', data: { csrfToken } });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const message = await authService.requestPasswordReset(req, req.body);
  return success(res, { message });
});

const verifyResetOtp = asyncHandler(async (req, res) => {
  const { resetToken, expiresAt } = await authService.verifyResetOtp(req, req.body);
  return success(res, { message: 'Code verified', data: { resetToken, expiresAt } });
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req, req.body);
  return success(res, { message: 'Password reset successful. Please log in with your new password.' });
});

/**
 * POST /auth/send-otp
 *  - registration / login: public. "login" always answers generically (no account enumeration).
 *  - email_verification / mobile_verification: requires a signed-in user; the target is always the user's own contact.
 */
const sendOtp = asyncHandler(async (req, res) => {
  const { identifier, purpose } = req.body;

  if (purpose === OTP_PURPOSE.EMAIL_VERIFICATION || purpose === OTP_PURPOSE.MOBILE_VERIFICATION) {
    await run(authenticate, req, res);
    await run(requireAccountActive, req, res);
    const channel = purpose === OTP_PURPOSE.EMAIL_VERIFICATION ? 'email' : 'mobile';
    const info = await authService.sendVerificationOtp(req.user, channel);
    return success(res, { message: 'Verification code sent', data: { expiresInSeconds: info.expiresInSeconds, resendAfterSeconds: info.resendAfterSeconds } });
  }

  if (purpose === OTP_PURPOSE.LOGIN) {
    await authService.sendLoginOtp({ identifier });
    return success(res, {
      message: 'If an eligible account exists, a verification code has been sent.',
      data: { expiresInSeconds: env.otp.expiryMinutes * 60, resendAfterSeconds: env.otp.resendCooldownSeconds },
    });
  }

  const parsed = parseIdentifier(identifier);
  if (!parsed) throw badRequest('Enter a valid email address or mobile number');
  const info = await otpService.issue({ identifier: parsed.value, purpose: OTP_PURPOSE.REGISTRATION });
  return success(res, { message: info.delivered === false ? 'Verification code could not be delivered' : 'Verification code sent', data: { expiresInSeconds: info.expiresInSeconds, resendAfterSeconds: info.resendAfterSeconds, delivered: info.delivered !== false, deliveryMode: info.deliveryMode, deliveryMessage: info.delivered === false ? (info.deliveryMode === 'console' ? 'SMS is not configured for phone delivery. In development, use the code printed in the backend terminal. Configure SMS_PROVIDER=webhook, SMS_API_URL and SMS_API_KEY in backend/.env to text real phones.' : 'The SMS gateway did not deliver the code. Check its configuration and try again.') : null } });
});

/** POST /auth/verify-otp - registration (marks identifier verified) or login (patient OTP login). */
const verifyOtp = asyncHandler(async (req, res) => {
  const { identifier, purpose, otp } = req.body;
  if (purpose === OTP_PURPOSE.LOGIN) {
    const { state, csrfToken } = await authService.loginWithOtp(req, { identifier, otp });
    return success(res, { message: 'Login successful', data: { ...state, csrfToken } });
  }
  const parsed = parseIdentifier(identifier);
  if (!parsed) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
  await otpService.verify({ identifier: parsed.value, purpose: OTP_PURPOSE.REGISTRATION, otp });
  return success(res, { message: 'Verified', data: { verified: true, identifier: parsed.value } });
});

const verifyEmail = asyncHandler(async (req, res) => {
  await authService.verifyContact(req, req.user, 'email', req.body.otp);
  return success(res, { message: 'Email address verified' });
});

const verifyMobile = asyncHandler(async (req, res) => {
  await authService.verifyContact(req, req.user, 'mobile', req.body.otp);
  return success(res, { message: 'Mobile number verified' });
});

module.exports = {
  refreshCsrf, login, mfaVerify, mfaSetup, mfaEnable, mfaDisable, logout, me, listClinics, selectClinic, permissions, changePassword,
  forgotPassword, verifyResetOtp, resetPassword, sendOtp, verifyOtp, verifyEmail, verifyMobile,
};
