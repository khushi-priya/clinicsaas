'use strict';

const { forbidden } = require('../utils/errors');

/**
 * requirePermission('employees.create')               -> must hold ALL listed permissions
 * requirePermission('roles.view', 'roles.update', { any: true }) -> holding ANY of them is enough
 * Must run after requireClinicMembership.
 */
function requirePermission(...args) {
  const options = typeof args[args.length - 1] === 'object' ? args.pop() : {};
  const required = args;
  return (req, res, next) => {
    const held = req.clinicContext && req.clinicContext.permissions;
    if (!held) return next(forbidden('Clinic context missing', { code: 'CLINIC_NOT_SELECTED' }));
    const ok = options.any ? required.some((p) => held.has(p)) : required.every((p) => held.has(p));
    if (!ok) return next(forbidden('You do not have permission to perform this action', { code: 'PERMISSION_DENIED' }));
    return next();
  };
}

module.exports = requirePermission;
