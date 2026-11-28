'use strict';
const { Op } = require('sequelize');
const { PatientMedicalDocument, ClinicPatient, ClinicConsultation, Branch } = require('../models');
const storage = require('./privateDocumentStorage');
const audit = require('./auditService');
const { badRequest, notFound } = require('../utils/errors');

const categories = ['medical_history','lab_report','imaging','referral','insurance','other'];
const fail404 = () => notFound('Medical document not found');
function scopedWhere(ctx, scope, extra = {}) {
  return { clinicId: ctx.clinicId, ...(scope?.allBranches ? {} : { branchId: { [Op.in]: scope?.branchIds || [] } }), ...extra };
}
async function list(ctx, scope, patientId) {
  const rows = await PatientMedicalDocument.findAll({ where: scopedWhere(ctx, scope, { ...(patientId ? { patientId } : {}), status: 'active' }), attributes: ['id','patientId','branchId','consultationId','category','originalFilename','mimeType','bytes','patientVisible','createdAt'], include: [{ model: ClinicPatient, as: 'patient', attributes: ['firstName','lastName','patientNumber'] }], order: [['createdAt','DESC']] });
  return rows;
}
async function upload(req, ctx, scope, body, file) {
  if (!file) throw badRequest('Choose a PDF, JPG, or PNG document to upload.');
  const patient = await ClinicPatient.findOne({ where: { id: body.patientId, clinicId: ctx.clinicId, status: 'active' } });
  if (!patient) throw notFound('Patient not found');
  const branch = await Branch.findOne({ where: { id: body.branchId, clinicId: ctx.clinicId, status: 'active' } });
  if (!branch || (!scope.allBranches && !scope.branchIds.includes(branch.id))) throw notFound('Branch not found');
  if (patient.branchId && patient.branchId !== branch.id) throw badRequest('Select the branch assigned to this patient.');
  if (!categories.includes(body.category)) throw badRequest('Select a valid document category.');
  if (body.consultationId) {
    const consultation = await ClinicConsultation.findOne({ where: { id: body.consultationId, clinicId: ctx.clinicId, branchId: branch.id, patientId: patient.id } });
    if (!consultation) throw notFound('Consultation not found for this patient and branch');
  }
  const saved = await storage.store(file);
  try {
    const row = await PatientMedicalDocument.create({ clinicId: ctx.clinicId, branchId: branch.id, patientId: patient.id, consultationId: body.consultationId || null, uploadedBy: req.user.id, category: body.category, originalFilename: String(file.originalname || 'document').replace(/[\\/\0-\x1f]/g,'_').slice(0,255), storageKey: saved.key, mimeType: saved.mimeType, bytes: saved.bytes, patientVisible: body.patientVisible === true || body.patientVisible === 'true' });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'medical_document.uploaded', entityType: 'patient_medical_document', entityId: row.id, req, metadata: { patientId: patient.id, branchId: branch.id, category: row.category, patientVisible: row.patientVisible } });
    return row;
  } catch (error) { await storage.remove(saved.key); throw error; }
}
async function getClinicDocument(id, ctx, scope) {
  const row = await PatientMedicalDocument.findOne({ where: scopedWhere(ctx, scope, { id, status: 'active' }) });
  if (!row || !storage.filePath(row.storageKey)) throw fail404();
  return { row, path: storage.filePath(row.storageKey) };
}
async function remove(id, req, ctx, scope) {
  const row = await PatientMedicalDocument.findOne({ where: scopedWhere(ctx, scope, { id, status: 'active' }) });
  if (!row) throw fail404();
  await row.update({ status: 'deleted' });
  await storage.remove(row.storageKey);
  await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'medical_document.deleted', entityType: 'patient_medical_document', entityId: row.id, req, metadata: { patientId: row.patientId, branchId: row.branchId, category: row.category } });
  return { id: row.id };
}
async function getPatientDocument(id, userId) {
  const links = await ClinicPatient.findAll({ where: { userId, status: 'active' }, attributes: ['id','clinicId'], raw: true });
  if (!links.length) throw fail404();
  const row = await PatientMedicalDocument.findOne({ where: { id, patientId: { [Op.in]: links.map((x) => x.id) }, clinicId: { [Op.in]: links.map((x) => x.clinicId) }, status: 'active', patientVisible: true } });
  const path = row && storage.filePath(row.storageKey);
  if (!row || !path) throw fail404();
  return { row, path };
}
module.exports = { list, upload, getClinicDocument, getPatientDocument, remove };
