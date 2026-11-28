'use strict';

const dashboard = require('../services/clinicDashboardService');
const { success, asyncHandler } = require('../utils/responseHandler');

const overview = asyncHandler(async (req, res) => {
  const data = await dashboard.getOverview(req.clinicContext, req.branchScope, req.branch || null);
  return success(res, { data });
});

module.exports = { overview };
