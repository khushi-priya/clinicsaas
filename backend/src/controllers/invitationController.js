'use strict';

const invitationService = require('../services/invitationService');
const { success, asyncHandler } = require('../utils/responseHandler');

const verify = asyncHandler(async (req, res) => {
  const data = await invitationService.verifyToken(req.params.token);
  return success(res, { data });
});

const accept = asyncHandler(async (req, res) => {
  await invitationService.accept(req, req.body);
  return success(res, { message: 'Invitation accepted. You can now log in.' });
});

module.exports = { verify, accept };
