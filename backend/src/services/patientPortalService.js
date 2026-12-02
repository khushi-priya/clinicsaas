'use strict';
const { randomUUID } = require('crypto');
const { Op } = require('sequelize');
const { sequelize, User, PatientProfile, ClinicPatient, Clinic, ClinicAppointment, ClinicConsultation, ClinicPrescription, ClinicInvoice, ClinicInvoicePayment, Branch, ClinicMembership, PatientMedicalDocument } = require('../models');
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

function normalizeDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
  }
  const text = String(value).trim();
  const dateOnly = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  if (dateOnly) return dateOnly[1];
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, '0')}-${String(parsed.getUTCDate()).padStart(2, '0')}`;
}

async function linkClinicRecord(req, { patientNumber, dateOfBirth }) {
  const normalizedNumber = String(patientNumber || '').trim().toUpperCase();
  const submittedDob = normalizeDateOnly(dateOfBirth);
  let linkedRecord;
  try {
    await sequelize.transaction(async (transaction) => {
      // Resolve the patient only from the authenticated session and re-read its
      // current verified-contact flags while holding a row lock.
      const user = await User.findByPk(req.user.id, { transaction, lock: transaction.LOCK.UPDATE });
      const patientProfile = await PatientProfile.findOne({ where: { userId: req.user.id }, transaction, lock: transaction.LOCK.UPDATE });
      if (!user || !patientProfile) throw notFound('Patient profile not found');
      const profileDob = normalizeDateOnly(patientProfile.dateOfBirth);
      if (!profileDob) throw badRequest('Add your date of birth in My Profile and save it before linking a clinic record.', { code: 'PROFILE_DOB_REQUIRED' });

      const patientRows = await ClinicPatient.findAll({ where: { patientNumber: normalizedNumber }, transaction, lock: transaction.LOCK.UPDATE });
      if (!patientRows.length) throw notFound('Patient ID not found. Check the clinic-specific Patient ID and try again.', { code: 'PATIENT_ID_NOT_FOUND' });
      if (patientRows.length !== 1) throw conflict('Clinic record unavailable. Contact the clinic to verify this Patient ID.', { code: 'CLINIC_RECORD_UNAVAILABLE' });
      const record = patientRows[0];
      const clinic = await Clinic.findByPk(record.clinicId, { attributes: ['id', 'name', 'slug', 'status'], transaction, lock: transaction.LOCK.SHARE });
      if (!clinic || clinic.status !== 'active' || record.status !== 'active') throw notFound('Clinic record unavailable. Contact the clinic for assistance.', { code: 'CLINIC_RECORD_UNAVAILABLE' });

      const clinicDob = normalizeDateOnly(record.dateOfBirth);
      if (!clinicDob || !submittedDob || submittedDob !== clinicDob) {
        throw badRequest('The date of birth does not match the clinic record. Contact the clinic to correct the record if it is wrong.', { code: 'CLINIC_DOB_MISMATCH' });
      }

      const verifiedMobile = Boolean(user.mobileVerifiedAt && user.mobile && normalizeMobile(user.mobile));
      const verifiedEmail = Boolean(user.emailVerifiedAt && user.email && normalizeEmail(user.email));
      if (!verifiedMobile && !verifiedEmail) throw badRequest('Verify your mobile number or email address in account security before linking a clinic record.', { code: 'VERIFIED_CONTACT_REQUIRED' });
      const mobileMatches = verifiedMobile && normalizeMobile(record.phone) && normalizeMobile(record.phone) === normalizeMobile(user.mobile);
      const emailMatches = verifiedEmail && normalizeEmail(record.email) && normalizeEmail(record.email) === normalizeEmail(user.email);
      if (!mobileMatches && !emailMatches) throw badRequest('The verified mobile number or email address does not match the clinic record.', { code: 'VERIFIED_CONTACT_MISMATCH' });
      // Check the portal profile against the confirmed clinic DOB only after
      // checking the verified contact. This prevents an unrelated account's
      // stale DOB from masking the actual contact-identity mismatch.
      if (profileDob !== clinicDob) throw badRequest('Your saved profile date of birth does not match this clinic record. Confirm your identity with the clinic before changing either record.', { code: 'PROFILE_DOB_MISMATCH' });

      if (record.userId === user.id) throw conflict('This clinic record is already linked to your patient account.', { code: 'RECORD_ALREADY_LINKED_TO_YOU' });
      if (record.userId) throw conflict('This clinic record is already linked to another patient account. Contact the clinic for help.', { code: 'RECORD_LINKED_TO_ANOTHER_ACCOUNT' });
      const existing = await ClinicPatient.findOne({ where: { userId: user.id, clinicId: record.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
      if (existing) throw conflict('Your patient account is already linked to a record at this clinic.', { code: 'CLINIC_ALREADY_LINKED' });

      await record.update({ userId: user.id }, { transaction });
      await audit.log({ userId: user.id, clinicId: record.clinicId, action: 'patient.portal.record.linked', entityType: 'patient', entityId: record.id, req, metadata: { patientNumber: record.patientNumber, registrationSource: 'patient_portal_verified_claim' }, transaction });
      linkedRecord = { clinicId: clinic.id, clinicName: clinic.name, clinicSlug: clinic.slug, patientNumber: record.patientNumber, linkedAt: record.updatedAt };
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') throw conflict('Your patient account is already linked to a record at this clinic.', { code: 'CLINIC_ALREADY_LINKED' });
    throw error;
  }
  return { ...(await profile(req.user.id)), linkedRecord };
}

async function linkedRecords(userId) {
  return ClinicPatient.findAll({ where: { userId, status: 'active' }, attributes: ['id','clinicId','patientNumber'], raw: true });
}

async function appointments(userId) {
  const linked = await linkedRecords(userId);
  if (!linked.length) return { upcoming: [], previous: [] };
  const rows = await ClinicAppointment.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) } }, attributes: ['id','clinicId','branchId','patientId','doctorMembershipId','appointmentDate','startTime','endTime','status','appointmentType','reason','createdAt','createdBy'], include: [
    { model: Clinic, as: 'clinic', attributes: ['name','slug','timeZone','currency'] },
    { model: Branch, as: 'branch', attributes: ['name','city','address','phone'] },
    { model: ClinicMembership, as: 'doctor', attributes: ['id'], include: [{ model: User, as: 'user', attributes: ['name'] }] },
  ], order: [['appointmentDate','ASC'],['startTime','ASC']], limit: 300 });
  const upcoming = []; const previous = [];
  rows.forEach((row) => {
    const timeZone = row.clinic?.timeZone || 'UTC';
    const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const item = { ...row.toJSON(), bookingReference: `APT-${String(row.id).padStart(8, '0')}`, bookingSource: row.createdBy === userId ? 'patient_portal' : 'clinic_staff' };
    delete item.createdBy;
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
  const prescriptions = await ClinicPrescription.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) }, status: 'active' }, include: [
    { model: ClinicConsultation, as: 'consultation', where: { status: 'finalized', shareWithPatient: true }, required: true, attributes: ['id','finalizedAt','diagnoses'] },
    { model: Clinic, as: 'clinic', attributes: ['name','slug'] },
    { model: Branch, as: 'branch', attributes: ['name'] },
    { model: ClinicMembership, as: 'doctor', attributes: ['id'], include: [{ model: User, as: 'user', attributes: ['name'] }] },
  ], order: [['createdAt','DESC']] });
  const documents = await PatientMedicalDocument.findAll({ where: { clinicId: { [Op.in]: [...new Set(linked.map((r) => r.clinicId))] }, patientId: { [Op.in]: linked.map((r) => r.id) }, status: 'released', patientVisible: true }, attributes: ['id','clinicId','patientId','category','documentTitle','description','documentDate','originalFilename','mimeType','bytes','createdAt'], include: [{ model: Clinic, as: 'clinic', attributes: ['name'] }], order: [['createdAt','DESC']] });
  const patients = await ClinicPatient.findAll({ where: { id: { [Op.in]: linked.map((r) => r.id) } }, attributes: ['id','clinicId','patientNumber','allergies','existingConditions','currentMedications','medicalHistory','surgicalHistory','familyHistory'], include: [{ model: Clinic, as: 'clinic', attributes: ['name','slug'] }] });
  const reports = await labService.patientReports(linked.map((row) => row.id), [...new Set(linked.map((row) => row.clinicId))]);
  return { clinics: patients.map((row) => row.toJSON()), consultations: consultations.map((row) => row.toJSON()), prescriptions: prescriptions.map((row) => row.toJSON()), reports: reports.map((row) => row.toJSON()), documents: documents.map((row) => row.toJSON()) };
}

async function dashboard(userId) {
  const [visitData, billingData, recordData] = await Promise.all([appointments(userId), invoices(userId), records(userId)]);
  return { appointments: visitData, recentConsultations: recordData.consultations.slice(0,5), prescriptions: recordData.prescriptions.slice(0,5), reports: recordData.reports.slice(0,5), invoices: billingData.items.slice(0,5), outstandingBalance: Math.round(billingData.items.reduce((sum, row) => sum + row.balance, 0)*100)/100, paymentHistory: billingData.payments.slice(0,5), prescriptionsAvailable: true, reportsAvailable: true, hasLinkedClinicRecords: recordData.clinics.length > 0 };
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
  if (!site.branches.some((b) => b.id === Number(body.branchId))) throw notFound('Branch not found');
  return sequelize.transaction(async (transaction) => {
    // Serialize bookings for this identity so a simultaneous first booking cannot create
    // duplicate clinic records. The database unique index remains the final guard.
    const user = await User.findByPk(req.user.id, { transaction, lock: transaction.LOCK.UPDATE });
    const patientProfile = await PatientProfile.findOne({ where: { userId: req.user.id }, transaction });
    if (!user || !patientProfile) throw notFound('Patient profile not found');

    let patient = await ClinicPatient.findOne({
      where: { clinicId: clinic.id, userId: user.id, status: 'active' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    // Reuse a clinic record already created by staff when its verified contact and
    // available date of birth match this portal identity.
    if (!patient && user.mobileVerifiedAt && user.mobile) {
      const phone = normalizeMobile(user.mobile);
      const existing = await ClinicPatient.findOne({
        where: { clinicId: clinic.id, userId: null, phone, status: 'active' },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (existing && (!existing.dateOfBirth || !patientProfile.dateOfBirth || existing.dateOfBirth === patientProfile.dateOfBirth)) {
        patient = existing;
        await patient.update({
          userId: user.id,
          branchId: patient.branchId || Number(body.branchId),
          dateOfBirth: patient.dateOfBirth || patientProfile.dateOfBirth,
          email: patient.email || user.email,
        }, { transaction });
      }
    }

    if (!patient) {
      const nameParts = String(user.name || 'Patient').trim().split(/\s+/).filter(Boolean);
      const firstName = (nameParts.shift() || 'Patient').slice(0, 100);
      const lastName = (nameParts.join(' ') || 'Patient').slice(0, 100);
      patient = await ClinicPatient.create({
        clinicId: clinic.id,
        userId: user.id,
        branchId: Number(body.branchId),
        patientNumber: `P-${clinic.id}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`,
        firstName,
        lastName,
        dateOfBirth: patientProfile.dateOfBirth,
        gender: patientProfile.gender,
        phone: user.mobile,
        email: user.email,
        address: patientProfile.address,
        city: patientProfile.city,
        state: patientProfile.state,
        postalCode: patientProfile.postalCode,
        emergencyContactName: patientProfile.emergencyContactName,
        emergencyContactPhone: patientProfile.emergencyContactPhone,
        status: 'active',
        createdBy: user.id,
      }, { transaction });
    }

    const appointment = await clinicOperations.createAppointment(
      { clinicId: clinic.id, clinic }, req.user.id,
      { ...body, patientId: patient.id }, req, transaction
    );
    await audit.log({
      userId: req.user.id,
      clinicId: clinic.id,
      action: 'patient.portal.appointment.booked',
      entityType: 'appointment',
      entityId: appointment.id,
      req,
      metadata: { branchId: appointment.branchId, patientId: patient.id },
      transaction,
    });
    return appointment;
  });
}

module.exports = { profile, updateProfile, linkClinicRecord, appointments, invoices, records, dashboard, discovery, slots, bookAppointment };
