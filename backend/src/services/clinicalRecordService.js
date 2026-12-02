'use strict';
const { Op } = require('sequelize');
const { sequelize, Clinic, ClinicConsultation, ClinicPrescription, ClinicVital, ClinicTriageRecord, ClinicAppointment, ClinicPatient, ClinicMembership, ClinicQueueEntry, Branch, User } = require('../models');
const { badRequest, notFound, conflict } = require('../utils/errors');
const audit = require('./auditService');

function scoped(ctx, scope, extra = {}) {
  const where = { clinicId: ctx.clinicId, ...extra };
  if (!scope.allBranches) where.branchId = { [Op.in]: scope.branchIds };
  return where;
}
function onlyOwnDoctor(ctx) { return ctx.role.slug === 'doctor'; }
function assertDoctorOwns(ctx, appointment) {
  if (onlyOwnDoctor(ctx) && appointment.doctorMembershipId !== ctx.membership.id) throw notFound('Appointment not found');
}

async function listConsultations(ctx, scope, query) {
  const where = scoped(ctx, scope, query.patientId ? { patientId: query.patientId } : {});
  if (query.status) where.status = query.status;
  if (query.branchId) where.branchId = query.branchId;
  if (query.doctorMembershipId) where.doctorMembershipId = query.doctorMembershipId;
  if (onlyOwnDoctor(ctx)) where.doctorMembershipId = ctx.membership.id;
  if (query.q) {
    const term = `%${query.q}%`;
    where[Op.or] = [{ '$patient.patientNumber$': { [Op.like]: term } }, { '$patient.firstName$': { [Op.like]: term } }, { '$patient.lastName$': { [Op.like]: term } }, ...(Number.isInteger(Number(query.q)) ? [{ id: Number(query.q) }] : [])];
  }
  const appointmentInclude = { model: ClinicAppointment, as: 'appointment', attributes: ['id','appointmentDate','startTime','status','reason','appointmentType'] };
  if (query.date) { appointmentInclude.where = { appointmentDate: query.date }; appointmentInclude.required = true; }
  const result = await ClinicConsultation.findAndCountAll({ where, distinct: true, include: [
    { model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName','phone','dateOfBirth','gender'] },
    appointmentInclude,
    { model: ClinicMembership, as: 'doctor', attributes: ['id'], include: [{ model: User, as: 'user', attributes: ['id','name'] }] },
    { model: Branch, as: 'branch', attributes: ['id','name'] },
  ], order: [['createdAt','DESC']], limit: query.limit, offset: (query.page - 1) * query.limit });
  const canViewClinicalRecord = ctx.permissions?.has('medical_records.view') || ctx.permissions?.has('medical_records.history.view');
  const items = result.rows.map((row) => {
    const item = row.toJSON();
    // Consultation access can be granted for operations oversight. Keep status,
    // appointment and roster details available while withholding clinical notes.
    if (!canViewClinicalRecord) {
      for (const field of ['speciality', 'templateKey', 'templateVersion', 'templateData', 'chiefComplaints', 'symptoms', 'examinationFindings', 'diagnoses', 'treatmentPlan', 'doctorObservations', 'followUpDate', 'followUpRecommendations', 'shareWithPatient']) delete item[field];
    }
    return item;
  });
  return { items, total: result.count, page: query.page, limit: query.limit };
}

async function listFollowUpRecommendations(ctx, scope) {
  const where = { clinicId: ctx.clinicId, status: 'finalized', followUpDate: { [Op.ne]: null } };
  if (!scope.allBranches) where.branchId = { [Op.in]: scope.branchIds || [] };
  if (onlyOwnDoctor(ctx)) where.doctorMembershipId = ctx.membership.id;
  return ClinicConsultation.findAll({ where, attributes: ['id','clinicId','branchId','patientId','doctorMembershipId','followUpDate','followUpRecommendations'], include: [
    { model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName'] },
    { model: Branch, as: 'branch', attributes: ['id','name'] },
    { model: ClinicAppointment, as: 'followUpAppointments', attributes: ['id','appointmentDate','startTime','status','appointmentType'], required: false },
  ], order: [['followUpDate','ASC']] });
}

async function createConsultation(req, ctx, scope, body) {
  return sequelize.transaction(async (transaction) => {
    const appointment = await ClinicAppointment.findOne({ where: { id: body.appointmentId, clinicId: ctx.clinicId, branchId: body.branchId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!appointment || (!scope.allBranches && !scope.branchIds.includes(appointment.branchId))) throw notFound('Appointment not found');
    assertDoctorOwns(ctx, appointment);
    if (appointment.status !== 'checked_in') throw badRequest('Only a checked-in appointment can start a consultation.');
    const queueEntry = await ClinicQueueEntry.findOne({ where: { clinicId: ctx.clinicId, branchId: appointment.branchId, appointmentId: appointment.id }, transaction, lock: transaction.LOCK.UPDATE });
    const clinic = await Clinic.findByPk(ctx.clinicId, { transaction });
    const eligibleQueueStatus = clinic?.triageEnabled === false ? ['ready_for_doctor', 'waiting_for_nurse'] : ['ready_for_doctor'];
    if (!queueEntry || !eligibleQueueStatus.includes(queueEntry.status)) throw badRequest(clinic?.triageEnabled === false ? 'The patient must be checked in and present in the doctor queue before a consultation can start.' : 'The nurse must complete triage and mark the patient ready before a consultation can start.');
    const exists = await ClinicConsultation.findOne({ where: { clinicId: ctx.clinicId, appointmentId: appointment.id }, transaction });
    if (exists) throw conflict('A consultation already exists for this appointment.');
    const fields = { ...body }; delete fields.appointmentId; delete fields.branchId;
    const row = await ClinicConsultation.create({ ...fields, templateData: body.templateData || {}, clinicId: ctx.clinicId, branchId: appointment.branchId, appointmentId: appointment.id, patientId: appointment.patientId, doctorMembershipId: appointment.doctorMembershipId, createdBy: req.user.id }, { transaction });
    await queueEntry.update({ status: 'in_consultation' }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'consultation.draft.created', entityType: 'consultation', entityId: row.id, req, metadata: { branchId: row.branchId, patientId: row.patientId, appointmentId: row.appointmentId }, transaction });
    return row;
  });
}

async function updateConsultation(req, ctx, scope, id, body) {
  return sequelize.transaction(async (transaction) => {
    const row = await ClinicConsultation.findOne({ where: { id, ...scoped(ctx, scope) }, transaction, lock: transaction.LOCK.UPDATE });
    if (!row) throw notFound('Consultation not found');
    if (row.status !== 'draft') throw badRequest('Finalized consultations are read-only. Add an amendment in the patient record instead.');
    if (onlyOwnDoctor(ctx) && row.doctorMembershipId !== ctx.membership.id) throw notFound('Consultation not found');
    await row.update(body, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'consultation.draft.updated', entityType: 'consultation', entityId: row.id, req, metadata: { branchId: row.branchId, fields: Object.keys(body) }, transaction });
    return row;
  });
}

async function finalizeConsultation(req, ctx, scope, id) {
  return sequelize.transaction(async (transaction) => {
    const row = await ClinicConsultation.findOne({ where: { id, ...scoped(ctx, scope) }, transaction, lock: transaction.LOCK.UPDATE });
    if (!row) throw notFound('Consultation not found');
    if (row.status !== 'draft') throw badRequest('This consultation is already finalized.');
    if (onlyOwnDoctor(ctx) && row.doctorMembershipId !== ctx.membership.id) throw notFound('Consultation not found');
    if (!row.chiefComplaints?.trim() && !(row.diagnoses || []).length && !row.treatmentPlan?.trim()) throw badRequest('Add a chief complaint, diagnosis, or treatment plan before finalizing.');
    await row.update({ status: 'finalized', finalizedAt: new Date() }, { transaction });
    await ClinicAppointment.update({ status: 'completed' }, { where: { id: row.appointmentId, clinicId: ctx.clinicId, status: 'checked_in' }, transaction });
    await ClinicQueueEntry.update({ status: 'completed' }, { where: { appointmentId: row.appointmentId, clinicId: ctx.clinicId, status: 'in_consultation' }, transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'consultation.finalized', entityType: 'consultation', entityId: row.id, req, metadata: { branchId: row.branchId, patientId: row.patientId }, transaction });
    return row;
  });
}

async function recordVitals(req, ctx, scope, patientId, body) {
  return sequelize.transaction(async (transaction) => {
    const patient = await ClinicPatient.findOne({ where: { id: patientId, clinicId: ctx.clinicId }, transaction });
    const branch = await Branch.findOne({ where: { id: body.branchId, clinicId: ctx.clinicId, status: 'active' }, transaction });
    if (!patient || !branch || (!scope.allBranches && !scope.branchIds.includes(branch.id))) throw notFound('Patient or branch not found');
    if (!body.appointmentId && !body.consultationId) throw badRequest('Select a checked-in appointment before recording vital signs.', { code: 'VITALS_APPOINTMENT_REQUIRED' });
    let appointment;
    if (body.consultationId) {
      const consultation = await ClinicConsultation.findOne({ where: { id: body.consultationId, patientId, clinicId: ctx.clinicId, branchId: branch.id }, transaction });
      if (!consultation) throw notFound('Consultation not found for this patient');
      if (onlyOwnDoctor(ctx) && consultation.doctorMembershipId !== ctx.membership.id) throw notFound('Consultation not found');
      if (body.appointmentId && Number(body.appointmentId) !== consultation.appointmentId) throw notFound('Appointment not found for this consultation');
      if (!body.appointmentId) body = { ...body, appointmentId: consultation.appointmentId };
    }
    appointment = await ClinicAppointment.findOne({ where: { id: body.appointmentId, patientId, clinicId: ctx.clinicId, branchId: branch.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!appointment) throw notFound('Appointment not found for this patient');
    assertDoctorOwns(ctx, appointment);
    if (appointment.status !== 'checked_in') {
      const queueEntry = await ClinicQueueEntry.findOne({ where: { clinicId: ctx.clinicId, branchId: branch.id, appointmentId: appointment.id }, transaction, lock: transaction.LOCK.UPDATE });
      if (queueEntry && ['waiting_for_nurse', 'triage_in_progress', 'ready_for_doctor'].includes(queueEntry.status)) {
        await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'vitals.appointment_queue_status_conflict', entityType: 'appointment', entityId: appointment.id, req, metadata: { branchId: branch.id, appointmentStatus: appointment.status, queueEntryId: queueEntry.id, queueStatus: queueEntry.status } });
        throw conflict('The queue shows this appointment in triage, but the appointment is not checked in. Ask reception to verify the check-in status before recording vitals.', { code: 'APPOINTMENT_QUEUE_STATUS_CONFLICT' });
      }
      if (['booked', 'confirmed'].includes(appointment.status)) throw badRequest('Please check in this appointment at reception before recording vitals.', { code: 'VITALS_APPOINTMENT_NOT_CHECKED_IN' });
      throw badRequest(`Vitals cannot be recorded because this appointment is ${appointment.status.replaceAll('_', ' ')}.`, { code: 'VITALS_APPOINTMENT_NOT_CHECKED_IN' });
    }
    const heightM = Number(body.heightCm) / 100;
    const bmi = body.weightKg !== undefined && body.heightCm !== undefined && heightM > 0
      ? Math.round((Number(body.weightKg) / (heightM * heightM)) * 100) / 100
      : null;
    const row = await ClinicVital.create({ ...body, bmi, clinicId: ctx.clinicId, patientId, recordedBy: req.user.id, recordedAt: new Date() }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'vitals.recorded', entityType: 'patient', entityId: patientId, req, metadata: { branchId: branch.id, vitalId: row.id, appointmentId: row.appointmentId, consultationId: row.consultationId }, transaction });
    return row;
  });
}

async function getTriageRecord(ctx, scope, appointmentId) {
  const appointment = await ClinicAppointment.findOne({ where: { id: appointmentId, clinicId: ctx.clinicId }, include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName','dateOfBirth','gender'] }, { model: ClinicMembership, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['name'] }] }, { model: Branch, as: 'branch', attributes: ['id','name'] }, { model: ClinicTriageRecord, as: 'triageRecord', include: [{ model: User, as: 'enteredByUser', attributes: ['id','name'] }, { model: User, as: 'completedByUser', attributes: ['id','name'] }] }] });
  if (!appointment || (!scope.allBranches && !scope.branchIds.includes(appointment.branchId))) throw notFound('Appointment not found');
  assertDoctorOwns(ctx, appointment);
  return appointment;
}

async function saveTriageRecord(req, ctx, scope, appointmentId, body) {
  return sequelize.transaction(async (transaction) => {
    const appointment = await ClinicAppointment.findOne({ where: { id: appointmentId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!appointment || (!scope.allBranches && !scope.branchIds.includes(appointment.branchId))) throw notFound('Appointment not found');
    if (onlyOwnDoctor(ctx)) throw notFound('Appointment not found');
    if (appointment.status !== 'checked_in') throw badRequest('Please check in this appointment at reception before recording triage.');
    const queue = await ClinicQueueEntry.findOne({ where: { clinicId: ctx.clinicId, branchId: appointment.branchId, appointmentId: appointment.id, status: 'triage_in_progress' }, transaction, lock: transaction.LOCK.UPDATE });
    if (!queue) throw badRequest('Start triage for this appointment before saving triage details.');
    let record = await ClinicTriageRecord.findOne({ where: { clinicId: ctx.clinicId, appointmentId: appointment.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (record?.status === 'completed') throw badRequest('Completed triage is read-only. Add new observations to the consultation.');
    const values = { ...body, clinicId: ctx.clinicId, branchId: appointment.branchId, patientId: appointment.patientId, appointmentId: appointment.id };
    if (record) await record.update(values, { transaction });
    else record = await ClinicTriageRecord.create({ ...values, enteredBy: req.user.id }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'triage.draft.saved', entityType: 'appointment', entityId: appointment.id, req, transaction, metadata: { branchId: appointment.branchId, triageRecordId: record.id } });
    return record;
  });
}

async function patientHistory(ctx, scope, patientId) {
  const patient = await ClinicPatient.findOne({ where: { id: patientId, clinicId: ctx.clinicId } });
  if (!patient) throw notFound('Patient not found');
  if (!scope.allBranches && patient.branchId && !scope.branchIds.includes(patient.branchId)) throw notFound('Patient not found');
  if (onlyOwnDoctor(ctx)) {
    const authorizedEncounter = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, patientId, doctorMembershipId: ctx.membership.id, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds } } : {}) }, attributes: ['id'] });
    if (!authorizedEncounter) throw notFound('Patient not found');
  } else if (!scope.allBranches && !patient.branchId) {
    const hasAccessibleEncounter = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, patientId, branchId: { [Op.in]: scope.branchIds } }, attributes: ['id'] });
    if (!hasAccessibleEncounter) throw notFound('Patient not found');
  }
  const consultationWhere = { clinicId: ctx.clinicId, patientId, status: 'finalized' };
  const vitalWhere = { clinicId: ctx.clinicId, patientId };
  const triageWhere = { clinicId: ctx.clinicId, patientId };
  if (!scope.allBranches) { consultationWhere.branchId = { [Op.in]: scope.branchIds }; vitalWhere.branchId = { [Op.in]: scope.branchIds }; triageWhere.branchId = { [Op.in]: scope.branchIds }; }
  if (onlyOwnDoctor(ctx)) {
    consultationWhere.doctorMembershipId = ctx.membership.id;
    const ownAppointments = await ClinicAppointment.findAll({ where: { clinicId: ctx.clinicId, patientId, doctorMembershipId: ctx.membership.id, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds } } : {}) }, attributes: ['id'], raw: true });
    vitalWhere.appointmentId = { [Op.in]: ownAppointments.map((row) => row.id) };
    triageWhere.appointmentId = { [Op.in]: ownAppointments.map((row) => row.id) };
  }
  const [consultations, vitals, prescriptions, triageRecords] = await Promise.all([
    ClinicConsultation.findAll({ where: consultationWhere, order: [['finalizedAt','DESC']] }),
    ClinicVital.findAll({ where: vitalWhere, include: [{ model: User, as: 'recorder', attributes: ['id','name'] }], order: [['recordedAt','DESC']], limit: 100 }),
    ClinicPrescription.findAll({ where: { clinicId: ctx.clinicId, patientId, status: 'active', ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds } } : {}), ...(onlyOwnDoctor(ctx) ? { doctorMembershipId: ctx.membership.id } : {}) }, order: [['createdAt','DESC']], limit: 100 }),
    ClinicTriageRecord.findAll({ where: triageWhere, include: [{ model: User, as: 'enteredByUser', attributes: ['id','name'] }, { model: User, as: 'completedByUser', attributes: ['id','name'] }], order: [['updatedAt','DESC']], limit: 100 }),
  ]);
  return { patient: { id: patient.id, patientNumber: patient.patientNumber, allergies: patient.allergies || [], existingConditions: patient.existingConditions || [], currentMedications: patient.currentMedications || [], medicalHistory: patient.medicalHistory, surgicalHistory: patient.surgicalHistory, familyHistory: patient.familyHistory }, consultations, vitals, prescriptions, triageRecords };
}

module.exports = { listConsultations, listFollowUpRecommendations, createConsultation, updateConsultation, finalizeConsultation, recordVitals, getTriageRecord, saveTriageRecord, patientHistory };
