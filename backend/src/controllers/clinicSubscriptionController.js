'use strict';
const platform = require('../services/superAdminPlatformService');
const { success, asyncHandler } = require('../utils/responseHandler');
const entitlements = asyncHandler(async (req, res) => success(res, { data: await platform.clinicEntitlements(req.clinicContext.clinicId) }));
module.exports = { entitlements };
