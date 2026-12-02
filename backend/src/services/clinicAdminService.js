'use strict';

const { Op } = require('sequelize');
const { sequelize, Clinic, ClinicQueueEntry, ClinicWorkingHour, ClinicHoliday, BillingSetting, Branch, AuditLog, User, MediaAsset, ClinicCategory, ClinicSpeciality } = require('../models');
const audit = require('./auditService');
const { AppError, badRequest, notFound } = require('../utils/errors');
const { AUDIT } = require('../utils/constants');

const profileFields = [
  'id', 'slug', 'name', 'description', 'email', 'mobile', 'website', 'websiteHeadline', 'websitePublished', 'registrationNumber', 'address', 'postalCode',
  'city', 'state', 'country', 'speciality', 'additionalSpecialities', 'clinicType', 'timeZone', 'currency', 'dateFormat', 'language',
];
const profile = (clinic) => Object.fromEntries(profileFields.map((key) => [key, clinic[key]]));

async function getProfile(ctx) {
  const selected = await ClinicSpeciality.findAll({ where: { clinicId: ctx.clinicId }, include: [{ model: ClinicCategory, as: 'category' }], order: [[{ model: ClinicCategory, as: 'category' }, 'name', 'ASC']] });
  return { ...profile(ctx.clinic), categories: selected.map((link) => link.category).filter(Boolean), specialityIds: selected.map((link) => link.categoryId) };
}

async function updateProfile(req, ctx, body) {
  return sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findOne({ where: { id: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    const patch = Object.fromEntries(Object.entries(body).map(([key, value]) => [key, value === undefined ? null : value]));
    if (Array.isArray(body.specialityIds)) {
      const ids = [...new Set(body.specialityIds)];
      const existing = await ClinicSpeciality.findAll({ where: { clinicId: ctx.clinicId }, transaction });
      const existingIds = existing.map((link) => link.categoryId);
      const categories = await ClinicCategory.findAll({ where: { id: ids }, transaction });
      if (categories.length !== ids.length || categories.some((category) => category.status !== 'active' && !existingIds.includes(category.id))) {
        throw badRequest('Choose valid active clinic specialities', { code: 'INVALID_CLINIC_SPECIALITY' });
      }
      const ordered = ids.map((id) => categories.find((category) => category.id === id));
      patch.speciality = ordered[0]?.name || null;
      patch.additionalSpecialities = ordered.slice(1).map((category) => category.name);
      await ClinicSpeciality.destroy({ where: { clinicId: ctx.clinicId }, transaction });
      if (ids.length) await ClinicSpeciality.bulkCreate(ids.map((categoryId) => ({ clinicId: ctx.clinicId, categoryId })), { transaction });
    }
    delete patch.specialityIds;
    await clinic.update(patch, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.CLINIC_PROFILE_UPDATED, entityType: 'clinic', entityId: ctx.clinicId, req, metadata: { fields: Object.keys(body) }, transaction });
    const selected = await ClinicSpeciality.findAll({ where: { clinicId: ctx.clinicId }, include: [{ model: ClinicCategory, as: 'category' }], transaction });
    return { ...profile(clinic), categories: selected.map((link) => link.category).filter(Boolean), specialityIds: selected.map((link) => link.categoryId) };
  });
}

async function getSettings(ctx) {
  const { timeZone, currency, dateFormat, language, triageEnabled, checkInEarlyMinutes } = ctx.clinic;
  return { general: { timeZone, currency, dateFormat, language, triageEnabled: triageEnabled !== false, checkInEarlyMinutes: Number(checkInEarlyMinutes ?? 30) } };
}

async function getWebsiteReadiness(ctx, transaction) {
  const clinic = await Clinic.findByPk(ctx.clinicId, { transaction });
  if (!clinic) throw notFound('Clinic not found');
  const [branchCount, logoCount, coverCount] = await Promise.all([
    Branch.count({ where: { clinicId: ctx.clinicId, status: 'active' }, transaction }),
    MediaAsset.count({ where: { clinicId: ctx.clinicId, purpose: 'logo' }, transaction }),
    MediaAsset.count({ where: { clinicId: ctx.clinicId, purpose: { [Op.in]: ['cover', 'banner'] } }, transaction }),
  ]);
  const checks = [
    { key: 'approval', label: 'Clinic approved and active', complete: clinic.status === 'active', kind: 'approval' },
    { key: 'name', label: 'Clinic name', complete: Boolean(clinic.name?.trim()), kind: 'content' },
    { key: 'introduction', label: 'Homepage introduction or headline', complete: Boolean(clinic.websiteHeadline?.trim() || clinic.description?.trim()), kind: 'content' },
    { key: 'contact', label: 'Clinic phone or email', complete: Boolean(clinic.mobile || clinic.email), kind: 'content' },
    { key: 'address', label: 'Clinic address and city', complete: Boolean(clinic.address?.trim() && clinic.city?.trim()), kind: 'content' },
    { key: 'speciality', label: 'At least one speciality', complete: Boolean(clinic.speciality || (Array.isArray(clinic.additionalSpecialities) && clinic.additionalSpecialities.length)), kind: 'content' },
    { key: 'branch', label: 'At least one active branch', complete: branchCount > 0, kind: 'content' },
    { key: 'logo', label: 'Clinic logo', complete: logoCount > 0, kind: 'asset' },
    { key: 'cover', label: 'Cover image or homepage banner', complete: coverCount > 0, kind: 'asset' },
  ];
  return { ready: checks.every((check) => check.complete), checks, missing: checks.filter((check) => !check.complete) };
}

async function setWebsitePublished(req, ctx, published) {
  return sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findByPk(ctx.clinicId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    if (published && clinic.status !== 'active') {
      throw new AppError(409, 'This clinic must be approved and active before its website can be published.', { code: 'CLINIC_NOT_APPROVED', errors: [{ field: 'approval', message: 'Clinic approval is required before publication.' }] });
    }
    const readiness = published ? await getWebsiteReadiness(ctx, transaction) : null;
    if (published && !readiness.ready) {
      throw new AppError(422, 'Complete the website requirements before publishing.', {
        code: 'WEBSITE_NOT_READY',
        errors: readiness.missing.map(({ key, label, kind }) => ({ field: key, message: `${label} is required (${kind})` })),
      });
    }
    await clinic.update({ websitePublished: published }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'clinic.website.publication_changed', entityType: 'clinic', entityId: ctx.clinicId, req, metadata: { published }, transaction });
    return { published: clinic.websitePublished, slug: clinic.slug, publicUrl: `/clinic/${clinic.slug}`, readiness: readiness || undefined };
  });
}

async function updateSettings(req, ctx, body) {
  if (body.timeZone) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: body.timeZone }).format(); }
    catch (_) { throw badRequest('Enter a valid IANA time zone', { code: 'INVALID_TIME_ZONE' }); }
  }
  return sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findOne({ where: { id: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    await clinic.update(body, { transaction });
    if (body.triageEnabled === false) {
      await ClinicQueueEntry.update({ status: 'ready_for_doctor', triageSkippedBy: req.user.id, triageSkippedAt: new Date() }, { where: { clinicId: ctx.clinicId, status: 'waiting_for_nurse' }, transaction });
    }
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.CLINIC_SETTINGS_UPDATED, entityType: 'clinic', entityId: ctx.clinicId, req, metadata: { fields: Object.keys(body) }, transaction });
    return { general: { timeZone: clinic.timeZone, currency: clinic.currency, dateFormat: clinic.dateFormat, language: clinic.language, triageEnabled: clinic.triageEnabled, checkInEarlyMinutes: Number(clinic.checkInEarlyMinutes ?? 30) } };
  });
}

function clockMinutes(value) {
  const [hours, minutes] = String(value).split(':').map(Number);
  return hours * 60 + minutes;
}

function validDate(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateSchedule(hours, holidays) {
  const days = new Set();
  for (const day of hours) {
    if (days.has(day.dayOfWeek)) throw badRequest('Each weekday must appear only once', { code: 'INVALID_WORKING_HOURS' });
    days.add(day.dayOfWeek);
    const sessions = [...day.sessions].sort((a, b) => clockMinutes(a.startTime) - clockMinutes(b.startTime));
    for (let index = 0; index < sessions.length; index += 1) {
      const current = sessions[index];
      if (clockMinutes(current.endTime) <= clockMinutes(current.startTime)) throw badRequest('Each working session must end after it starts', { code: 'INVALID_WORKING_HOURS' });
      if (index && clockMinutes(current.startTime) < clockMinutes(sessions[index - 1].endTime)) throw badRequest('Working sessions cannot overlap', { code: 'WORKING_HOURS_OVERLAP' });
    }
  }
  const ranges = holidays.map((holiday) => {
    const end = holiday.endDate || holiday.startDate;
    if (!validDate(holiday.startDate) || !validDate(end) || end < holiday.startDate) throw badRequest('Holiday dates must be valid and the end date cannot be before the start date', { code: 'INVALID_HOLIDAY_DATE' });
    return { start: holiday.startDate, end };
  }).sort((a, b) => a.start.localeCompare(b.start));
  for (let index = 1; index < ranges.length; index += 1) {
    if (ranges[index].start <= ranges[index - 1].end) throw badRequest('Holiday and closure date ranges cannot overlap', { code: 'HOLIDAY_OVERLAP' });
  }
}

async function getWorkingHours(ctx, transaction) {
  const [hours, holidays] = await Promise.all([
    ClinicWorkingHour.findAll({ where: { clinicId: ctx.clinicId }, order: [['dayOfWeek', 'ASC'], ['sessionIndex', 'ASC']], transaction }),
    ClinicHoliday.findAll({ where: { clinicId: ctx.clinicId }, order: [['startDate', 'ASC']], transaction }),
  ]);
  return {
    workingHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      sessions: hours.filter((row) => row.dayOfWeek === dayOfWeek).map((row) => ({ startTime: row.startTime, endTime: row.endTime })),
    })),
    holidays: holidays.map((row) => ({ id: row.id, startDate: row.startDate, endDate: row.endDate, name: row.name, kind: row.kind })),
  };
}

async function updateWorkingHours(req, ctx, body) {
  validateSchedule(body.workingHours, body.holidays);
  return sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findOne({ where: { id: ctx.clinicId }, attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    await ClinicWorkingHour.destroy({ where: { clinicId: ctx.clinicId }, transaction });
    const hourRows = body.workingHours.flatMap((day) => day.sessions.map((session, sessionIndex) => ({
      clinicId: ctx.clinicId, dayOfWeek: day.dayOfWeek, sessionIndex, ...session,
    })));
    if (hourRows.length) await ClinicWorkingHour.bulkCreate(hourRows, { transaction });
    await ClinicHoliday.destroy({ where: { clinicId: ctx.clinicId }, transaction });
    if (body.holidays.length) await ClinicHoliday.bulkCreate(body.holidays.map((row) => ({ ...row, clinicId: ctx.clinicId })), { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.CLINIC_WORKING_HOURS_UPDATED, entityType: 'clinic', entityId: ctx.clinicId, req, metadata: { sessionCount: hourRows.length, holidayCount: body.holidays.length }, transaction });
    return getWorkingHours(ctx, transaction);
  });
}

async function listAuditLogs(ctx, branchScope, query) {
  const where = { clinicId: ctx.clinicId };
  if (query.action) where.action = query.action;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) {
      if (!validDate(query.from)) throw badRequest('Invalid start date', { code: 'INVALID_DATE' });
      where.createdAt[Op.gte] = new Date(`${query.from}T00:00:00.000Z`);
    }
    if (query.to) {
      if (!validDate(query.to)) throw badRequest('Invalid end date', { code: 'INVALID_DATE' });
      where.createdAt[Op.lte] = new Date(`${query.to}T23:59:59.999Z`);
    }
    if (query.from && query.to && query.from > query.to) throw badRequest('The start date must not be after the end date', { code: 'INVALID_DATE_RANGE' });
  }
  // A branch-scoped user can view logs explicitly tied to accessible branches only.
  // Clinic-wide logs are reserved to users with all-branch access.
  if (!branchScope.allBranches) {
    where.entityType = 'branch';
    where.entityId = { [Op.in]: branchScope.branchIds.map(String) };
  }
  const { rows, count } = await AuditLog.findAndCountAll({
    where,
    include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    attributes: ['id', 'userId', 'action', 'entityType', 'entityId', 'createdAt'],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
    distinct: true,
  });
  return {
    items: rows.map((row) => ({ id: row.id, actor: row.user?.name || 'System', action: row.action, resourceType: row.entityType, resourceId: row.entityId, createdAt: row.createdAt })),
    total: count, page: query.page, limit: query.limit,
  };
}

const billingValues = (row) => row ? ({
  invoicePrefix: row.invoicePrefix,
  nextInvoiceNumber: row.nextInvoiceNumber,
  taxPercent: Number(row.taxPercent),
  discountPercent: Number(row.discountPercent),
  paymentMethods: row.paymentMethods || [],
  invoiceFooter: row.invoiceFooter,
  paymentTermsDays: row.paymentTermsDays,
  includeClinicDetails: row.includeClinicDetails,
}) : ({ invoicePrefix: 'INV', nextInvoiceNumber: 1, taxPercent: 0, discountPercent: 0, paymentMethods: [], invoiceFooter: null, paymentTermsDays: null, includeClinicDetails: true });

async function getBillingSettings(ctx, branchId = null, transaction) {
  let row = null;
  if (branchId) row = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId }, transaction });
  if (!row) row = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: null }, transaction });
  return { settings: billingValues(row), branchId, currency: ctx.clinic.currency || null, source: row ? (row.branchId ? 'branch' : (branchId ? 'clinic_default' : 'clinic')) : 'default' };
}

async function updateBillingSettings(req, ctx, branch, body) {
  return sequelize.transaction(async (transaction) => {
    if (branch) {
      const ownedBranch = await Branch.findOne({ where: { id: branch.id, clinicId: ctx.clinicId }, attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE });
      if (!ownedBranch) throw notFound('Branch not found');
    } else {
      const clinic = await Clinic.findOne({ where: { id: ctx.clinicId }, attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE });
      if (!clinic) throw notFound('Clinic not found');
    }
    const branchId = branch ? branch.id : null;
    const existing = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId }, transaction, lock: transaction.LOCK.UPDATE });
    const patch = { ...body, invoiceFooter: body.invoiceFooter || null };
    if (existing) await existing.update(patch, { transaction });
    else await BillingSetting.create({ ...patch, clinicId: ctx.clinicId, branchId }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.BILLING_SETTINGS_UPDATED, entityType: branchId ? 'branch' : 'clinic', entityId: branchId || ctx.clinicId, req, metadata: { branchId, fields: Object.keys(body) }, transaction });
    return getBillingSettings(ctx, branchId, transaction);
  });
}

module.exports = { getProfile, updateProfile, getSettings, updateSettings, getWebsiteReadiness, setWebsitePublished, getWorkingHours, updateWorkingHours, listAuditLogs, getBillingSettings, updateBillingSettings };
