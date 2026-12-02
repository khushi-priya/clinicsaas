'use strict';

const { Op } = require('sequelize');
const {
  sequelize, Clinic, ClinicMembership, ClinicApprovalRequest, User, Role, AuditLog, Branch, ClinicPatient, DoctorProfile, ClinicCategory, ClinicSpeciality, ClinicSubscription,
} = require('../models');
const audit = require('./auditService');
const notifications = require('./notificationService');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { AUDIT, CLINIC_STATUS, USER_STATUS } = require('../utils/constants');
const invitations = require('./invitationService');
const { slugify, normalizeEmail, normalizeMobile } = require('../utils/identifiers');

const PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const clinicAttributes = ['id', 'name', 'slug', 'email', 'mobile', 'address', 'city', 'state', 'country', 'postalCode', 'speciality', 'additionalSpecialities', 'registrationNumber', 'website', 'doctorCount', 'staffCount', 'description', 'status', 'createdAt'];
const safeUserAttributes = ['id', 'name', 'email', 'mobile', 'status'];

function pageParams(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(query.limit, 10) || PAGE_SIZE));
  return { page, limit, offset: (page - 1) * limit };
}

function statusForClinic(status) {
  if (status === 'approved') return CLINIC_STATUS.ACTIVE;
  return status;
}

function serializeClinic(clinic, owner, request = null, suspension = null) {
  return {
    id: clinic.id,
    name: clinic.name,
    slug: clinic.slug,
    email: clinic.email,
    mobile: clinic.mobile,
    address: clinic.address,
    city: clinic.city,
    state: clinic.state,
    country: clinic.country,
    postalCode: clinic.postalCode,
    speciality: clinic.speciality,
    registrationNumber: clinic.registrationNumber,
    website: clinic.website,
    doctorCount: clinic.doctorCount,
    staffCount: clinic.staffCount,
    description: clinic.description,
    status: clinic.status === CLINIC_STATUS.ACTIVE ? 'approved' : clinic.status,
    createdAt: clinic.createdAt,
    owner,
    approvalRequest: request ? {
      id: request.id,
      status: request.status,
      reviewedAt: request.reviewedAt,
      reviewedBy: request.reviewer ? { id: request.reviewer.id, name: request.reviewer.name } : null,
      rejectionReason: request.rejectionReason,
    } : null,
    suspensionReason: suspension?.metadata?.reason || null,
  };
}

async function ownersForClinicIds(clinicIds, transaction) {
  if (!clinicIds.length) return new Map();
  const rows = await ClinicMembership.findAll({
    where: { clinicId: { [Op.in]: clinicIds } },
    attributes: ['clinicId'],
    include: [
      { model: Role, as: 'role', attributes: [], where: { slug: 'clinic_owner' } },
      { model: User, as: 'user', attributes: safeUserAttributes, required: true },
    ],
    transaction,
  });
  return new Map(rows.map((row) => [row.clinicId, row.user ? row.user.toSafeJSON() : null]));
}

function searchClause(search) {
  const value = String(search || '').trim();
  if (!value) return {};
  return { [Op.or]: [
    { name: { [Op.like]: `%${value}%` } },
    { email: { [Op.like]: `%${value}%` } },
  ] };
}

function dashboardDateRange(query = {}, now = new Date()) {
  if (query.startDate && query.endDate) return { [Op.gte]: new Date(query.startDate), [Op.lt]: new Date(query.endDate) };
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  if (query.period === '7d') start.setUTCDate(start.getUTCDate() - 6);
  else if (query.period === '30d') start.setUTCDate(start.getUTCDate() - 29);
  const end = query.period === 'today' ? new Date(start.getTime() + 24 * 60 * 60 * 1000) : now;
  return { [Op.gte]: start, [Op.lt]: end };
}

const PLATFORM_ACTIVITY_ACTIONS = [
  AUDIT.CLINIC_REGISTERED, AUDIT.CLINIC_APPROVED, AUDIT.CLINIC_REJECTED,
  AUDIT.CLINIC_SUSPENDED, AUDIT.CLINIC_REACTIVATED,
  AUDIT.EMPLOYEE_INVITED, AUDIT.EMPLOYEE_INVITATION_ACCEPTED,
  AUDIT.BRANCH_CREATED,
  'subscription.created', 'subscription.cancelled', 'subscription.plan_changed', 'subscription.grace_extended', 'invoice.issued',
  'branch.created_by_super_admin', 'platform.module.availability_changed',
];

const activityLabels = {
  [AUDIT.CLINIC_REGISTERED]: 'New clinic registered',
  [AUDIT.CLINIC_APPROVED]: 'Clinic approved',
  [AUDIT.CLINIC_REJECTED]: 'Clinic request rejected',
  [AUDIT.CLINIC_SUSPENDED]: 'Clinic suspended',
  [AUDIT.CLINIC_REACTIVATED]: 'Clinic reactivated',
  [AUDIT.EMPLOYEE_INVITED]: 'Staff invitation sent',
  [AUDIT.EMPLOYEE_INVITATION_ACCEPTED]: 'Staff account activated',
  [AUDIT.BRANCH_CREATED]: 'Clinic branch created',
  'subscription.created': 'Subscription created',
  'subscription.cancelled': 'Subscription cancelled',
  'subscription.plan_changed': 'Subscription plan changed',
  'subscription.grace_extended': 'Subscription grace period extended',
  'invoice.issued': 'Subscription invoice issued',
  'branch.created_by_super_admin': 'Branch created by Super Admin',
  'platform.module.availability_changed': 'Platform module availability changed',
};

async function dashboard(query = {}) {
  const createdAt = dashboardDateRange(query);
  const [totalClinics, pendingRequests, approvedClinics, rejectedClinics, suspendedClinics, activeClinics, totalUsers, totalClinicAdministrators, totalClinicStaff, totalPatients, totalBranches, activeSubscriptions, recentRows, activityRows] = await Promise.all([
    Clinic.count({ where: { createdAt } }),
    // Pending approvals are an outstanding queue, so keep the count independent
    // of the dashboard activity date filter.
    ClinicApprovalRequest.count({ where: { status: 'pending' } }),
    ClinicApprovalRequest.count({ where: { status: 'approved', createdAt } }),
    Clinic.count({ where: { status: CLINIC_STATUS.REJECTED, createdAt } }),
    Clinic.count({ where: { status: CLINIC_STATUS.SUSPENDED, createdAt } }),
    Clinic.count({ where: { status: CLINIC_STATUS.ACTIVE, createdAt } }),
    User.count({ where: { createdAt } }),
    ClinicMembership.count({
      distinct: true, col: 'userId', where: { createdAt, status: 'active' },
      include: [{ model: Role, as: 'role', required: true, where: { slug: 'clinic_owner' } }],
    }),
    ClinicMembership.count({
      distinct: true, col: 'userId', where: { createdAt, status: 'active' },
      include: [{ model: Role, as: 'role', required: true, where: { slug: { [Op.ne]: 'clinic_owner' } } }],
    }),
    ClinicPatient.count({ where: { createdAt } }),
    Branch.count({ where: { createdAt } }),
    ClinicSubscription.count({ where: { status: { [Op.in]: ['active','trial'] } } }),
    ClinicApprovalRequest.findAll({
      where: { status: 'pending', createdAt },
      include: [{ model: Clinic, as: 'clinic', attributes: clinicAttributes, where: { status: CLINIC_STATUS.PENDING } }],
      order: [['createdAt', 'DESC']], limit: 8,
    }),
    AuditLog.findAll({
      where: { action: { [Op.in]: PLATFORM_ACTIVITY_ACTIONS }, createdAt },
      attributes: ['id', 'action', 'createdAt', 'clinicId'],
      include: [
        { model: Clinic, as: 'clinic', attributes: ['id', 'name'], required: false },
        { model: User, as: 'user', attributes: ['id', 'name'], required: false },
      ],
      order: [['createdAt', 'DESC']], limit: 12,
    }),
  ]);
  const owners = await ownersForClinicIds(recentRows.map((r) => r.clinicId));
  return {
    stats: { totalClinics, pendingRequests, approvedClinics, rejectedClinics, suspendedClinics, activeClinics, totalUsers, totalClinicAdministrators, totalClinicStaff, totalPatients, totalBranches, activeSubscriptions },
    recentRequests: recentRows.map((row) => ({
      ...serializeClinic(row.clinic, owners.get(row.clinicId), row),
      requestId: row.id,
    })),
    activity: activityRows.map((row) => ({
      id: row.id,
      label: activityLabels[row.action] || 'Platform activity',
      clinicName: row.clinic?.name || null,
      actorName: row.user?.name || null,
      createdAt: row.createdAt,
    })),
    subscriptionMetricsAvailable: true,
  };
}

async function listRequests(query = {}) {
  const { page, limit, offset } = pageParams(query);
  const status = query.status || 'pending';
  if (!['pending', 'approved', 'rejected', 'all'].includes(status)) throw badRequest('Invalid clinic request status');
  const where = status === 'all' ? {} : { status };
  const clinicWhere = searchClause(query.search);
  const { rows, count } = await ClinicApprovalRequest.findAndCountAll({
    where,
    include: [{ model: Clinic, as: 'clinic', attributes: clinicAttributes, where: clinicWhere }],
    order: status === 'pending' ? [['createdAt', 'ASC']] : [['createdAt', 'DESC']],
    limit,
    offset,
  });
  const owners = await ownersForClinicIds(rows.map((r) => r.clinicId));
  return {
    requests: rows.map((row) => ({ ...serializeClinic(row.clinic, owners.get(row.clinicId), row), requestId: row.id })),
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  };
}

async function listClinics(query = {}) {
  const { page, limit, offset } = pageParams(query);
  const requestedStatus = query.status || 'all';
  const allowed = ['all', 'pending', 'approved', 'rejected', 'suspended'];
  if (!allowed.includes(requestedStatus)) throw badRequest('Invalid clinic status');
  const where = { ...searchClause(query.search) };
  if (requestedStatus !== 'all') where.status = statusForClinic(requestedStatus);
  const { rows, count } = await Clinic.findAndCountAll({
    where,
    attributes: clinicAttributes,
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });
  const clinicIds = rows.map((c) => c.id);
  const [owners, requests, suspensionRows, branches, doctors, patients, memberships, specialityLinks] = await Promise.all([
    ownersForClinicIds(rows.map((c) => c.id)),
    ClinicApprovalRequest.findAll({
      where: { clinicId: { [Op.in]: rows.map((c) => c.id) } },
      include: [{ model: User, as: 'reviewer', attributes: ['id', 'name'] }],
    }),
    AuditLog.findAll({
      where: { clinicId: { [Op.in]: rows.map((c) => c.id) }, action: AUDIT.CLINIC_SUSPENDED },
      attributes: ['clinicId', 'metadata', 'createdAt'],
      order: [['createdAt', 'DESC']],
    }),
    Branch.findAll({ where: { clinicId: { [Op.in]: clinicIds } }, attributes: ['clinicId'], raw: true }),
    DoctorProfile.findAll({ where: { clinicId: { [Op.in]: clinicIds } }, attributes: ['clinicId'], raw: true }),
    ClinicPatient.findAll({ where: { clinicId: { [Op.in]: clinicIds } }, attributes: ['clinicId'], raw: true }),
    ClinicMembership.findAll({ where: { clinicId: { [Op.in]: clinicIds }, status: 'active' }, attributes: ['clinicId', 'userId'], include: [{ model: Role, as: 'role', attributes: [], where: { slug: { [Op.ne]: 'clinic_owner' } } }], raw: true }),
    ClinicSpeciality.findAll({ where: { clinicId: { [Op.in]: clinicIds } }, attributes: ['clinicId'], include: [{ model: ClinicCategory, as: 'category', attributes: ['name'] }] }),
  ]);
  const groupedCount = (collection) => collection.reduce((map, row) => map.set(row.clinicId, (map.get(row.clinicId) || 0) + 1), new Map());
  const branchCount = groupedCount(branches); const doctorCount = groupedCount(doctors); const patientCount = groupedCount(patients);
  const staffSets = new Map();
  memberships.forEach((row) => { if (!staffSets.has(row.clinicId)) staffSets.set(row.clinicId, new Set()); staffSets.get(row.clinicId).add(row.userId); });
  const specialities = new Map();
  specialityLinks.forEach((link) => {
    if (!specialities.has(link.clinicId)) specialities.set(link.clinicId, []);
    if (link.category?.name) specialities.get(link.clinicId).push(link.category.name);
  });
  const requestByClinic = new Map(requests.map((r) => [r.clinicId, r]));
  const suspensionByClinic = new Map();
  suspensionRows.forEach((row) => { if (!suspensionByClinic.has(row.clinicId)) suspensionByClinic.set(row.clinicId, row); });
  return {
    clinics: rows.map((clinic) => ({
      ...serializeClinic(clinic, owners.get(clinic.id), requestByClinic.get(clinic.id), suspensionByClinic.get(clinic.id)),
      specialities: specialities.get(clinic.id)?.length ? specialities.get(clinic.id) : [clinic.speciality, ...(clinic.additionalSpecialities || [])].filter(Boolean),
      counts: { branches: branchCount.get(clinic.id) || 0, doctors: doctorCount.get(clinic.id) || 0, staff: staffSets.get(clinic.id)?.size || 0, patients: patientCount.get(clinic.id) || 0 },
    })),
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  };
}

async function clinicDetails(id) {
  const clinic = await Clinic.findByPk(Number(id), { attributes: clinicAttributes });
  if (!clinic) throw notFound('Clinic not found');
  const [owners, request, history, branchCount, doctorCount, staffCount, patientCount, specialityLinks] = await Promise.all([
    ownersForClinicIds([clinic.id]),
    ClinicApprovalRequest.findOne({ where: { clinicId: clinic.id }, include: [{ model: User, as: 'reviewer', attributes: ['id', 'name'] }] }),
    AuditLog.findAll({
      where: { clinicId: clinic.id, action: { [Op.in]: [AUDIT.CLINIC_APPROVED, AUDIT.CLINIC_REJECTED, AUDIT.CLINIC_SUSPENDED, AUDIT.CLINIC_REACTIVATED] } },
      attributes: ['action', 'createdAt', 'metadata', 'userId'],
      include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
      order: [['createdAt', 'DESC']],
      limit: 20,
    }),
    Branch.count({ where: { clinicId: clinic.id } }),
    DoctorProfile.count({ where: { clinicId: clinic.id } }),
    ClinicMembership.count({ where: { clinicId: clinic.id, status: 'active' }, include: [{ model: Role, as: 'role', required: true, where: { slug: { [Op.ne]: 'clinic_owner' } } }] }),
    ClinicPatient.count({ where: { clinicId: clinic.id } }),
    ClinicSpeciality.findAll({ where: { clinicId: clinic.id }, include: [{ model: ClinicCategory, as: 'category', attributes: ['id', 'name', 'code', 'status'] }] }),
  ]);
  const suspension = history.find((entry) => entry.action === AUDIT.CLINIC_SUSPENDED);
  return {
    clinic: { ...serializeClinic(clinic, owners.get(clinic.id), request, suspension), counts: { branches: branchCount, doctors: doctorCount, staff: staffCount, patients: patientCount }, categories: specialityLinks.map((link) => link.category).filter(Boolean) },
    reviewHistory: history.map((entry) => ({ action: entry.action, createdAt: entry.createdAt, actor: entry.user ? { id: entry.user.id, name: entry.user.name } : null, metadata: entry.metadata })),
  };
}

async function updateClinic(id, input, req) {
  await sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    const patch = { ...input };
    if (Array.isArray(input.specialityIds)) {
      const ids = [...new Set(input.specialityIds)];
      const linked = await ClinicSpeciality.findAll({ where: { clinicId: clinic.id }, transaction });
      const linkedIds = linked.map((row) => row.categoryId);
      const categories = await ClinicCategory.findAll({ where: { id: ids }, transaction });
      if (categories.length !== ids.length || categories.some((category) => category.status !== 'active' && !linkedIds.includes(category.id))) {
        throw badRequest('Choose valid active clinic specialities', { code: 'INVALID_CLINIC_SPECIALITY' });
      }
      const ordered = ids.map((categoryId) => categories.find((category) => category.id === categoryId));
      patch.speciality = ordered[0]?.name || null;
      patch.additionalSpecialities = ordered.slice(1).map((category) => category.name);
      await ClinicSpeciality.destroy({ where: { clinicId: clinic.id }, transaction });
      if (ids.length) await ClinicSpeciality.bulkCreate(ids.map((categoryId) => ({ clinicId: clinic.id, categoryId })), { transaction });
      delete patch.specialityIds;
    }
    await clinic.update(patch, { transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: AUDIT.CLINIC_UPDATED, entityType: 'clinic', entityId: clinic.id, req, metadata: { fields: Object.keys(input) }, transaction });
  });
  return clinicDetails(id);
}

async function createClinic(input, req) {
  const email = normalizeEmail(input.owner.email);
  const mobile = normalizeMobile(input.owner.mobile);
  const contacts = [];
  if (email) contacts.push({ email });
  if (mobile) contacts.push({ mobile });
  if (contacts.length && await User.findOne({ where: { [Op.or]: contacts }, attributes: ['id'] })) {
    throw conflict('An account already exists for this owner contact. Use the existing account workflow instead of creating a duplicate.', { code: 'OWNER_ACCOUNT_EXISTS' });
  }
  const categoryIds = [...new Set(input.specialityIds || [])];
  const categories = categoryIds.length ? await ClinicCategory.findAll({ where: { id: categoryIds, status: 'active' } }) : [];
  if (categories.length !== categoryIds.length) throw badRequest('Choose valid active clinic specialities', { code: 'INVALID_CLINIC_SPECIALITY' });

  const result = await sequelize.transaction(async (transaction) => {
    const ownerRole = await Role.findOne({ where: { clinicId: null, slug: 'clinic_owner', scope: 'clinic' }, transaction });
    if (!ownerRole) throw new Error('clinic_owner system role is not seeded');
    const base = slugify(input.clinic.name) || 'clinic';
    let slug = base;
    for (let i = 2; await Clinic.findOne({ where: { slug }, attributes: ['id'], transaction }); i += 1) slug = `${base}-${i}`;

    const names = categories.map((category) => category.name);
    const clinic = await Clinic.create({
      ...input.clinic, email: input.clinic.email || null, mobile: input.clinic.mobile || null, slug,
      speciality: names[0], additionalSpecialities: names.slice(1), status: CLINIC_STATUS.PENDING,
    }, { transaction });
    if (categoryIds.length) await ClinicSpeciality.bulkCreate(categoryIds.map((categoryId) => ({ clinicId: clinic.id, categoryId })), { transaction });
    const owner = await User.create({ name: input.owner.name, email: email || null, mobile: mobile || null, passwordHash: null, status: USER_STATUS.INACTIVE }, { transaction });
    await Branch.create({ clinicId: clinic.id, name: 'Main Branch', branchCode: 'MAIN', address: clinic.address, city: clinic.city, state: clinic.state, country: clinic.country }, { transaction });
    const membership = await ClinicMembership.create({ userId: owner.id, clinicId: clinic.id, roleId: ownerRole.id, status: 'pending' }, { transaction });
    const approval = await ClinicApprovalRequest.create({ clinicId: clinic.id, status: 'pending' }, { transaction });
    const { invitation, token } = await invitations.createInvitation({ clinicId: clinic.id, invitedBy: req.user.id, user: owner, roleId: ownerRole.id, email, mobile, transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: AUDIT.CLINIC_CREATED, entityType: 'clinic', entityId: clinic.id, req, metadata: { ownerUserId: owner.id, membershipId: membership.id, approvalRequestId: approval.id }, transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: AUDIT.EMPLOYEE_INVITED, entityType: 'invitation', entityId: invitation.id, req, metadata: { role: 'clinic_owner', source: 'super_admin_clinic_creation' }, transaction });
    return { clinicId: clinic.id, ownerId: owner.id, invitation, token, clinic: { id: clinic.id, name: clinic.name } };
  });
  const owner = await User.findByPk(result.ownerId);
  const role = await Role.findOne({ where: { clinicId: null, slug: 'clinic_owner' } });
  const delivered = await invitations.deliver({ invitation: result.invitation, token: result.token, clinic: result.clinic, role, inviter: req.user });
  return { ...(await clinicDetails(result.clinicId)), invitation: { delivered: Boolean(delivered?.delivered), email: owner?.email || null, mobile: owner?.mobile || null } };
}

async function requestDetails(requestId) {
  const row = await ClinicApprovalRequest.findByPk(Number(requestId));
  if (!row) throw notFound('Clinic request not found');
  return clinicDetails(row.clinicId);
}

async function ownerForClinic(clinicId, transaction) {
  const membership = await ClinicMembership.findOne({
    where: { clinicId },
    include: [
      { model: Role, as: 'role', where: { slug: 'clinic_owner' } },
      { model: User, as: 'user', attributes: safeUserAttributes, required: true },
    ],
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  return membership;
}

async function approveClinic(requestId, req) {
  const result = await sequelize.transaction(async (transaction) => {
    const approval = await ClinicApprovalRequest.findByPk(Number(requestId), { transaction, lock: transaction.LOCK.UPDATE });
    if (!approval) throw notFound('Clinic request not found');
    const clinic = await Clinic.findByPk(approval.clinicId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    if (approval.status !== 'pending' || clinic.status !== CLINIC_STATUS.PENDING) throw conflict('Only pending clinic requests can be approved');
    const membership = await ownerForClinic(clinic.id, transaction);
    if (!membership?.user) throw conflict('Clinic administrator account was not found');
    const now = new Date();
    await clinic.update({ status: CLINIC_STATUS.ACTIVE }, { transaction });
    await approval.update({ status: 'approved', reviewedBy: req.user.id, reviewedAt: now, rejectionReason: null }, { transaction });
    await membership.user.update({ status: USER_STATUS.ACTIVE }, { transaction });
    await membership.update({ status: 'active', joinedAt: membership.joinedAt || now }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: AUDIT.CLINIC_APPROVED, entityType: 'clinic', entityId: clinic.id, req, transaction });
    return { clinicName: clinic.name, email: membership.user.email };
  });
  await notifications.sendClinicReview({ ...result, outcome: 'approved' });
  return result;
}

async function rejectClinic(requestId, reason, req) {
  const text = String(reason || '').trim();
  if (text.length < 5 || text.length > 2000) throw badRequest('Rejection reason must be between 5 and 2000 characters');
  const result = await sequelize.transaction(async (transaction) => {
    const approval = await ClinicApprovalRequest.findByPk(Number(requestId), { transaction, lock: transaction.LOCK.UPDATE });
    if (!approval) throw notFound('Clinic request not found');
    const clinic = await Clinic.findByPk(approval.clinicId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    if (approval.status !== 'pending' || clinic.status !== CLINIC_STATUS.PENDING) throw conflict('Only pending clinic requests can be rejected');
    const membership = await ownerForClinic(clinic.id, transaction);
    if (!membership?.user) throw conflict('Clinic administrator account was not found');
    const now = new Date();
    await clinic.update({ status: CLINIC_STATUS.REJECTED }, { transaction });
    await approval.update({ status: 'rejected', reviewedBy: req.user.id, reviewedAt: now, rejectionReason: text }, { transaction });
    await membership.user.update({ status: USER_STATUS.INACTIVE }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: AUDIT.CLINIC_REJECTED, entityType: 'clinic', entityId: clinic.id, req, metadata: { reason: text }, transaction });
    return { clinicName: clinic.name, email: membership.user.email };
  });
  await notifications.sendClinicReview({ ...result, outcome: 'rejected', reason: text });
  return result;
}

async function changeClinicStatus(id, action, reason, req) {
  const clinicId = Number(id);
  const result = await sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findByPk(clinicId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Clinic not found');
    const expected = action === 'suspend' ? CLINIC_STATUS.ACTIVE : CLINIC_STATUS.SUSPENDED;
    if (clinic.status !== expected) throw conflict(action === 'suspend' ? 'Only approved clinics can be suspended' : 'Only suspended clinics can be reactivated');
    const nextStatus = action === 'suspend' ? CLINIC_STATUS.SUSPENDED : CLINIC_STATUS.ACTIVE;
    const suspensionReason = String(reason || '').trim();
    if (action === 'suspend' && suspensionReason.length < 5) throw badRequest('Suspension reason must be between 5 and 2000 characters');
    await clinic.update({ status: nextStatus }, { transaction });
    const event = action === 'suspend' ? AUDIT.CLINIC_SUSPENDED : AUDIT.CLINIC_REACTIVATED;
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: event, entityType: 'clinic', entityId: clinic.id, req, metadata: action === 'suspend' ? { reason: suspensionReason } : null, transaction });
    return { clinic: { id: clinic.id, name: clinic.name, status: nextStatus === CLINIC_STATUS.ACTIVE ? 'approved' : nextStatus } };
  });
  return result;
}

module.exports = { dashboard, listRequests, listClinics, clinicDetails, updateClinic, createClinic, requestDetails, approveClinic, rejectClinic, changeClinicStatus };
