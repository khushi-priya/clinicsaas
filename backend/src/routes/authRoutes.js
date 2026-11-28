'use strict';

const router = require('express').Router();
const c = require('../controllers/authController');
const v = require('../validators/authValidator');
const validateRequest = require('../middleware/validateRequest');
const authenticate = require('../middleware/authenticate');
const requireAccountActive = require('../middleware/requireAccountActive');
const limiter = require('../middleware/rateLimiter');

const authed = [authenticate, requireAccountActive];

// session bootstrap
router.post('/refresh-csrf', c.refreshCsrf);

// public
router.post('/login', limiter.loginLimiter, validateRequest(v.login), c.login);
router.post('/mfa/verify', limiter.loginLimiter, validateRequest(v.mfaVerify), c.mfaVerify);
router.post('/forgot-password', limiter.passwordResetLimiter, validateRequest(v.forgotPassword), c.forgotPassword);
router.post('/verify-reset-otp', limiter.otpLimiter, validateRequest(v.verifyResetOtp), c.verifyResetOtp);
router.post('/reset-password', limiter.passwordResetLimiter, validateRequest(v.resetPassword), c.resetPassword);
router.post('/send-otp', limiter.otpLimiter, validateRequest(v.sendOtp), c.sendOtp);
router.post('/verify-otp', limiter.otpLimiter, validateRequest(v.verifyOtp), c.verifyOtp);

// authenticated
router.post('/logout', authenticate, c.logout);
router.get('/me', ...authed, c.me);
router.get('/clinics', ...authed, c.listClinics);
router.post('/select-clinic', ...authed, validateRequest(v.selectClinic), c.selectClinic);
router.get('/permissions', ...authed, c.permissions);
router.post('/change-password', ...authed, validateRequest(v.changePassword), c.changePassword);
router.post('/mfa/setup', ...authed, c.mfaSetup);
router.post('/mfa/enable', ...authed, limiter.otpLimiter, validateRequest(v.mfaEnable), c.mfaEnable);
router.post('/mfa/disable', ...authed, limiter.otpLimiter, validateRequest(v.mfaDisable), c.mfaDisable);
router.post('/verify-email', ...authed, limiter.otpLimiter, validateRequest(v.verifyContact), c.verifyEmail);
router.post('/verify-mobile', ...authed, limiter.otpLimiter, validateRequest(v.verifyContact), c.verifyMobile);

module.exports = router;
