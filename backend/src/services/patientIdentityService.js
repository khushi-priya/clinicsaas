'use strict';

const { Op, Transaction } = require('sequelize');
const { sequelize, User, UserPlatformRole, Role, PatientProfile, ClinicPatient, Clinic, Branch } = require('../models');
const { randomUUID } = require('crypto');
const { normalizeEmail, normalizeMobile } = require('../utils/identifiers');
const { badRequest, conflict, notFound } = require('../utils/errors');
const audit = require('./auditService');
const { env } = require('../config/environment');

const patientRoleWhere = { slug: 'patient', scope: 'platform' };

function patientCode(id) { return `CS-P-${String(id).padStart(8, '0')}`; }
function globalPatientRole() { return Role.findOne({ where: patientRoleWhere }); }

async function lookup(query, clinicId, transaction) {
  const q = String(query || '').trim();
  if (q.length < 2) throw badRequest('Enter at least two characters to search');
  const role = await globalPatientRole();
  if (!role) throw new Error('Patient platform role is not configured');
  const exactMobile = normalizeMobile(q);
  const mobileDigits = q.replace(/\D/g, '');
  const exactEmail = normalizeEmail(q);
  const codeMatch = /^CS-P-(\d+)$/i.exec(q);
  const userWhere = { [Op.or]: [
    { name: { [Op.like]: `%${q}%` } },
    ...(q.includes('@') ? [{ email: { [Op.like]: `%${exactEmail}%` } }] : []),
    ...(exactMobile ? [{ mobile: exactMobile }] : []),
    ...(mobileDigits.length >= 2 ? [{ mobile: { [Op.like]: `%${mobileDigits}%` } }] : []),
    ...(codeMatch ? [{ id: Number(codeMatch[1]) }] : []),
  ] };
  const users = await User.findAll({ where: userWhere, attributes: ['id', 'name', 'mobile', 'email', 'status', 'mobileVerifiedAt', 'emailVerifiedAt'], include: [
    { model: UserPlatformRole, as: 'platformRoles', attributes: [], required: true, where: { roleId: role.id } },
    { model: PatientProfile, as: 'patientProfile', attributes: ['dateOfBirth', 'gender'], required: false },
  ], order: [['name', 'ASC']], limit: 20, transaction });
  const associations = clinicId && users.length ? await ClinicPatient.findAll({ where: { clinicId, userId: { [Op.in]: users.map((u) => u.id) } }, attributes: ['userId', 'patientNumber', 'branchId'], transaction }) : [];
  const byUser = new Map(associations.map((row) => [row.userId, row]));
  return users.map((user) => {
    const profile = user.patientProfile;
    const association = byUser.get(user.id);
    return { id: user.id, patientCode: patientCode(user.id), name: user.name, mobile: user.mobile, email: user.email,
      status: user.status, mobileVerified: Boolean(user.mobileVerifiedAt), emailVerified: Boolean(user.emailVerifiedAt),
      dateOfBirth: profile?.dateOfBirth || null, gender: profile?.gender || 'unspecified',
      linkedToClinic: Boolean(association), ...(association ? { clinicPatientNumber: association.patientNumber, branchId: association.branchId } : {}) };
  });
}

async function linkToClinic({ clinicId, branchId = null, userId, actorId, req, source = 'clinic_staff' }) {
  const id = Number(userId);
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const role = await globalPatientRole();
    const user = await User.findByPk(id, { attributes: ['id', 'name', 'mobile', 'email', 'status'], transaction, lock: transaction.LOCK.UPDATE });
    if (!user || !await UserPlatformRole.findOne({ where: { userId: id, roleId: role?.id }, transaction })) throw notFound('Patient account not found');
    const clinic = await Clinic.findByPk(Number(clinicId), { transaction });
    if (!clinic) throw notFound('Clinic not found');
    if (branchId) {
      const branch = await Branch.findOne({ where: { id: Number(branchId), clinicId: Number(clinicId), status: 'active' }, transaction });
      if (!branch) throw badRequest('Select an active branch in this clinic', { code: 'INVALID_BRANCH' });
    }
    let association = await ClinicPatient.findOne({ where: { clinicId: Number(clinicId), userId: id }, transaction, lock: transaction.LOCK.UPDATE });
    let created = false;
    if (!association) {
      const fullName = String(user.name || '').trim().split(/\s+/);
      const firstName = fullName.shift() || 'Patient';
      const lastName = fullName.join(' ') || 'Pending';
      association = await ClinicPatient.create({ clinicId: Number(clinicId), branchId: branchId ? Number(branchId) : null, userId: id,
        patientNumber: `P-${clinicId}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`,
        firstName, lastName, phone: user.mobile, email: user.email, status: 'active', createdBy: actorId }, { transaction });
      created = true;
    } else if (branchId && !association.branchId) {
      await association.update({ branchId: Number(branchId) }, { transaction });
    }
    await audit.log({ userId: actorId, clinicId: Number(clinicId), action: created ? 'patient.linked_to_clinic' : 'patient.clinic_association_reused', entityType: 'patient', entityId: association.id, req, transaction, metadata: { patientUserId: id, patientNumber: association.patientNumber, branchId: association.branchId, registrationSource: source } });
    return { id: association.id, userId: id, patientNumber: association.patientNumber, clinicId: association.clinicId, branchId: association.branchId, created };
  });
}

async function registerGlobal(input, actorId, req, clinicId = null, branchId = null, source = 'staff_registration', clinicPatientData = {}) {
  const name = String(input.name || `${input.firstName || ''} ${input.lastName || ''}`).trim().replace(/\s+/g, ' ');
  if (name.length < 2) throw badRequest('Patient name is required');
  const mobile = input.mobile || input.phone ? normalizeMobile(input.mobile || input.phone) : null;
  const email = input.email ? normalizeEmail(input.email) : null;
  if (!mobile && !email && !input.provisional) throw badRequest('A mobile number or email is required');
  const role = await globalPatientRole();
  if (!role) throw new Error('Patient platform role is not configured');
  try {
    return await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
      if (clinicId) {
        const clinic = await Clinic.findByPk(Number(clinicId), { transaction, lock: transaction.LOCK.UPDATE });
        if (!clinic) throw notFound('Clinic not found');
        if (branchId && !await Branch.findOne({ where: { id: Number(branchId), clinicId: Number(clinicId), status: 'active' }, transaction })) throw badRequest('Select an active branch in this clinic', { code: 'INVALID_BRANCH' });
      }
      const duplicateWhere = [];
      if (mobile) duplicateWhere.push({ mobile });
      if (email) duplicateWhere.push({ email });
      let user = duplicateWhere.length ? await User.findOne({ where: { [Op.or]: duplicateWhere }, transaction, lock: transaction.LOCK.UPDATE }) : null;
      if (user) {
        if (!await UserPlatformRole.findOne({ where: { userId: user.id, roleId: role.id }, transaction })) throw conflict('That phone or email belongs to a non-patient account. Contact support to prevent an unsafe identity link.', { code: 'CONTACT_IN_USE' });
        throw conflict('A patient account already uses that phone or email. Search and select the existing patient instead.', { code: 'PATIENT_EXISTS', patientId: user.id });
      }
      user = await User.create({ name, mobile, email, passwordHash: null, status: 'pending', mobileVerifiedAt: null, emailVerifiedAt: null }, { transaction });
      await PatientProfile.create({ userId: user.id, dateOfBirth: input.dateOfBirth || null, gender: input.gender || 'unspecified', address: input.address || null, city: input.city || null, state: input.state || null, postalCode: input.postalCode || null, emergencyContactName: input.emergencyContactName || null, emergencyContactPhone: input.emergencyContactPhone ? normalizeMobile(input.emergencyContactPhone) : null }, { transaction });
      await UserPlatformRole.create({ userId: user.id, roleId: role.id }, { transaction });
      await audit.log({ userId: actorId, clinicId: clinicId ? Number(clinicId) : null, action: 'patient.global_account.created', entityType: 'patient', entityId: user.id, req, transaction, metadata: { registrationSource: source, verificationStatus: 'pending', clinicId: clinicId ? Number(clinicId) : null, branchId: branchId ? Number(branchId) : null } });
      let association = null;
      if (clinicId) association = await linkInTransaction({ clinicId, branchId, user, actorId, req, source, transaction, clinicPatientData });
      return { userId: user.id, patientCode: patientCode(user.id), name: user.name, status: user.status, verificationStatus: 'pending', created: true, association };
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') throw conflict('A patient account with that phone or email already exists. Search and select it instead.', { code: 'PATIENT_EXISTS' });
    throw error;
  }
}

async function linkInTransaction({ clinicId, branchId, user, actorId, req, source, transaction, clinicPatientData = {} }) {
  let association = await ClinicPatient.findOne({ where: { clinicId: Number(clinicId), userId: user.id }, transaction, lock: transaction.LOCK.UPDATE });
  let created = false;
  if (!association) {
    const legacyWhere = { clinicId: Number(clinicId), userId: null, [Op.or]: [] };
    if (user.mobile) legacyWhere[Op.or].push({ phone: user.mobile });
    if (user.email) legacyWhere[Op.or].push({ email: user.email });
    if (legacyWhere[Op.or].length) association = await ClinicPatient.findOne({ where: legacyWhere, transaction, lock: transaction.LOCK.UPDATE });
    if (association) {
      await association.update({ userId: user.id, ...(branchId && !association.branchId ? { branchId: Number(branchId) } : {}) }, { transaction });
    } else {
      const parts = String(user.name || '').trim().split(/\s+/);
      association = await ClinicPatient.create({ clinicId: Number(clinicId), branchId: branchId ? Number(branchId) : null, userId: user.id,
      patientNumber: `P-${clinicId}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`,
      firstName: parts.shift() || 'Patient', lastName: parts.join(' ') || 'Pending', phone: user.mobile, email: user.email,
      dateOfBirth: clinicPatientData.dateOfBirth || null, gender: clinicPatientData.gender || 'unspecified',
      address: clinicPatientData.address || null, city: clinicPatientData.city || null, state: clinicPatientData.state || null, postalCode: clinicPatientData.postalCode || null,
      emergencyContactName: clinicPatientData.emergencyContactName || null, emergencyContactPhone: clinicPatientData.emergencyContactPhone || null,
      bloodGroup: clinicPatientData.bloodGroup || null, status: 'active', createdBy: actorId }, { transaction });
      created = true;
    }
  } else if (branchId && !association.branchId) await association.update({ branchId: Number(branchId) }, { transaction });
  await audit.log({ userId: actorId, clinicId: Number(clinicId), action: created ? 'patient.linked_to_clinic' : 'patient.clinic_association_reused', entityType: 'patient', entityId: association.id, req, transaction, metadata: { patientUserId: user.id, patientNumber: association.patientNumber, branchId: association.branchId, registrationSource: source } });
  return { id: association.id, userId: user.id, patientNumber: association.patientNumber, clinicId: association.clinicId, branchId: association.branchId, created };
}

module.exports = { lookup, linkToClinic, registerGlobal, patientCode };
