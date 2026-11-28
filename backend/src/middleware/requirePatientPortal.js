'use strict';
const { UserPlatformRole, Role } = require('../models');
const { forbidden } = require('../utils/errors');
const { PORTAL, SYSTEM_ROLE } = require('../utils/constants');
const { asyncHandler } = require('../utils/responseHandler');

module.exports = asyncHandler(async (req, _res, next) => {
  if (req.session.portal !== PORTAL.PATIENT) throw forbidden('Patient portal access required', { code: 'PORTAL_NOT_ALLOWED' });
  const patientRole = await Role.findOne({ where: { slug: SYSTEM_ROLE.PATIENT, clinicId: null } });
  const hasRole = patientRole && await UserPlatformRole.findOne({ where: { userId: req.user.id, roleId: patientRole.id } });
  if (!hasRole) throw forbidden('Patient account required', { code: 'PATIENT_ACCOUNT_REQUIRED' });
  return next();
});
