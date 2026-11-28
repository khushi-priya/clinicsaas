'use strict';

const { z, identifier, password, otp, id } = require('./common');

const login = z
  .object({
    identifier,
    password,
    // Which login page was used. This is only a hint for which entry the user is asking for;
    // the backend independently verifies the user is actually allowed into that portal.
    portal: z.enum(['staff', 'admin', 'patient']).optional().default('staff'),
  })
  .strict();

const selectClinic = z.object({ clinicId: id }).strict();

const changePassword = z
  .object({ currentPassword: password, newPassword: password, confirmPassword: password })
  .strict();

const forgotPassword = z.object({ identifier }).strict();
const verifyResetOtp = z.object({ identifier, otp }).strict();
const resetPassword = z
  .object({ resetToken: z.string().min(10).max(200), newPassword: password, confirmPassword: password })
  .strict();

const sendOtp = z
  .object({
    identifier,
    purpose: z.enum(['registration', 'login', 'email_verification', 'mobile_verification']),
  })
  .strict();

const verifyOtp = z
  .object({ identifier, purpose: z.enum(['registration', 'login']), otp })
  .strict();

const verifyContact = z.object({ otp }).strict();

const mfaVerify = z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') }).strict();
const mfaEnable = mfaVerify;
const mfaDisable = z.object({ password, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') }).strict();

module.exports = { mfaVerify, mfaEnable, mfaDisable, login, selectClinic, changePassword, forgotPassword, verifyResetOtp, resetPassword, sendOtp, verifyOtp, verifyContact };
