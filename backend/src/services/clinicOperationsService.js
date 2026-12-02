'use strict';
const { randomUUID } = require('crypto');
const { Op, Transaction } = require('sequelize');
const { sequelize, Clinic, ClinicConsultation, ClinicTriageRecord, Branch, ClinicPatient, ClinicAppointment, ClinicQueueEntry, ClinicVital, ClinicMembership, DoctorSchedule, DoctorBranchSetting, DoctorProfile, DoctorLeave, Role, User, ClinicHoliday, BranchHoliday, BranchWorkingHour, ClinicWorkingHour } = require('../models');
const { badRequest, notFound, conflict, forbidden } = require('../utils/errors');
const audit = require('./auditService');
const platformSubscriptions = require('./superAdminPlatformService');
const { normalizeMobile } = require('../utils/identifiers');
const patientIdentity = require('./patientIdentityService');
const authService = require('./authService');
const { clinicDateTime: getClinicDateTime, minutesUntilClinicDateTime } = require('../utils/clinicTime');
const { QUEUE_STATUS } = require('../utils/queueStatuses');

const patientFields = ['firstName','lastName','dateOfBirth','gender','phone','email','address','city','state','postalCode','emergencyContactName','emergencyContactPhone','bloodGroup','medicalHistory','allergies','existingConditions','currentMedications','surgicalHistory','familyHistory'];
function patientInput(body) { const v = {}; for (const k of patientFields) if (body[k] !== undefined) v[k] = typeof body[k] === 'string' ? body[k].trim() || null : body[k]; for (const field of ['phone', 'emergencyContactPhone']) if (v[field] !== undefined && v[field] !== null) v[field] = normalizeMobile(v[field]); if (v.email) v.email = v.email.toLowerCase(); return v; }
async function listPatients(ctx, scope, { q = '', page = 1, limit = 20, branchId, status } = {}) {
  const where = { clinicId: ctx.clinicId };
  const and = [];
  if (status) where.status = status;
  if (branchId) {
    const selectedBranchId = Number(branchId);
    if (!scope.allBranches && !scope.branchIds.includes(selectedBranchId)) throw notFound('Branch not found');
    where.branchId = selectedBranchId;
  }
  if (q) {
    const terms = q.trim().split(/\s+/).filter(Boolean);
    and.push({ [Op.and]: terms.map((term) => ({
      [Op.or]: ['patientNumber','firstName','lastName','phone','email'].map((field) => ({ [field]: { [Op.like]: `%${term}%` } })),
    })) });
  }
  if (!scope.allBranches) {
    const appointmentWhere = { clinicId: ctx.clinicId, branchId: { [Op.in]: scope.branchIds } };
    if (ctx.role.slug === 'doctor') appointmentWhere.doctorMembershipId = ctx.membership.id;
    const accessibleAppointments = await ClinicAppointment.findAll({ where: appointmentWhere, attributes: ['patientId'], group: ['patientId'], raw: true });
    const patientAccess = [];
    if (ctx.role.slug !== 'doctor' && scope.branchIds.length) patientAccess.push({ branchId: { [Op.in]: scope.branchIds } });
    const patientIds = accessibleAppointments.map((row) => row.patientId);
    if (patientIds.length) patientAccess.push({ id: { [Op.in]: patientIds } });
    and.push(patientAccess.length ? { [Op.or]: patientAccess } : { id: { [Op.eq]: null } });
  }
  if (and.length) where[Op.and] = and;
  const { rows, count } = await ClinicPatient.findAndCountAll({ where, attributes: { exclude: ['medicalHistory'] }, include: [{ model: Branch, as: 'branch', attributes: ['id','name'], required: false }], order: [['createdAt','DESC']], limit, offset: (page-1)*limit, distinct: true });
  const patientIds = rows.map((row) => row.id);
  const appointmentWhere = { clinicId: ctx.clinicId, patientId: { [Op.in]: patientIds } };
  if (branchId) appointmentWhere.branchId = Number(branchId);
  else if (!scope.allBranches) appointmentWhere.branchId = { [Op.in]: scope.branchIds };
  if (ctx.role.slug === 'doctor') appointmentWhere.doctorMembershipId = ctx.membership.id;
  const stats = patientIds.length ? await ClinicAppointment.findAll({
    where: appointmentWhere,
    attributes: ['patientId', [sequelize.fn('COUNT', sequelize.col('id')), 'totalAppointments'], [sequelize.fn('MAX', sequelize.col('appointmentDate')), 'lastAppointment']],
    group: ['patientId'],
    raw: true,
  }) : [];
  const byPatientId = new Map(stats.map((item) => [Number(item.patientId), item]));
  return {
    items: rows.map((row) => ({
      ...row.toJSON(),
      branchName: row.branch?.name || null,
      totalAppointments: Number(byPatientId.get(row.id)?.totalAppointments || 0),
      lastAppointment: byPatientId.get(row.id)?.lastAppointment || null,
    })),
    page,
    limit,
    total: count,
    totalPages: Math.ceil(count / limit),
  };
}
async function createPatient(ctx, actorId, body, req, branchScope = { allBranches: true, branchIds: [] }) {
  await platformSubscriptions.ensureClinicLimit(ctx.clinicId, 'maxPatients');
  const input = patientInput(body); if (!input.firstName || !input.lastName) throw badRequest('First and last name are required');
  const branchId = body.branchId || (!branchScope.allBranches && branchScope.branchIds.length === 1 ? branchScope.branchIds[0] : null);
  if (!branchScope.allBranches && !branchId) throw badRequest('Select a branch you are authorized to access', { code: 'BRANCH_REQUIRED' });
  const result = await patientIdentity.registerGlobal({ ...input, name: `${input.firstName} ${input.lastName}`,
    mobile: input.phone ? normalizeMobile(input.phone) : null, provisional: true }, actorId, req, ctx.clinicId, branchId, 'clinic_staff', input);
  const row = await ClinicPatient.findOne({ where: { id: result.association?.id, clinicId: ctx.clinicId } });
  let activation = { status: 'pending', delivered: false, message: 'The patient can request an activation code from Patient Login.' };
  if (result.created && (input.phone || input.email)) {
    const identifier = input.phone ? normalizeMobile(input.phone) : input.email;
    try {
      const delivery = await authService.sendLoginOtp({ identifier, suppressCooldown: false });
      activation = delivery
        ? { status: 'pending', delivered: delivery.delivered !== false, deliveryMode: delivery.deliveryMode, channel: input.phone ? 'mobile' : 'email', message: delivery.delivered === false ? 'The activation code could not be delivered. The patient can request another code from Patient Login.' : 'An activation code was sent. The patient must verify it before logging in.' }
        : { status: 'pending', delivered: false, message: 'Activation is unavailable. The patient can request an activation code from Patient Login.' };
    } catch (error) {
      activation = { status: 'pending', delivered: false, message: error.message || 'The activation code could not be sent. The patient can request another code from Patient Login.' };
    }
  }
  return row ? { ...row.get({ plain: true }), userId: result.userId, patientCode: result.patientCode, accountStatus: result.status, verificationStatus: result.verificationStatus, activation } : { ...result, activation };
}
async function findGlobalPatients(ctx, query) { return patientIdentity.lookup(query, ctx.clinicId); }
async function patientRegistrationOptions(ctx, branchScope = { allBranches: true, branchIds: [] }) {
  return Branch.findAll({ where: { clinicId: ctx.clinicId, status: 'active', ...(!branchScope.allBranches ? { id: { [Op.in]: branchScope.branchIds } } : {}) }, attributes: ['id', 'name'], order: [['name', 'ASC']] });
}
async function linkGlobalPatient(ctx, actorId, body, req, branchScope = { allBranches: true, branchIds: [] }) {
  await platformSubscriptions.ensureClinicLimit(ctx.clinicId, 'maxPatients');
  const branchId = body.branchId || (!branchScope.allBranches && branchScope.branchIds.length === 1 ? branchScope.branchIds[0] : null);
  if (!branchScope.allBranches && !branchId) throw badRequest('Select a branch you are authorized to access', { code: 'BRANCH_REQUIRED' });
  return patientIdentity.linkToClinic({ clinicId: ctx.clinicId, branchId, userId: body.patientUserId, actorId, req, source: 'clinic_staff' });
}
async function resendPatientActivation(ctx, patientId, branchScope = { allBranches: true, branchIds: [] }) {
  const patient = await ClinicPatient.findOne({ where: { id: Number(patientId), clinicId: ctx.clinicId, ...(!branchScope.allBranches ? { branchId: { [Op.in]: branchScope.branchIds } } : {}) } });
  if (!patient) throw notFound('Patient not found');
  if (!patient.userId) throw badRequest('This clinic patient does not have a portal account yet.', { code: 'PORTAL_ACCOUNT_MISSING' });
  const user = await User.findOne({ where: { id: patient.userId } });
  if (!user || user.status !== 'pending') throw conflict('This patient account is already active or cannot be activated.', { code: 'ACCOUNT_NOT_PENDING' });
  const identifier = user.mobile || user.email;
  if (!identifier) throw badRequest('Add a mobile number or email to the patient account before sending an activation code.', { code: 'ACTIVATION_CONTACT_MISSING' });
  const delivery = await authService.sendLoginOtp({ identifier, suppressCooldown: false });
  if (!delivery) throw badRequest('Patient OTP activation is not enabled.', { code: 'OTP_LOGIN_DISABLED' });
  await audit.log({ userId: user.id, clinicId: ctx.clinicId, action: 'patient.activation_otp.requested', entityType: 'patient', entityId: patient.id, metadata: { channel: user.mobile ? 'mobile' : 'email' } });
  return { patientId: patient.id, status: 'pending', delivered: delivery.delivered !== false, deliveryMode: delivery.deliveryMode, channel: user.mobile ? 'mobile' : 'email', resendAfterSeconds: delivery.resendAfterSeconds };
}
async function updatePatient(ctx, id, body, actorId, req, includeClinical = false) {
  const row = await ClinicPatient.findOne({ where: { id, clinicId: ctx.clinicId } }); if (!row) throw notFound('Patient not found');
  const input = patientInput(body); if (input.phone && await ClinicPatient.findOne({ where: { clinicId: ctx.clinicId, phone: input.phone, id: { [Op.ne]: row.id } } })) throw conflict('A patient with this phone number already exists in this clinic', { code: 'PATIENT_DUPLICATE' });
  await row.update(input); await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'patient.updated', entityType: 'patient', entityId: row.id, req });
  const result = row.get({ plain: true }); if (!includeClinical) for (const field of ['medicalHistory','allergies','existingConditions','currentMedications','surgicalHistory','familyHistory']) delete result[field]; return result;
}
async function patientDetail(ctx, id, includeClinical, includeAppointments = false, scope = { allBranches: true, branchIds: [] }) {
  const row = await ClinicPatient.findOne({ where: { id, clinicId: ctx.clinicId }, attributes: includeClinical ? undefined : { exclude: ['medicalHistory','allergies','existingConditions','currentMedications','surgicalHistory','familyHistory'] } });
  if (!row) throw notFound('Patient not found');
  const result = row.get({ plain: true });
  if (row.userId) {
    const portalUser = await User.findOne({ where: { id: row.userId }, attributes: ['id','status','mobileVerifiedAt','emailVerifiedAt'] });
    result.portalAccount = portalUser ? { status: portalUser.status, mobileVerified: Boolean(portalUser.mobileVerifiedAt), emailVerified: Boolean(portalUser.emailVerifiedAt) } : null;
  } else result.portalAccount = null;
  if (includeAppointments) result.appointments = await ClinicAppointment.findAll({
    where: { clinicId: ctx.clinicId, patientId: row.id, ...(!scope.allBranches ? { branchId: { [Op.in]: scope.branchIds } } : {}) },
    attributes: ['id', 'branchId', 'doctorMembershipId', 'appointmentDate', 'startTime', 'endTime', 'status', 'reason', 'createdAt'],
    order: [['appointmentDate', 'DESC'], ['startTime', 'DESC']], limit: 50,
    include: [
      { model: ClinicMembership, as: 'doctor', attributes: ['id'], include: [{ model: User, as: 'user', attributes: ['name'] }] },
      { model: Branch, as: 'branch', attributes: ['id', 'name'] },
    ],
  });
  return result;
}
async function clinicHours(ctx, branchId, date, transaction = null) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const options = transaction ? { transaction } : {};
  const [holiday, branchHoliday, branchHours, branchHasHours, clinicHours, clinicHasHours] = await Promise.all([
    ClinicHoliday.findOne({ where: { clinicId: ctx.clinicId, startDate: { [Op.lte]: date }, [Op.or]: [{ endDate: null }, { endDate: { [Op.gte]: date } }] }, ...options }), BranchHoliday.findOne({ where: { branchId, date }, ...options }),
    BranchWorkingHour.findAll({ where: { branchId, dayOfWeek: day }, ...options }), BranchWorkingHour.count({ where: { branchId }, ...options }), ClinicWorkingHour.findAll({ where: { clinicId: ctx.clinicId, dayOfWeek: day }, ...options }), ClinicWorkingHour.count({ where: { clinicId: ctx.clinicId }, ...options }),
  ]);
  if (holiday || branchHoliday) throw badRequest('The clinic or branch is closed on this date', { code: 'CLINIC_CLOSED' });
  if (branchHasHours) {
    if (!branchHours.length) throw badRequest('The branch is closed on this weekday', { code: 'CLINIC_CLOSED' });
    return branchHours;
  }
  if (clinicHasHours && !clinicHours.length) throw badRequest('The clinic is closed on this weekday', { code: 'CLINIC_CLOSED' });
  return clinicHours;
}

function clinicDateTime(ctx) {
  return getClinicDateTime(ctx.clinic);
}
async function createAppointment(ctx, actorId, body, req, parentTransaction = null) {
  const { branchId, patientId, doctorMembershipId, appointmentDate, startTime, durationMinutes, reason } = body;
  const now = clinicDateTime(ctx);
  if (appointmentDate < now.date || (appointmentDate === now.date && startTime.slice(0, 5) <= now.clock)) throw badRequest('Appointments must be booked for a future time in the clinic time zone', { code: 'APPOINTMENT_IN_PAST' });
  const readOptions = parentTransaction ? { transaction: parentTransaction } : {};
  const branch = await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId, status: 'active' }, ...readOptions }); if (!branch) throw notFound('Branch not found');
  const patient = await ClinicPatient.findOne({ where: { id: patientId, clinicId: ctx.clinicId, status: 'active' }, ...readOptions }); if (!patient) throw notFound('Patient not found');
  const doctor = await ClinicMembership.findOne({ where: { id: doctorMembershipId, clinicId: ctx.clinicId, status: 'active' }, include: [{ model: Role, as: 'role', where: { slug: 'doctor' } }, { model: User, as: 'user', attributes: ['id','name','status'] }], ...readOptions });
  if (!doctor || doctor.user.status !== 'active') throw notFound('Active doctor not found');
  const profile = await DoctorProfile.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id }, ...readOptions }); const setting = await DoctorBranchSetting.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId }, ...readOptions });
  if (!profile || !setting) throw badRequest('This doctor is not configured for the selected branch', { code: 'DOCTOR_BRANCH_UNAVAILABLE' });
  const leave = await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, status: 'active', startDate: { [Op.lte]: appointmentDate }, endDate: { [Op.gte]: appointmentDate } }, ...readOptions });
  if (leave) throw badRequest('The doctor is on leave for the selected branch and date', { code: 'DOCTOR_ON_LEAVE' });
  const weekday = new Date(`${appointmentDate}T12:00:00Z`).getUTCDay();
  const start = startTime.length === 5 ? `${startTime}:00` : startTime; const mins = Number(durationMinutes || setting.slotMinutes || 15); const [hh,mm] = start.split(':').map(Number); const endMins = hh*60+mm+mins; const end = `${String(Math.floor(endMins/60)).padStart(2,'0')}:${String(endMins%60).padStart(2,'0')}:00`;
  if (endMins > 1439) throw badRequest('Appointment time is outside the day');
  const schedules = await DoctorSchedule.findAll({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, dayOfWeek: weekday }, ...readOptions });
  if (!schedules.some((s) => start >= s.startTime && end <= s.endTime)) throw badRequest('The doctor is not scheduled at this time', { code: 'DOCTOR_NOT_AVAILABLE' });
  const hours = await clinicHours(ctx, branchId, appointmentDate, parentTransaction);
  if (hours.length && !hours.some((h) => start >= h.startTime && end <= h.endTime)) throw badRequest('The clinic is closed at this time', { code: 'CLINIC_CLOSED' });
  const create = async (transaction) => {
    await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    const activeLeave = await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, status: 'active', startDate: { [Op.lte]: appointmentDate }, endDate: { [Op.gte]: appointmentDate } }, transaction, lock: transaction.LOCK.UPDATE });
    if (activeLeave) throw badRequest('The doctor is on leave for the selected branch and date', { code: 'DOCTOR_ON_LEAVE' });
    const overlap = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, doctorMembershipId: doctor.id, appointmentDate, status: { [Op.notIn]: ['cancelled','no_show'] }, startTime: { [Op.lt]: end }, endTime: { [Op.gt]: start } }, transaction });
    if (overlap) throw conflict('The doctor already has an appointment during this time', { code: 'APPOINTMENT_OVERLAP' });
    const appointment = await ClinicAppointment.create({ clinicId: ctx.clinicId, branchId, patientId, doctorMembershipId: doctor.id, appointmentDate, startTime: start, endTime: end, reason: reason || null, appointmentType: body.appointmentType || 'new_consultation', followUpOfConsultationId: body.followUpOfConsultationId || null, createdBy: actorId }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'appointment.created', entityType: 'appointment', entityId: appointment.id, req, transaction }); return appointment;
  };
  return parentTransaction ? create(parentTransaction) : sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, create);
}
async function createFollowUpAppointment(ctx, scope, actorId, consultationId, body, req) {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const consultation = await ClinicConsultation.findOne({ where: { id: consultationId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!consultation || (!scope.allBranches && !scope.branchIds.includes(consultation.branchId))) throw notFound('Consultation not found');
    if (consultation.status !== 'finalized') throw badRequest('Follow-up appointments can be booked only after the consultation is finalized.');
    const existing = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, followUpOfConsultationId: consultation.id, status: { [Op.notIn]: ['cancelled', 'no_show'] } }, transaction, lock: transaction.LOCK.UPDATE });
    if (existing) throw conflict('An active follow-up appointment already exists for this consultation.');
    return createAppointment(ctx, actorId, {
      ...body, patientId: consultation.patientId, branchId: consultation.branchId,
      doctorMembershipId: consultation.doctorMembershipId, appointmentType: 'follow_up',
      followUpOfConsultationId: consultation.id,
      reason: body.reason || consultation.followUpRecommendations || 'Follow-up consultation',
    }, req, transaction);
  });
}
async function createWalkIn(ctx, scope, actorId, body, req) {
  const { branchId, patientId, doctorMembershipId, reason } = body;
  if (!scope.allBranches && !scope.branchIds.includes(Number(branchId))) throw notFound('Branch not found');
  const { date, clock } = clinicDateTime(ctx);
  const branch = await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId, status: 'active' } });
  if (!branch) throw notFound('Branch not found');
  const patient = await ClinicPatient.findOne({ where: { id: patientId, clinicId: ctx.clinicId, status: 'active' } });
  if (!patient) throw notFound('Patient not found');
  const doctor = await ClinicMembership.findOne({ where: { id: doctorMembershipId, clinicId: ctx.clinicId, status: 'active' }, include: [{ model: Role, as: 'role', where: { slug: 'doctor' } }, { model: User, as: 'user', attributes: ['id','status'], where: { status: 'active' } }] });
  if (!doctor || !await DoctorBranchSetting.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId } })) throw badRequest('Choose an active doctor assigned to this branch.');
  if (await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, status: 'active', startDate: { [Op.lte]: date }, endDate: { [Op.gte]: date } } })) throw badRequest('This doctor is on leave today.');
  const openHours = await clinicHours(ctx, branchId, date);
  const minute = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
  if (openHours.length && !openHours.some((hours) => minute >= Number(hours.startTime.slice(0, 2)) * 60 + Number(hours.startTime.slice(3, 5)) && minute < Number(hours.endTime.slice(0, 2)) * 60 + Number(hours.endTime.slice(3, 5)))) throw badRequest('The clinic or branch is currently closed.');
  const schedules = await DoctorSchedule.findAll({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay() } });
  if (!schedules.length) throw badRequest('This doctor has no schedule at the selected branch today.');

  return sequelize.transaction(async (transaction) => {
    await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    const lastToken = await ClinicQueueEntry.max('tokenNumber', { where: { clinicId: ctx.clinicId, branchId, queueDate: date }, transaction });
    const endMinute = Math.min(1439, minute + 15);
    const endTime = `${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}:00`;
    const appointment = await ClinicAppointment.create({ clinicId: ctx.clinicId, branchId, patientId, doctorMembershipId: doctor.id, appointmentDate: date, startTime: `${clock}:00`, endTime, reason: reason ? `Walk-in: ${reason}` : 'Walk-in', appointmentType: 'walk_in', status: 'checked_in', checkedInAt: new Date(), createdBy: actorId }, { transaction });
    const clinic = await Clinic.findByPk(ctx.clinicId, { transaction });
    const skipped = clinic?.triageEnabled === false;
    const queueEntry = await ClinicQueueEntry.create({ clinicId: ctx.clinicId, branchId, appointmentId: appointment.id, queueDate: date, tokenNumber: Number(lastToken || 0) + 1, status: skipped ? 'ready_for_doctor' : 'waiting_for_nurse', ...(skipped ? { triageSkippedBy: actorId, triageSkippedAt: new Date() } : {}) }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'appointment.walk_in_checked_in', entityType: 'appointment', entityId: appointment.id, req, transaction, metadata: { queueEntryId: queueEntry.id, tokenNumber: queueEntry.tokenNumber } });
    return { appointment, queueEntry };
  });
}
async function listAppointments(ctx, scope, { date, branchId } = {}) {
  const currentClinicTime = clinicDateTime(ctx);
  const where = { clinicId: ctx.clinicId }; if (date) where.appointmentDate = date;
  if (branchId) where.branchId = branchId; else if (!scope.allBranches) where.branchId = { [Op.in]: scope.branchIds };
  if (ctx.role.slug === 'doctor') where.doctorMembershipId = ctx.membership.id;
  const include = [{ model: ClinicPatient, as: 'patient', attributes: ['id','userId','patientNumber','firstName','lastName','phone','dateOfBirth','gender'] }, { model: ClinicMembership, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['name'] }] }, { model: Branch, as: 'branch', attributes: ['id','name'] }, { model: ClinicQueueEntry, as: 'queueEntry', attributes: ['id','tokenNumber','status','triageStartedAt','triageCompletedAt','triageSkippedAt'] }];
  if (ctx.permissions?.has('vitals.view') || ctx.permissions?.has('medical_records.history.view')) include.push({ model: ClinicTriageRecord, as: 'triageRecord', include: [{ model: User, as: 'enteredByUser', attributes: ['id','name'] }, { model: User, as: 'completedByUser', attributes: ['id','name'] }] });
  if (ctx.permissions?.has('vitals.view') || ctx.permissions?.has('medical_records.history.view')) include.push({ model: ClinicVital, as: 'vitals', separate: true, attributes: ['id','appointmentId','systolicBloodPressure','diastolicBloodPressure','heartRate','respiratoryRate','temperatureCelsius','oxygenSaturation','weightKg','heightCm','bmi','bloodGlucose','painScore','notes','recordedAt','recordedBy'], include: [{ model: User, as: 'recorder', attributes: ['id','name'] }], order: [['recordedAt','DESC']] });
  const appointments = await ClinicAppointment.findAll({ where, order: [['appointmentDate','ASC'],['startTime','ASC']], include });
  return appointments.map((appointment) => {
    const row = appointment.toJSON();
    row.bookingSource = appointment.createdBy === appointment.patient?.userId ? 'patient_portal' : 'clinic_staff';
    delete row.createdBy;
    if (row.patient) delete row.patient.userId;
    row.checkedInAt = appointment.checkedInAt || null;
    row.prematureCheckIn = appointment.status === 'checked_in' && Boolean(appointment.checkedInAt) && minutesUntilClinicDateTime(appointment.appointmentDate, appointment.startTime, currentClinicTime) > Number(ctx.clinic.checkInEarlyMinutes ?? 30);
    return row;
  });
}
async function setAppointmentStatus(ctx, scope, id, status, actorId, req) {
  return sequelize.transaction(async (transaction) => {
    const a = await ClinicAppointment.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!a || (!scope.allBranches && !scope.branchIds.includes(a.branchId))) throw notFound('Appointment not found');
    const allowed = { booked:['confirmed','cancelled','checked_in'], confirmed:['cancelled','checked_in','no_show'], checked_in:['completed','no_show'], completed:[], no_show:[], cancelled:[] };
    if (!allowed[a.status]?.includes(status)) throw badRequest(`Cannot change appointment from ${a.status} to ${status}`);
    if (status === 'checked_in') {
      const clinic = await Clinic.findByPk(ctx.clinicId, { transaction });
      const now = clinicDateTime({ clinic });
      const minutesUntil = minutesUntilClinicDateTime(a.appointmentDate, a.startTime, now);
      const earlyWindow = Number(clinic?.checkInEarlyMinutes ?? 30);
      if (minutesUntil > earlyWindow) {
        throw badRequest(`This appointment can be checked in starting ${earlyWindow} minutes before its scheduled time.`, { code: 'APPOINTMENT_CHECKIN_TOO_EARLY', details: { checkInEarlyMinutes: earlyWindow, appointmentDate: a.appointmentDate, startTime: a.startTime } });
      }
      const previousAppointmentStatus = a.status;
      await a.update({ status, checkedInAt: new Date(), preCheckInStatus: previousAppointmentStatus }, { transaction });
      await Branch.findOne({ where: { id: a.branchId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
      const existing = await ClinicQueueEntry.findOne({ where: { clinicId: ctx.clinicId, branchId: a.branchId, appointmentId: a.id }, transaction, lock: transaction.LOCK.UPDATE });
      if (!existing || existing.status === QUEUE_STATUS.INACTIVE) {
        const nextStatus = clinic?.triageEnabled === false ? 'ready_for_doctor' : 'waiting_for_nurse';
        if (existing) {
          const sameQueueDay = String(existing.queueDate) === String(a.appointmentDate);
          const lastToken = sameQueueDay ? null : await ClinicQueueEntry.max('tokenNumber', { where: { clinicId: ctx.clinicId, branchId: a.branchId, queueDate: a.appointmentDate, id: { [Op.ne]: existing.id } }, transaction });
          const previousQueue = { status: existing.status, queueDate: existing.queueDate, tokenNumber: existing.tokenNumber };
          await existing.update({ queueDate: a.appointmentDate, tokenNumber: sameQueueDay ? existing.tokenNumber : Number(lastToken || 0) + 1, status: nextStatus, triageStartedBy: null, triageStartedAt: null, triageCompletedBy: null, triageCompletedAt: null, triageSkippedBy: clinic?.triageEnabled === false ? actorId : null, triageSkippedAt: clinic?.triageEnabled === false ? new Date() : null }, { transaction });
          await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'queue.reactivated_after_check_in', entityType: 'queue_entry', entityId: existing.id, req, transaction, metadata: { appointmentId: a.id, previousQueue, nextQueue: { status: existing.status, queueDate: existing.queueDate, tokenNumber: existing.tokenNumber } } });
        }
        else {
          const lastToken = await ClinicQueueEntry.max('tokenNumber', { where: { clinicId: ctx.clinicId, branchId: a.branchId, queueDate: a.appointmentDate }, transaction });
          await ClinicQueueEntry.create({ clinicId: ctx.clinicId, branchId: a.branchId, appointmentId: a.id, queueDate: a.appointmentDate, tokenNumber: Number(lastToken || 0) + 1, status: nextStatus, ...(clinic?.triageEnabled === false ? { triageSkippedBy: actorId, triageSkippedAt: new Date() } : {}) }, { transaction });
        }
      }
    } else {
      await a.update({ status, ...(status === 'cancelled' || status === 'no_show' || status === 'completed' ? { checkedInAt: null, preCheckInStatus: null } : {}) }, { transaction });
      const finalQueueStatus = status === 'cancelled' ? QUEUE_STATUS.CANCELLED : status === 'no_show' ? QUEUE_STATUS.NO_SHOW : status === 'completed' ? QUEUE_STATUS.COMPLETED : null;
      if (finalQueueStatus) {
        const entry = await ClinicQueueEntry.findOne({ where: { clinicId: ctx.clinicId, branchId: a.branchId, appointmentId: a.id }, transaction, lock: transaction.LOCK.UPDATE });
        if (entry && entry.status !== finalQueueStatus) {
          const previousQueueStatus = entry.status;
          await entry.update({ status: finalQueueStatus }, { transaction });
          await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: `queue.${finalQueueStatus}`, entityType: 'queue_entry', entityId: entry.id, req, transaction, metadata: { appointmentId: a.id, previousQueueStatus, reason: `appointment_${status}` } });
        }
      }
    }
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: `appointment.${status}`, entityType: 'appointment', entityId: a.id, req, transaction }); return a;
  });
}
async function undoPrematureCheckIn(ctx, scope, id, actorId, req) {
  return sequelize.transaction(async (transaction) => {
    const appointment = await ClinicAppointment.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!appointment || (!scope.allBranches && !scope.branchIds.includes(appointment.branchId))) throw notFound('Appointment not found');
    if (appointment.status !== 'checked_in' || !appointment.checkedInAt) throw badRequest('Only a check-in recorded for this appointment can be reviewed.');
    const clinic = await Clinic.findByPk(ctx.clinicId, { transaction });
    const now = clinicDateTime({ clinic });
    const earlyWindow = Number(clinic?.checkInEarlyMinutes ?? 30);
    if (minutesUntilClinicDateTime(appointment.appointmentDate, appointment.startTime, now) <= earlyWindow) throw badRequest('This appointment is now within its permitted check-in window and cannot be reversed as a premature check-in.');
    const entry = await ClinicQueueEntry.findOne({ where: { clinicId: ctx.clinicId, appointmentId: appointment.id, branchId: appointment.branchId }, transaction, lock: transaction.LOCK.UPDATE });
    if (entry && (!['waiting_for_nurse', 'ready_for_doctor', 'cancelled', QUEUE_STATUS.INACTIVE].includes(entry.status) || entry.triageStartedAt || entry.triageCompletedAt)) throw conflict('This encounter has entered clinical care and its check-in cannot be reversed.');
    if (await ClinicVital.count({ where: { clinicId: ctx.clinicId, appointmentId: appointment.id }, transaction }) || await ClinicConsultation.count({ where: { clinicId: ctx.clinicId, appointmentId: appointment.id }, transaction })) throw conflict('This encounter has clinical records and its check-in cannot be reversed.');
    const previousAppointmentStatus = appointment.status;
    const restoredStatus = appointment.preCheckInStatus || 'confirmed';
    const previousQueue = entry ? { status: entry.status, queueDate: entry.queueDate, tokenNumber: entry.tokenNumber } : null;
    await appointment.update({ status: restoredStatus, checkedInAt: null, preCheckInStatus: null }, { transaction });
    if (entry) await entry.update({ status: QUEUE_STATUS.INACTIVE, triageStartedBy: null, triageStartedAt: null, triageCompletedBy: null, triageCompletedAt: null, triageSkippedBy: null, triageSkippedAt: null }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'appointment.premature_check_in_reversed', entityType: 'appointment', entityId: appointment.id, req, transaction, metadata: { branchId: appointment.branchId, queueEntryId: entry?.id || null, previousAppointmentStatus, restoredStatus, previousQueue, tokenPreserved: entry?.tokenNumber ?? null } });
    if (entry) await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'queue.premature_check_in_deactivated', entityType: 'queue_entry', entityId: entry.id, req, transaction, metadata: { appointmentId: appointment.id, previousQueue, status: QUEUE_STATUS.INACTIVE, tokenPreserved: entry.tokenNumber } });
    return appointment;
  });
}
async function rescheduleAppointment(ctx, scope, id, body, actorId, req) {
  const appointment = await ClinicAppointment.findOne({ where: { id, clinicId: ctx.clinicId } });
  if (!appointment || (!scope.allBranches && !scope.branchIds.includes(appointment.branchId))) throw notFound('Appointment not found');
  if (!['booked', 'confirmed'].includes(appointment.status)) throw badRequest('Only booked or confirmed appointments can be rescheduled.');
  const durationMinutes = body.durationMinutes || Math.max(5, Math.round((new Date(`2000-01-01T${appointment.endTime}Z`) - new Date(`2000-01-01T${appointment.startTime}Z`)) / 60000));
  const slots = await appointmentSlots(ctx, scope, { branchId: appointment.branchId, doctorMembershipId: appointment.doctorMembershipId, date: body.appointmentDate, durationMinutes, excludeAppointmentId: appointment.id });
  const startTime = body.startTime.slice(0, 5);
  if (!slots.slots.includes(startTime)) throw conflict(slots.reason || 'That time is no longer available. Choose another slot.', { code: 'APPOINTMENT_SLOT_UNAVAILABLE' });
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const locked = await ClinicAppointment.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!locked || (!scope.allBranches && !scope.branchIds.includes(locked.branchId))) throw notFound('Appointment not found');
    if (!['booked', 'confirmed'].includes(locked.status)) throw conflict('This appointment changed and can no longer be rescheduled.');
    const start = `${startTime}:00`;
    const [hour, minute] = startTime.split(':').map(Number);
    const endMinute = hour * 60 + minute + durationMinutes;
    const end = `${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}:00`;
    await Branch.findOne({ where: { id: locked.branchId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    const overlap = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, doctorMembershipId: locked.doctorMembershipId, branchId: locked.branchId, appointmentDate: body.appointmentDate, id: { [Op.ne]: locked.id }, status: { [Op.notIn]: ['cancelled','no_show'] }, startTime: { [Op.lt]: end }, endTime: { [Op.gt]: start } }, transaction });
    if (overlap) throw conflict('That time was just booked. Choose another slot.', { code: 'APPOINTMENT_OVERLAP' });
    const previous = { appointmentDate: locked.appointmentDate, startTime: locked.startTime, endTime: locked.endTime, status: locked.status };
    await locked.update({ appointmentDate: body.appointmentDate, startTime: start, endTime: end }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'appointment.rescheduled', entityType: 'appointment', entityId: locked.id, req, transaction, metadata: { previous, next: { appointmentDate: locked.appointmentDate, startTime: locked.startTime, endTime: locked.endTime } } });
    return locked;
  });
}
async function listQueue(ctx, scope, date, branchId) {
  const where = { clinicId: ctx.clinicId, queueDate: date, status: { [Op.ne]: QUEUE_STATUS.INACTIVE } }; if (branchId) where.branchId = branchId; else if (!scope.allBranches) where.branchId = { [Op.in]: scope.branchIds };
  const ownDoctor = ctx.role.slug === 'doctor';
  const appointmentInclude = { model: ClinicAppointment, as: 'appointment', ...(ownDoctor ? { where: { doctorMembershipId: ctx.membership.id }, required: true } : {}), include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName','dateOfBirth','gender'] }, { model: ClinicMembership, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['name'] }] }] };
  appointmentInclude.attributes = ['id','patientId','branchId','doctorMembershipId','appointmentDate','startTime','endTime','status','checkedInAt','reason'];
  if (ctx.permissions?.has('vitals.view') || ctx.permissions?.has('medical_records.history.view')) appointmentInclude.include.push({ model: ClinicVital, as: 'vitals', separate: true, attributes: ['id','appointmentId','systolicBloodPressure','diastolicBloodPressure','heartRate','respiratoryRate','temperatureCelsius','oxygenSaturation','weightKg','heightCm','bmi','bloodGlucose','painScore','notes','recordedAt','recordedBy'], include: [{ model: User, as: 'recorder', attributes: ['id','name'] }], order: [['recordedAt','DESC']] });
  if (ctx.permissions?.has('vitals.view') || ctx.permissions?.has('medical_records.history.view')) appointmentInclude.include.push({ model: ClinicTriageRecord, as: 'triageRecord', include: [{ model: User, as: 'enteredByUser', attributes: ['id','name'] }, { model: User, as: 'completedByUser', attributes: ['id','name'] }] });
  return ClinicQueueEntry.findAll({ where, order: [['tokenNumber','ASC']], include: [appointmentInclude, { model: Branch, as: 'branch', attributes: ['id','name'] }, { model: User, as: 'triageStarter', attributes: ['id','name'] }, { model: User, as: 'triageCompleter', attributes: ['id','name'] }, { model: User, as: 'triageSkipper', attributes: ['id','name'] }] });
}
async function updateQueueStatus(ctx, scope, id, status, actorId, req) {
  return sequelize.transaction(async (transaction) => {
    const entry = await ClinicQueueEntry.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!entry || (!scope.allBranches && !scope.branchIds.includes(entry.branchId))) throw notFound('Queue entry not found');
    const allowed = { waiting: ['called', 'skipped'], called: ['called', 'in_consultation', 'skipped'], waiting_for_nurse: ['triage_in_progress'], triage_in_progress: ['waiting_for_nurse', 'ready_for_doctor'], ready_for_doctor: ['triage_in_progress'], in_consultation: ['completed'], skipped: ['waiting'], completed: [] };
    if (!allowed[entry.status]?.includes(status)) throw badRequest(`Cannot change queue entry from ${entry.status} to ${status}`);
    if (['triage_in_progress', 'ready_for_doctor'].includes(status) && !ctx.permissions.has('vitals.create')) throw forbidden('Triage queue updates require nursing-care permission.');
    if (['triage_in_progress', 'ready_for_doctor'].includes(status)) {
      const appointment = await ClinicAppointment.findOne({ where: { id: entry.appointmentId, clinicId: ctx.clinicId, branchId: entry.branchId }, transaction, lock: transaction.LOCK.UPDATE });
      if (!appointment) throw notFound('Appointment not found for this queue entry');
      if (appointment.status !== 'checked_in') {
        await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'queue.appointment_status_conflict', entityType: 'appointment', entityId: appointment.id, req, metadata: { branchId: entry.branchId, appointmentStatus: appointment.status, queueEntryId: entry.id, queueStatus: entry.status, requestedQueueStatus: status } });
        throw conflict('This queue entry cannot move through triage because its appointment is not checked in. Ask reception to verify or complete check-in first.', { code: 'APPOINTMENT_QUEUE_STATUS_CONFLICT' });
      }
    }
    if (status === 'ready_for_doctor') {
      const clinic = await Clinic.findByPk(ctx.clinicId, { transaction });
      if (clinic?.triageEnabled === false) throw badRequest('Triage is disabled for this clinic; checked-in patients are routed directly to the doctor queue.');
      const recordedVitals = await ClinicVital.count({ where: {
        clinicId: ctx.clinicId,
        branchId: entry.branchId,
        appointmentId: entry.appointmentId,
        [Op.or]: ['systolicBloodPressure','diastolicBloodPressure','heartRate','respiratoryRate','temperatureCelsius','oxygenSaturation','weightKg','heightCm','bloodGlucose','painScore'].map((field) => ({ [field]: { [Op.ne]: null } })),
      }, transaction });
      if (!recordedVitals) throw badRequest('Record at least one vital sign for this appointment before marking the patient ready for the doctor.', { code: 'VITALS_REQUIRED_FOR_TRIAGE' });
      const appointment = await ClinicAppointment.findOne({ where: { id: entry.appointmentId, clinicId: ctx.clinicId, branchId: entry.branchId }, transaction });
      const triage = await ClinicTriageRecord.findOne({ where: { clinicId: ctx.clinicId, appointmentId: entry.appointmentId }, transaction, lock: transaction.LOCK.UPDATE });
      const completion = { status: 'completed', completedBy: actorId, completedAt: new Date() };
      if (triage) await triage.update(completion, { transaction });
      else await ClinicTriageRecord.create({ clinicId: ctx.clinicId, branchId: entry.branchId, patientId: appointment.patientId, appointmentId: appointment.id, status: 'completed', allergyStatus: 'unknown', enteredBy: entry.triageStartedBy || actorId, completedBy: actorId, completedAt: new Date() }, { transaction });
    }
    await entry.update({ status, ...(status === 'triage_in_progress' ? { triageStartedBy: actorId, triageStartedAt: new Date(), triageCompletedBy: null, triageCompletedAt: null } : {}), ...(status === 'ready_for_doctor' ? { triageCompletedBy: actorId, triageCompletedAt: new Date() } : {}) }, { transaction });
    if (status === 'completed') {
      const appointment = await ClinicAppointment.findOne({ where: { id: entry.appointmentId, clinicId: ctx.clinicId, branchId: entry.branchId }, transaction, lock: transaction.LOCK.UPDATE });
      if (appointment && appointment.status === 'checked_in') await appointment.update({ status: 'completed' }, { transaction });
    }
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: `queue.${status}`, entityType: 'queue_entry', entityId: entry.id, req, transaction });
    return entry;
  });
}
async function appointmentOptions(ctx, scope) {
  const where = { clinicId: ctx.clinicId, status: 'active' };
  if (!scope.allBranches) where.id = { [Op.in]: scope.branchIds };
  const branches = await Branch.findAll({ where, attributes: ['id','name'], order: [['name','ASC']] });
  const branchIds = branches.map((branch) => branch.id);
  const settings = branchIds.length ? await DoctorBranchSetting.findAll({ where: { clinicId: ctx.clinicId, branchId: { [Op.in]: branchIds } }, attributes: ['membershipId','branchId'] }) : [];
  const membershipIds = [...new Set(settings.map((row) => row.membershipId))];
  const doctors = membershipIds.length ? await ClinicMembership.findAll({ where: { id: { [Op.in]: membershipIds }, clinicId: ctx.clinicId, status: 'active' }, attributes: ['id'], include: [{ model: Role, as: 'role', attributes: [], where: { slug: 'doctor' }, required: true }, { model: User, as: 'user', attributes: ['name','status'], where: { status: 'active' }, required: true }] }) : [];
  return { branches, doctors: doctors.map((doctor) => ({ membershipId: doctor.id, name: doctor.user.name, branchIds: settings.filter((s) => s.membershipId === doctor.id).map((s) => s.branchId) })) };
}
async function appointmentSlots(ctx, scope, { branchId, doctorMembershipId, date, durationMinutes, excludeAppointmentId }) {
  if (!scope.allBranches && !scope.branchIds.includes(Number(branchId))) throw notFound('Branch not found');
  const branch = await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId, status: 'active' } });
  if (!branch) throw notFound('Branch not found');
  const doctor = await ClinicMembership.findOne({ where: { id: doctorMembershipId, clinicId: ctx.clinicId, status: 'active' }, include: [{ model: Role, as: 'role', where: { slug: 'doctor' }, required: true }, { model: User, as: 'user', attributes: ['status'], where: { status: 'active' }, required: true }] });
  if (!doctor) throw notFound('Doctor not found');
  const setting = await DoctorBranchSetting.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId } });
  if (!setting) return { slots: [], reason: 'This doctor is not assigned to the selected branch.' };
  const leave = await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, status: 'active', startDate: { [Op.lte]: date }, endDate: { [Op.gte]: date } } });
  if (leave) return { slots: [], reason: `Doctor is on leave${leave.reason ? `: ${leave.reason}` : ''}.` };
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  let hours;
  try { hours = await clinicHours(ctx, branchId, date); }
  catch (error) { if (error.code === 'CLINIC_CLOSED') return { slots: [], reason: error.message }; throw error; }
  const [schedules, booked] = await Promise.all([
    DoctorSchedule.findAll({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, dayOfWeek: weekday }, order: [['startTime', 'ASC']] }),
    ClinicAppointment.findAll({ where: { clinicId: ctx.clinicId, doctorMembershipId: doctor.id, branchId, appointmentDate: date, ...(excludeAppointmentId ? { id: { [Op.ne]: excludeAppointmentId } } : {}), status: { [Op.notIn]: ['cancelled', 'no_show'] } }, attributes: ['startTime', 'endTime'] }),
  ]);
  const now = clinicDateTime(ctx);
  if (date < now.date) return { slots: [], reason: 'Choose a future date.' };
  const slots = new Set();
  for (const schedule of schedules) {
    const step = Number(schedule.slotMinutes || setting.slotMinutes || 15);
    const duration = Number(durationMinutes || step);
    const windows = hours.length ? hours.map((hour) => ({ startTime: schedule.startTime > hour.startTime ? schedule.startTime : hour.startTime, endTime: schedule.endTime < hour.endTime ? schedule.endTime : hour.endTime })).filter((window) => window.startTime < window.endTime) : [{ startTime: schedule.startTime, endTime: schedule.endTime }];
    for (const window of windows) {
      const [startHour, startMinute] = window.startTime.split(':').map(Number);
      const [endHour, endMinute] = window.endTime.split(':').map(Number);
      const startAt = startHour * 60 + startMinute;
      const endAt = endHour * 60 + endMinute;
      for (let start = startAt; start + duration <= endAt; start += step) {
        const startValue = `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}:00`;
        const end = start + duration;
        const endValue = `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}:00`;
        if (date === now.date && startValue.slice(0, 5) <= now.clock) continue;
        if (booked.some((appointment) => startValue < appointment.endTime && endValue > appointment.startTime)) continue;
        slots.add(startValue.slice(0, 5));
      }
    }
  }
  return { slots: [...slots].sort(), reason: schedules.length ? null : 'Doctor has no schedule for this day.' };
}
async function dashboard(ctx, branchIds, branchScope) {
  const { clinicId } = ctx; const today = new Intl.DateTimeFormat('en-CA', { timeZone: ctx.clinic.timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const patientWhere = { clinicId }; const apptWhere = { clinicId, appointmentDate: today, status: { [Op.notIn]: ['cancelled','no_show'] } }; if (!branchScope.allBranches) apptWhere.branchId = { [Op.in]: branchIds };
  return { patients: { available: true, value: await ClinicPatient.count({ where: patientWhere }) }, appointments: { available: true, value: await ClinicAppointment.count({ where: apptWhere }) } };
}
module.exports = { listPatients, createPatient, findGlobalPatients, patientRegistrationOptions, linkGlobalPatient, resendPatientActivation, updatePatient, patientDetail, createAppointment, createFollowUpAppointment, createWalkIn, rescheduleAppointment, listAppointments, setAppointmentStatus, undoPrematureCheckIn, listQueue, updateQueueStatus, appointmentOptions, appointmentSlots, dashboard };
