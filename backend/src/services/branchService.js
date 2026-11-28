'use strict';

const { Op } = require('sequelize');
const {
  sequelize, Branch, BranchWorkingHour, BranchHoliday, BranchManagerAssignment, ClinicWorkingHour,
  UserBranch, User, ClinicMembership, Role, AuditLog, ClinicAppointment, ClinicPatient,
} = require('../models');
const audit = require('./auditService');
const permissionService = require('./permissionService');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { AUDIT, MEMBERSHIP_STATUS, USER_STATUS } = require('../utils/constants');
const platformSubscriptions = require('./superAdminPlatformService');

const safeUser = ['id', 'name', 'email', 'mobile', 'status'];
const serialize = (b) => ({
  id: b.id, clinicId: b.clinicId, name: b.name, branchCode: b.branchCode, branchType: b.branchType,
  email: b.email, phone: b.phone, address: b.address, addressLine2: b.addressLine2, postalCode: b.postalCode,
  city: b.city, state: b.state, country: b.country, status: b.status, managerUserId: b.managerUserId,
  manager: b.manager ? { id: b.manager.id, name: b.manager.name, email: b.manager.email, status: b.manager.status } : null,
  createdAt: b.createdAt, updatedAt: b.updatedAt,
});

function visibleBranchIds(scope) {
  return scope.allBranches ? null : scope.branchIds;
}

/** Employee assignment dropdown: only active branches the current membership may manage. */
async function listBranches(ctx, scope) {
  const where = { clinicId: ctx.clinicId, status: 'active' };
  const ids = visibleBranchIds(scope);
  if (ids) where.id = { [Op.in]: ids };
  const branches = await Branch.findAll({ where, order: [['name', 'ASC']] });
  return branches.map(serialize);
}

function minutes(value) {
  const [h, m, s = '0'] = String(value).split(':');
  return Number(h) * 60 + Number(m) + Number(s) / 60;
}

function validateHours(hours) {
  const days = new Set();
  for (const day of hours || []) {
    if (days.has(day.dayOfWeek)) throw badRequest('Each weekday can only be configured once', { code: 'INVALID_WORKING_HOURS' });
    days.add(day.dayOfWeek);
    const sessions = [...(day.sessions || [])].sort((a, b) => minutes(a.startTime) - minutes(b.startTime));
    for (let i = 0; i < sessions.length; i += 1) {
      if (minutes(sessions[i].endTime) <= minutes(sessions[i].startTime)) {
        throw badRequest('Each working session must end after it starts', { code: 'INVALID_WORKING_HOURS' });
      }
      if (i > 0 && minutes(sessions[i].startTime) < minutes(sessions[i - 1].endTime)) {
        throw badRequest('Working sessions on the same day cannot overlap', { code: 'WORKING_HOURS_OVERLAP' });
      }
    }
  }
}

async function replaceWorkingHours(branchId, hours, transaction) {
  validateHours(hours);
  await BranchWorkingHour.destroy({ where: { branchId }, transaction });
  const rows = (hours || []).flatMap((day) => day.sessions.map((session, sessionIndex) => ({
    branchId, dayOfWeek: day.dayOfWeek, sessionIndex, startTime: session.startTime, endTime: session.endTime,
  })));
  if (rows.length) await BranchWorkingHour.bulkCreate(rows, { transaction });
}

async function replaceHolidays(branchId, holidays, transaction) {
  const dates = (holidays || []).map((h) => h.date);
  if (new Set(dates).size !== dates.length) throw badRequest('Holiday dates must be unique', { code: 'DUPLICATE_HOLIDAY' });
  for (const date of dates) {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw badRequest('Holiday date is not a valid calendar date', { code: 'INVALID_HOLIDAY_DATE' });
    }
  }
  await BranchHoliday.destroy({ where: { branchId }, transaction });
  if (holidays?.length) await BranchHoliday.bulkCreate(holidays.map((h) => ({ ...h, branchId })), { transaction });
}

async function validateManager(clinicId, managerUserId, transaction) {
  if (managerUserId === null || managerUserId === undefined) return null;
  const membership = await ClinicMembership.findOne({
    where: { userId: managerUserId, clinicId, status: MEMBERSHIP_STATUS.ACTIVE },
    include: [{ model: User, as: 'user' }, { model: Role, as: 'role' }],
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  if (!membership || !membership.user || membership.user.status !== USER_STATUS.ACTIVE) {
    throw badRequest('Branch manager must be an active employee of this clinic', { code: 'INVALID_BRANCH_MANAGER' });
  }
  const held = new Set(await permissionService.permissionsOfRole(membership.roleId));
  if (!held.has('branches.view') || !held.has('employees.view')) {
    throw badRequest('Branch manager must have branch and employee viewing permissions', { code: 'BRANCH_MANAGER_PERMISSIONS_REQUIRED' });
  }
  return membership;
}

async function setManager(branch, managerUserId, actor, transaction) {
  if (branch.managerUserId === managerUserId) return;
  const next = await validateManager(branch.clinicId, managerUserId, transaction);
  const now = new Date();
  await BranchManagerAssignment.update(
    { endedAt: now },
    { where: { branchId: branch.id, endedAt: null }, transaction }
  );
  if (next) {
    // A manager's branch scope is explicit; assigning a manager gives access to this branch only.
    await UserBranch.findOrCreate({
      where: { userId: next.userId, clinicId: branch.clinicId, branchId: branch.id },
      defaults: { userId: next.userId, clinicId: branch.clinicId, branchId: branch.id },
      transaction,
    });
    await BranchManagerAssignment.create({ branchId: branch.id, userId: next.userId, assignedBy: actor.id, startedAt: now }, { transaction });
  }
  await branch.update({ managerUserId: next ? next.userId : null }, { transaction });
}

function isDuplicateCode(error) {
  return error && (error.name === 'SequelizeUniqueConstraintError' || error.original?.code === 'ER_DUP_ENTRY');
}

async function createBranch(req, ctx, actor, data) {
  await platformSubscriptions.ensureClinicLimit(ctx.clinicId, 'maxBranches');
  try {
    const branch = await sequelize.transaction(async (transaction) => {
      const existing = await Branch.findOne({ where: { clinicId: ctx.clinicId, branchCode: data.branchCode }, transaction, lock: transaction.LOCK.UPDATE });
      if (existing) throw conflict('A branch with this code already exists', { code: 'BRANCH_CODE_TAKEN' });
      const branchFields = ['name', 'branchCode', 'branchType', 'email', 'phone', 'address', 'addressLine2', 'postalCode', 'city', 'state', 'country'];
      const created = await Branch.create({
        ...Object.fromEntries(branchFields.filter((key) => data[key] !== undefined).map((key) => [key, data[key] || null])),
        clinicId: ctx.clinicId,
        managerUserId: null,
      }, { transaction });
      if (data.managerUserId) await setManager(created, data.managerUserId, actor, transaction);
      await replaceWorkingHours(created.id, data.workingHours, transaction);
      await replaceHolidays(created.id, data.holidays, transaction);
      await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.BRANCH_CREATED, entityType: 'branch', entityId: created.id, req, metadata: { branchCode: created.branchCode, managerUserId: data.managerUserId || null }, transaction });
      if (data.managerUserId) {
        await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.BRANCH_MANAGER_ASSIGNED, entityType: 'branch', entityId: created.id, req, metadata: { managerUserId: data.managerUserId }, transaction });
      }
      return Branch.findByPk(created.id, { include: [{ model: User, as: 'manager', attributes: safeUser }], transaction });
    });
    return serialize(branch);
  } catch (error) {
    if (isDuplicateCode(error)) throw conflict('A branch with this code already exists', { code: 'BRANCH_CODE_TAKEN' });
    throw error;
  }
}

async function updateBranch(req, ctx, actor, branchId, data) {
  const patch = {};
  ['name', 'branchType', 'email', 'phone', 'address', 'addressLine2', 'postalCode', 'city', 'state', 'country'].forEach((key) => {
    if (data[key] !== undefined) patch[key] = data[key] || null;
  });
  try {
    const updated = await sequelize.transaction(async (transaction) => {
      const branch = await Branch.findOne({
        where: { id: branchId, clinicId: ctx.clinicId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!branch) throw notFound('Branch not found');
      await branch.update(patch, { transaction });
      if (data.managerUserId !== undefined) {
        const previousManagerId = branch.managerUserId;
        await setManager(branch, data.managerUserId, actor, transaction);
        if (previousManagerId !== branch.managerUserId) {
          await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.BRANCH_MANAGER_ASSIGNED, entityType: 'branch', entityId: branch.id, req, metadata: { previousManagerId, managerUserId: branch.managerUserId }, transaction });
        }
      }
      if (data.workingHours !== undefined) await replaceWorkingHours(branch.id, data.workingHours, transaction);
      if (data.holidays !== undefined) await replaceHolidays(branch.id, data.holidays, transaction);
      await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.BRANCH_UPDATED, entityType: 'branch', entityId: branch.id, req, metadata: { fields: Object.keys(data) }, transaction });
      return Branch.findByPk(branch.id, { include: [{ model: User, as: 'manager', attributes: safeUser }], transaction });
    });
    return serialize(updated);
  } catch (error) {
    if (isDuplicateCode(error)) throw conflict('A branch with this code already exists', { code: 'BRANCH_CODE_TAKEN' });
    throw error;
  }
}

async function setBranchStatus(req, ctx, actor, branchId, status) {
  const branch = await sequelize.transaction(async (transaction) => {
    const current = await Branch.findOne({
      where: { id: branchId, clinicId: ctx.clinicId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!current) throw notFound('Branch not found');
    if (current.status === status) return current;
    const previousStatus = current.status;
    await current.update({ status }, { transaction });
    const action = status === 'inactive' ? AUDIT.BRANCH_DEACTIVATED : AUDIT.BRANCH_REACTIVATED;
    await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action, entityType: 'branch', entityId: current.id, req, metadata: { from: previousStatus, to: status }, transaction });
    return current;
  });
  return serialize(branch);
}

async function assignmentStats(clinicId, branchIds) {
  if (!branchIds.length) return new Map();
  const [assignments, memberships] = await Promise.all([
    UserBranch.findAll({ where: { clinicId, branchId: { [Op.in]: branchIds } }, attributes: ['branchId', 'userId'] }),
    ClinicMembership.findAll({
      where: { clinicId, status: MEMBERSHIP_STATUS.ACTIVE },
      attributes: ['userId'],
      include: [{ model: Role, as: 'role', attributes: ['slug'] }],
    }),
  ]);
  const active = new Map(memberships.map((m) => [m.userId, m.role?.slug]));
  const counts = new Map(branchIds.map((id) => [id, { employees: 0, doctors: 0 }]));
  assignments.forEach((a) => {
    const slug = active.get(a.userId);
    if (!slug) return;
    const row = counts.get(a.branchId);
    if (!row) return;
    row.employees += 1;
    if (slug === 'doctor') row.doctors += 1;
  });
  return counts;
}

async function listManagedBranches(ctx, scope, query) {
  const where = { clinicId: ctx.clinicId };
  const ids = visibleBranchIds(scope);
  if (ids) where.id = { [Op.in]: ids };
  if (query.status) where.status = query.status;
  if (query.city) where.city = { [Op.like]: `%${query.city.replace(/[%_]/g, '\\$&')}%` };
  if (query.search) {
    const like = `%${query.search.replace(/[%_]/g, '\\$&')}%`;
    where[Op.or] = [
      { name: { [Op.like]: like } }, { branchCode: { [Op.like]: like } }, { email: { [Op.like]: like } },
      { phone: { [Op.like]: like } }, { address: { [Op.like]: like } }, { city: { [Op.like]: like } },
    ];
  }
  const { rows, count } = await Branch.findAndCountAll({
    where,
    include: [{ model: User, as: 'manager', attributes: safeUser }],
    order: [[query.sortBy || 'name', query.sortOrder || 'ASC'], ['id', 'ASC']],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
    distinct: true,
  });
  const stats = await assignmentStats(ctx.clinicId, rows.map((b) => b.id));
  return { branches: rows.map((b) => ({ ...serialize(b), ...(stats.get(b.id) || { employees: 0, doctors: 0 }) })), total: count, page: query.page, limit: query.limit };
}

async function getBranch(ctx, branchId) {
  const branch = await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId }, include: [{ model: User, as: 'manager', attributes: safeUser }] });
  if (!branch) throw notFound('Branch not found');
  const [hours, clinicHours, holidays, assignments, managerHistory, activity, appointmentRows] = await Promise.all([
    BranchWorkingHour.findAll({ where: { branchId }, order: [['dayOfWeek', 'ASC'], ['sessionIndex', 'ASC']] }),
    ClinicWorkingHour.findAll({ where: { clinicId: ctx.clinicId }, order: [['dayOfWeek', 'ASC'], ['sessionIndex', 'ASC']] }),
    BranchHoliday.findAll({ where: { branchId }, order: [['date', 'ASC']] }),
    UserBranch.findAll({ where: { clinicId: ctx.clinicId, branchId }, attributes: ['userId'] }),
    BranchManagerAssignment.findAll({ where: { branchId }, include: [{ model: User, as: 'manager', attributes: safeUser }, { model: User, as: 'assigner', attributes: ['id', 'name'] }], order: [['startedAt', 'DESC']], limit: 20 }),
    AuditLog.findAll({ where: { clinicId: ctx.clinicId, entityType: 'branch', entityId: String(branchId) }, attributes: ['action', 'createdAt', 'metadata'], include: [{ model: User, as: 'user', attributes: ['id', 'name'] }], order: [['createdAt', 'DESC']], limit: 20 }),
    ClinicAppointment.findAll({ where: { clinicId: ctx.clinicId, branchId }, attributes: ['id', 'appointmentDate', 'startTime', 'endTime', 'status'], include: [{ model: ClinicPatient, as: 'patient', attributes: ['id', 'patientNumber', 'firstName', 'lastName'] }, { model: ClinicMembership, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['name'] }] }], order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']], limit: 20 }),
  ]);
  const userIds = assignments.map((a) => a.userId);
  const members = userIds.length ? await ClinicMembership.findAll({
    where: { clinicId: ctx.clinicId, userId: { [Op.in]: userIds } },
    include: [{ model: User, as: 'user', attributes: safeUser }, { model: Role, as: 'role', attributes: ['slug', 'name'] }],
  }) : [];
  const activeMembers = members.filter((m) => m.status === MEMBERSHIP_STATUS.ACTIVE && m.user && m.user.status === USER_STATUS.ACTIVE);
  const employees = activeMembers.map((m) => ({ membershipId: m.id, ...m.user.toSafeJSON(), role: m.role?.slug, roleName: m.role?.name }));
  const workingHours = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    sessions: hours.filter((h) => h.dayOfWeek === dayOfWeek).map((h) => ({ startTime: h.startTime, endTime: h.endTime })),
  }));
  const useBranchHours = hours.length > 0;
  const effectiveSource = useBranchHours ? hours : clinicHours;
  const effectiveWorkingHours = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    sessions: effectiveSource.filter((h) => h.dayOfWeek === dayOfWeek).map((h) => ({ startTime: h.startTime, endTime: h.endTime })),
  }));
  return {
    branch: { ...serialize(branch), workingHours, effectiveWorkingHours, workingHoursSource: useBranchHours ? 'branch' : (clinicHours.length ? 'clinic' : 'unconfigured'), holidays, employees, doctors: employees.filter((e) => e.role === 'doctor') },
    managerHistory: managerHistory.map((r) => ({ manager: r.manager ? { id: r.manager.id, name: r.manager.name, email: r.manager.email } : null, assignedBy: r.assigner?.name || null, startedAt: r.startedAt, endedAt: r.endedAt })),
    activity: activity.map((entry) => ({ action: entry.action, at: entry.createdAt, actor: entry.user?.name || 'System', metadata: entry.metadata })),
    appointments: { available: true, items: appointmentRows },
  };
}

module.exports = { listBranches, listManagedBranches, createBranch, updateBranch, setBranchStatus, getBranch };
