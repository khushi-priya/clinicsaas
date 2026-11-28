'use strict';

const { Op } = require('sequelize');
const { sequelize, User, Clinic, ClinicMembership, UserPlatformRole, UserBranch, Role, AuditLog, Invitation, PatientProfile, DoctorProfile, Branch, BranchManagerAssignment, ClinicApprovalRequest } = require('../models');
const audit = require('./auditService');
const invitationService = require('./invitationService');
const platformSubscriptions = require('./superAdminPlatformService');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { AUDIT } = require('../utils/constants');

const pageParams = (q = {}) => {
  const page = Math.max(1, Number.parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

async function roleFilteredIds(query) {
  const membershipWhere = {};
  if (query.clinicId) membershipWhere.clinicId = query.clinicId;
  const membershipInclude = [{ model: Role, as: 'role', attributes: [], ...(query.role ? { where: { slug: query.role }, required: true } : {}) }];
  const [memberships, platform] = await Promise.all([
    ClinicMembership.findAll({ where: membershipWhere, attributes: ['userId'], include: membershipInclude, raw: true }),
    !query.clinicId && query.role
      ? UserPlatformRole.findAll({ attributes: ['userId'], include: [{ model: Role, as: 'role', attributes: [], where: { slug: query.role } }], raw: true })
      : Promise.resolve([]),
  ]);
  return [...new Set([...memberships, ...platform].map((row) => Number(row.userId)))];
}

async function list(query = {}) {
  const { page, limit, offset } = pageParams(query);
  const where = {};
  if (query.status && query.status !== 'all') where.status = query.status;
  if (query.search) where[Op.or] = [
    { name: { [Op.like]: `%${query.search}%` } }, { email: { [Op.like]: `%${query.search}%` } }, { mobile: { [Op.like]: `%${query.search}%` } },
  ];
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt[Op.gte] = new Date(`${query.from}T00:00:00.000Z`);
    if (query.to) { const end = new Date(`${query.to}T00:00:00.000Z`); end.setUTCDate(end.getUTCDate() + 1); where.createdAt[Op.lt] = end; }
  }
  if (query.role || query.clinicId) {
    const ids = await roleFilteredIds(query);
    if (!ids.length) return { users: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    where.id = { [Op.in]: ids };
  }
  const [count, users] = await Promise.all([
    User.count({ where }),
    User.findAll({ where, attributes: ['id', 'name', 'email', 'mobile', 'status', 'createdAt', 'lastLoginAt'], order: [['createdAt', 'DESC'], ['id', 'DESC']], limit, offset }),
  ]);
  const ids = users.map((user) => user.id);
  const [memberships, platformRoles] = await Promise.all([
    ids.length ? ClinicMembership.findAll({ where: { userId: { [Op.in]: ids } }, attributes: ['id', 'userId', 'clinicId', 'status'], include: [{ model: Clinic, as: 'clinic', attributes: ['id', 'name'] }, { model: Role, as: 'role', attributes: ['id', 'name', 'slug'] }] }) : [],
    ids.length ? UserPlatformRole.findAll({ where: { userId: { [Op.in]: ids } }, attributes: ['userId'], include: [{ model: Role, as: 'role', attributes: ['id', 'name', 'slug'] }] }) : [],
  ]);
  const byUser = new Map(); const platformByUser = new Map();
  memberships.forEach((item) => { if (!byUser.has(item.userId)) byUser.set(item.userId, []); byUser.get(item.userId).push(item); });
  platformRoles.forEach((item) => { if (!platformByUser.has(item.userId)) platformByUser.set(item.userId, []); if (item.role) platformByUser.get(item.userId).push(item.role); });
  return {
    users: users.map((user) => {
      const clinicRoles = (byUser.get(user.id) || []).map((item) => ({ name: item.role?.name, slug: item.role?.slug, scope: 'clinic', clinicId: item.clinicId, clinicName: item.clinic?.name, membershipStatus: item.status }));
      const platform = (platformByUser.get(user.id) || []).map((role) => ({ name: role.name, slug: role.slug, scope: 'platform', clinicId: null, clinicName: null }));
      return { ...user.toJSON(), roles: [...platform, ...clinicRoles], clinics: [...new Map(clinicRoles.map((role) => [role.clinicId, { id: role.clinicId, name: role.clinicName }])).values()] };
    }),
    pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) },
  };
}

async function details(id) {
  const user = await User.findByPk(Number(id), { attributes: ['id', 'name', 'email', 'mobile', 'status', 'createdAt', 'updatedAt', 'lastLoginAt', 'emailVerifiedAt', 'mobileVerifiedAt'] });
  if (!user) throw notFound('User not found');
  const [memberships, platformRoles, branchLinks, activity] = await Promise.all([
    ClinicMembership.findAll({ where: { userId: user.id }, include: [{ model: Clinic, as: 'clinic', attributes: ['id', 'name', 'slug', 'status'] }, { model: Role, as: 'role', attributes: ['id', 'name', 'slug', 'scope'] }] }),
    UserPlatformRole.findAll({ where: { userId: user.id }, include: [{ model: Role, as: 'role', attributes: ['id', 'name', 'slug', 'scope'] }] }),
    UserBranch.findAll({ where: { userId: user.id }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name', 'clinicId'], include: [{ model: Clinic, as: 'clinic', attributes: ['name'] }] }] }),
    AuditLog.findAll({ where: { userId: user.id }, attributes: ['id', 'action', 'entityType', 'entityId', 'clinicId', 'createdAt', 'ipAddress'], include: [{ model: Clinic, as: 'clinic', attributes: ['name'], required: false }], order: [['createdAt', 'DESC']], limit: 30 }),
  ]);
  return {
    user: user.toJSON(),
    roles: [...platformRoles.map((link) => ({ ...link.role.toJSON(), scope: 'platform' })), ...memberships.map((link) => ({ ...link.role.toJSON(), scope: 'clinic', membershipStatus: link.status, clinic: link.clinic ? { id: link.clinic.id, name: link.clinic.name, status: link.clinic.status } : null }))],
    branches: branchLinks.map((link) => link.branch ? { id: link.branch.id, name: link.branch.name, clinicId: link.branch.clinicId, clinicName: link.branch.clinic?.name || null } : null).filter(Boolean),
    activity: activity.map((item) => ({ id: item.id, action: item.action, entityType: item.entityType, entityId: item.entityId, clinicId: item.clinicId, clinicName: item.clinic?.name || null, ipAddress: item.ipAddress, createdAt: item.createdAt })),
  };
}

async function update(id, input, req) {
  const user = await User.findByPk(Number(id));
  if (!user) throw notFound('User not found');
  const nextEmail = input.email === undefined ? user.email : input.email;
  const nextMobile = input.mobile === undefined ? user.mobile : input.mobile;
  if (!nextEmail && !nextMobile) throw badRequest('A user must retain at least one login contact', { code: 'LOGIN_CONTACT_REQUIRED' });
  const patch = { ...input };
  if (input.email !== undefined && input.email !== user.email) patch.emailVerifiedAt = null;
  if (input.mobile !== undefined && input.mobile !== user.mobile) patch.mobileVerifiedAt = null;
  try {
    await user.update(patch);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') throw conflict('That email or mobile number is already assigned to another account', { code: 'USER_CONTACT_IN_USE' });
    throw error;
  }
  await audit.log({ userId: req.user.id, action: AUDIT.PLATFORM_USER_UPDATED, entityType: 'user', entityId: user.id, req, metadata: { fields: Object.keys(input) } });
  return details(user.id);
}

async function inviteOptions(clinicId) {
  const clinic = await Clinic.findByPk(clinicId, { attributes: ['id', 'name', 'status'] });
  if (!clinic) throw notFound('Clinic not found');
  const [branches, roles] = await Promise.all([
    Branch.findAll({ where: { clinicId, status: 'active' }, attributes: ['id', 'name', 'branchCode'], order: [['name', 'ASC']] }),
    Role.findAll({ where: { scope: 'clinic', isActive: true, slug: { [Op.ne]: 'clinic_owner' }, [Op.or]: [{ clinicId: null }, { clinicId }] }, attributes: ['id', 'name', 'slug', 'roleType'], order: [['name', 'ASC']] }),
  ]);
  return { clinic, branches, roles };
}

async function invite(req, input) {
  const clinic = await Clinic.findByPk(input.clinicId);
  if (!clinic) throw notFound('Clinic not found');
  if (clinic.status !== 'active') throw conflict('Approve and activate the clinic before inviting staff', { code: 'CLINIC_NOT_ACTIVE' });
  const [role, branches] = await Promise.all([
    Role.findOne({ where: { id: input.roleId, scope: 'clinic', isActive: true, slug: { [Op.ne]: 'clinic_owner' }, [Op.or]: [{ clinicId: null }, { clinicId: input.clinicId }] } }),
    Branch.findAll({ where: { id: { [Op.in]: [...new Set(input.branchIds)] }, clinicId: input.clinicId, status: 'active' } }),
  ]);
  if (!role) throw badRequest('Select an active clinic employee role', { code: 'INVALID_ROLE' });
  await platformSubscriptions.ensureClinicLimit(input.clinicId, 'maxEmployees');
  if (role.slug === 'doctor') await platformSubscriptions.ensureClinicLimit(input.clinicId, 'maxDoctors');
  const branchIds = [...new Set(input.branchIds)];
  if (branches.length !== branchIds.length) throw badRequest('Every selected branch must belong to this clinic and be active', { code: 'INVALID_BRANCH' });

  const email = input.email || null; const mobile = input.mobile || null;
  const transactionResult = await sequelize.transaction(async (transaction) => {
    const found = await User.findAll({ where: { [Op.or]: [...(email ? [{ email }] : []), ...(mobile ? [{ mobile }] : [])] }, transaction, lock: transaction.LOCK.UPDATE });
    if (found.length > 1) throw conflict('The email and mobile number belong to different accounts', { code: 'CONTACT_CONFLICT' });
    let user = found[0];
    if (user) {
      const platform = await UserPlatformRole.findAll({ where: { userId: user.id }, include: [{ model: Role, as: 'role', attributes: ['slug'] }], transaction });
      if (platform.some((item) => ['patient', 'super_admin'].includes(item.role?.slug))) throw conflict('This contact belongs to a platform account and cannot be invited as clinic staff', { code: 'ACCOUNT_TYPE_CONFLICT' });
      if (user.status === 'suspended') throw conflict('This account is suspended', { code: 'ACCOUNT_SUSPENDED' });
      if ((email && user.email && email.toLowerCase() !== user.email) || (mobile && user.mobile && mobile !== user.mobile)) throw conflict('The contact belongs to an account with different contact details', { code: 'CONTACT_CONFLICT' });
      if (await ClinicMembership.findOne({ where: { userId: user.id, clinicId: clinic.id, status: { [Op.ne]: 'removed' } }, transaction })) throw conflict('This person already has a membership in this clinic', { code: 'ALREADY_MEMBER' });
    } else user = await User.create({ name: input.name, email, mobile, status: 'pending' }, { transaction });

    const membership = await ClinicMembership.findOrCreate({ where: { userId: user.id, clinicId: clinic.id }, defaults: { userId: user.id, clinicId: clinic.id, roleId: role.id, status: 'pending', employmentType: input.employmentType || null }, transaction }).then(([record, created]) => {
      if (!created) return record.update({ roleId: role.id, status: 'pending', employmentType: input.employmentType || null, joinedAt: null }, { transaction });
      return record;
    });
    if (role.slug === 'doctor') await DoctorProfile.findOrCreate({ where: { membershipId: membership.id }, defaults: { membershipId: membership.id, clinicId: clinic.id, specialities: [] }, transaction });
    await UserBranch.destroy({ where: { userId: user.id, clinicId: clinic.id }, transaction });
    await UserBranch.bulkCreate(branchIds.map((branchId) => ({ userId: user.id, clinicId: clinic.id, branchId })), { transaction });
    const { invitation, token } = await invitationService.createInvitation({ clinicId: clinic.id, invitedBy: req.user.id, user, roleId: role.id, email: email || user.email, mobile: mobile || user.mobile, transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: AUDIT.EMPLOYEE_INVITED, entityType: 'membership', entityId: membership.id, req, metadata: { invitedUserId: user.id, roleId: role.id, branchIds, source: 'super_admin' }, transaction });
    return { user, membership, invitation, token };
  });
  const delivery = await invitationService.deliver({ invitation: transactionResult.invitation, token: transactionResult.token, clinic, role, inviter: req.user });
  return { userId: transactionResult.user.id, membershipId: transactionResult.membership.id, invitation: { delivered: Boolean(delivery?.delivered), expiresAt: transactionResult.invitation.expiresAt } };
}

async function activeSuperAdminCount(transaction) {
  const rows = await UserPlatformRole.findAll({ attributes: ['userId'], include: [
    { model: Role, as: 'role', attributes: [], where: { slug: 'super_admin', isActive: true } },
    { model: User, as: 'user', attributes: [], where: { status: 'active' } },
  ], transaction, raw: true, lock: transaction ? transaction.LOCK.UPDATE : undefined });
  return new Set(rows.map((row) => row.userId)).size;
}

async function setStatus(id, status, req) {
  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE });
    if (!user) throw notFound('User not found');
    if (Number(user.id) === Number(req.user.id) && status !== 'active') throw conflict('You cannot deactivate or suspend your own Super Admin account', { code: 'CANNOT_DISABLE_SELF' });
    const role = await UserPlatformRole.findOne({ where: { userId: user.id }, include: [{ model: Role, as: 'role', where: { slug: 'super_admin', isActive: true } }], transaction });
    if (role && user.status === 'active' && status !== 'active' && await activeSuperAdminCount(transaction) <= 1) {
      throw conflict('The last active Super Admin cannot be deactivated or suspended', { code: 'LAST_ACTIVE_SUPER_ADMIN' });
    }
    await user.update({ status }, { transaction });
    await audit.log({ userId: req.user.id, action: AUDIT.PLATFORM_USER_STATUS_CHANGED, entityType: 'user', entityId: user.id, req, metadata: { status }, transaction });
    return { id: user.id, status: user.status };
  });
}

async function remove(id, req) {
  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE });
    if (!user) throw notFound('User not found');
    if (Number(user.id) === Number(req.user.id)) throw conflict('You cannot delete your own account', { code: 'CANNOT_DELETE_SELF' });
    const adminRole = await UserPlatformRole.findOne({ where: { userId: user.id }, include: [{ model: Role, as: 'role', where: { slug: 'super_admin', isActive: true } }], transaction });
    if (adminRole) throw conflict('Super Admin accounts cannot be deleted through user management', { code: 'SUPER_ADMIN_DELETE_PROTECTED' });
    const references = await Promise.all([
      ClinicMembership.count({ where: { userId: user.id }, transaction }), UserPlatformRole.count({ where: { userId: user.id }, transaction }),
      UserBranch.count({ where: { userId: user.id }, transaction }), PatientProfile.count({ where: { userId: user.id }, transaction }),
      Invitation.count({ where: { [Op.or]: [{ userId: user.id }, { invitedBy: user.id }] }, transaction }), AuditLog.count({ where: { userId: user.id }, transaction }),
      BranchManagerAssignment.count({ where: { [Op.or]: [{ userId: user.id }, { assignedBy: user.id }] }, transaction }),
      ClinicApprovalRequest.count({ where: { reviewedBy: user.id }, transaction }),
    ]);
    if (references.some(Boolean)) throw conflict('This account has clinic, patient, invitation, or audit records. Deactivate it to preserve history.', { code: 'USER_HAS_HISTORY' });
    await user.destroy({ transaction });
    await audit.log({ userId: req.user.id, action: AUDIT.PLATFORM_USER_DELETED, entityType: 'user', entityId: user.id, req, metadata: { status: user.status }, transaction });
    return { id: user.id, deleted: true };
  });
}

module.exports = { list, details, update, inviteOptions, invite, setStatus, remove };
