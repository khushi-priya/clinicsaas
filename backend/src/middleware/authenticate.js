'use strict';

const { User } = require('../models');
const sessions = require('../services/sessionService');
const { unauthorized } = require('../utils/errors');
const { asyncHandler } = require('../utils/responseHandler');

/**
 * Authenticates the request from the server-side session (HTTP-only cookie).
 * The user row is re-read on every request, so suspension / password changes take effect immediately.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const sess = req.session;
  if (!sess || !sess.userId) throw unauthorized('Authentication required', { code: 'UNAUTHENTICATED' });

  const user = await User.findByPk(sess.userId);
  if (!user || user.sessionVersion !== sess.sessionVersion) {
    await sessions.endSession(req, res);
    throw unauthorized('Your session has expired. Please log in again.', { code: 'SESSION_EXPIRED' });
  }
  req.user = user;
  next();
});

module.exports = authenticate;
