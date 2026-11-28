'use strict';
const { Op } = require('sequelize');
const { sequelize, User, PatientProfile, ClinicPatient, Clinic, ClinicAppointment, ClinicConsultation, ClinicInvoice, ClinicInvoicePayment, Branch, ClinicMembership, PatientMedicalDocument } = require('../models');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { normalizeMobile, normalizeEmail } = require('../utils/identifiers');
const publicWebsite = require('./publicWebsiteService');
const clinicOperations = require('./clinicOperationsService');
const audit = require('./auditService');
const labService = require('./labService');

async function profile(userId) {
  const [user, patientProfile, linkedRecords] = await Promise.all([
    User.findByPk(userId, { attributes: ['id','name','email','mobile','emailVerifiedAt','mobileVerifiedAt'] }),
    PatientProfile.findOne({ where: { userId } }),
    ClinicPatient.findAll({ where: { userId }, include: [{ model: Clinic, as: 'clinic', attributes: ['id','name','slug'] }] }),
  ]);
  if (!user || !patientProfile) throw notFound('Patient profile not found');
  return { user, profile: patientProfile, linkedClinics: linkedRecords.map((row) => ({ clinicId: row.clinicId, clinicName: row.clinic?.name, clinicSlug: row.clinic?.slug, patientNumber: row.patientNumber })) };
}

async function updateProfile(req, body) {
  await sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(req.user.id, { transaction, lock: transaction.LOCK.UPDATE });
    const patientProfile = await PatientProfile.findOne({ where: { userId: req.user.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!user || !patientProfile) throw notFound('Patient profile not found');
    if (body.name !== undefined) await user.update({ name: body.name }, { transaction });
    const fields = ['dateOfBirth','gender','address','city','state','postalCode','emergencyContactName','emergencyContactPhone'];
    const patch = Object.fromEntries(fields.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));
    if (patch.emergencyContactPhone) patch.emergencyContactPhone = normalizeMobile(patch.emergencyContactPhone);
    if (Object.keys(patch).length) await patientProfile.update(patch, { transaction });
    await audit.log({ userId: req.user.id, action: 'patient.portal.profile.updated', entityType: 'patient_profile', entityId: patientProfile.id, req, metadata: { fields: Object.keys(body) }, transaction });
  });
  return profile(req.user.id);
}

async function linkClinicRecord(req, { patientNumber, dateOfBirth }) {
  const patientProfile = await PatientProfile.findOne({ where: { userId: req.user.id } });
  if (!patientProfile?.dateOfBirth || patientProfile.dateOfBirth !== dateOfBirth) throw badRequest('Update your date of birth in your patient profile before linking a clinic record.');
  if (!req.user.mobileVerifiedAt && !req.user.emailVerifiedAt) throw badRequest('Verify your mobile number or email address before linking a clinic record.');
  const possible = await ClinicPatient.findAll({ where: { patientNumber, dateOfBirth, status: 'active', userId: null }, include: [{ model: Clinic, as: 'clinic', where: { status: 'active' }, attributes: ['id','name','slug'] }] });
  const matches = possible.filter((row) => (req.user.mobileVerifiedAt && normalizeMobile(row.phone) && normalizeMobile(row.phone) === normalizeMobile(req.user.mobile)) || (req.user.emailVerifiedAt && normalizeEmail(row.email) && normalizeEmail(row.email) === normalizeEmail(req.user.email)));
  if (matches.length !== 1) throw notFound('We could not securely match that patient number. Check the number and date of birth, or ask the clinic to link your portal account.');
  const row = matches[0];
  try {
    await sequelize.transaction(async (transaction) => {
      const locked = await ClinicPatient.findOne({ where: { id: row.id, clinicId: row.clinicId, userId: null, status: 'active' }, transaction, lock: transaction.LOCK.UPDATE });
      if (!locked) throw conflict('This clinic record has already been linked. Contact the clinic if you need help.');
      const existing = await ClinicPatient.findOne({ where: { userId: req.user.id, clinicId: row.clinicId }, transaction });
      if (existing) throw conflict('Your portal account is already linked to a patient record at this clinic.');
      await locked.update({ userId: req.user.id }, { transaction });
      await audit.log({ userId: req.user.id, clinicId: row.clinicId, action: 'patient.portal.record.linked', entityType: 'patient', entityId: row.id, req, metadata: { patientNumber: row.patientNumber }, transaction });
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') throw conflict('Your portal account is already linked to a patient record at this clinic.');
    throw error;
  }
  return profile(req.user.id);
}

async function linkedRecords(userId) {
  return ClinicPatient.findAll({ where: { userId, status: 'active' }, attributes: ['id','clinicId','patientNumber'], raw: true });
}

async function appointments(userId) {
  const linked = await linkedRecords(userId);
  if (!linked.length) return { upcoming: [], previous: [] };
  const rows = await ClinicAppointment.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) } }, attributes: ['id','clinicId','branchId','patientId','doctorMembershipId','appointmentDate','startTime','endTime','status','createdAt'], include: [
    { model: Clinic, as: 'clinic', attributes: ['name','slug','timeZone','currency'] },
    { model: Branch, as: 'branch', attributes: ['name','city','address','phone'] },
    { model: ClinicMembership, as: 'doctor', attributes: ['id'], include: [{ model: User, as: 'user', attributes: ['name'] }] },
  ], order: [['appointmentDate','ASC'],['startTime','ASC']], limit: 300 });
  const upcoming = []; const previous = [];
  rows.forEach((row) => {
    const timeZone = row.clinic?.timeZone || 'UTC';
    const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const item = row.toJSON();
    (row.appointmentDate >= today && !['completed','cancelled','no_show'].includes(row.status) ? upcoming : previous).push(item);
  });
  upcoming.sort((a,b) => `${a.appointmentDate} ${a.startTime}`.localeCompare(`${b.appointmentDate} ${b.startTime}`));
  previous.sort((a,b) => `${b.appointmentDate} ${b.startTime}`.localeCompare(`${a.appointmentDate} ${a.startTime}`));
  return { upcoming, previous };
}

async function invoices(userId) {
  const linked = await linkedRecords(userId);
  if (!linked.length) return { items: [], payments: [] };
  const rows = await ClinicInvoice.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) }, status: { [Op.ne]: 'void' } }, attributes: ['id','clinicId','branchId','invoiceNumber','status','items','subtotal','discountAmount','taxAmount','total','paidAmount','dueDate','createdAt'], include: [
    { model: Clinic, as: 'clinic', attributes: ['name','currency'] },
    { model: Branch, as: 'branch', attributes: ['name'] },
    { model: ClinicInvoicePayment, as: 'payments', attributes: ['id','amount','method','reference','receivedAt'], order: [['receivedAt','DESC']] },
  ], order: [['createdAt','DESC']] });
  const items = rows.map((row) => ({ ...row.toJSON(), subtotal: Number(row.subtotal), discountAmount: Number(row.discountAmount), taxAmount: Number(row.taxAmount), total: Number(row.total), paidAmount: Number(row.paidAmount), balance: Math.max(0, Number(row.total)-Number(row.paidAmount)) }));
  const payments = items.flatMap((invoice) => invoice.payments.map((payment) => ({ ...payment, invoiceNumber: invoice.invoiceNumber, clinicName: invoice.clinic?.name, currency: invoice.clinic?.currency }))).sort((a,b) => new Date(b.receivedAt)-new Date(a.receivedAt));
  return { items, payments };
}

async function records(userId) {
  const linked = await linkedRecords(userId);
  if (!linked.length) return { clinics: [], consultations: [], prescriptions: [], reports: [], documents: [] };
  const consultations = await ClinicConsultation.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) }, status: 'finalized', shareWithPatient: true }, attributes: ['id','clinicId','branchId','patientId','speciality','diagnoses','followUpDate','followUpRecommendations','finalizedAt'], include: [{ model: Clinic, as: 'clinic', attributes: ['name','slug'] }], order: [['finalizedAt','DESC']] });
  const documents = await PatientMedicalDocument.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) }, status: 'active', patientVisible: true }, attributes: ['id','clinicId','patientId','category','originalFilename','mimeType','bytes','createdAt'], include: [{ model: Clinic, as: 'clinic', attributes: ['name'] }], order: [['createdAt','DESC']] });
  const patients = await ClinicPatient.findAll({ where: { id: { [Op.in]: linked.map((r) => r.id) } }, attributes: ['id','clinicId','patientNumber','allergies','existingConditions','currentMedications','medicalHistory','surgicalHistory','familyHistory'], include: [{ model: Clinic, as: 'clinic', attributes: ['name','slug'] }] });
  const reports = await labService.patientReports(linked.map((row) => row.id), [...new Set(linked.map((row) => row.clinicId))]);
  return { clinics: patients.map((row) => row.toJSON()), consultations: consultations.map((row) => row.toJSON()), prescriptions: [], reports: reports.map((row) => row.toJSON()), documents: documents.map((row) => row.toJSON()) };
}

async function dashboard(userId) {
  const [visitData, billingData, recordData] = await Promise.all([appointments(userId), invoices(userId), records(userId)]);
  return { appointments: visitData, recentConsultations: recordData.consultations.slice(0,5), reports: recordData.reports.slice(0,5), invoices: billingData.items.slice(0,5), outstandingBalance: Math.round(billingData.items.reduce((sum, row) => sum + row.balance, 0)*100)/100, paymentHistory: billingData.payments.slice(0,5), prescriptionsAvailable: false, reportsAvailable: true, hasLinkedClinicRecords: recordData.clinics.length > 0 };
}

async function discovery(query) { return publicWebsite.discover(query); }
async function slots(query) {
  const site = await publicWebsite.getBySlug(query.clinicSlug);
  const clinic = await Clinic.findByPk(site.clinic.id);
  const branchIds = site.branches.map((b) => b.id);
  if (!branchIds.includes(Number(query.branchId))) throw notFound('Branch not found');
  return clinicOperations.appointmentSlots({ clinicId: clinic.id, clinic }, { allBranches: true, branchIds }, { branchId: query.branchId, doctorMembershipId: query.doctorMembershipId, date: query.date, durationMinutes: query.durationMinutes });
}
async function bookAppointment(req, body) {
  const site = await publicWebsite.getBySlug(body.clinicSlug);
  const clinic = await Clinic.findByPk(site.clinic.id);
  const patient = await ClinicPatient.findOne({ where: { clinicId: clinic.id, userId: req.user.id, status: 'active' } });
  if (!patient) throw badRequest('Link your patient record at this clinic before booking an appointment.');
  if (!site.branches.some((b) => b.id === Number(body.branchId))) throw notFound('Branch not found');
  const appointment = await clinicOperations.createAppointment({ clinicId: clinic.id, clinic }, req.user.id, { ...body, patientId: patient.id }, req);
  await audit.log({ userId: req.user.id, clinicId: clinic.id, action: 'patient.portal.appointment.booked', entityType: 'appointment', entityId: appointment.id, req, metadata: { branchId: appointment.branchId }, });
  return appointment;
}

module.exports = { profile, updateProfile, linkClinicRecord, appointments, invoices, records, dashboard, discovery, slots, bookAppointment };
