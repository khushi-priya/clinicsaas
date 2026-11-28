'use strict';

const sessions = require('../services/sessionService');
const { AppError } = require('../utils/errors');
const { asyncHandler } = require('../utils/responseHandler');
const { USER_STATUS } = require('../utils/constants');

/** Must run after `authenticate`. Blocks suspended / inactive accounts on every request. */
const requireAccountActive = asyncHandler(async (req, res, next) => {
  const { user } = req;
  if (user.status === USER_STATUS.ACTIVE) return next();
  await sessions.endSession(req, res);
  if (user.status === USER_STATUS.SUSPENDED) {
    throw new AppError(403, 'Your account has been suspended. Please contact support.', { code: 'ACCOUNT_SUSPENDED' });
  }
  throw new AppError(403, 'Your account is not active.', { code: 'ACCOUNT_INACTIVE' });
});

module.exports = requireAccountActive;
