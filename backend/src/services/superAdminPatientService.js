'use strict';

const { Op } = require('sequelize');
const { randomUUID } = require('crypto');
const { sequelize, User, UserPlatformRole, Role, PatientProfile, AuditLog, Clinic, Branch, ClinicPatient, ClinicMembership } = require('../models');
const audit = require('./auditService');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { env } = require('../config/environment');
const platformSubscriptions = require('./superAdminPlatformService');

const patientRole = { model: Role, as: 'role', attributes: [], where: { slug: 'patient', scope: 'platform' }, required: true };

async function list({ page = 1, limit = 20, search, status } = {}) {
  page = Math.max(1, Number(page) || 1);
  limit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};
  if (status && status !== 'all') where.status = status;
  if (search) where[Op.or] = [{ name: { [Op.like]: `%${search}%` } }, { email: { [Op.like]: `%${search}%` } }, { mobile: { [Op.like]: `%${search}%` } }];
  const [total, users] = await Promise.all([
    User.count({ where, include: [{ model: UserPlatformRole, as: 'platformRoles', attributes: [], required: true, include: [patientRole] }], distinct: true }),
    User.findAll({ where, attributes: ['id', 'name', 'email', 'mobile', 'status', 'createdAt', 'lastLoginAt', 'mobileVerifiedAt'], include: [{ model: UserPlatformRole, as: 'platformRoles', attributes: [], required: true, include: [patientRole] }, { model: PatientProfile, as: 'patientProfile', attributes: ['dateOfBirth', 'gender'], required: false }], order: [['createdAt', 'DESC'], ['id', 'DESC']], limit, offset: (page - 1) * limit, subQuery: false }),
  ]);
  return { items: users.map((user) => ({ ...user.toJSON(), patientCode: `CS-P-${String(user.id).padStart(8, '0')}` })), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

async function details(id) {
  const user = await User.findByPk(Number(id), { attributes: ['id', 'name', 'email', 'mobile', 'status', 'createdAt', 'updatedAt', 'lastLoginAt', 'emailVerifiedAt', 'mobileVerifiedAt'], include: [{ model: PatientProfile, as: 'patientProfile', attributes: ['dateOfBirth', 'gender'], required: false }] });
  if (!user) throw notFound('Patient not found');
  const role = await UserPlatformRole.findOne({ where: { userId: user.id }, include: [patientRole] });
  if (!role) throw notFound('Patient not found');
  const [activity, memberships] = await Promise.all([
    AuditLog.findAll({ where: { userId: user.id }, attributes: ['id', 'action', 'entityType', 'createdAt'], order: [['createdAt', 'DESC']], limit: 20 }),
    ClinicMembership.findAll({ where: { userId: user.id }, attributes: ['clinicId', 'status'], include: [{ model: Clinic, as: 'clinic', attributes: ['name'] }] }),
  ]);
  return { ...user.toJSON(), patientCode: `CS-P-${String(user.id).padStart(8, '0')}`, clinics: memberships.filter((m) => m.clinic).map((m) => ({ name: m.clinic.name, status: m.status })), activity };
}

async function update(id, input, req) {
  const user = await User.findByPk(Number(id));
  if (!user) throw notFound('Patient not found');
  const role = await UserPlatformRole.findOne({ where: { userId: user.id }, include: [patientRole] });
  if (!role) throw notFound('Patient not found');
  const patch = {};
  for (const key of ['name', 'email', 'mobile']) if (input[key] !== undefined) patch[key] = input[key];
  if (patch.email !== undefined && patch.email !== user.email) patch.emailVerifiedAt = null;
  if (patch.mobile !== undefined && patch.mobile !== user.mobile) patch.mobileVerifiedAt = null;
  try { if (Object.keys(patch).length) await user.update(patch); }
  catch (err) { if (err.name === 'SequelizeUniqueConstraintError') throw conflict('That phone or email is already used by another account', { code: 'USER_CONTACT_IN_USE' }); throw err; }
  if (input.dateOfBirth !== undefined || input.gender !== undefined) {
    await PatientProfile.upsert({ userId: user.id, ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth } : {}), ...(input.gender !== undefined ? { gender: input.gender } : {}) });
  }
  await audit.log({ userId: req.user.id, action: 'patient.account.updated', entityType: 'patient', entityId: user.id, req, metadata: { fields: Object.keys(input) } });
  return details(user.id);
}

async function setStatus(id, status, req) {
  const user = await User.findByPk(Number(id));
  if (!user) throw notFound('Patient not found');
  const role = await UserPlatformRole.findOne({ where: { userId: user.id }, include: [patientRole] });
  if (!role) throw notFound('Patient not found');
  if (!['active', 'inactive', 'suspended'].includes(status)) throw badRequest('Invalid patient status');
  await user.update({ status });
  await audit.log({ userId: req.user.id, action: 'patient.account.status_changed', entityType: 'patient', entityId: user.id, req, metadata: { status } });
  return { id: user.id, status: user.status };
}

async function branches(clinicId) {
  const clinic = await Clinic.findByPk(Number(clinicId), { attributes: ['id', 'name', 'status'] });
  if (!clinic || clinic.status !== 'active') throw notFound('Active clinic not found');
  return Branch.findAll({ where: { clinicId: clinic.id, status: 'active' }, attributes: ['id', 'name', 'branchCode'], order: [['name', 'ASC']] });
}

async function listClinicRegistrations({ page = 1, limit = 20, search, status } = {}) {
  page = Math.max(1, Number(page) || 1); limit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};
  if (status && status !== 'all') where.status = status;
  if (search) where[Op.or] = ['patientNumber', 'firstName', 'lastName', 'phone', 'email'].map((field) => ({ [field]: { [Op.like]: `%${search}%` } }));
  const { rows, count } = await ClinicPatient.findAndCountAll({
    where,
    attributes: ['id', 'clinicId', 'branchId', 'patientNumber', 'firstName', 'lastName', 'dateOfBirth', 'gender', 'phone', 'email', 'address', 'bloodGroup', 'emergencyContactPhone', 'status', 'createdAt'],
    include: [{ model: Clinic, as: 'clinic', attributes: ['id', 'name'], required: true }, { model: Branch, as: 'branch', attributes: ['id', 'name'], required: false }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']], limit, offset: (page - 1) * limit,
  });
  return { items: rows, pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) } };
}

async function registerClinicPatient(input, req) {
  await platformSubscriptions.ensureClinicLimit(Number(input.clinicId), 'maxPatients');
  const clinicId = Number(input.clinicId); const branchId = Number(input.branchId);
  const fullName = input.fullName.trim().replace(/\s+/g, ' ');
  const [firstName, ...last] = fullName.split(' '); const lastName = last.join(' ');
  if (!lastName) throw badRequest('Enter the patient’s first and last name', { code: 'VALIDATION_ERROR', errors: [{ field: 'fullName', message: 'Enter first and last name' }] });
  const phone = `${env.defaultCountryCode}${input.mobile}`;
  return sequelize.transaction({ isolationLevel: require('sequelize').Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const clinic = await Clinic.findOne({ where: { id: clinicId, status: 'active' }, transaction, lock: transaction.LOCK.UPDATE });
    if (!clinic) throw notFound('Active clinic not found');
    const branch = await Branch.findOne({ where: { id: branchId, clinicId, status: 'active' }, transaction, lock: transaction.LOCK.UPDATE });
    if (!branch) throw badRequest('Select an active branch that belongs to the selected clinic', { code: 'INVALID_BRANCH' });
    const duplicate = await ClinicPatient.findOne({ where: { clinicId, phone }, transaction, lock: transaction.LOCK.UPDATE });
    if (duplicate) throw conflict(`This phone number is already registered at ${clinic.name} as ${duplicate.patientNumber}`, { code: 'PATIENT_DUPLICATE' });
    const patientNumber = `P-${clinicId}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
    const patient = await ClinicPatient.create({
      clinicId, branchId, patientNumber, firstName, lastName, phone,
      dateOfBirth: input.dateOfBirth, gender: input.gender,
      email: input.email || null, address: input.address || null,
      city: input.city || null, state: input.state || null,
      district: input.district || null, postalCode: input.postalCode || null,
      bloodGroup: input.bloodGroup || null,
      emergencyContactPhone: input.emergencyContactMobile ? `${env.defaultCountryCode}${input.emergencyContactMobile}` : null,
      status: 'active', createdBy: req.user.id,
    }, { transaction });
    await audit.log({ userId: req.user.id, clinicId, action: 'patient.registered_by_super_admin', entityType: 'patient', entityId: patient.id, req, transaction, metadata: { branchId, patientNumber } });
    return { ...(await clinicPatientDetails(patient.id, transaction)).toJSON(), patientNumber };
  });
}

async function clinicPatientDetails(id, transaction) {
  const patient = await ClinicPatient.findByPk(Number(id), {
    attributes: { exclude: ['medicalHistory'] },
    include: [{ model: Clinic, as: 'clinic', attributes: ['id', 'name'], required: true }, { model: Branch, as: 'branch', attributes: ['id', 'name'], required: false }],
    transaction,
  });
  if (!patient) throw notFound('Clinic patient not found');
  return patient;
}

async function clinicRegistrationDetails(id) {
  return clinicPatientDetails(id);
}

async function setClinicPatientStatus(id, status, req) {
  if (!['active', 'inactive'].includes(status)) throw badRequest('Status must be active or inactive');
  const patient = await ClinicPatient.findByPk(Number(id), { attributes: ['id', 'clinicId', 'patientNumber', 'status'] });
  if (!patient) throw notFound('Clinic patient not found');
  await sequelize.transaction(async (transaction) => {
    await patient.update({ status }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: patient.clinicId, action: 'patient.registration.status_changed', entityType: 'patient', entityId: patient.id, req, transaction, metadata: { status, patientNumber: patient.patientNumber } });
  });
  return { id: patient.id, patientNumber: patient.patientNumber, status: patient.status };
}

module.exports = { list, details, update, setStatus, branches, listClinicRegistrations, registerClinicPatient, clinicRegistrationDetails, setClinicPatientStatus };
