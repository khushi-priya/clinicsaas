'use strict';

const { Op } = require('sequelize');
const { sequelize, ClinicMembership, User, Role, DoctorProfile, DoctorBranchSetting, DoctorSchedule, DoctorLeave, ClinicAppointment, UserBranch, Branch } = require('../models');
const audit = require('./auditService');
const { badRequest, forbidden, notFound } = require('../utils/errors');
const { AUDIT, MEMBERSHIP_STATUS } = require('../utils/constants');

function timeMinutes(value) {
  const [hours, minutes] = String(value).split(':').map(Number);
  return hours * 60 + minutes;
}

function validateSchedules(schedules, branchIds, branchSettings) {
  const seen = new Set();
  for (const schedule of schedules) {
    if (!branchIds.includes(schedule.branchId)) throw badRequest('A doctor schedule must use one of the doctor\'s assigned branches', { code: 'INVALID_DOCTOR_BRANCH' });
    const key = `${schedule.branchId}:${schedule.dayOfWeek}`;
    if (seen.has(key)) throw badRequest('Each day can only have one schedule group per branch', { code: 'DUPLICATE_DOCTOR_SCHEDULE' });
    seen.add(key);
    const sessions = [...schedule.sessions].sort((a, b) => timeMinutes(a.startTime) - timeMinutes(b.startTime));
    for (let index = 0; index < sessions.length; index += 1) {
      if (timeMinutes(sessions[index].endTime) <= timeMinutes(sessions[index].startTime)) throw badRequest('A doctor schedule session must end after it starts', { code: 'INVALID_DOCTOR_SCHEDULE' });
      if (index && timeMinutes(sessions[index].startTime) < timeMinutes(sessions[index - 1].endTime)) throw badRequest('Doctor schedule sessions cannot overlap', { code: 'DOCTOR_SCHEDULE_OVERLAP' });
    }
  }
  if (branchSettings.some((row) => !branchIds.includes(row.branchId))) throw badRequest('Branch settings must belong to an assigned branch', { code: 'INVALID_DOCTOR_BRANCH' });
  if (new Set(branchSettings.map((row) => row.branchId)).size !== branchSettings.length) throw badRequest('Branch settings must be unique', { code: 'DUPLICATE_DOCTOR_BRANCH_SETTING' });
}

async function accessibleDoctor(ctx, membershipId, branchScope, transaction) {
  const membership = await ClinicMembership.findOne({
    where: { id: membershipId, clinicId: ctx.clinicId, status: { [Op.ne]: MEMBERSHIP_STATUS.REMOVED } },
    include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'mobile', 'status'] }, { model: Role, as: 'role', attributes: ['id', 'slug', 'name'], where: { slug: 'doctor' }, required: true }, { model: DoctorProfile, as: 'doctorProfile' }],
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  if (!membership) throw notFound('Doctor not found');
  if (branchScope && !branchScope.allBranches) {
    const assignment = await UserBranch.count({ where: { userId: membership.userId, clinicId: ctx.clinicId, branchId: { [Op.in]: branchScope.branchIds } }, transaction });
    if (!assignment) throw notFound('Doctor not found');
  }
  return membership;
}

async function decorate(memberships, clinicId) {
  if (!memberships.length) return [];
  const ids = memberships.map((item) => item.id);
  const [userBranches, branchSettings, schedules, leaves] = await Promise.all([
    UserBranch.findAll({ where: { clinicId, userId: { [Op.in]: memberships.map((item) => item.userId) } }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name', 'branchCode', 'status'] }] }),
    DoctorBranchSetting.findAll({ where: { clinicId, membershipId: { [Op.in]: ids } }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name', 'branchCode'] }] }),
    DoctorSchedule.findAll({ where: { clinicId, membershipId: { [Op.in]: ids } }, order: [['branchId', 'ASC'], ['dayOfWeek', 'ASC'], ['sessionIndex', 'ASC']] }),
    DoctorLeave.findAll({ where: { clinicId, membershipId: { [Op.in]: ids } }, order: [['startDate', 'ASC'], ['id', 'ASC'] ] }),
  ]);
  const branchesByUser = new Map();
  userBranches.forEach((item) => {
    if (!item.branch) return;
    if (!branchesByUser.has(item.userId)) branchesByUser.set(item.userId, []);
    branchesByUser.get(item.userId).push(item.branch);
  });
  return memberships.map((membership) => {
    const settings = branchSettings.filter((item) => item.membershipId === membership.id);
    const slots = schedules.filter((item) => item.membershipId === membership.id);
    const doctorLeaves = leaves.filter((item) => item.membershipId === membership.id);
    return {
      membershipId: membership.id,
      userId: membership.userId,
      name: membership.user?.name,
      email: membership.user?.email,
      mobile: membership.user?.mobile,
      accountStatus: membership.user?.status,
      membershipStatus: membership.status,
      profile: membership.doctorProfile ? {
        qualifications: membership.doctorProfile.qualifications,
        specialities: membership.doctorProfile.specialities || [],
        registrationNumber: membership.doctorProfile.registrationNumber,
        experienceYears: membership.doctorProfile.experienceYears,
        biography: membership.doctorProfile.biography,
      } : null,
      branches: branchesByUser.get(membership.userId) || [],
      branchSettings: settings.map((item) => ({ branchId: item.branchId, branchName: item.branch?.name, consultationFee: item.consultationFee === null ? null : Number(item.consultationFee), slotMinutes: item.slotMinutes })),
      schedules: slots.map((item) => ({ branchId: item.branchId, dayOfWeek: item.dayOfWeek, sessionIndex: item.sessionIndex, startTime: item.startTime, endTime: item.endTime, slotMinutes: item.slotMinutes })),
      leaves: doctorLeaves.map((item) => ({ id: item.id, branchId: item.branchId, startDate: item.startDate, endDate: item.endDate, reason: item.reason, status: item.status })),
    };
  });
}

async function listDoctors(ctx, branchScope, { search, status, page, limit }, permissions) {
  const where = { clinicId: ctx.clinicId, status: status || { [Op.ne]: MEMBERSHIP_STATUS.REMOVED } };
  if (!branchScope.allBranches) {
    const rows = branchScope.branchIds.length ? await UserBranch.findAll({ where: { clinicId: ctx.clinicId, branchId: { [Op.in]: branchScope.branchIds } }, attributes: ['userId'], raw: true }) : [];
    where.userId = { [Op.in]: [...new Set(rows.map((row) => row.userId))] };
  }
  const userWhere = search ? { [Op.or]: [
    { name: { [Op.like]: `%${search.replace(/[%_]/g, '\\$&')}%` } },
    { email: { [Op.like]: `%${search.replace(/[%_]/g, '\\$&')}%` } },
    { mobile: { [Op.like]: `%${search.replace(/[%_]/g, '\\$&')}%` } },
  ] } : undefined;
  const { rows, count } = await ClinicMembership.findAndCountAll({
    where,
    include: [
      { model: User, as: 'user', attributes: ['id', 'name', 'email', 'mobile', 'status'], where: userWhere, required: true },
      { model: Role, as: 'role', attributes: [], where: { slug: 'doctor' }, required: true },
      { model: DoctorProfile, as: 'doctorProfile' },
    ],
    order: [['id', 'DESC']], limit, offset: (page - 1) * limit, distinct: true,
  });
  const items = await decorate(rows, ctx.clinicId);
  const allowed = branchScope.allBranches ? null : new Set(branchScope.branchIds);
  const canViewSchedule = permissions?.has('doctor_schedule.view') || permissions?.has('doctor_schedule.manage');
  const visible = items.map((item) => ({
    ...item,
    branches: allowed ? item.branches.filter((branch) => allowed.has(branch.id)) : item.branches,
    branchSettings: allowed ? item.branchSettings.filter((setting) => allowed.has(setting.branchId)) : item.branchSettings,
    schedules: canViewSchedule ? (allowed ? item.schedules.filter((schedule) => allowed.has(schedule.branchId)) : item.schedules) : [],
    leaves: canViewSchedule ? (allowed ? item.leaves.filter((leave) => allowed.has(leave.branchId)) : item.leaves) : [],
  }));
  return { items: visible, total: count, page, limit };
}

async function getDoctor(ctx, membershipId, branchScope, permissions) {
  const membership = await accessibleDoctor(ctx, membershipId, branchScope);
  const [doctor] = await decorate([membership], ctx.clinicId);
  const allowed = branchScope.allBranches ? null : new Set(branchScope.branchIds);
  const canViewSchedule = permissions?.has('doctor_schedule.view') || permissions?.has('doctor_schedule.manage');
  return {
    ...doctor,
    branches: allowed ? doctor.branches.filter((branch) => allowed.has(branch.id)) : doctor.branches,
    branchSettings: allowed ? doctor.branchSettings.filter((setting) => allowed.has(setting.branchId)) : doctor.branchSettings,
    schedules: canViewSchedule ? (allowed ? doctor.schedules.filter((schedule) => allowed.has(schedule.branchId)) : doctor.schedules) : [],
    leaves: canViewSchedule ? (allowed ? doctor.leaves.filter((leave) => allowed.has(leave.branchId)) : doctor.leaves) : [],
  };
}

async function createLeave(req, ctx, membershipId, branchScope, input) {
  if (input.endDate < input.startDate) throw badRequest('Leave end date must be on or after its start date', { code: 'INVALID_DOCTOR_LEAVE' });
  await sequelize.transaction(async (transaction) => {
    const membership = await accessibleDoctor(ctx, membershipId, branchScope, transaction);
    if (branchScope && !branchScope.allBranches && !branchScope.branchIds.includes(input.branchId)) throw forbidden('You cannot manage leave for this branch', { code: 'BRANCH_FORBIDDEN' });
    const assigned = await UserBranch.count({ where: { userId: membership.userId, clinicId: ctx.clinicId, branchId: input.branchId }, transaction });
    const branch = await Branch.findOne({ where: { id: input.branchId, clinicId: ctx.clinicId, status: 'active' }, transaction, lock: transaction.LOCK.UPDATE });
    if (!assigned || !branch) throw badRequest('Select an active branch assigned to this doctor', { code: 'INVALID_DOCTOR_BRANCH' });
    const booked = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, doctorMembershipId: membershipId, branchId: input.branchId, appointmentDate: { [Op.between]: [input.startDate, input.endDate] }, status: { [Op.in]: ['booked', 'confirmed', 'checked_in'] } }, transaction, lock: transaction.LOCK.UPDATE });
    if (booked) throw badRequest('This leave overlaps an existing appointment. Reschedule or cancel affected appointments first.', { code: 'DOCTOR_LEAVE_HAS_APPOINTMENTS' });
    const overlap = await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId, branchId: input.branchId, status: 'active', startDate: { [Op.lte]: input.endDate }, endDate: { [Op.gte]: input.startDate } }, transaction, lock: transaction.LOCK.UPDATE });
    if (overlap) throw badRequest('This leave overlaps an existing active leave for this doctor and branch', { code: 'DOCTOR_LEAVE_OVERLAP' });
    const leave = await DoctorLeave.create({ clinicId: ctx.clinicId, membershipId, branchId: input.branchId, startDate: input.startDate, endDate: input.endDate, reason: input.reason || null }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'doctor.leave.created', entityType: 'doctor_leave', entityId: leave.id, req, metadata: { membershipId, branchId: input.branchId, startDate: input.startDate, endDate: input.endDate }, transaction });
  });
  return getDoctor(ctx, membershipId, branchScope, ctx.permissions);
}

async function cancelLeave(req, ctx, membershipId, leaveId, branchScope) {
  await sequelize.transaction(async (transaction) => {
    await accessibleDoctor(ctx, membershipId, branchScope, transaction);
    const leave = await DoctorLeave.findOne({ where: { id: leaveId, clinicId: ctx.clinicId, membershipId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!leave || (branchScope && !branchScope.allBranches && !branchScope.branchIds.includes(leave.branchId))) throw notFound('Doctor leave not found');
    if (leave.status !== 'active') throw badRequest('This leave has already been cancelled', { code: 'DOCTOR_LEAVE_CANCELLED' });
    await leave.update({ status: 'cancelled' }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'doctor.leave.cancelled', entityType: 'doctor_leave', entityId: leave.id, req, metadata: { membershipId, branchId: leave.branchId }, transaction });
  });
  return getDoctor(ctx, membershipId, branchScope, ctx.permissions);
}

async function updateDoctor(req, ctx, membershipId, branchScope, body) {
  validateSchedules(body.schedules, body.branchIds, body.branchSettings);
  const distinctIds = [...new Set(body.branchIds)];
  if (distinctIds.length !== body.branchIds.length || !distinctIds.length) throw badRequest('Assign the doctor to at least one unique branch', { code: 'INVALID_DOCTOR_BRANCH' });
  if (!branchScope.allBranches && distinctIds.some((id) => !branchScope.branchIds.includes(id))) throw forbidden('You cannot assign this doctor to a branch you cannot access', { code: 'BRANCH_FORBIDDEN' });
  const branches = await Branch.findAll({ where: { id: { [Op.in]: distinctIds }, clinicId: ctx.clinicId, status: 'active' }, attributes: ['id'] });
  if (branches.length !== distinctIds.length) throw badRequest('One or more branches are invalid', { code: 'INVALID_DOCTOR_BRANCH' });

  await sequelize.transaction(async (transaction) => {
    const membership = await accessibleDoctor(ctx, membershipId, branchScope, transaction);
    const old = await UserBranch.findAll({ where: { userId: membership.userId, clinicId: ctx.clinicId }, attributes: ['branchId'], raw: true, transaction });
    const profileValues = {
      clinicId: ctx.clinicId, membershipId,
      qualifications: body.qualifications || null,
      specialities: body.specialities,
      registrationNumber: body.registrationNumber || null,
      experienceYears: body.experienceYears ?? null,
      biography: body.biography || null,
    };
    await DoctorProfile.upsert(profileValues, { transaction });
    const inScope = branchScope.allBranches ? null : branchScope.branchIds;
    await UserBranch.destroy({ where: { userId: membership.userId, clinicId: ctx.clinicId, ...(inScope ? { branchId: { [Op.in]: inScope } } : {}) }, transaction });
    await UserBranch.bulkCreate(distinctIds.map((branchId) => ({ userId: membership.userId, clinicId: ctx.clinicId, branchId })), { transaction, ignoreDuplicates: true });
    await DoctorBranchSetting.destroy({ where: { clinicId: ctx.clinicId, membershipId, ...(inScope ? { branchId: { [Op.in]: inScope } } : {}) }, transaction });
    if (body.branchSettings.length) await DoctorBranchSetting.bulkCreate(body.branchSettings.map((item) => ({ ...item, clinicId: ctx.clinicId, membershipId })), { transaction });
    await DoctorSchedule.destroy({ where: { clinicId: ctx.clinicId, membershipId, ...(inScope ? { branchId: { [Op.in]: inScope } } : {}) }, transaction });
    const scheduleRows = body.schedules.flatMap((day) => day.sessions.map((session, sessionIndex) => ({
      clinicId: ctx.clinicId, membershipId, branchId: day.branchId, dayOfWeek: day.dayOfWeek, sessionIndex,
      startTime: session.startTime, endTime: session.endTime,
      slotMinutes: session.slotMinutes || body.branchSettings.find((item) => item.branchId === day.branchId)?.slotMinutes || 15,
    })));
    if (scheduleRows.length) await DoctorSchedule.bulkCreate(scheduleRows, { transaction });
    await audit.log({
      userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.DOCTOR_PROFILE_UPDATED, entityType: 'membership', entityId: membershipId, req,
        metadata: { previousBranchIds: old.map((row) => row.branchId), branchIds: [...new Set([...old.map((row) => row.branchId).filter((id) => inScope && !inScope.includes(id)), ...distinctIds])], scheduleCount: scheduleRows.length }, transaction,
    });
  });
  return getDoctor(ctx, membershipId, branchScope, ctx.permissions);
}

module.exports = { listDoctors, getDoctor, updateDoctor, createLeave, cancelLeave };
