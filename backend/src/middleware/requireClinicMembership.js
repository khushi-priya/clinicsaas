'use strict';

const { ClinicMembership, Clinic, Role } = require('../models');
const permissionService = require('../services/permissionService');
const { forbidden } = require('../utils/errors');
const { asyncHandler } = require('../utils/responseHandler');
const { PORTAL } = require('../utils/constants');

/**
 * Resolves the tenant for the request from the SERVER-SIDE session and re-validates it against the database
 * on every call. Nothing about clinic, role or permissions is read from the request body, query or URL, so a
 * user cannot switch tenants by editing a request. Suspending a membership / role takes effect immediately.
 *
 * Sets req.clinicContext = { clinicId, clinic, membership, role, permissions:Set<string> }
 */
const requireClinicMembership = asyncHandler(async (req, res, next) => {
  const { activeMembershipId, activeClinicId, portal } = req.session;
  if (portal !== PORTAL.STAFF || !activeMembershipId || !activeClinicId) {
    throw forbidden('Please select a clinic to continue', { code: 'CLINIC_NOT_SELECTED' });
  }
  const membership = await ClinicMembership.findOne({
    where: { id: activeMembershipId, userId: req.user.id, clinicId: activeClinicId },
    include: [{ model: Clinic, as: 'clinic' }, { model: Role, as: 'role' }],
  });
  if (!membership || membership.status !== 'active' || !membership.role || !membership.role.isActive) {
    throw forbidden('Your access to this clinic is no longer active', { code: 'MEMBERSHIP_INACTIVE' });
  }
  const permissions = new Set(await permissionService.permissionsOfRole(membership.roleId));
  req.clinicContext = {
    clinicId: membership.clinicId,
    clinic: membership.clinic,
    membership,
    role: membership.role,
    permissions,
  };
  next();
});

module.exports = requireClinicMembership;
