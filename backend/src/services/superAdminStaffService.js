'use strict';

const { Op } = require('sequelize');
const { sequelize, Clinic, ClinicMembership, User, Role, UserBranch, Branch, Invitation, DoctorProfile, DoctorSchedule, DoctorBranchSetting, AuditLog } = require('../models');
const audit = require('./auditService');
const platformSubscriptions = require('./superAdminPlatformService');
const invitationService = require('./invitationService');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { AUDIT, MEMBERSHIP_STATUS, INVITATION_STATUS, SYSTEM_ROLE } = require('../utils/constants');

function paging(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

async function branchesFor(userId, clinicId) {
  const rows = await UserBranch.findAll({ where: { userId, clinicId }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name', 'branchCode', 'status'] }] });
  return rows.filter((row) => row.branch).map((row) => row.branch);
}

async function serialize(membership) {
  const [branches, invitation, doctor, doctorSchedules, doctorBranchSettings] = await Promise.all([
    branchesFor(membership.userId, membership.clinicId),
    Invitation.findOne({ where: { userId: membership.userId, clinicId: membership.clinicId }, order: [['id', 'DESC']] }),
    DoctorProfile.findOne({ where: { membershipId: membership.id } }),
    DoctorSchedule.findAll({ where: { membershipId: membership.id, clinicId: membership.clinicId }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name'] }], order: [['dayOfWeek', 'ASC'], ['sessionIndex', 'ASC']] }),
    DoctorBranchSetting.findAll({ where: { membershipId: membership.id, clinicId: membership.clinicId }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name'] }] }),
  ]);
  let invitationStatus = invitation?.status || null;
  if (invitationStatus === INVITATION_STATUS.PENDING && new Date(invitation.expiresAt) < new Date()) invitationStatus = INVITATION_STATUS.EXPIRED;
  return {
    id: membership.id,
    userId: membership.userId,
    name: membership.user.name,
    email: membership.user.email,
    mobile: membership.user.mobile,
    userStatus: membership.user.status,
    lastLoginAt: membership.user.lastLoginAt || null,
    status: membership.status,
    employmentType: membership.employmentType,
    joinedAt: membership.joinedAt,
    role: membership.role ? { id: membership.role.id, name: membership.role.name, slug: membership.role.slug, roleType: membership.role.roleType } : null,
    clinic: membership.clinic ? { id: membership.clinic.id, name: membership.clinic.name, status: membership.clinic.status } : null,
    branches,
    invitation: invitation ? { id: invitation.id, status: invitationStatus, expiresAt: invitation.expiresAt } : null,
    doctorProfile: doctor ? { qualifications: doctor.qualifications, specialities: doctor.specialities, registrationNumber: doctor.registrationNumber, experienceYears: doctor.experienceYears, biography: doctor.biography } : null,
    doctorSchedules: doctorSchedules.map((item) => ({ id: item.id, branch: item.branch?.name || null, dayOfWeek: item.dayOfWeek, sessionIndex: item.sessionIndex, startTime: item.startTime, endTime: item.endTime, slotMinutes: item.slotMinutes })),
    doctorBranchSettings: doctorBranchSettings.map((item) => ({ id: item.id, branch: item.branch?.name || null, consultationFee: item.consultationFee, slotMinutes: item.slotMinutes })),
    createdAt: membership.createdAt,
  };
}

async function list(query = {}) {
  const { page, limit, offset } = paging(query);
  const where = {};
  if (query.clinicId) where.clinicId = query.clinicId;
  if (query.roleId) where.roleId = query.roleId;
  if (query.status && query.status !== 'all') where.status = query.status;
  else if (!query.status || query.status === 'all') where.status = { [Op.ne]: MEMBERSHIP_STATUS.REMOVED };
  if (query.branchId) {
    const links = await UserBranch.findAll({ where: { clinicId: query.clinicId || { [Op.ne]: null }, branchId: query.branchId }, attributes: ['userId', 'clinicId'], raw: true });
    const scopedLinks = query.clinicId ? links : links;
    const userIds = [...new Set(scopedLinks.map((row) => row.userId))];
    if (!userIds.length) return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    where.userId = { [Op.in]: userIds };
    where.clinicId = query.clinicId || { [Op.in]: [...new Set(scopedLinks.map((row) => row.clinicId))] };
  }
  const userWhere = {};
  if (query.search) userWhere[Op.or] = ['name', 'email', 'mobile'].map((field) => ({ [field]: { [Op.like]: `%${query.search}%` } }));
  const { rows, count } = await ClinicMembership.findAndCountAll({
    where,
    include: [
      { model: User, as: 'user', attributes: ['id', 'name', 'email', 'mobile', 'status'], where: Object.keys(userWhere).length ? userWhere : undefined, required: true },
      { model: Role, as: 'role', attributes: ['id', 'name', 'slug', 'roleType'] },
      { model: Clinic, as: 'clinic', attributes: ['id', 'name', 'status'] },
    ],
    order: [['createdAt', 'DESC'], ['id', 'DESC']], limit, offset, distinct: true,
  });
  return { items: await Promise.all(rows.map(serialize)), pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) } };
}

async function membershipFor(id) {
  const membership = await ClinicMembership.findByPk(Number(id), { include: [
    { model: User, as: 'user', attributes: ['id', 'name', 'email', 'mobile', 'status', 'createdAt', 'lastLoginAt'] },
    { model: Role, as: 'role', attributes: ['id', 'name', 'slug', 'roleType'] },
    { model: Clinic, as: 'clinic', attributes: ['id', 'name', 'status'] },
  ] });
  if (!membership) throw notFound('Clinic staff member not found');
  return membership;
}

async function details(id) {
  const membership = await membershipFor(id);
  const [staff, activity] = await Promise.all([
    serialize(membership),
    AuditLog.findAll({ where: { clinicId: membership.clinicId, entityType: 'membership', entityId: String(membership.id) }, attributes: ['id', 'action', 'createdAt', 'userId'], include: [{ model: User, as: 'user', attributes: ['name'], required: false }], order: [['createdAt', 'DESC']], limit: 30 }),
  ]);
  return { staff, activity: activity.map((entry) => ({ id: entry.id, action: entry.action, actor: entry.user?.name || null, createdAt: entry.createdAt })) };
}

async function validateRole(roleId, clinicId) {
  const role = await Role.findOne({ where: { id: roleId, scope: 'clinic', isActive: true, slug: { [Op.ne]: SYSTEM_ROLE.CLINIC_OWNER }, [Op.or]: [{ clinicId: null }, { clinicId }] } });
  if (!role) throw badRequest('Select an active employee role available to this clinic', { code: 'INVALID_ROLE' });
  return role;
}

async function validateBranches(clinicId, branchIds) {
  const unique = [...new Set(branchIds.map(Number))];
  if (!unique.length) throw badRequest('Assign at least one active clinic branch', { code: 'BRANCH_ASSIGNMENT_REQUIRED' });
  const branches = await Branch.findAll({ where: { clinicId, id: { [Op.in]: unique }, status: 'active' } });
  if (branches.length !== unique.length) throw badRequest('Every assigned branch must belong to this clinic and be active', { code: 'INVALID_BRANCH' });
  return unique;
}

async function update(id, input, req) {
  const membership = await membershipFor(id);
  if (membership.role?.slug === SYSTEM_ROLE.CLINIC_OWNER) throw conflict('Clinic owner accounts are managed through clinic administration', { code: 'OWNER_PROTECTED' });
  const role = input.roleId === undefined ? membership.role : await validateRole(input.roleId, membership.clinicId);
  if (role.slug === 'doctor' && membership.role?.slug !== 'doctor') await platformSubscriptions.ensureClinicLimit(membership.clinicId, 'maxDoctors');
  const branchIds = input.branchIds === undefined ? null : await validateBranches(membership.clinicId, input.branchIds);
  await sequelize.transaction(async (transaction) => {
    const locked = await ClinicMembership.findByPk(membership.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!locked) throw notFound('Clinic staff member not found');
    const previousRoleId = locked.roleId;
    const patch = {};
    if (role.id !== previousRoleId) patch.roleId = role.id;
    if (input.employmentType !== undefined) patch.employmentType = input.employmentType || null;
    if (Object.keys(patch).length) await locked.update(patch, { transaction });
    if (input.name && membership.user.status === 'pending') await membership.user.update({ name: input.name }, { transaction });
    if (branchIds) {
      await UserBranch.destroy({ where: { userId: locked.userId, clinicId: locked.clinicId }, transaction });
      await UserBranch.bulkCreate(branchIds.map((branchId) => ({ userId: locked.userId, clinicId: locked.clinicId, branchId })), { transaction });
    }
    if (role.id !== previousRoleId && locked.status === MEMBERSHIP_STATUS.PENDING) {
      await Invitation.update({ roleId: role.id }, { where: { userId: locked.userId, clinicId: locked.clinicId, status: INVITATION_STATUS.PENDING }, transaction });
    }
    if (role.slug === 'doctor') await DoctorProfile.findOrCreate({ where: { membershipId: locked.id }, defaults: { membershipId: locked.id, clinicId: locked.clinicId, specialities: [] }, transaction });
    if (input.doctorProfile) {
      if (role.slug !== 'doctor') throw badRequest('Doctor details can only be edited for users assigned the Doctor role', { code: 'DOCTOR_ROLE_REQUIRED' });
      const [doctorProfile] = await DoctorProfile.findOrCreate({ where: { membershipId: locked.id }, defaults: { membershipId: locked.id, clinicId: locked.clinicId, specialities: [] }, transaction });
      await doctorProfile.update(input.doctorProfile, { transaction });
    }
    await audit.log({ userId: req.user.id, clinicId: locked.clinicId, action: AUDIT.EMPLOYEE_UPDATED, entityType: 'membership', entityId: locked.id, req, metadata: { roleId: role.id, branchIds, employmentType: input.employmentType, source: 'super_admin' }, transaction });
  });
  return details(id);
}

async function setStatus(id, status, req) {
  const membership = await membershipFor(id);
  if (membership.role?.slug === SYSTEM_ROLE.CLINIC_OWNER) throw conflict('Clinic owner accounts cannot be changed through staff management', { code: 'OWNER_PROTECTED' });
  if (![MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_STATUS.SUSPENDED].includes(membership.status)) throw conflict('Only active or suspended staff can change status. Pending invitations must be accepted or revoked.', { code: 'INVALID_STATE' });
  await sequelize.transaction(async (transaction) => {
    await membership.update({ status }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: membership.clinicId, action: AUDIT.EMPLOYEE_STATUS_CHANGED, entityType: 'membership', entityId: membership.id, req, metadata: { status, source: 'super_admin' }, transaction });
  });
  return details(id);
}

async function revoke(id, req) {
  const membership = await membershipFor(id);
  if (membership.role?.slug === SYSTEM_ROLE.CLINIC_OWNER) throw conflict('Clinic owner invitations cannot be changed through staff management', { code: 'OWNER_PROTECTED' });
  if (membership.status !== MEMBERSHIP_STATUS.PENDING) throw conflict('Only pending invitations can be revoked', { code: 'INVALID_STATE' });
  await sequelize.transaction(async (transaction) => {
    await Invitation.update({ status: INVITATION_STATUS.REVOKED }, { where: { userId: membership.userId, clinicId: membership.clinicId, status: INVITATION_STATUS.PENDING }, transaction });
    await membership.update({ status: MEMBERSHIP_STATUS.REMOVED }, { transaction });
    await UserBranch.destroy({ where: { userId: membership.userId, clinicId: membership.clinicId }, transaction });
    await audit.log({ userId: req.user.id, clinicId: membership.clinicId, action: AUDIT.EMPLOYEE_INVITATION_REVOKED, entityType: 'membership', entityId: membership.id, req, metadata: { source: 'super_admin' }, transaction });
  });
  return details(id);
}

async function resend(id, req) {
  const membership = await membershipFor(id);
  if (membership.role?.slug === SYSTEM_ROLE.CLINIC_OWNER) throw conflict('Clinic owner invitations cannot be changed through staff management', { code: 'OWNER_PROTECTED' });
  if (membership.status !== MEMBERSHIP_STATUS.PENDING) throw conflict('Only pending invitations can be resent', { code: 'INVALID_STATE' });
  const role = await validateRole(membership.roleId, membership.clinicId);
  const created = await sequelize.transaction(async (transaction) => {
    await Invitation.update({ status: INVITATION_STATUS.REVOKED }, { where: { userId: membership.userId, clinicId: membership.clinicId, status: INVITATION_STATUS.PENDING }, transaction });
    const previous = await Invitation.findOne({ where: { userId: membership.userId, clinicId: membership.clinicId }, order: [['id', 'DESC']], transaction });
    const result = await invitationService.createInvitation({ clinicId: membership.clinicId, invitedBy: req.user.id, user: membership.user, roleId: role.id, email: previous?.email || membership.user.email, mobile: previous?.mobile || membership.user.mobile, transaction });
    await audit.log({ userId: req.user.id, clinicId: membership.clinicId, action: AUDIT.EMPLOYEE_INVITATION_RESENT, entityType: 'membership', entityId: membership.id, req, metadata: { source: 'super_admin' }, transaction });
    return result;
  });
  const delivery = await invitationService.deliver({ invitation: created.invitation, token: created.token, clinic: membership.clinic, role, inviter: req.user });
  return { ...(await details(id)), invitationDelivered: Boolean(delivery?.delivered) };
}

async function removeAccess(id, req) {
  const membership = await membershipFor(id);
  if (membership.role?.slug === SYSTEM_ROLE.CLINIC_OWNER) throw conflict('Clinic owner access cannot be removed through staff management', { code: 'OWNER_PROTECTED' });
  if (![MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_STATUS.SUSPENDED].includes(membership.status)) throw conflict('Only active or suspended staff access can be removed. Revoke pending invitations instead.', { code: 'INVALID_STATE' });
  await sequelize.transaction(async (transaction) => {
    await membership.update({ status: MEMBERSHIP_STATUS.REMOVED }, { transaction });
    await UserBranch.destroy({ where: { userId: membership.userId, clinicId: membership.clinicId }, transaction });
    await audit.log({ userId: req.user.id, clinicId: membership.clinicId, action: AUDIT.EMPLOYEE_ACCESS_REMOVED, entityType: 'membership', entityId: membership.id, req, metadata: { source: 'super_admin' }, transaction });
  });
  return details(id);
}

module.exports = { list, details, update, setStatus, revoke, resend, removeAccess };
