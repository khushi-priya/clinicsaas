'use strict';

const { Op } = require('sequelize');
const {
  sequelize, User, Role, Branch, ClinicMembership, UserBranch, Invitation, UserPlatformRole,
} = require('../models');
const roleService = require('./roleService');
const invitationService = require('./invitationService');
const permissionService = require('./permissionService');
const audit = require('./auditService');
const { AppError, badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { AUDIT, INVITATION_STATUS, MEMBERSHIP_STATUS, USER_STATUS, SYSTEM_ROLE } = require('../utils/constants');
const platformSubscriptions = require('./superAdminPlatformService');

/* ---------------------------------------------------------------- helpers */

/** Branch ids must belong to the actor's clinic, and the actor may only hand out branches they can access. */
async function validateBranchIds(ctx, branchIds) {
  const unique = [...new Set(branchIds || [])];
  if (!unique.length) return [];
  const branches = await Branch.findAll({ where: { id: { [Op.in]: unique }, clinicId: ctx.clinicId, status: 'active' } });
  if (branches.length !== unique.length) {
    throw badRequest('One or more branches are invalid', { code: 'INVALID_BRANCH', errors: [{ field: 'branchIds', message: 'Invalid branch' }] });
  }
  const scope = await permissionService.branchAccessFor({ userId: ctx.membership.userId, clinicId: ctx.clinicId, permissions: ctx.permissions });
  if (!scope.allBranches && unique.some((id) => !scope.branchIds.includes(id))) {
    throw forbidden('You cannot assign branches you do not have access to', { code: 'BRANCH_FORBIDDEN' });
  }
  return unique;
}

async function replaceBranches({ userId, clinicId, branchIds, transaction }) {
  await UserBranch.destroy({ where: { userId, clinicId }, transaction });
  if (branchIds.length) {
    // the composite foreign keys also guarantee branch->clinic and user->clinic membership at DB level
    await UserBranch.bulkCreate(branchIds.map((branchId) => ({ userId, clinicId, branchId })), { transaction });
  }
}

async function getManagedMembership(ctx, membershipId, branchScope = null) {
  const membership = await ClinicMembership.findOne({
    where: { id: membershipId, clinicId: ctx.clinicId }, // tenant filter comes from the session, not the URL
    include: [{ model: User, as: 'user' }, { model: Role, as: 'role' }],
  });
  if (!membership) throw notFound('Employee not found');
  if (branchScope && !branchScope.allBranches) {
    const assigned = await UserBranch.count({ where: { userId: membership.userId, clinicId: ctx.clinicId, branchId: { [Op.in]: branchScope.branchIds } } });
    if (!assigned) throw notFound('Employee not found');
  }
  return membership;
}

async function assertMembershipWithinScope(ctx, membership, branchScope = null) {
  if (!branchScope || branchScope.allBranches) return;
  const assignments = await UserBranch.findAll({ where: { userId: membership.userId, clinicId: ctx.clinicId }, attributes: ['branchId'], raw: true });
  if (assignments.some((row) => !branchScope.branchIds.includes(row.branchId))) {
    throw forbidden('This employee also has assignments outside your branch access', { code: 'CROSS_BRANCH_EMPLOYEE' });
  }
}

/** An actor may only manage employees whose role they could themselves hand out. */
async function assertCanManage(ctx, membership) {
  if (membership.role.slug === SYSTEM_ROLE.CLINIC_OWNER && membership.role.isSystem && ctx.role.slug !== SYSTEM_ROLE.CLINIC_OWNER) {
    throw forbidden('Only the clinic owner can manage the owner account', { code: 'OWNER_PROTECTED' });
  }
  const perms = await permissionService.permissionsOfRole(membership.roleId);
  if (!permissionService.canDelegateAll(ctx.permissions, perms)) {
    throw forbidden('This employee has more authority than you', { code: 'EMPLOYEE_ABOVE_AUTHORITY' });
  }
}

async function serializeMembership(m) {
  const [branches, invitation] = await Promise.all([
    UserBranch.findAll({ where: { userId: m.userId, clinicId: m.clinicId }, include: [{ model: Branch, as: 'branch' }] }),
    Invitation.findOne({ where: { userId: m.userId, clinicId: m.clinicId }, order: [['id', 'DESC']] }),
  ]);
  let invitationStatus = invitation ? invitation.status : null;
  if (invitation && invitation.status === INVITATION_STATUS.PENDING && new Date(invitation.expiresAt) < new Date()) invitationStatus = INVITATION_STATUS.EXPIRED;
  return {
    id: m.id,
    userId: m.userId,
    name: m.user.name,
    email: m.user.email,
    mobile: m.user.mobile,
    userStatus: m.user.status,
    status: m.status,
    employmentType: m.employmentType,
    joinedAt: m.joinedAt,
    role: { id: m.role.id, name: m.role.name, slug: m.role.slug, roleType: m.role.roleType },
    branches: branches.filter((b) => b.branch).map((b) => ({ id: b.branch.id, name: b.branch.name, branchCode: b.branch.branchCode })),
    invitation: invitation ? { id: invitation.id, status: invitationStatus, expiresAt: invitation.expiresAt } : null,
    createdAt: m.createdAt,
  };
}

function filterEmployeeScope(employee, branchScope) {
  if (!branchScope || branchScope.allBranches) return employee;
  const allowed = new Set(branchScope.branchIds);
  return { ...employee, branches: employee.branches.filter((branch) => allowed.has(branch.id)) };
}

/* ------------------------------------------------------------------- list */

async function listEmployees(ctx, { status, roleId, search, page, limit }, branchScope = null) {
  const where = { clinicId: ctx.clinicId };
  where.status = status ? status : { [Op.ne]: MEMBERSHIP_STATUS.REMOVED };
  if (roleId) where.roleId = roleId;
  if (branchScope && !branchScope.allBranches) {
    const assignments = branchScope.branchIds.length
      ? await UserBranch.findAll({ where: { clinicId: ctx.clinicId, branchId: { [Op.in]: branchScope.branchIds } }, attributes: ['userId'] })
      : [];
    where.userId = { [Op.in]: [...new Set(assignments.map((a) => a.userId))] };
  }
  const userWhere = {};
  if (search) {
    const like = `%${search.replace(/[%_]/g, '\\$&')}%`;
    userWhere[Op.or] = [{ name: { [Op.like]: like } }, { email: { [Op.like]: like } }, { mobile: { [Op.like]: like } }];
  }
  const { rows, count } = await ClinicMembership.findAndCountAll({
    where,
    include: [
      { model: User, as: 'user', where: Object.keys(userWhere).length ? userWhere : undefined, required: true },
      { model: Role, as: 'role' },
    ],
    order: [['id', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  });
  const items = await Promise.all(rows.map(serializeMembership));
  return { items: items.map((item) => filterEmployeeScope(item, branchScope)), total: count, page, limit };
}

async function getEmployee(ctx, membershipId, branchScope = null) {
  return filterEmployeeScope(await serializeMembership(await getManagedMembership(ctx, membershipId, branchScope)), branchScope);
}

/* ----------------------------------------------------------------- create */

async function createEmployee(req, ctx, actor, body) {
  const role = await roleService.getAssignableRole(ctx, body.roleId);
  await platformSubscriptions.ensureClinicLimit(ctx.clinicId, 'maxEmployees');
  if (role.slug === SYSTEM_ROLE.DOCTOR) await platformSubscriptions.ensureClinicLimit(ctx.clinicId, 'maxDoctors');
  const branchIds = await validateBranchIds(ctx, body.branchIds);
  if (!ctx.branchScope?.allBranches && !branchIds.length) throw badRequest('Assign at least one branch to this employee', { code: 'BRANCH_ASSIGNMENT_REQUIRED' });

  const created = await sequelize.transaction(async (transaction) => {
    const or = [];
    if (body.email) or.push({ email: body.email });
    if (body.mobile) or.push({ mobile: body.mobile });
    const found = await User.findAll({ where: { [Op.or]: or }, transaction, lock: transaction.LOCK.UPDATE });
    if (new Set(found.map((u) => u.id)).size > 1) {
      throw conflict('The email and mobile number belong to different accounts', { code: 'CONTACT_CONFLICT' });
    }
    let user = found[0] || null;

    if (user) {
      const platformRoles = await UserPlatformRole.findAll({ where: { userId: user.id }, include: [{ model: Role, as: 'role' }], transaction });
      if (platformRoles.some((r) => r.role && [SYSTEM_ROLE.PATIENT, SYSTEM_ROLE.SUPER_ADMIN].includes(r.role.slug))) {
        throw conflict('This contact already belongs to a patient or platform account and cannot be added as an employee', { code: 'ACCOUNT_TYPE_CONFLICT' });
      }
      if (user.status === USER_STATUS.SUSPENDED) {
        throw conflict('This account is suspended and cannot be invited', { code: 'ACCOUNT_SUSPENDED' });
      }
      // never change the contact details of somebody else's account via an invitation
      if ((body.email && user.email && user.email !== body.email) || (body.mobile && user.mobile && user.mobile !== body.mobile)) {
        throw conflict('This contact belongs to an existing account with different details', { code: 'CONTACT_CONFLICT' });
      }
    } else {
      user = await User.create({ name: body.name, email: body.email || null, mobile: body.mobile || null, status: USER_STATUS.PENDING }, { transaction });
    }

    let membership = await ClinicMembership.findOne({ where: { userId: user.id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (membership && membership.status !== MEMBERSHIP_STATUS.REMOVED) {
      throw conflict('This person is already part of your clinic', { code: 'ALREADY_MEMBER' });
    }
    if (membership) {
      await membership.update({ roleId: role.id, status: MEMBERSHIP_STATUS.PENDING, employmentType: body.employmentType || null, joinedAt: null }, { transaction });
    } else {
      membership = await ClinicMembership.create(
        { userId: user.id, clinicId: ctx.clinicId, roleId: role.id, status: MEMBERSHIP_STATUS.PENDING, employmentType: body.employmentType || null },
        { transaction }
      );
    }
    await replaceBranches({ userId: user.id, clinicId: ctx.clinicId, branchIds, transaction });

    const { invitation, token } = await invitationService.createInvitation({
      clinicId: ctx.clinicId,
      invitedBy: actor.id,
      user,
      roleId: role.id,
      email: body.email || user.email,
      mobile: body.mobile || user.mobile,
      expiresInHours: body.expiresInHours,
      transaction,
    });
    await audit.log({
      userId: actor.id,
      clinicId: ctx.clinicId,
      action: AUDIT.EMPLOYEE_INVITED,
      entityType: 'membership',
      entityId: membership.id,
      req,
      metadata: { invitedUserId: user.id, roleId: role.id, branchIds },
      transaction,
    });
    return { membership, invitation, token };
  });

  const delivery = await invitationService.deliver({ invitation: created.invitation, token: created.token, clinic: ctx.clinic, role, inviter: actor });
  const employee = await getEmployee(ctx, created.membership.id, ctx.branchScope);
  return {
    employee,
    invitationDelivered: delivery.delivered !== false,
    invitationUrl: invitationService.inviteLink(created.token),
    invitationExpiresAt: created.invitation.expiresAt,
  };
}

/* ----------------------------------------------------------------- update */

async function updateEmployee(req, ctx, actor, membershipId, body) {
  const membership = await getManagedMembership(ctx, membershipId, ctx.branchScope);
  await assertCanManage(ctx, membership);
  if (membership.status === MEMBERSHIP_STATUS.REMOVED) throw conflict('This employee has been removed', { code: 'EMPLOYEE_REMOVED' });
  if (ctx.branchScope && !ctx.branchScope.allBranches && (body.roleId !== undefined || body.employmentType !== undefined || body.name !== undefined)) {
    await assertMembershipWithinScope(ctx, membership, ctx.branchScope);
  }

  let role = membership.role;
  if (body.roleId !== undefined && body.roleId !== membership.roleId) {
    if (membership.userId === actor.id) throw forbidden('You cannot change your own role', { code: 'CANNOT_CHANGE_OWN_ROLE' });
    role = await roleService.getAssignableRole(ctx, body.roleId);
  }
  const branchIds = body.branchIds !== undefined ? await validateBranchIds(ctx, body.branchIds) : null;
  if (branchIds && ctx.branchScope && !ctx.branchScope.allBranches && !branchIds.length) {
    throw badRequest('Keep at least one branch assigned within your access scope', { code: 'BRANCH_ASSIGNMENT_REQUIRED' });
  }

  await sequelize.transaction(async (transaction) => {
    const patch = {};
    if (role.id !== membership.roleId) patch.roleId = role.id;
    if (body.employmentType !== undefined) patch.employmentType = body.employmentType;
    if (Object.keys(patch).length) await membership.update(patch, { transaction });
    // a clinic may only rename accounts that have not been claimed yet
    if (body.name && membership.user.status === USER_STATUS.PENDING) await membership.user.update({ name: body.name }, { transaction });
    let previousBranchIds;
    let effectiveBranchIds;
    if (branchIds) {
      const oldRows = await UserBranch.findAll({ where: { userId: membership.userId, clinicId: ctx.clinicId }, attributes: ['branchId'], raw: true, transaction, lock: transaction.LOCK.UPDATE });
      previousBranchIds = oldRows.map((row) => row.branchId);
      const scopedIds = ctx.branchScope && !ctx.branchScope.allBranches ? ctx.branchScope.branchIds : null;
      const preservedIds = scopedIds ? previousBranchIds.filter((id) => !scopedIds.includes(id)) : [];
      if (scopedIds) {
        await UserBranch.destroy({ where: { userId: membership.userId, clinicId: ctx.clinicId, branchId: { [Op.in]: scopedIds } }, transaction });
        if (branchIds.length) await UserBranch.bulkCreate(branchIds.map((branchId) => ({ userId: membership.userId, clinicId: ctx.clinicId, branchId })), { transaction, ignoreDuplicates: true });
      } else {
        await replaceBranches({ userId: membership.userId, clinicId: ctx.clinicId, branchIds, transaction });
      }
      effectiveBranchIds = [...new Set([...preservedIds, ...branchIds])];
    }
    if (role.id !== membership.roleId && membership.status === MEMBERSHIP_STATUS.PENDING) {
      await Invitation.update({ roleId: role.id }, { where: { userId: membership.userId, clinicId: ctx.clinicId, status: INVITATION_STATUS.PENDING }, transaction });
    }
    await audit.log({
      userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.EMPLOYEE_UPDATED, entityType: 'membership', entityId: membership.id, req,
      metadata: { roleId: role.id, previousBranchIds, branchIds: effectiveBranchIds, employmentType: body.employmentType }, transaction,
    });
  });
  return getEmployee(ctx, membershipId, ctx.branchScope);
}

async function setStatus(req, ctx, actor, membershipId, status) {
  const membership = await getManagedMembership(ctx, membershipId, ctx.branchScope);
  await assertMembershipWithinScope(ctx, membership, ctx.branchScope);
  if (membership.userId === actor.id) throw forbidden('You cannot change your own status', { code: 'CANNOT_CHANGE_OWN_STATUS' });
  if (membership.role.slug === SYSTEM_ROLE.CLINIC_OWNER && membership.role.isSystem) {
    throw forbidden('The clinic owner cannot be suspended', { code: 'OWNER_PROTECTED' });
  }
  await assertCanManage(ctx, membership);
  if (![MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_STATUS.SUSPENDED].includes(membership.status)) {
    throw conflict('Only active or suspended employees can change status. Pending invitations must be accepted or revoked.', { code: 'INVALID_STATE' });
  }
  await membership.update({ status });
  await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.EMPLOYEE_STATUS_CHANGED, entityType: 'membership', entityId: membership.id, req, metadata: { status } });
  return getEmployee(ctx, membershipId, ctx.branchScope);
}

/* ------------------------------------------------------ resend / revoke */

async function resendInvitation(req, ctx, actor, membershipId) {
  const membership = await getManagedMembership(ctx, membershipId, ctx.branchScope);
  await assertMembershipWithinScope(ctx, membership, ctx.branchScope);
  await assertCanManage(ctx, membership);
  if (membership.status !== MEMBERSHIP_STATUS.PENDING) {
    throw conflict('Only pending invitations can be re-sent', { code: 'INVALID_STATE' });
  }
  const role = await roleService.getAssignableRole(ctx, membership.roleId);

  const created = await sequelize.transaction(async (transaction) => {
    // previous links stop working as soon as a new one is issued
    await Invitation.update(
      { status: INVITATION_STATUS.REVOKED },
      { where: { userId: membership.userId, clinicId: ctx.clinicId, status: INVITATION_STATUS.PENDING }, transaction }
    );
    const previous = await Invitation.findOne({ where: { userId: membership.userId, clinicId: ctx.clinicId }, order: [['id', 'DESC']], transaction });
    const result = await invitationService.createInvitation({
      clinicId: ctx.clinicId,
      invitedBy: actor.id,
      user: membership.user,
      roleId: role.id,
      email: (previous && previous.email) || membership.user.email,
      mobile: (previous && previous.mobile) || membership.user.mobile,
      transaction,
    });
    await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.EMPLOYEE_INVITATION_RESENT, entityType: 'membership', entityId: membership.id, req, transaction });
    return result;
  });
  const delivery = await invitationService.deliver({ invitation: created.invitation, token: created.token, clinic: ctx.clinic, role, inviter: actor });
  return {
    employee: await getEmployee(ctx, membershipId, ctx.branchScope),
    invitationDelivered: delivery.delivered !== false,
    invitationUrl: invitationService.inviteLink(created.token),
    invitationExpiresAt: created.invitation.expiresAt,
  };
}

async function revokeInvitation(req, ctx, actor, membershipId) {
  const membership = await getManagedMembership(ctx, membershipId, ctx.branchScope);
  await assertMembershipWithinScope(ctx, membership, ctx.branchScope);
  await assertCanManage(ctx, membership);
  if (membership.status !== MEMBERSHIP_STATUS.PENDING) {
    throw new AppError(409, 'Only pending invitations can be revoked', { code: 'INVALID_STATE' });
  }
  await sequelize.transaction(async (transaction) => {
    await Invitation.update(
      { status: INVITATION_STATUS.REVOKED },
      { where: { userId: membership.userId, clinicId: ctx.clinicId, status: INVITATION_STATUS.PENDING }, transaction }
    );
    await membership.update({ status: MEMBERSHIP_STATUS.REMOVED }, { transaction });
    await UserBranch.destroy({ where: { userId: membership.userId, clinicId: ctx.clinicId }, transaction });
    await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.EMPLOYEE_INVITATION_REVOKED, entityType: 'membership', entityId: membership.id, req, transaction });
  });
  return getEmployee(ctx, membershipId, ctx.branchScope);
}

module.exports = {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  setStatus,
  resendInvitation,
  revokeInvitation,
};
