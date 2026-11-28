'use strict';

const { Op, Transaction } = require('sequelize');
const { randomUUID } = require('crypto');
const {
  sequelize, SubscriptionPlan, PlatformModule, SubscriptionPlanModule, ClinicSubscription, SubscriptionEvent,
  SubscriptionPayment, SubscriptionInvoice, Clinic, ClinicPatient, ClinicMembership, Role, Branch, User,
  DoctorBranchSetting, UserBranch, ClinicAppointment, AuditLog,
} = require('../models');
const audit = require('./auditService');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');

const pageOf = (q = {}) => { const page = Math.max(1, Number(q.page) || 1); const limit = Math.min(100, Math.max(1, Number(q.limit) || 20)); return { page, limit, offset: (page - 1) * limit }; };
const planIncludes = [{ model: PlatformModule, as: 'modules', attributes: ['id', 'code', 'name', 'isAvailable'], through: { attributes: [] } }];
const subscriptionIncludes = [{ model: Clinic, as: 'clinic', attributes: ['id', 'name', 'slug', 'status'] }, { model: SubscriptionPlan, as: 'plan', attributes: ['id', 'code', 'name', 'monthlyPrice', 'annualPrice'] }];
const planFields = ['code','name','description','monthlyPrice','annualPrice','trialDays','graceDays','maxDoctors','maxEmployees','maxBranches','maxPatients','storageCapacityMb','smsCredits','whatsappCredits','status'];

async function savePlan(input, actor, req, id = null) {
  return sequelize.transaction(async (transaction) => {
    const plan = id ? await SubscriptionPlan.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE }) : null;
    if (id && !plan) throw notFound('Subscription plan not found');
    const patch = Object.fromEntries(planFields.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
    const savedPlan = plan ? (await plan.update(patch, { transaction })) : await SubscriptionPlan.create(patch, { transaction });
    if (input.moduleIds !== undefined) {
      const modules = await PlatformModule.findAll({ where: { id: { [Op.in]: [...new Set(input.moduleIds)] }, isAvailable: true }, transaction });
      if (modules.length !== new Set(input.moduleIds).size) throw badRequest('Select only available platform modules', { code: 'INVALID_MODULE' });
      await SubscriptionPlanModule.destroy({ where: { planId: savedPlan.id }, transaction });
      if (modules.length) await SubscriptionPlanModule.bulkCreate(modules.map((module) => ({ planId: savedPlan.id, moduleId: module.id })), { transaction });
    }
    await audit.log({ userId: actor.id, action: id ? 'subscription.plan.updated' : 'subscription.plan.created', entityType: 'subscription_plan', entityId: savedPlan.id, req, metadata: { fields: Object.keys(input) }, transaction });
    return SubscriptionPlan.findByPk(savedPlan.id, { include: planIncludes, transaction });
  });
}

async function plans({ page = 1, limit = 20, search, status } = {}) {
  const { offset } = pageOf({ page, limit }); page = Math.max(1, Number(page) || 1); limit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {}; if (status && status !== 'all') where.status = status;
  if (search) where[Op.or] = [{ name: { [Op.like]: `%${search}%` } }, { code: { [Op.like]: `%${search}%` } }];
  const { rows, count } = await SubscriptionPlan.findAndCountAll({ where, include: planIncludes, distinct: true, order: [['createdAt','ASC']], limit, offset });
  return { items: rows, pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) } };
}

async function planDetails(id) { const plan = await SubscriptionPlan.findByPk(Number(id), { include: planIncludes }); if (!plan) throw notFound('Subscription plan not found'); return plan; }

async function setPlanStatus(id, status, req) {
  const plan = await SubscriptionPlan.findByPk(Number(id)); if (!plan) throw notFound('Subscription plan not found');
  const assigned = await ClinicSubscription.count({ where: { planId: plan.id, status: { [Op.in]: ['trial','pending','active'] } } });
  if (status === 'inactive' && assigned) throw conflict('This plan is assigned to current subscriptions. Change those subscriptions before deactivating it.', { code: 'PLAN_IN_USE' });
  await plan.update({ status }); await audit.log({ userId: req.user.id, action: 'subscription.plan.status_changed', entityType: 'subscription_plan', entityId: plan.id, req, metadata: { status } }); return plan;
}

async function deletePlan(id, req) {
  return sequelize.transaction(async (transaction) => {
    const plan = await SubscriptionPlan.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE });
    if (!plan) throw notFound('Subscription plan not found');
    if (await ClinicSubscription.count({ where: { planId: plan.id }, transaction })) throw conflict('This plan has subscription history and cannot be deleted. Deactivate it instead.', { code: 'PLAN_IN_USE' });
    await audit.log({ userId: req.user.id, action: 'subscription.plan.deleted', entityType: 'subscription_plan', entityId: plan.id, req, metadata: { code: plan.code, name: plan.name }, transaction });
    await SubscriptionPlanModule.destroy({ where: { planId: plan.id }, transaction });
    await plan.destroy({ transaction });
    return { id: plan.id, deleted: true };
  });
}

async function modules({ page = 1, limit = 100, search, status } = {}) {
  const { page: p, limit: l, offset } = pageOf({ page, limit }); const where = {};
  if (status === 'active') where.isAvailable = true; if (status === 'inactive') where.isAvailable = false;
  if (search) where[Op.or] = [{ name: { [Op.like]: `%${search}%` } }, { code: { [Op.like]: `%${search}%` } }];
  const { rows, count } = await PlatformModule.findAndCountAll({ where, include: [{ model: SubscriptionPlan, as: 'plans', attributes: ['id','code','name'], through: { attributes: [] }, required: false }], distinct: true, order: [['name','ASC']], limit: l, offset });
  return { items: rows, pagination: { page: p, limit: l, total: count, totalPages: Math.max(1, Math.ceil(count / l)) } };
}

async function saveModule(input, req, id = null) {
  const row = id ? await PlatformModule.findByPk(Number(id)) : null; if (id && !row) throw notFound('Module not found');
  if (row) await row.update(input); else await PlatformModule.create(input);
  const saved = row || await PlatformModule.findOne({ where: { code: input.code } });
  await audit.log({ userId: req.user.id, action: id ? 'platform.module.updated' : 'platform.module.created', entityType: 'platform_module', entityId: saved.id, req, metadata: { fields: Object.keys(input) } });
  return PlatformModule.findByPk(saved.id, { include: [{ model: SubscriptionPlan, as: 'plans', attributes: ['id','code','name'], through: { attributes: [] } }] });
}

async function setModuleAvailability(id, isAvailable, req) {
  const row = await PlatformModule.findByPk(Number(id)); if (!row) throw notFound('Module not found'); await row.update({ isAvailable });
  await audit.log({ userId: req.user.id, action: 'platform.module.availability_changed', entityType: 'platform_module', entityId: row.id, req, metadata: { isAvailable } }); return row;
}

async function deleteModule(id, req) {
  const module = await PlatformModule.findByPk(Number(id));
  if (!module) throw notFound('Module not found');
  if (await SubscriptionPlanModule.count({ where: { moduleId: module.id } })) throw conflict('This module is included in subscription plans. Remove it from those plans before deleting it.', { code: 'MODULE_IN_USE' });
  await sequelize.transaction(async (transaction) => {
    await audit.log({ userId: req.user.id, action: 'platform.module.deleted', entityType: 'platform_module', entityId: module.id, req, metadata: { code: module.code, name: module.name }, transaction });
    await module.destroy({ transaction });
  });
}

async function recordSubscriptionEvent({ subscription, actorId, action, previousPlanId, previousStatus, notes, transaction }) {
  await SubscriptionEvent.create({ subscriptionId: subscription.id, actorId, action, previousPlanId: previousPlanId ?? null, nextPlanId: subscription.planId, previousStatus: previousStatus ?? null, nextStatus: subscription.status, notes: notes || null }, { transaction });
}

async function subscriptions({ page = 1, limit = 20, search, status, clinicId, planId } = {}) {
  const { page: p, limit: l, offset } = pageOf({ page, limit }); const where = {};
  if (status && status !== 'all') where.status = status; if (clinicId) where.clinicId = Number(clinicId); if (planId) where.planId = Number(planId);
  const clinicWhere = search ? { name: { [Op.like]: `%${search}%` } } : undefined;
  const { rows, count } = await ClinicSubscription.findAndCountAll({ where, include: [...subscriptionIncludes.map((item) => item.as === 'clinic' && clinicWhere ? { ...item, where: clinicWhere, required: true } : item)], distinct: true, order: [['createdAt','DESC']], limit: l, offset });
  return { items: rows, pagination: { page: p, limit: l, total: count, totalPages: Math.max(1, Math.ceil(count / l)) } };
}

async function subscriptionDetails(id) {
  const row = await ClinicSubscription.findByPk(Number(id), { include: [...subscriptionIncludes, { model: SubscriptionEvent, as: 'events', order: [['createdAt','DESC']] }, { model: SubscriptionPayment, as: 'payments', attributes: ['id','amount','currency','status','transactionReference','paidAt','createdAt'] }] });
  if (!row) throw notFound('Subscription not found'); return row;
}

async function createSubscription(input, req) {
  return sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findByPk(input.clinicId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic || clinic.status !== 'active') throw badRequest('Choose an approved active clinic', { code: 'CLINIC_NOT_ACTIVE' });
    const plan = await SubscriptionPlan.findOne({ where: { id: input.planId, status: 'active' }, transaction }); if (!plan) throw badRequest('Choose an active subscription plan', { code: 'INVALID_PLAN' });
    const existing = await ClinicSubscription.findOne({ where: { clinicId: clinic.id, status: { [Op.in]: ['trial','pending','active'] } }, transaction, lock: transaction.LOCK.UPDATE });
    if (existing) throw conflict('This clinic already has a current subscription. Use its subscription actions instead.', { code: 'SUBSCRIPTION_EXISTS' });
    const now = new Date(); const trialDays = input.startTrial ? plan.trialDays : 0; const trialEndsAt = trialDays ? new Date(now.getTime() + trialDays * 86400000) : null;
    const subscription = await ClinicSubscription.create({ clinicId: clinic.id, planId: plan.id, status: trialEndsAt ? 'trial' : 'pending', billingCycle: input.billingCycle, startedAt: now, trialEndsAt, autoRenew: false, createdBy: req.user.id }, { transaction });
    await recordSubscriptionEvent({ subscription, actorId: req.user.id, action: trialEndsAt ? 'trial_started' : 'subscription_created_pending_payment', notes: input.notes, transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: 'subscription.created', entityType: 'subscription', entityId: subscription.id, req, metadata: { planId: plan.id, billingCycle: input.billingCycle, status: subscription.status }, transaction });
    return ClinicSubscription.findByPk(subscription.id, { include: subscriptionIncludes, transaction });
  });
}

async function changeSubscriptionPlan(id, planId, req) {
  return sequelize.transaction(async (transaction) => {
    const sub = await ClinicSubscription.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE }); if (!sub) throw notFound('Subscription not found');
    const plan = await SubscriptionPlan.findOne({ where: { id: planId, status: 'active' }, transaction }); if (!plan) throw badRequest('Choose an active plan', { code: 'INVALID_PLAN' });
    const replacement = await ClinicSubscription.create({ clinicId: sub.clinicId, planId: plan.id, status: 'pending', billingCycle: sub.billingCycle, startedAt: sub.endsAt || new Date(), createdBy: req.user.id }, { transaction });
    await recordSubscriptionEvent({ subscription: sub, actorId: req.user.id, action: 'plan_change_requested', previousPlanId: sub.planId, previousStatus: sub.status, notes: `Replacement subscription ${replacement.id} waits for payment confirmation.`, transaction });
    await recordSubscriptionEvent({ subscription: replacement, actorId: req.user.id, action: 'plan_change_pending_payment', previousPlanId: sub.planId, previousStatus: sub.status, notes: `Replaces subscription ${sub.id}; access remains on the current paid term until payment confirmation.`, transaction });
    await audit.log({ userId: req.user.id, clinicId: sub.clinicId, action: 'subscription.plan_changed', entityType: 'subscription', entityId: replacement.id, req, metadata: { previousSubscriptionId: sub.id, previousPlanId: sub.planId, nextPlanId: plan.id }, transaction });
    return ClinicSubscription.findByPk(replacement.id, { include: subscriptionIncludes, transaction });
  });
}

async function cancelSubscription(id, req) {
  return sequelize.transaction(async (transaction) => {
    const sub = await ClinicSubscription.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE }); if (!sub) throw notFound('Subscription not found');
    if (sub.status === 'cancelled') return ClinicSubscription.findByPk(sub.id, { include: subscriptionIncludes, transaction });
    const previousStatus = sub.status; await sub.update({ status: 'cancelled', cancelledAt: new Date(), autoRenew: false }, { transaction });
    await recordSubscriptionEvent({ subscription: sub, actorId: req.user.id, action: 'cancelled', previousStatus, transaction });
    await audit.log({ userId: req.user.id, clinicId: sub.clinicId, action: 'subscription.cancelled', entityType: 'subscription', entityId: sub.id, req, transaction });
    return ClinicSubscription.findByPk(sub.id, { include: subscriptionIncludes, transaction });
  });
}

async function extendGrace(id, days, req) {
  return sequelize.transaction(async (transaction) => {
    const sub = await ClinicSubscription.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE }); if (!sub) throw notFound('Subscription not found');
    if (!['expired','pending'].includes(sub.status)) throw conflict('Grace period can only be extended for expired or pending subscriptions', { code: 'GRACE_PERIOD_NOT_APPLICABLE' });
    const base = sub.graceEndsAt && new Date(sub.graceEndsAt) > new Date() ? new Date(sub.graceEndsAt) : new Date();
    const graceEndsAt = new Date(base.getTime() + days * 86400000); await sub.update({ graceEndsAt }, { transaction });
    await recordSubscriptionEvent({ subscription: sub, actorId: req.user.id, action: 'grace_period_extended', notes: `Extended by ${days} day(s).`, transaction });
    await audit.log({ userId: req.user.id, clinicId: sub.clinicId, action: 'subscription.grace_extended', entityType: 'subscription', entityId: sub.id, req, metadata: { days, graceEndsAt }, transaction });
    return ClinicSubscription.findByPk(sub.id, { include: subscriptionIncludes, transaction });
  });
}

async function renew(id, req) {
  const current = await ClinicSubscription.findByPk(Number(id), { include: subscriptionIncludes }); if (!current) throw notFound('Subscription not found');
  return sequelize.transaction(async (transaction) => {
    const existingPending = await ClinicSubscription.findOne({ where: { clinicId: current.clinicId, status: 'pending' }, transaction });
    if (existingPending) throw conflict('A pending subscription or renewal already exists for this clinic.', { code: 'SUBSCRIPTION_EXISTS' });
    const start = current.endsAt && new Date(current.endsAt) > new Date() ? current.endsAt : new Date();
    const replacement = await ClinicSubscription.create({ clinicId: current.clinicId, planId: current.planId, billingCycle: current.billingCycle, status: 'pending', startedAt: start, createdBy: req.user.id }, { transaction });
    await recordSubscriptionEvent({ subscription: current, actorId: req.user.id, action: 'renewal_requested', notes: `Renewal subscription ${replacement.id} awaits payment.`, transaction });
    await recordSubscriptionEvent({ subscription: replacement, actorId: req.user.id, action: 'renewal_pending_payment', previousPlanId: current.planId, previousStatus: current.status, notes: `Renewal of subscription ${current.id}.`, transaction });
    await audit.log({ userId: req.user.id, clinicId: current.clinicId, action: 'subscription.renewal_created', entityType: 'subscription', entityId: replacement.id, req, metadata: { renewedFrom: current.id, planId: current.planId }, transaction });
    return ClinicSubscription.findByPk(replacement.id, { include: subscriptionIncludes, transaction });
  });
}

async function invoices({ page = 1, limit = 20, search, status } = {}) {
  const { page: p, limit: l, offset } = pageOf({ page, limit }); const where = {};
  if (status && status !== 'all') where.status = status;
  if (search) where.invoiceNumber = { [Op.like]: `%${search}%` };
  const { rows, count } = await SubscriptionInvoice.findAndCountAll({ where, include: [{ model: Clinic, as: 'clinic', attributes: ['id','name'] }, { model: ClinicSubscription, as: 'subscription', attributes: ['id','status','billingCycle'], include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['name','code'] }] }], order: [['invoiceDate','DESC'],['id','DESC']], limit: l, offset });
  return { items: rows, pagination: { page: p, limit: l, total: count, totalPages: Math.max(1, Math.ceil(count / l)) } };
}

async function invoiceDetails(id) {
  const row = await SubscriptionInvoice.findByPk(Number(id), { include: [{ model: Clinic, as: 'clinic', attributes: ['id','name','email','address','city','state','country','postalCode'] }, { model: ClinicSubscription, as: 'subscription', attributes: ['id','billingCycle','status'], include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['name','code'] }] }, { model: SubscriptionPayment, as: 'payment', attributes: ['id','status','transactionReference','paidAt'] }] });
  if (!row) throw notFound('Invoice not found'); return row;
}

async function createInvoice(subscriptionId, input, req) {
  return sequelize.transaction(async (transaction) => {
    const sub = await ClinicSubscription.findByPk(Number(subscriptionId), { transaction, lock: transaction.LOCK.UPDATE, include: [{ model: SubscriptionPlan, as: 'plan' }] });
    if (!sub) throw notFound('Subscription not found');
    const periodStart = input.periodStart; const periodEnd = input.periodEnd;
    const existing = await SubscriptionInvoice.findOne({ where: { subscriptionId: sub.id, periodStart }, transaction });
    if (existing) throw conflict('An invoice already exists for this subscription period', { code: 'INVOICE_PERIOD_EXISTS' });
    const base = sub.billingCycle === 'annual' ? sub.plan.annualPrice : sub.plan.monthlyPrice;
    if ((base === null || base === undefined) && !input.amount) throw badRequest('This plan uses custom pricing. Enter an agreed amount before issuing an invoice.', { code: 'CUSTOM_PLAN_PRICE_REQUIRED' });
    const amount = input.amount === undefined ? Number(base) : Number(input.amount); const taxAmount = Number(input.taxAmount || 0); const totalAmount = amount + taxAmount;
    const invoiceNumber = `CS-${new Date().getUTCFullYear()}-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`;
    const invoice = await SubscriptionInvoice.create({ invoiceNumber, clinicId: sub.clinicId, subscriptionId: sub.id, amount, taxAmount, totalAmount, currency: 'INR', invoiceDate: new Date().toISOString().slice(0,10), dueDate: input.dueDate || null, periodStart, periodEnd, status: 'issued' }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: sub.clinicId, action: 'invoice.issued', entityType: 'invoice', entityId: invoice.id, req, metadata: { invoiceNumber, totalAmount, currency: 'INR', status: 'issued' }, transaction });
    return invoice;
  });
}

async function payments({ page = 1, limit = 20, search, status, clinicId } = {}) {
  const { page: p, limit: l, offset } = pageOf({ page, limit }); const where = {};
  if (status && status !== 'all') where.status = status; if (clinicId) where.clinicId = Number(clinicId);
  if (search) where.transactionReference = { [Op.like]: `%${search}%` };
  const { rows, count } = await SubscriptionPayment.findAndCountAll({ where, include: [{ model: Clinic, as: 'clinic', attributes: ['id','name'] }, { model: ClinicSubscription, as: 'subscription', attributes: ['id','planId','status'], include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['name','code'] }] }], order: [['createdAt','DESC']], limit: l, offset });
  return { items: rows, pagination: { page: p, limit: l, total: count, totalPages: Math.max(1, Math.ceil(count / l)) } };
}

async function branches({ page = 1, limit = 20, search, status, clinicId } = {}) {
  const { page: p, limit: l, offset } = pageOf({ page, limit }); const where = {};
  if (status && status !== 'all') where.status = status; if (clinicId) where.clinicId = Number(clinicId);
  if (search) where[Op.or] = [{ name: { [Op.like]: `%${search}%` } }, { branchCode: { [Op.like]: `%${search}%` } }];
  const { rows, count } = await Branch.findAndCountAll({ where, include: [{ model: Clinic, as: 'clinic', attributes: ['id','name','status'], required: true }], order: [['createdAt','DESC']], limit: l, offset });
  const ids = rows.map((row) => row.id);
  const [patients, appointments, doctors, staff] = await Promise.all([
    ids.length ? ClinicPatient.findAll({ where: { branchId: { [Op.in]: ids } }, attributes: ['branchId'], raw: true }) : [],
    ids.length ? ClinicAppointment.findAll({ where: { branchId: { [Op.in]: ids } }, attributes: ['branchId'], raw: true }) : [],
    ids.length ? DoctorBranchSetting.findAll({ where: { branchId: { [Op.in]: ids } }, attributes: ['branchId'], raw: true }) : [],
    ids.length ? UserBranch.findAll({ where: { branchId: { [Op.in]: ids } }, attributes: ['branchId'], raw: true }) : [],
  ]);
  const counts = (list) => list.reduce((map, row) => map.set(row.branchId, (map.get(row.branchId) || 0) + 1), new Map());
  const pc = counts(patients); const ac = counts(appointments); const dc = counts(doctors); const sc = counts(staff);
  return { items: rows.map((row) => ({ ...row.toJSON(), counts: { patients: pc.get(row.id) || 0, appointments: ac.get(row.id) || 0, doctors: dc.get(row.id) || 0, employees: sc.get(row.id) || 0 } })), pagination: { page: p, limit: l, total: count, totalPages: Math.max(1, Math.ceil(count / l)) } };
}

async function createBranch(input, req) {
  await ensureClinicLimit(input.clinicId, 'maxBranches');
  return sequelize.transaction(async (transaction) => {
    const clinic = await Clinic.findByPk(input.clinicId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic || clinic.status !== 'active') throw badRequest('Select an approved active clinic', { code: 'CLINIC_NOT_ACTIVE' });
    if (await Branch.findOne({ where: { clinicId: clinic.id, branchCode: input.branchCode }, transaction })) throw conflict('Branch code already exists for this clinic', { code: 'BRANCH_CODE_TAKEN' });
    const branch = await Branch.create({ ...input, clinicId: clinic.id, status: 'active' }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: clinic.id, action: 'branch.created_by_super_admin', entityType: 'branch', entityId: branch.id, req, metadata: { branchCode: branch.branchCode }, transaction });
    return branch;
  });
}

async function updateBranch(id, input, req) {
  const branch = await Branch.findByPk(Number(id)); if (!branch) throw notFound('Branch not found');
  if (input.branchCode && input.branchCode !== branch.branchCode && await Branch.findOne({ where: { clinicId: branch.clinicId, branchCode: input.branchCode } })) throw conflict('Branch code already exists for this clinic', { code: 'BRANCH_CODE_TAKEN' });
  await branch.update(input); await audit.log({ userId: req.user.id, clinicId: branch.clinicId, action: 'branch.updated_by_super_admin', entityType: 'branch', entityId: branch.id, req, metadata: { fields: Object.keys(input) } }); return branch;
}

async function branchDetails(id) {
  const branch = await Branch.findByPk(Number(id), { include: [{ model: Clinic, as: 'clinic', attributes: ['id','name'] }] }); if (!branch) throw notFound('Branch not found');
  const [patients, appointments, doctors, staff] = await Promise.all([
    ClinicPatient.findAll({ where: { branchId: branch.id }, attributes: ['id','patientNumber','firstName','lastName','phone','status','createdAt'], order: [['createdAt','DESC']], limit: 20 }),
    ClinicAppointment.count({ where: { branchId: branch.id } }), DoctorBranchSetting.count({ where: { branchId: branch.id } }), UserBranch.count({ where: { branchId: branch.id } }),
  ]);
  return { ...branch.toJSON(), counts: { patients: await ClinicPatient.count({ where: { branchId: branch.id } }), appointments, doctors, employees: staff }, recentPatients: patients };
}

async function setBranchStatus(id, status, req) {
  const branch = await Branch.findByPk(Number(id)); if (!branch) throw notFound('Branch not found');
  await branch.update({ status }); await audit.log({ userId: req.user.id, clinicId: branch.clinicId, action: 'branch.status_changed_by_super_admin', entityType: 'branch', entityId: branch.id, req, metadata: { status } }); return branch;
}

async function deleteBranch(id, req) {
  const branch = await Branch.findByPk(Number(id));
  if (!branch) throw notFound('Branch not found');
  const references = [];
  for (const association of Object.values(Branch.associations)) {
    let count = 0;
    if (association.associationType === 'HasMany') count = await association.target.count({ where: { [association.foreignKey]: branch.id } });
    else if (association.associationType === 'BelongsToMany') count = await association.through.model.count({ where: { [association.foreignKey]: branch.id } });
    if (count) references.push(association.as);
  }
  if (references.length) throw conflict(`This branch is referenced by existing records (${references.join(', ')}). Remove those assignments or records before deleting it.`, { code: 'BRANCH_IN_USE', details: { references } });
  await sequelize.transaction(async (transaction) => {
    await audit.log({ userId: req.user.id, clinicId: branch.clinicId, action: 'branch.deleted_by_super_admin', entityType: 'branch', entityId: branch.id, req, metadata: { branchCode: branch.branchCode, branchName: branch.name }, transaction });
    await branch.destroy({ transaction });
  });
}

async function reports({ startDate, endDate } = {}) {
  const where = startDate && endDate ? { createdAt: { [Op.gte]: new Date(`${startDate}T00:00:00Z`), [Op.lt]: new Date(`${endDate}T00:00:00Z`) } } : {};
  const [clinics, newClinics, users, employees, patients, branchesCount, subscriptions, activeSubscriptions, payments, invoices, modules] = await Promise.all([
    Clinic.count(), Clinic.count({ where }), User.count({ where }),
    ClinicMembership.count({ distinct: true, col: 'userId', where: { status: 'active', ...where }, include: [{ model: Role, as: 'role', required: true, where: { slug: { [Op.ne]: 'clinic_owner' } } }] }),
    ClinicPatient.count({ where }), Branch.count({ where }), ClinicSubscription.count(),
    ClinicSubscription.count({ where: { status: { [Op.in]: ['active','trial'] } } }),
    SubscriptionPayment.findAll({ where, attributes: ['status','amount','currency'], raw: true }),
    SubscriptionInvoice.findAll({ where, attributes: ['status','totalAmount','currency'], raw: true }),
    PlatformModule.count({ where: { isAvailable: true } }),
  ]);
  const succeeded = payments.filter((p) => p.status === 'succeeded');
  return { summary: { totalClinics: clinics, newClinics, totalUsers: users, totalEmployees: employees, totalPatients: patients, totalBranches: branchesCount, subscriptions, activeSubscriptions, availableModules: modules, successfulPaymentCount: succeeded.length, recognizedRevenue: succeeded.reduce((sum, p) => sum + Number(p.amount), 0), issuedInvoiceCount: invoices.filter((i) => ['issued','overdue'].includes(i.status)).length, invoicedAmount: invoices.filter((i) => ['issued','overdue','paid'].includes(i.status)).reduce((sum, i) => sum + Number(i.totalAmount), 0) }, planDistribution: await ClinicSubscription.findAll({ attributes: [[sequelize.fn('COUNT', sequelize.col('ClinicSubscription.id')), 'count']], include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['id','name','code'] }], group: ['plan.id','plan.name','plan.code'], raw: true }) };
}

async function auditLogs({ page = 1, limit = 50, search, action, entityType, clinicId, from, to } = {}) {
  const { page: p, limit: l, offset } = pageOf({ page, limit }); const where = {};
  if (action) where.action = { [Op.like]: `%${action}%` }; if (entityType) where.entityType = entityType; if (clinicId) where.clinicId = Number(clinicId);
  if (from || to) { where.createdAt = {}; if (from) where.createdAt[Op.gte] = new Date(`${from}T00:00:00Z`); if (to) where.createdAt[Op.lt] = new Date(`${to}T00:00:00Z`); }
  const actorWhere = search ? { name: { [Op.like]: `%${search}%` } } : undefined;
  if (search) where[Op.or] = [{ action: { [Op.like]: `%${search}%` } }, { entityType: { [Op.like]: `%${search}%` } }, { entityId: { [Op.like]: `%${search}%` } }];
  const { rows, count } = await AuditLog.findAndCountAll({ where, attributes: ['id','userId','clinicId','action','entityType','entityId','ipAddress','createdAt'], include: [{ model: User, as: 'user', attributes: ['name','email'], where: actorWhere, required: Boolean(actorWhere) }, { model: Clinic, as: 'clinic', attributes: ['name'], required: false }], order: [['createdAt','DESC']], limit: l, offset });
  return { items: rows, pagination: { page: p, limit: l, total: count, totalPages: Math.max(1, Math.ceil(count / l)) } };
}

async function clinicEntitlements(clinicId) {
  const rows = await ClinicSubscription.findAll({ where: { clinicId }, include: [{ model: SubscriptionPlan, as: 'plan', include: planIncludes }], order: [['createdAt','DESC']] });
  const now = new Date();
  const sub = rows.find((candidate) => ['active','trial'].includes(candidate.status) && (!candidate.endsAt || new Date(candidate.endsAt) > now) && (!candidate.trialEndsAt || new Date(candidate.trialEndsAt) > now)) || rows[0];
  if (!sub) return { legacy: true, access: 'unrestricted', subscription: null, modules: {} };
  const inPeriod = ['active','trial'].includes(sub.status) && (!sub.endsAt || new Date(sub.endsAt) > now) && (!sub.trialEndsAt || new Date(sub.trialEndsAt) > now);
  const inGrace = sub.graceEndsAt && new Date(sub.graceEndsAt) > now;
  const access = inPeriod ? 'active' : inGrace ? 'read_only' : sub.status === 'pending' ? 'pending' : 'expired';
  const modulesMap = {};
  for (const module of sub.plan?.modules || []) modulesMap[module.code] = module.isAvailable && inPeriod;
  return { legacy: false, access, subscription: { id: sub.id, planId: sub.planId, status: sub.status, endsAt: sub.endsAt, graceEndsAt: sub.graceEndsAt }, limits: sub.plan ? Object.fromEntries(['maxDoctors','maxEmployees','maxBranches','maxPatients','storageCapacityMb','smsCredits','whatsappCredits'].map((key) => [key, sub.plan[key]])) : {}, modules: modulesMap };
}

async function ensureClinicWritable(clinicId) {
  const entitlement = await clinicEntitlements(clinicId);
  if (entitlement.legacy || entitlement.access === 'active') return entitlement;
  throw forbidden(entitlement.access === 'read_only' ? 'This clinic subscription is in its grace period and is read-only. Renew the subscription to make changes.' : entitlement.access === 'pending' ? 'This clinic subscription is pending payment; clinic changes are temporarily unavailable.' : 'This clinic subscription has expired. Renew the subscription to continue clinic operations.', { code: 'SUBSCRIPTION_READ_ONLY', details: { access: entitlement.access } });
}

async function ensureClinicLimit(clinicId, key, nextCount = 1) {
  const e = await clinicEntitlements(clinicId); if (e.legacy || e.access === 'active') {
    const limitMap = { maxBranches: () => Branch.count({ where: { clinicId, status: 'active' } }), maxPatients: () => ClinicPatient.count({ where: { clinicId, status: 'active' } }), maxDoctors: () => ClinicMembership.count({ where: { clinicId, status: { [Op.in]: ['active','pending'] } }, include: [{ model: Role, as: 'role', required: true, where: { slug: 'doctor' } }] }), maxEmployees: () => ClinicMembership.count({ where: { clinicId, status: { [Op.in]: ['active','pending'] } } }) };
    const limit = e.limits?.[key]; if (limit == null || !limitMap[key]) return;
    const current = await limitMap[key](); if (current + nextCount > Number(limit)) throw forbidden(`This action exceeds the subscription limit of ${limit} for ${key.replace('max','').toLowerCase()}. Upgrade the clinic plan to continue.`, { code: 'SUBSCRIPTION_LIMIT_REACHED', details: { limit, current } });
    return;
  }
  await ensureClinicWritable(clinicId);
}

module.exports = { plans, planDetails, savePlan, setPlanStatus, deletePlan, modules, saveModule, setModuleAvailability, deleteModule, subscriptions, subscriptionDetails, createSubscription, changeSubscriptionPlan, cancelSubscription, extendGrace, renew, invoices, invoiceDetails, createInvoice, payments, branches, createBranch, updateBranch, branchDetails, setBranchStatus, deleteBranch, reports, auditLogs, clinicEntitlements, ensureClinicWritable, ensureClinicLimit };
