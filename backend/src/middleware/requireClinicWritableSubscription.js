'use strict';
const { asyncHandler } = require('../utils/responseHandler');
const platform = require('../services/superAdminPlatformService');

module.exports = asyncHandler(async (req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.clinicContext?.clinicId) await platform.ensureClinicWritable(req.clinicContext.clinicId);
  next();
});
