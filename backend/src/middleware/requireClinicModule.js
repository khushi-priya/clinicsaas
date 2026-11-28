'use strict';
const { asyncHandler } = require('../utils/responseHandler');
const { forbidden } = require('../utils/errors');
const platform = require('../services/superAdminPlatformService');

module.exports = (code) => asyncHandler(async (req, res, next) => {
  const entitlements = await platform.clinicEntitlements(req.clinicContext.clinicId);
  if (entitlements.legacy) return next();
  if (entitlements.modules[code] !== true) throw forbidden(`The ${code.replaceAll('_', ' ')} module is not enabled for this clinic plan.`, { code: 'MODULE_NOT_ENTITLED' });
  next();
});
