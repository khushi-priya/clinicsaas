'use strict';

const { Branch } = require('../models');
const permissionService = require('../services/permissionService');
const { forbidden, notFound } = require('../utils/errors');
const { asyncHandler } = require('../utils/responseHandler');

/**
 * Branch-level authorisation. Must run after requireClinicMembership.
 *
 * - Always computes req.branchScope = { allBranches, branchIds } for the current user so handlers can
 *   filter data to the branches the user may see.
 * - When a branch id is present (route param `branchId`, or query/body `branchId`), it must belong to the
 *   user's active clinic (otherwise 404, identical to "does not exist") and the user must have access to it
 *   (branches.access_all permission, or an explicit user_branches assignment) - otherwise 403.
 */
const requireBranchAccess = ({ param = 'branchId', activeOnly = true } = {}) =>
  asyncHandler(async (req, res, next) => {
    const { clinicId, permissions, membership } = req.clinicContext;
    const scope = await permissionService.branchAccessFor({ userId: membership.userId, clinicId, permissions });
    req.branchScope = scope;

    const raw = (req.params && req.params[param]) ?? (req.query && req.query.branchId) ?? (req.body && req.body.branchId);
    if (raw === undefined || raw === null || raw === '') return next();

    const branchId = Number(raw);
    if (!Number.isInteger(branchId) || branchId <= 0) throw notFound('Branch not found');
    const branch = await Branch.findOne({ where: { id: branchId, clinicId } });
    if (!branch) throw notFound('Branch not found');
    if (!scope.allBranches && !scope.branchIds.includes(branch.id)) {
      throw forbidden('You do not have access to this branch', { code: 'BRANCH_FORBIDDEN' });
    }
    if (activeOnly && branch.status !== 'active') {
      throw forbidden('This branch is inactive', { code: 'BRANCH_INACTIVE' });
    }
    req.branch = branch;
    // A branch-qualified request must also be scoped to that branch when the
    // caller otherwise has access to several (or all) clinic branches.
    req.branchScope = { allBranches: false, branchIds: [branch.id] };
    return next();
  });

module.exports = requireBranchAccess;
