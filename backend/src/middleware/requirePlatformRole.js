'use strict';

const { UserPlatformRole, Role } = require('../models');
const { forbidden } = require('../utils/errors');
const { asyncHandler } = require('../utils/responseHandler');
const { PORTAL } = require('../utils/constants');

/**
 * Allows only users holding one of the given platform roles (e.g. super_admin) AND whose session was
 * opened through the admin portal. A clinic owner can never pass this check.
 */
const requirePlatformRole = (...slugs) =>
  asyncHandler(async (req, res, next) => {
    if (req.session.portal !== PORTAL.ADMIN) throw forbidden('Administration portal access required', { code: 'PLATFORM_ROLE_REQUIRED' });
    const rows = await UserPlatformRole.findAll({ where: { userId: req.user.id }, include: [{ model: Role, as: 'role' }] });
    const held = rows.filter((r) => r.role && r.role.isActive).map((r) => r.role.slug);
    if (!slugs.some((s) => held.includes(s))) throw forbidden('Platform role required', { code: 'PLATFORM_ROLE_REQUIRED' });
    req.platformRoles = held;
    next();
  });

module.exports = requirePlatformRole;
