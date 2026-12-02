'use strict';

const { Op } = require('sequelize');
const { randomUUID } = require('crypto');
const { sequelize, Clinic, Branch, ClinicPatient, ClinicMembership, ClinicConsultation, ClinicAppointment, ClinicLabTest, ClinicLabOrder, ClinicLabOrderItem, ClinicLabSample, ClinicLabResult, ClinicLabReport, ClinicLabEvent, User, Role } = require('../models');
const { badRequest, notFound, conflict, forbidden } = require('../utils/errors');
const audit = require('./auditService');

const scoped = (ctx, scope, extra = {}) => ({ clinicId: ctx.clinicId, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds || [] } } : {}), ...extra });
const patientInclude = { model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName'] };
const doctorInclude = { model: ClinicMembership, as: 'doctor', attributes: ['id'], include: [{ model: User, as: 'user', attributes: ['name'] }] };
const orderIncludes = [patientInclude, doctorInclude, { model: Branch, as: 'branch', attributes: ['id','name'] }, { model: ClinicLabOrderItem, as: 'items', include: [{ model: ClinicLabTest, as: 'test' }, { model: ClinicLabSample, as: 'samples', order: [['createdAt','DESC']] }, { model: ClinicLabResult, as: 'result', include: [{ model: ClinicLabReport, as: 'report' }] }] }];

async function recordEvent({ ctx, actorId, req, transaction, order, item, sample, result, report, action, fromStatus, toStatus, metadata }) {
  await ClinicLabEvent.create({ clinicId: ctx.clinicId, branchId: order.branchId, orderId: order.id, orderItemId: item?.id || null, sampleId: sample?.id || null, resultId: result?.id || null, reportId: report?.id || null, action, fromStatus: fromStatus || null, toStatus: toStatus || null, actorId, metadata: metadata || null }, { transaction });
  await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: `lab.${action}`, entityType: report ? 'lab_report' : sample ? 'lab_sample' : result ? 'lab_result' : item ? 'lab_order_item' : 'lab_order', entityId: report?.id || sample?.id || result?.id || item?.id || order.id, req, transaction, metadata: { branchId: order.branchId, orderId: order.id, ...(metadata || {}) } });
}

async function listTests(ctx, status = 'active') {
  return ClinicLabTest.findAll({ where: { clinicId: ctx.clinicId, ...(status ? { status } : {}) }, order: [['category','ASC'],['name','ASC']] });
}
async function saveTest(ctx, actorId, id, body, req) {
  const transaction = await sequelize.transaction();
  try {
    let row;
    if (id) {
      row = await ClinicLabTest.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
      if (!row) throw notFound('Laboratory test not found');
      await row.update(body, { transaction });
    } else row = await ClinicLabTest.create({ ...body, clinicId: ctx.clinicId, createdBy: actorId }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: id ? 'lab.catalogue.updated' : 'lab.catalogue.created', entityType: 'lab_test', entityId: row.id, req, transaction });
    await transaction.commit(); return row;
  } catch (error) { await transaction.rollback(); throw error; }
}

async function createOrder(ctx, scope, actorId, body, req) {
  if (ctx.role.slug !== 'doctor') throw forbidden('Only a doctor can place a laboratory order.');
  if (!scope.allBranches && !scope.branchIds.includes(Number(body.branchId))) throw notFound('Branch not found');
  const [consultation, branch, tests] = await Promise.all([
    ClinicConsultation.findOne({ where: { id: body.consultationId, clinicId: ctx.clinicId, branchId: body.branchId } }),
    Branch.findOne({ where: { id: body.branchId, clinicId: ctx.clinicId, status: 'active' } }),
    ClinicLabTest.findAll({ where: { clinicId: ctx.clinicId, id: { [Op.in]: body.testIds }, status: 'active' } }),
  ]);
  if (!branch) throw notFound('Branch not found');
  if (!consultation || consultation.status !== 'draft') throw badRequest('Laboratory orders must be placed from an active consultation draft.');
  if (ctx.role.slug === 'doctor' && consultation.doctorMembershipId !== ctx.membership.id) throw notFound('Consultation not found');
  if (tests.length !== body.testIds.length) throw badRequest('Select active tests from this clinic catalogue without duplicate test entries.');
  if (tests.some((test) => !test.allowRepeat) && tests.some((test, i) => !test.allowRepeat && tests.findIndex((other) => other.id === test.id) !== i)) throw badRequest('A test that does not allow repeats cannot be ordered twice.');
  return sequelize.transaction(async (transaction) => {
    const order = await ClinicLabOrder.create({ clinicId: ctx.clinicId, branchId: branch.id, patientId: consultation.patientId, appointmentId: consultation.appointmentId, consultationId: consultation.id, doctorMembershipId: consultation.doctorMembershipId, priority: body.priority, notes: body.notes || null, orderedBy: actorId }, { transaction });
    const items = await ClinicLabOrderItem.bulkCreate(tests.map((test) => ({ clinicId: ctx.clinicId, orderId: order.id, testId: test.id, unitPriceAtOrder: test.price })), { transaction, returning: true });
    await recordEvent({ ctx, actorId, req, transaction, order, action: 'order_received', toStatus: 'ordered', metadata: { itemCount: items.length } });
    return ClinicLabOrder.findByPk(order.id, { include: orderIncludes, transaction });
  });
}

async function listOrders(ctx, scope, query = {}) {
  const where = scoped(ctx, scope);
  if (query.status) where.status = query.status;
  if (query.search) where[Op.or] = [{ '$patient.patientNumber$': { [Op.like]: `%${query.search}%` } }, { '$patient.firstName$': { [Op.like]: `%${query.search}%` } }, { '$patient.lastName$': { [Op.like]: `%${query.search}%` } }];
  if (ctx.role.slug === 'doctor') where.doctorMembershipId = ctx.membership.id;
  const rows = await ClinicLabOrder.findAll({ where, include: orderIncludes, order: [['createdAt','DESC']], limit: 200, distinct: true });
  return maskDoctorResults(rows, ctx);
}
function maskDoctorResults(rows, ctx) {
  if (ctx.role.slug !== 'doctor') return rows;
  return rows.map((row) => {
    const order = row.toJSON();
    order.items = order.items.map((item) => ({ ...item, result: item.result?.status === 'finalized' && item.result.report?.status === 'finalized' ? item.result : null }));
    return order;
  });
}
async function getOrder(ctx, scope, id) {
  const where = scoped(ctx, scope, { id }); if (ctx.role.slug === 'doctor') where.doctorMembershipId = ctx.membership.id;
  const order = await ClinicLabOrder.findOne({ where, include: orderIncludes }); if (!order) throw notFound('Laboratory order not found'); return maskDoctorResults([order], ctx)[0];
}

async function collectSample(ctx, scope, actorId, orderId, itemId, body, req) {
  const order = await ClinicLabOrder.findOne({ where: scoped(ctx, scope, { id: orderId }), include: [{ model: ClinicLabOrderItem, as: 'items', where: { id: itemId }, include: [{ model: ClinicLabTest, as: 'test' }, { model: ClinicLabSample, as: 'samples' }] }] });
  if (!order || !order.items?.length) throw notFound('Order item not found');
  const item = order.items[0]; const test = item.test;
  const existingOpen = item.samples.some((sample) => !['rejected','recollection_required'].includes(sample.status));
  if (existingOpen || (item.samples.length && !test.allowRepeat && !item.samples.some((sample) => ['rejected','recollection_required'].includes(sample.status)))) throw conflict('A sample has already been collected for this test.');
  return sequelize.transaction(async (transaction) => {
    const fresh = await ClinicLabOrderItem.findOne({ where: { id: item.id, clinicId: ctx.clinicId, orderId: order.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!fresh || ['finalized','cancelled'].includes(fresh.status)) throw conflict('This test can no longer accept a sample.');
    const sample = await ClinicLabSample.create({ clinicId: ctx.clinicId, branchId: order.branchId, orderId: order.id, orderItemId: fresh.id, sampleIdentifier: `LS-${ctx.clinicId}-${randomUUID().replaceAll('-','').slice(0,18).toUpperCase()}`, sampleType: body.sampleType || test.sampleType, containerType: body.containerType || test.containerType, collectedAt: new Date(), collectedBy: actorId, collectionNotes: body.collectionNotes || null }, { transaction });
    await fresh.update({ status: 'sample_collected' }, { transaction });
    await order.update({ status: 'in_progress' }, { transaction });
    await recordEvent({ ctx, actorId, req, transaction, order, item: fresh, sample, action: 'sample_collected', toStatus: sample.status, metadata: { sampleIdentifier: sample.sampleIdentifier } });
    return sample;
  });
}

async function listSamples(ctx, scope, query = {}) {
  const where = scoped(ctx, scope); if (query.status) where.status = query.status;
  if (query.search) where[Op.or] = [{ sampleIdentifier: { [Op.like]: `%${query.search}%` } }, { '$order.patient.patientNumber$': { [Op.like]: `%${query.search}%` } }, { '$order.patient.firstName$': { [Op.like]: `%${query.search}%` } }, { '$order.patient.lastName$': { [Op.like]: `%${query.search}%` } }];
  return ClinicLabSample.findAll({ where, include: [{ model: ClinicLabOrder, as: 'order', include: [patientInclude, doctorInclude, { model: ClinicLabOrderItem, as: 'items', include: [{ model: ClinicLabTest, as: 'test' }] }] }, { model: ClinicLabOrderItem, as: 'orderItem', include: [{ model: ClinicLabTest, as: 'test' }] }, { model: Branch, as: 'branch', attributes: ['id','name'] }, { model: User, as: 'collector', attributes: ['name'] }], order: [['collectedAt','DESC']], limit: 300 });
}

async function updateSample(ctx, scope, actorId, sampleId, body, req) {
  return sequelize.transaction(async (transaction) => {
    const sample = await ClinicLabSample.findOne({ where: scoped(ctx, scope, { id: sampleId }), transaction, lock: transaction.LOCK.UPDATE });
    if (!sample) throw notFound('Sample not found');
    const allowed = { collected:['received','rejected','recollection_required'], received:['processing','rejected','recollection_required'], processing:['completed','rejected','recollection_required'], completed:[], rejected:['recollection_required'], recollection_required:[] };
    if (!allowed[sample.status]?.includes(body.status)) throw badRequest(`Cannot update sample from ${sample.status} to ${body.status}.`);
    if (['rejected','recollection_required'].includes(body.status) && !body.reason) throw badRequest('A reason is required.');
    const previous = sample.status;
    await sample.update({ status: body.status, ...(body.status === 'rejected' ? { rejectionReason: body.reason, rejectedAt: new Date(), rejectedBy: actorId } : {}), ...(body.status === 'recollection_required' ? { rejectionReason: body.reason } : {}) }, { transaction });
    const item = await ClinicLabOrderItem.findOne({ where: { id: sample.orderItemId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    const order = await ClinicLabOrder.findOne({ where: { id: sample.orderId, clinicId: ctx.clinicId }, transaction });
    const itemStatus = body.status === 'processing' ? 'processing' : body.status === 'completed' ? 'completed' : body.status === 'rejected' ? 'rejected' : body.status === 'recollection_required' ? 'recollection_required' : item.status;
    if (itemStatus !== item.status) await item.update({ status: itemStatus }, { transaction });
    await refreshOrder(order, transaction);
    await recordEvent({ ctx, actorId, req, transaction, order, item, sample, action: body.status === 'processing' ? 'processing_started' : body.status === 'rejected' ? 'sample_rejected' : body.status === 'recollection_required' ? 'recollection_requested' : `sample_${body.status}`, fromStatus: previous, toStatus: body.status, metadata: body.reason ? { reason: body.reason } : null });
    return sample;
  });
}

async function refreshOrder(order, transaction) {
  const items = await ClinicLabOrderItem.findAll({ where: { orderId: order.id, clinicId: order.clinicId }, transaction });
  const statuses = items.map((item) => item.status);
  const status = statuses.length && statuses.every((s) => ['finalized','cancelled'].includes(s)) ? 'completed' : statuses.some((s) => ['awaiting_review','finalized'].includes(s)) ? 'awaiting_review' : statuses.some((s) => s !== 'ordered') ? 'in_progress' : 'ordered';
  if (order.status !== status) await order.update({ status }, { transaction });
}

async function listResults(ctx, scope, status) {
  return ClinicLabResult.findAll({ where: { clinicId: ctx.clinicId, ...(status ? { status } : {}) }, include: [{ model: ClinicLabOrder, as: 'order', where: scoped(ctx, scope), include: [patientInclude, doctorInclude, { model: Branch, as: 'branch', attributes: ['id','name'] }] }, { model: ClinicLabOrderItem, as: 'orderItem', include: [{ model: ClinicLabTest, as: 'test' }] }, { model: ClinicLabSample, as: 'sample' }], order: [['updatedAt','DESC']], limit: 300 });
}
async function saveResult(ctx, scope, actorId, itemId, body, req) {
  return sequelize.transaction(async (transaction) => {
    const item = await ClinicLabOrderItem.findOne({ where: { id: itemId, clinicId: ctx.clinicId }, include: [{ model: ClinicLabOrder, as: 'order', where: scoped(ctx, scope) }, { model: ClinicLabTest, as: 'test' }, { model: ClinicLabResult, as: 'result' }, { model: ClinicLabSample, as: 'samples' }], transaction, lock: transaction.LOCK.UPDATE });
    if (!item) throw notFound('Laboratory test order not found');
    if (!item.result && !ctx.permissions.has('lab.results.create')) throw forbidden('You do not have permission to enter laboratory results.');
    if (item.result && !ctx.permissions.has('lab.results.update')) throw forbidden('You do not have permission to update laboratory results.');
    if (!item.samples.some((sample) => sample.id === Number(body.sampleId) && sample.status === 'completed')) throw badRequest('Select a completed sample for this test.');
    if (item.result && !['draft','rejected'].includes(item.result.status)) throw conflict('Submitted or finalized results cannot be edited.');
    const refRange = item.test.referenceRange || null;
    const parameters = body.parameters?.map(({ name, value, unit }) => ({ name, value, unit: unit || null, referenceRange: null, flag: 'unconfigured' })) || null;
    const resultData = { clinicId: ctx.clinicId, orderId: item.orderId, orderItemId: item.id, sampleId: body.sampleId, resultType: body.resultType, value: body.value || null, unit: body.unit || item.test.unitOfMeasure || null, referenceRange: refRange, parameters, observations: body.observations || null, status: 'draft', enteredBy: actorId };
    const result = item.result ? await item.result.update(resultData, { transaction }) : await ClinicLabResult.create(resultData, { transaction });
    await recordEvent({ ctx, actorId, req, transaction, order: item.order, item, sample: item.samples.find((s) => s.id === Number(body.sampleId)), result, action: item.result ? 'result_updated' : 'result_entered', toStatus: 'draft' });
    return result;
  });
}

async function submitResult(ctx, scope, actorId, resultId, req) {
  return sequelize.transaction(async (transaction) => {
    const result = await ClinicLabResult.findOne({ where: { id: resultId, clinicId: ctx.clinicId }, include: [{ model: ClinicLabOrder, as: 'order', where: scoped(ctx, scope) }, { model: ClinicLabOrderItem, as: 'orderItem' }], transaction, lock: transaction.LOCK.UPDATE });
    if (!result) throw notFound('Laboratory result not found');
    if (!['draft','rejected'].includes(result.status)) throw conflict('This result has already been submitted.');
    const order = result.order; const previous = result.status;
    await result.update({ status: 'awaiting_review', reviewedBy: null, reviewedAt: null, reviewNote: null }, { transaction });
    const [report] = await ClinicLabReport.findOrCreate({ where: { orderItemId: result.orderItemId }, defaults: { clinicId: ctx.clinicId, branchId: order.branchId, reportNumber: `LR-${ctx.clinicId}-${randomUUID().replaceAll('-','').slice(0,14).toUpperCase()}`, orderId: order.id, orderItemId: result.orderItemId, resultId: result.id, status: 'awaiting_review', submittedBy: actorId, submittedAt: new Date() }, transaction, lock: transaction.LOCK.UPDATE });
    if (report.status !== 'awaiting_review') await report.update({ status: 'awaiting_review', submittedBy: actorId, submittedAt: new Date(), reviewedBy: null, reviewedAt: null, finalizedBy: null, finalizedAt: null, patientReleased: false, reviewNote: null }, { transaction });
    await result.orderItem.update({ status: 'awaiting_review' }, { transaction });
    await refreshOrder(order, transaction);
    await recordEvent({ ctx, actorId, req, transaction, order, item: result.orderItem, result, report, action: 'report_submitted', fromStatus: previous, toStatus: 'awaiting_review' });
    return report;
  });
}

async function listReports(ctx, scope, status) {
  const doctor = ctx.role.slug === 'doctor';
  return ClinicLabReport.findAll({ where: { clinicId: ctx.clinicId, ...(doctor ? { status: 'finalized' } : status ? { status } : {}), ...(scope.allBranches ? {} : { branchId: { [Op.in]: scope.branchIds || [] } }) }, include: [{ model: ClinicLabOrder, as: 'order', where: doctor ? { doctorMembershipId: ctx.membership.id } : undefined, required: doctor, include: [patientInclude, doctorInclude] }, { model: ClinicLabOrderItem, as: 'orderItem', include: [{ model: ClinicLabTest, as: 'test' }] }, { model: ClinicLabResult, as: 'result' }, { model: Branch, as: 'branch', attributes: ['id','name'] }], order: [['submittedAt','DESC']], limit: 300 });
}
async function reviewReport(ctx, scope, actorId, reportId, body, req) {
  return sequelize.transaction(async (transaction) => {
    const report = await ClinicLabReport.findOne({ where: { id: reportId, clinicId: ctx.clinicId, ...(scope.allBranches ? {} : { branchId: { [Op.in]: scope.branchIds || [] } }) }, include: [{ model: ClinicLabOrder, as: 'order' }, { model: ClinicLabOrderItem, as: 'orderItem' }, { model: ClinicLabResult, as: 'result' }], transaction, lock: transaction.LOCK.UPDATE });
    if (!report) throw notFound('Report not found');
    if (report.status !== 'awaiting_review') throw conflict('Only reports awaiting review can be approved or rejected.');
    if (report.submittedBy === actorId) throw badRequest('The person who submitted a report cannot review the same report.');
    const status = body.action === 'approve' ? 'approved' : 'rejected';
    await report.update({ status, reviewedBy: actorId, reviewedAt: new Date(), reviewNote: body.reason || null }, { transaction });
    await report.result.update({ status, reviewedBy: actorId, reviewedAt: new Date(), reviewNote: body.reason || null }, { transaction });
    if (status === 'rejected') await report.orderItem.update({ status: 'completed' }, { transaction });
    await refreshOrder(report.order, transaction);
    await recordEvent({ ctx, actorId, req, transaction, order: report.order, item: report.orderItem, result: report.result, report, action: status === 'approved' ? 'report_approved' : 'report_rejected', fromStatus: 'awaiting_review', toStatus: status, metadata: body.reason ? { reason: body.reason } : null });
    return report;
  });
}
async function finalizeReport(ctx, scope, actorId, reportId, body, req) {
  return sequelize.transaction(async (transaction) => {
    const report = await ClinicLabReport.findOne({ where: { id: reportId, clinicId: ctx.clinicId, ...(scope.allBranches ? {} : { branchId: { [Op.in]: scope.branchIds || [] } }) }, include: [{ model: ClinicLabOrder, as: 'order' }, { model: ClinicLabOrderItem, as: 'orderItem' }, { model: ClinicLabResult, as: 'result' }], transaction, lock: transaction.LOCK.UPDATE });
    if (!report) throw notFound('Report not found');
    if (report.status !== 'approved') throw conflict('Only an approved report can be finalized.');
    await report.update({ status: 'finalized', finalizedBy: actorId, finalizedAt: new Date(), patientReleased: Boolean(body.releaseToPatient) }, { transaction });
    await report.result.update({ status: 'finalized', finalizedBy: actorId, finalizedAt: new Date(), patientReleased: Boolean(body.releaseToPatient) }, { transaction });
    await report.orderItem.update({ status: 'finalized' }, { transaction });
    await refreshOrder(report.order, transaction);
    await recordEvent({ ctx, actorId, req, transaction, order: report.order, item: report.orderItem, result: report.result, report, action: 'report_finalized', fromStatus: 'approved', toStatus: 'finalized', metadata: { patientReleased: Boolean(body.releaseToPatient) } });
    return report;
  });
}

async function dashboard(ctx, scope, branchId) {
  if (branchId && !scope.allBranches && !scope.branchIds.includes(Number(branchId))) throw notFound('Branch not found');
  const orderWhere = scoped(ctx, scope, branchId ? { branchId: Number(branchId) } : {});
  if (ctx.role.slug === 'doctor') orderWhere.doctorMembershipId = ctx.membership.id;
  const itemWhere = { clinicId: ctx.clinicId, ...(branchId ? { '$order.branchId$': Number(branchId) } : {}), ...(!scope.allBranches && !branchId ? { '$order.branchId$': { [Op.in]: scope.branchIds || [] } } : {}), ...(ctx.role.slug === 'doctor' ? { '$order.doctorMembershipId$': ctx.membership.id } : {}) };
  const sampleWhere = { clinicId: ctx.clinicId, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds || [] } } : {}), ...(branchId ? { branchId: Number(branchId) } : {}) };
  const reportWhere = { clinicId: ctx.clinicId, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds || [] } } : {}), ...(branchId ? { branchId: Number(branchId) } : {}) };
  const [clinic, branches, pendingOrders, awaitingCollection, collected, processing, awaitingResults, awaitingReview, completedReports, rejectedSamples, recentOrders, recentActivity] = await Promise.all([
    Clinic.findByPk(ctx.clinicId, { attributes: ['name'] }), Branch.findAll({ where: scoped(ctx, scope, { status: 'active' }), attributes: ['id','name'], order: [['name','ASC']] }),
    ClinicLabOrder.count({ where: { ...orderWhere, status: 'ordered' } }), ClinicLabOrderItem.count({ where: { ...itemWhere, status: { [Op.in]: ['ordered','recollection_required'] } }, include: [{ model: ClinicLabOrder, as: 'order', required: true }] }),
    ClinicLabSample.count({ where: { ...sampleWhere, status: { [Op.in]: ['collected','received'] } } }), ClinicLabSample.count({ where: { ...sampleWhere, status: 'processing' } }),
    ClinicLabOrderItem.count({ where: { ...itemWhere, status: 'completed' }, include: [{ model: ClinicLabOrder, as: 'order', required: true }] }), ClinicLabReport.count({ where: { ...reportWhere, status: 'awaiting_review' } }), ClinicLabReport.count({ where: { ...reportWhere, status: 'finalized' } }), ClinicLabSample.count({ where: { ...sampleWhere, status: { [Op.in]: ['rejected','recollection_required'] } } }),
    ClinicLabOrder.findAll({ where: { ...orderWhere, status: { [Op.notIn]: ['completed','cancelled'] } }, include: orderIncludes, order: [['createdAt','DESC']], limit: 8 }), ClinicLabEvent.findAll({ where: { clinicId: ctx.clinicId, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds || [] } } : {}), ...(branchId ? { branchId: Number(branchId) } : {}) }, include: [{ model: User, as: 'actor', attributes: ['name'] }], order: [['createdAt','DESC']], limit: 10 }),
  ]);
  return { clinic, branches, metrics: { pendingOrders, awaitingCollection, collectedSamples: collected, processingTests: processing, resultsAwaitingEntry: awaitingResults, reportsAwaitingReview: awaitingReview, completedReports, rejectedSamples }, pendingOrdersList: maskDoctorResults(recentOrders, ctx), recentActivity };
}

async function patientReports(patientIds, clinicIds) {
  if (!patientIds.length) return [];
  return ClinicLabReport.findAll({ where: { status: 'finalized', patientReleased: true }, include: [{ model: ClinicLabOrder, as: 'order', where: { patientId: { [Op.in]: patientIds }, clinicId: { [Op.in]: clinicIds } }, attributes: ['id','clinicId','patientId','branchId','doctorMembershipId'], include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber'] }, { model: Clinic, as: 'clinic', attributes: ['name','slug'] }, doctorInclude] }, { model: ClinicLabOrderItem, as: 'orderItem', include: [{ model: ClinicLabTest, as: 'test', attributes: ['name','category'] }] }, { model: ClinicLabResult, as: 'result', attributes: ['resultType','value','unit','referenceRange','parameters','finalizedAt'] }, { model: Branch, as: 'branch', attributes: ['name'] }], order: [['finalizedAt','DESC']] });
}

module.exports = { listTests, saveTest, createOrder, listOrders, getOrder, collectSample, listSamples, updateSample, listResults, saveResult, submitResult, listReports, reviewReport, finalizeReport, dashboard, patientReports };
