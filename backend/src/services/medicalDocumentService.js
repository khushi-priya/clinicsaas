'use strict';

const { Op } = require('sequelize');
const { PatientMedicalDocument, ClinicPatient, ClinicConsultation, ClinicAppointment, ClinicLabOrder, Branch, ClinicMembership, User, AuditLog } = require('../models');
const storage = require('./privateDocumentStorage');
const audit = require('./auditService');
const { badRequest, forbidden, notFound } = require('../utils/errors');

const categories = ['medical_history','lab_report','blood_test','imaging','xray','mri','ct_scan','ultrasound','ecg','prescription','consultation','discharge_summary','referral','consent','insurance','administrative','external_record','other'];
const fail404 = () => notFound('Medical document not found');
const scopedWhere = (ctx, scope, extra = {}) => ({ clinicId: ctx.clinicId, ...(scope?.allBranches ? {} : { branchId: { [Op.in]: scope?.branchIds || [] } }), ...extra });
const safe = (document) => {
  const value = document?.toJSON ? document.toJSON() : { ...document };
  delete value.storageKey; delete value.checksumSha256;
  return value;
};

async function assertPatientAccess(ctx, patientId, branchId) {
  if (ctx.role.slug !== 'doctor') return;
  const encounter = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, patientId, branchId, doctorMembershipId: ctx.membership.id }, attributes: ['id'] });
  if (!encounter) throw notFound('Patient record not found');
}

async function list(ctx, scope, query = {}) {
  const where = scopedWhere(ctx, scope, { ...(query.patientId ? { patientId: query.patientId } : {}) });
  if (query.branchId) where.branchId = query.branchId;
  where.status = query.status || { [Op.ne]: 'archived' };
  if (query.category) where.category = query.category;
  if (query.relatedEntityType) where.relatedEntityType = query.relatedEntityType;
  if (query.dateFrom || query.dateTo) where.documentDate = { ...(query.dateFrom ? { [Op.gte]: query.dateFrom } : {}), ...(query.dateTo ? { [Op.lte]: query.dateTo } : {}) };
  const includes = [
    { model: ClinicPatient, as: 'patient', attributes: ['id','firstName','lastName','patientNumber'] },
    { model: Branch, as: 'branch', attributes: ['id','name'] },
    { model: User, as: 'uploader', attributes: ['id','name'] },
  ];
  if (query.search) {
    const term = `%${query.search.replace(/[%_]/g, '\\$&')}%`;
    where[Op.or] = [{ documentTitle: { [Op.like]: term } }, { originalFilename: { [Op.like]: term } }, { '$patient.patientNumber$': { [Op.like]: term } }, { '$patient.firstName$': { [Op.like]: term } }, { '$patient.lastName$': { [Op.like]: term } }];
  }
  if (ctx.role.slug === 'doctor') {
    const encounters = await ClinicAppointment.findAll({ where: { clinicId: ctx.clinicId, doctorMembershipId: ctx.membership.id, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds } } : {}) }, attributes: ['patientId'], group: ['patientId'], raw: true });
    const patientIds = encounters.map((row) => row.patientId);
    where.patientId = patientIds.length ? { [Op.in]: patientIds } : { [Op.eq]: null };
  }
  const page = Number(query.page || 1); const limit = Number(query.limit || 25);
  const { rows, count } = await PatientMedicalDocument.findAndCountAll({ where, include: includes, distinct: true, order: [[query.sort || 'createdAt', query.direction || 'DESC'], ['id','DESC']], limit, offset: (page - 1) * limit });
  return { items: rows.map(safe), pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) } };
}

async function validateRelatedEntity(ctx, scope, patientId, branchId, type, id) {
  if (!type && !id) return { relatedEntityType: null, relatedEntityId: null, consultationId: null };
  if (!type || !id) throw badRequest('Choose both a related record type and record.');
  const where = { id, clinicId: ctx.clinicId, branchId, patientId };
  if (type === 'appointment') {
    const row = await ClinicAppointment.findOne({ where }); if (!row) throw notFound('Related appointment not found');
  } else if (type === 'consultation') {
    const row = await ClinicConsultation.findOne({ where }); if (!row) throw notFound('Related consultation not found');
    if (ctx.role.slug === 'doctor' && row.doctorMembershipId !== ctx.membership.id) throw notFound('Related consultation not found');
    return { relatedEntityType: type, relatedEntityId: id, consultationId: id };
  } else if (type === 'lab_order') {
    const row = await ClinicLabOrder.findOne({ where }); if (!row) throw notFound('Related laboratory order not found');
  } else throw badRequest('Unsupported related record type.');
  return { relatedEntityType: type, relatedEntityId: id, consultationId: null };
}

async function upload(req, ctx, scope, body, file) {
  if (!file) throw badRequest('Choose a PDF, JPG, or PNG document to upload.');
  if (!categories.includes(body.category)) throw badRequest('Select a valid document category.');
  const [patient, branch] = await Promise.all([
    ClinicPatient.findOne({ where: { id: body.patientId, clinicId: ctx.clinicId, status: 'active' } }),
    Branch.findOne({ where: { id: body.branchId, clinicId: ctx.clinicId, status: 'active' } }),
  ]);
  if (!patient) throw notFound('Patient not found');
  if (!branch || (!scope.allBranches && !scope.branchIds.includes(branch.id))) throw notFound('Branch not found');
  if (patient.branchId && patient.branchId !== branch.id) throw badRequest('Select the branch assigned to this patient.');
  await assertPatientAccess(ctx, patient.id, branch.id);
  const related = await validateRelatedEntity(ctx, scope, patient.id, branch.id, body.relatedEntityType || (body.consultationId ? 'consultation' : null), body.relatedEntityId || body.consultationId);
  if (body.patientVisible && !ctx.permissions.has('medical_records.documents.release')) throw forbidden('You do not have permission to release documents to the patient portal.');
  if (body.patientVisible && !['consent','insurance','administrative'].includes(body.category)) throw badRequest('Medical results and clinical records must be finalized before release. Upload this document as clinic-only, then finalize and release it.');
  const saved = await storage.store(file);
  try {
    const row = await PatientMedicalDocument.create({
      clinicId: ctx.clinicId, branchId: branch.id, patientId: patient.id, ...related, uploadedBy: req.user.id,
      category: body.category, documentTitle: body.documentTitle?.trim() || String(file.originalname || 'Medical document').replace(/[\\/\0-\x1f]/g,'_').slice(0,180),
      description: body.description || null, documentDate: body.documentDate || null, originalFilename: String(file.originalname || 'document').replace(/[\\/\0-\x1f]/g,'_').slice(0,255),
      storageKey: saved.key, mimeType: saved.mimeType, bytes: saved.bytes, checksumSha256: saved.checksumSha256,
      patientVisible: body.patientVisible === true || body.patientVisible === 'true', status: body.patientVisible ? 'released' : 'uploaded', finalizedAt: body.patientVisible ? new Date() : null,
    });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'medical_document.uploaded', entityType: 'patient_medical_document', entityId: row.id, req, metadata: { patientId: patient.id, branchId: branch.id, category: row.category, relatedEntityType: row.relatedEntityType, relatedEntityId: row.relatedEntityId, released: row.patientVisible } });
    return safe(row);
  } catch (error) { await storage.remove(saved.key); throw error; }
}

async function getClinicDocument(id, req, ctx, scope, action) {
  const row = await PatientMedicalDocument.findOne({ where: scopedWhere(ctx, scope, { id, status: { [Op.ne]: 'archived' } }) });
  if (!row || !storage.filePath(row.storageKey)) throw fail404();
  await assertPatientAccess(ctx, row.patientId, row.branchId);
  await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: `medical_document.${action}`, entityType: 'patient_medical_document', entityId: row.id, req, metadata: { patientId: row.patientId, branchId: row.branchId, category: row.category } });
  return { row: safe(row), path: storage.filePath(row.storageKey), mimeType: row.mimeType, originalFilename: row.originalFilename };
}

async function setStatus(id, status, req, ctx, scope) {
  const row = await PatientMedicalDocument.findOne({ where: scopedWhere(ctx, scope, { id }) });
  if (!row) throw fail404();
  await assertPatientAccess(ctx, row.patientId, row.branchId);
  const transitions = {
    uploaded: ['under_review','finalized','archived'],
    under_review: ['finalized','archived'],
    finalized: ['released','archived'],
    released: ['finalized','archived'],
    archived: ['uploaded'],
  };
  if (!transitions[row.status]?.includes(status)) throw badRequest(`A ${row.status.replaceAll('_',' ')} document cannot be changed to ${status.replaceAll('_',' ')}.`);
  const required = { archived: 'medical_records.documents.archive', released: 'medical_records.documents.release', finalized: 'medical_records.documents.finalize' }[status];
  const permission = status === 'under_review' ? 'medical_records.documents.finalize' : status === 'uploaded' ? 'medical_records.documents.restore' : status === 'finalized' && row.status === 'released' ? 'medical_records.documents.release' : required;
  if (permission && !ctx.permissions.has(permission) && !(status === 'archived' && ctx.permissions.has('medical_records.documents.delete'))) throw forbidden('You do not have permission to perform this document action.');
  if (status === 'released' && !row.finalizedAt && !['consent','insurance','administrative'].includes(row.category)) throw badRequest('Finalize this document before releasing it to the patient.');
  if (status === 'finalized') await row.update({ status, finalizedAt: new Date(), patientVisible: false });
  else if (status === 'released') {
    if (!row.finalizedAt && !['consent','insurance','administrative'].includes(row.category)) throw badRequest('Finalize this document before releasing it to the patient.');
    await row.update({ status, patientVisible: true, finalizedAt: row.finalizedAt || new Date(), archivedAt: null });
  }
  else if (status === 'archived') await row.update({ status, patientVisible: false, archivedAt: new Date() });
  else if (status === 'uploaded' && row.status === 'archived') await row.update({ status: row.finalizedAt ? 'finalized' : 'uploaded', archivedAt: null });
  else if (status === 'uploaded' && row.status === 'released') await row.update({ status: row.finalizedAt ? 'finalized' : 'uploaded', patientVisible: false });
  else await row.update({ status, patientVisible: false });
  await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: `medical_document.${status}`, entityType: 'patient_medical_document', entityId: row.id, req, metadata: { patientId: row.patientId, branchId: row.branchId, category: row.category } });
  return safe(row);
}

async function auditHistory(id, ctx, scope) {
  const row = await PatientMedicalDocument.findOne({ where: scopedWhere(ctx, scope, { id }) });
  if (!row) throw fail404();
  await assertPatientAccess(ctx, row.patientId, row.branchId);
  return AuditLog.findAll({ where: { clinicId: ctx.clinicId, entityType: 'patient_medical_document', entityId: String(id) }, attributes: ['id','userId','action','metadata','createdAt'], include: [{ model: User, as: 'user', attributes: ['id','name'] }], order: [['createdAt','DESC']], limit: 100 });
}

async function getPatientDocument(id, userId) {
  const links = await ClinicPatient.findAll({ where: { userId, status: 'active' }, attributes: ['id','clinicId'], raw: true });
  if (!links.length) throw fail404();
  const row = await PatientMedicalDocument.findOne({ where: { id, patientId: { [Op.in]: links.map((x) => x.id) }, clinicId: { [Op.in]: [...new Set(links.map((x) => x.clinicId))] }, status: 'released', patientVisible: true } });
  const path = row && storage.filePath(row.storageKey);
  if (!row || !path) throw fail404();
  await audit.log({ userId, clinicId: row.clinicId, action: 'medical_document.patient_downloaded', entityType: 'patient_medical_document', entityId: row.id, metadata: { patientId: row.patientId, branchId: row.branchId } });
  return { row: safe(row), path, mimeType: row.mimeType, originalFilename: row.originalFilename };
}

module.exports = { list, upload, getClinicDocument, getPatientDocument, setStatus, auditHistory, safe };
