'use strict';

const rateLimit = require('express-rate-limit');
const { env } = require('../config/environment');

function make({ windowMs, max, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: () => env.rateLimit.disabled,
    handler: (req, res) =>
      res.status(429).json({ success: false, message, errors: [], code: 'RATE_LIMITED' }),
  });
}

const minutes = (n) => n * 60 * 1000;

module.exports = {
  apiLimiter: make({ windowMs: minutes(15), max: 600, message: 'Too many requests. Please slow down.' }),
  loginLimiter: make({
    windowMs: minutes(15),
    max: 20,
    skipSuccessfulRequests: true,
    message: 'Too many login attempts. Please try again in a few minutes.',
  }),
  otpLimiter: make({ windowMs: minutes(15), max: 15, message: 'Too many verification requests. Please try again later.' }),
  passwordResetLimiter: make({ windowMs: minutes(60), max: 10, message: 'Too many password reset requests. Please try again later.' }),
  registrationLimiter: make({ windowMs: minutes(60), max: 20, message: 'Too many registration attempts. Please try again later.' }),
  invitationLimiter: make({ windowMs: minutes(15), max: 30, message: 'Too many requests. Please try again later.' }),
};
