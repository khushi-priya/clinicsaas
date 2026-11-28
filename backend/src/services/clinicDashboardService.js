'use strict';

const { Op } = require('sequelize');
const { Branch, BranchWorkingHour, ClinicWorkingHour, ClinicMembership, DoctorProfile, UserBranch, User, Role, AuditLog, ClinicInvoice, ClinicInvoicePayment } = require('../models');
const { MEMBERSHIP_STATUS, USER_STATUS } = require('../utils/constants');
const localMediaStorage = require('./localMediaStorage');
const operations = require('./clinicOperationsService');

const unavailable = (reason = 'module_not_implemented') => ({ available: false, reason });

function localDateParts(date, timeZone) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map((part) => [part.type, part.value]));
}
function localMidnightUtc(parts, timeZone) {
  const localAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(localAsUtc)).map((part) => [part.type, part.value]));
  const representedUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return new Date(localAsUtc - (representedUtc - localAsUtc));
}
function addLocalCalendarDays(parts, days) {
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

async function getOverview(ctx, branchScope, selectedBranch = null) {
  const { clinic, permissions } = ctx;
  const scopedIds = selectedBranch ? [selectedBranch.id] : branchScope.branchIds;
  const branchWhere = { clinicId: clinic.id, status: 'active' };
  if (!branchScope.allBranches || selectedBranch) branchWhere.id = { [Op.in]: scopedIds };
  const branches = await Branch.findAll({ where: branchWhere, attributes: ['id', 'name', 'branchCode', 'city'], order: [['name', 'ASC']] });
  const visibleBranchIds = branches.map((branch) => branch.id);
  const memberWhere = { clinicId: clinic.id, status: MEMBERSHIP_STATUS.ACTIVE };
  if (!branchScope.allBranches || selectedBranch) {
    const assignmentRows = visibleBranchIds.length ? await UserBranch.findAll({
      where: { clinicId: clinic.id, branchId: { [Op.in]: visibleBranchIds } }, attributes: ['userId'], raw: true,
    }) : [];
    memberWhere.userId = { [Op.in]: [...new Set(assignmentRows.map((row) => row.userId))] };
  }

  let revenueToday = unavailable('permission_required');
  let revenueMonth = unavailable('permission_required');
  let pendingPayments = unavailable('permission_required');
  if (permissions.has('billing.view')) {
    const zone = clinic.timeZone || 'UTC';
    const todayParts = localDateParts(new Date(), zone);
    const todayStart = localMidnightUtc(todayParts, zone);
    const tomorrowStart = localMidnightUtc(addLocalCalendarDays(todayParts, 1), zone);
    const monthStart = localMidnightUtc({ ...todayParts, day: 1 }, zone);
    const paymentScope = { clinicId: clinic.id };
    const invoiceScope = { clinicId: clinic.id, status: { [Op.in]: ['unpaid', 'partial'] } };
    if (!branchScope.allBranches || selectedBranch) {
      const ids = selectedBranch ? [selectedBranch.id] : visibleBranchIds;
      paymentScope.branchId = { [Op.in]: ids };
      invoiceScope.branchId = { [Op.in]: ids };
    }
    const [todayPayments, monthPayments, dueInvoices] = await Promise.all([
      ClinicInvoicePayment.findAll({ where: { ...paymentScope, receivedAt: { [Op.gte]: todayStart, [Op.lt]: tomorrowStart } }, attributes: ['amount'] }),
      ClinicInvoicePayment.findAll({ where: { ...paymentScope, receivedAt: { [Op.gte]: monthStart } }, attributes: ['amount'] }),
      ClinicInvoice.findAll({ where: invoiceScope, attributes: ['total', 'paidAmount'] }),
    ]);
    const total = (rows) => Math.round(rows.reduce((sum, row) => sum + Number(row.amount), 0) * 100) / 100;
    revenueToday = { available: true, value: total(todayPayments), note: `Payments recorded today (${zone}).` };
    revenueMonth = { available: true, value: total(monthPayments), note: `Payments recorded this month (${zone}).` };
    pendingPayments = { available: true, value: Math.round(dueInvoices.reduce((sum, row) => sum + Math.max(0, Number(row.total) - Number(row.paidAmount)), 0) * 100) / 100 };
  }
  const summary = { patients: unavailable(), appointments: unavailable(), revenueToday, revenueMonth, pendingPayments };
  if (permissions.has('patients.view') || permissions.has('appointments.view')) {
    const operationalMetrics = await operations.dashboard(ctx, visibleBranchIds, branchScope);
    if (permissions.has('patients.view')) summary.patients = operationalMetrics.patients;
    if (permissions.has('appointments.view')) summary.appointments = operationalMetrics.appointments;
  }
  let activeDoctors = unavailable('permission_required');
  let activeEmployees = unavailable('permission_required');
  let doctorProfiles = unavailable('permission_required');
  if (permissions.has('employees.view')) {
    const commonIncludes = [{ model: User, as: 'user', attributes: [], where: { status: USER_STATUS.ACTIVE }, required: true }];
    const doctors = await ClinicMembership.count({
      where: memberWhere,
      include: [...commonIncludes, { model: Role, as: 'role', attributes: [], where: { slug: 'doctor' }, required: true }],
      distinct: true,
    });
    const employees = await ClinicMembership.count({
      where: memberWhere,
      include: [...commonIncludes, { model: Role, as: 'role', attributes: [], where: { slug: { [Op.ne]: 'clinic_owner' } }, required: true }],
      distinct: true,
    });
    activeDoctors = { available: true, value: doctors, note: 'Active clinic employee accounts assigned to the doctor role.' };
    activeEmployees = { available: true, value: employees };
    const profiles = await DoctorProfile.findAll({
      where: { clinicId: clinic.id },
      include: [{
        model: ClinicMembership, as: 'membership', where: memberWhere, required: true,
        include: [
          { model: Role, as: 'role', attributes: [], where: { slug: 'doctor' }, required: true },
          { model: User, as: 'user', attributes: [], where: { status: USER_STATUS.ACTIVE }, required: true },
        ],
      }],
      attributes: ['qualifications', 'specialities'],
    });
    const completeProfiles = profiles.filter((profile) => Boolean(profile.qualifications) && Array.isArray(profile.specialities) && profile.specialities.length > 0).length;
    doctorProfiles = { available: true, complete: doctors > 0 && completeProfiles === doctors, configured: completeProfiles, total: doctors };
  }

  let setup = {
    clinicProfile: unavailable('permission_required'),
    branchConfiguration: { available: true, complete: visibleBranchIds.length > 0, value: visibleBranchIds.length },
    workingHours: unavailable('not_configured'),
    employeeAccounts: activeEmployees.available ? { available: true, complete: activeEmployees.value > 0, value: activeEmployees.value } : unavailable('permission_required'),
    doctorProfiles,
    clinicSettings: unavailable('permission_required'),
  };
  if (permissions.has('clinic.settings.view')) {
    const fields = ['name', 'email', 'mobile', 'address', 'city', 'state', 'country', 'speciality'];
    const complete = fields.every((field) => Boolean(clinic[field]));
    setup.clinicProfile = { available: true, complete };
  }
  if (permissions.has('clinic.settings.view')) {
    const configured = Boolean(clinic.timeZone && clinic.currency && clinic.dateFormat);
    setup.clinicSettings = { available: true, complete: configured };
  }
  const [workingHoursCount, clinicHoursCount] = await Promise.all([
    visibleBranchIds.length ? BranchWorkingHour.count({ where: { branchId: { [Op.in]: visibleBranchIds } } }) : 0,
    permissions.has('clinic.settings.view') ? ClinicWorkingHour.count({ where: { clinicId: clinic.id } }) : 0,
  ]);
  setup.workingHours = { available: permissions.has('clinic.settings.view') || permissions.has('branches.view'), configuredBranches: new Set(
    workingHoursCount ? (await BranchWorkingHour.findAll({ where: { branchId: { [Op.in]: visibleBranchIds } }, attributes: ['branchId'], group: ['branchId'], raw: true })).map((row) => row.branchId) : []
  ).size,
    clinicDefaultConfigured: clinicHoursCount > 0,
    complete: workingHoursCount > 0 || clinicHoursCount > 0,
  };

  let recentActivity = unavailable('permission_required');
  if (permissions.has('clinic.settings.view') || permissions.has('branches.view') || permissions.has('employees.view') || permissions.has('roles.view')) {
    const logs = await AuditLog.findAll({
      where: { clinicId: clinic.id },
      include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
      attributes: ['id', 'action', 'entityType', 'entityId', 'metadata', 'createdAt', 'userId'],
      order: [['createdAt', 'DESC']],
      limit: 50,
    });
    const selectedId = selectedBranch ? Number(selectedBranch.id) : null;
    const allowedBranchIds = new Set(visibleBranchIds.map(Number));
    const visibleLogs = logs.filter((log) => {
      if (selectedId && log.entityType === 'branch' && Number(log.entityId) === selectedId) return true;
      const branchIds = log.metadata && Array.isArray(log.metadata.branchIds) ? log.metadata.branchIds.map(Number) : [];
      if (selectedId) return branchIds.includes(selectedId);
      if (branchScope.allBranches) return true;
      return (log.entityType === 'branch' && allowedBranchIds.has(Number(log.entityId))) || branchIds.some((id) => allowedBranchIds.has(id));
    }).slice(0, 8);
    const branchesById = new Map(branches.map((branch) => [branch.id, branch.name]));
    recentActivity = {
      available: true,
      items: visibleLogs.map((log) => ({
        id: log.id,
        action: log.action,
        description: String(log.action || 'Clinic activity').replaceAll('.', ' '),
        actor: log.user?.name || 'System',
        entityType: log.entityType,
        entityId: log.entityId,
        branch: log.entityType === 'branch'
          ? (branchesById.get(Number(log.entityId)) || null)
          : (log.metadata?.branchIds?.length === 1 ? (branchesById.get(Number(log.metadata.branchIds[0])) || null) : null),
        createdAt: log.createdAt,
      })),
    };
  }

  const subscription = permissions.has('subscription.view') ? unavailable('subscription_module_not_implemented') : unavailable('permission_required');
  const mediaConfiguration = permissions.has('website.manage') ? { storage: await localMediaStorage.status() } : undefined;
  return {
    clinic: { id: clinic.id, name: clinic.name, speciality: clinic.speciality || null, timeZone: clinic.timeZone || null },
    branchScope: {
      allBranches: Boolean(branchScope.allBranches),
      selectedBranchId: selectedBranch ? selectedBranch.id : null,
      branches: branches.map((branch) => ({ id: branch.id, name: branch.name, branchCode: branch.branchCode, city: branch.city })),
    },
    metrics: { ...summary, activeDoctors, activeEmployees },
    appointments: permissions.has('appointments.view') ? { available: true, items: await operations.listAppointments(ctx, branchScope, { date: new Intl.DateTimeFormat('en-CA', { timeZone: clinic.timeZone || 'UTC' }).format(new Date()), ...(selectedBranch ? { branchId: selectedBranch.id } : {}) }) } : unavailable('permission_required'),
    patientActivity: permissions.has('patients.view') ? await operations.listPatients(ctx, branchScope, { page: 1, limit: 5 }) : unavailable('permission_required'),
    revenue: permissions.has('billing.view') ? { available: true, today: revenueToday.value, month: revenueMonth.value, pending: pendingPayments.value, currency: clinic.currency || null } : unavailable('permission_required'),
    recentActivity,
    setup,
    subscription,
    ...(mediaConfiguration ? { mediaConfiguration } : {}),
  };
}

module.exports = { getOverview };
