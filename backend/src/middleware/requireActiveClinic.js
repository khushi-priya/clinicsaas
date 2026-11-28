'use strict';

const { forbidden } = require('../utils/errors');
const { CLINIC_STATUS } = require('../utils/constants');

/** Must run after requireClinicMembership. Blocks pending / suspended / rejected clinics. */
function requireActiveClinic(req, res, next) {
  const clinic = req.clinicContext && req.clinicContext.clinic;
  if (!clinic || clinic.status !== CLINIC_STATUS.ACTIVE) {
    return next(forbidden('This clinic is not active', { code: 'CLINIC_NOT_ACTIVE' }));
  }
  return next();
}

module.exports = requireActiveClinic;
