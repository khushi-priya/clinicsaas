'use strict';
const { ClinicPrescription, ClinicConsultation, ClinicPatient, Branch, sequelize } = require('../models');
const { notFound, badRequest, forbidden } = require('../utils/errors');
const audit = require('./auditService');

const scoped = (ctx, scope) => ({ clinicId: ctx.clinicId, ...(!scope.allBranches ? { branchId: scope.branchIds || [] } : {}) });

async function list(ctx, scope, consultationId) {
  const where = { ...scoped(ctx, scope), ...(consultationId ? { consultationId } : {}) };
  if (ctx.role.slug === 'doctor') where.doctorMembershipId = ctx.membership.id;
  return ClinicPrescription.findAll({ where, include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName'] }, { model: Branch, as: 'branch', attributes: ['id','name'] }], order: [['createdAt', 'DESC']], limit: 300 });
}

async function create(req, ctx, scope, consultationId, body) {
  if (ctx.role.slug !== 'doctor') throw forbidden('Only a doctor can create a prescription.');
  return sequelize.transaction(async (transaction) => {
    const consultation = await ClinicConsultation.findOne({ where: { id: consultationId, ...scoped(ctx, scope) }, transaction, lock: transaction.LOCK.UPDATE });
    if (!consultation) throw notFound('Consultation not found');
    if (ctx.role.slug === 'doctor' && consultation.doctorMembershipId !== ctx.membership.id) throw notFound('Consultation not found');
    if (consultation.status !== 'draft') throw badRequest('Prescriptions cannot be added to a finalized consultation.');
    const prescription = await ClinicPrescription.create({ clinicId: ctx.clinicId, branchId: consultation.branchId, patientId: consultation.patientId, consultationId: consultation.id, doctorMembershipId: consultation.doctorMembershipId, medicines: body.medicines, notes: body.notes || null, createdBy: req.user.id }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'prescription.created', entityType: 'prescription', entityId: prescription.id, req, transaction, metadata: { branchId: prescription.branchId, patientId: prescription.patientId, consultationId: prescription.consultationId, medicineCount: prescription.medicines.length } });
    return prescription;
  });
}

module.exports = { list, create };
