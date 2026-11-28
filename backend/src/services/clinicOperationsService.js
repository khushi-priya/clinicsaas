'use strict';
const { randomUUID } = require('crypto');
const { Op, Transaction } = require('sequelize');
const { sequelize, Branch, ClinicPatient, ClinicAppointment, ClinicQueueEntry, ClinicMembership, DoctorSchedule, DoctorBranchSetting, DoctorProfile, DoctorLeave, Role, User, ClinicHoliday, BranchHoliday, BranchWorkingHour, ClinicWorkingHour } = require('../models');
const { badRequest, notFound, conflict } = require('../utils/errors');
const audit = require('./auditService');
const platformSubscriptions = require('./superAdminPlatformService');
const { normalizeMobile } = require('../utils/identifiers');

const patientFields = ['firstName','lastName','dateOfBirth','gender','phone','email','address','city','state','postalCode','emergencyContactName','emergencyContactPhone','bloodGroup','medicalHistory','allergies','existingConditions','currentMedications','surgicalHistory','familyHistory'];
function patientInput(body) { const v = {}; for (const k of patientFields) if (body[k] !== undefined) v[k] = typeof body[k] === 'string' ? body[k].trim() || null : body[k]; for (const field of ['phone', 'emergencyContactPhone']) if (v[field] !== undefined && v[field] !== null) v[field] = normalizeMobile(v[field]); if (v.email) v.email = v.email.toLowerCase(); return v; }
async function listPatients(ctx, scope, { q = '', page = 1, limit = 20 } = {}) {
  const where = { clinicId: ctx.clinicId }; const ids = scope.branchIds;
  if (q) where[Op.or] = ['patientNumber','firstName','lastName','phone','email'].map((field) => ({ [field]: { [Op.like]: `%${q}%` } }));
  const { rows, count } = await ClinicPatient.findAndCountAll({ where, attributes: { exclude: ['medicalHistory'] }, order: [['createdAt','DESC']], limit, offset: (page-1)*limit });
  return { items: rows, page, limit, total: count };
}
async function createPatient(ctx, actorId, body, req) {
  await platformSubscriptions.ensureClinicLimit(ctx.clinicId, 'maxPatients');
  const input = patientInput(body); if (!input.firstName || !input.lastName) throw badRequest('First and last name are required');
  const duplicate = input.phone ? await ClinicPatient.findOne({ where: { clinicId: ctx.clinicId, phone: input.phone } }) : null;
  if (duplicate) throw conflict('A patient with this phone number already exists in this clinic', { code: 'PATIENT_DUPLICATE' });
  const patientNumber = `P-${ctx.clinicId}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
  const row = await ClinicPatient.create({ ...input, clinicId: ctx.clinicId, patientNumber, createdBy: actorId });
  await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'patient.created', entityType: 'patient', entityId: row.id, req }); return row;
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
async function clinicHours(ctx, branchId, date) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const [holiday, branchHoliday, branchHours, branchHasHours, clinicHours, clinicHasHours] = await Promise.all([
    ClinicHoliday.findOne({ where: { clinicId: ctx.clinicId, startDate: { [Op.lte]: date }, [Op.or]: [{ endDate: null }, { endDate: { [Op.gte]: date } }] } }), BranchHoliday.findOne({ where: { branchId, date } }),
    BranchWorkingHour.findAll({ where: { branchId, dayOfWeek: day } }), BranchWorkingHour.count({ where: { branchId } }), ClinicWorkingHour.findAll({ where: { clinicId: ctx.clinicId, dayOfWeek: day } }), ClinicWorkingHour.count({ where: { clinicId: ctx.clinicId } }),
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
  const zone = ctx.clinic.timeZone || 'UTC';
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const clock = `${parts.find((part) => part.type === 'hour')?.value || '00'}:${parts.find((part) => part.type === 'minute')?.value || '00'}`;
  return { date, clock };
}
async function createAppointment(ctx, actorId, body, req) {
  const { branchId, patientId, doctorMembershipId, appointmentDate, startTime, durationMinutes, reason } = body;
  const now = clinicDateTime(ctx);
  if (appointmentDate < now.date || (appointmentDate === now.date && startTime.slice(0, 5) <= now.clock)) throw badRequest('Appointments must be booked for a future time in the clinic time zone', { code: 'APPOINTMENT_IN_PAST' });
  const branch = await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId, status: 'active' } }); if (!branch) throw notFound('Branch not found');
  const patient = await ClinicPatient.findOne({ where: { id: patientId, clinicId: ctx.clinicId, status: 'active' } }); if (!patient) throw notFound('Patient not found');
  const doctor = await ClinicMembership.findOne({ where: { id: doctorMembershipId, clinicId: ctx.clinicId, status: 'active' }, include: [{ model: Role, as: 'role', where: { slug: 'doctor' } }, { model: User, as: 'user', attributes: ['id','name','status'] }] });
  if (!doctor || doctor.user.status !== 'active') throw notFound('Active doctor not found');
  const profile = await DoctorProfile.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id } }); const setting = await DoctorBranchSetting.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId } });
  if (!profile || !setting) throw badRequest('This doctor is not configured for the selected branch', { code: 'DOCTOR_BRANCH_UNAVAILABLE' });
  const leave = await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, status: 'active', startDate: { [Op.lte]: appointmentDate }, endDate: { [Op.gte]: appointmentDate } } });
  if (leave) throw badRequest('The doctor is on leave for the selected branch and date', { code: 'DOCTOR_ON_LEAVE' });
  const weekday = new Date(`${appointmentDate}T12:00:00Z`).getUTCDay();
  const start = startTime.length === 5 ? `${startTime}:00` : startTime; const mins = Number(durationMinutes || setting.slotMinutes || 15); const [hh,mm] = start.split(':').map(Number); const endMins = hh*60+mm+mins; const end = `${String(Math.floor(endMins/60)).padStart(2,'0')}:${String(endMins%60).padStart(2,'0')}:00`;
  if (endMins > 1439) throw badRequest('Appointment time is outside the day');
  const schedules = await DoctorSchedule.findAll({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, dayOfWeek: weekday } });
  if (!schedules.some((s) => start >= s.startTime && end <= s.endTime)) throw badRequest('The doctor is not scheduled at this time', { code: 'DOCTOR_NOT_AVAILABLE' });
  const hours = await clinicHours(ctx, branchId, appointmentDate);
  if (hours.length && !hours.some((h) => start >= h.startTime && end <= h.endTime)) throw badRequest('The clinic is closed at this time', { code: 'CLINIC_CLOSED' });
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    const activeLeave = await DoctorLeave.findOne({ where: { clinicId: ctx.clinicId, membershipId: doctor.id, branchId, status: 'active', startDate: { [Op.lte]: appointmentDate }, endDate: { [Op.gte]: appointmentDate } }, transaction, lock: transaction.LOCK.UPDATE });
    if (activeLeave) throw badRequest('The doctor is on leave for the selected branch and date', { code: 'DOCTOR_ON_LEAVE' });
    const overlap = await ClinicAppointment.findOne({ where: { clinicId: ctx.clinicId, doctorMembershipId: doctor.id, appointmentDate, status: { [Op.notIn]: ['cancelled','no_show'] }, startTime: { [Op.lt]: end }, endTime: { [Op.gt]: start } }, transaction });
    if (overlap) throw conflict('The doctor already has an appointment during this time', { code: 'APPOINTMENT_OVERLAP' });
    const appointment = await ClinicAppointment.create({ clinicId: ctx.clinicId, branchId, patientId, doctorMembershipId: doctor.id, appointmentDate, startTime: start, endTime: end, reason: reason || null, createdBy: actorId }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'appointment.created', entityType: 'appointment', entityId: appointment.id, req, transaction }); return appointment;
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
    const count = await ClinicQueueEntry.count({ where: { clinicId: ctx.clinicId, branchId, queueDate: date }, transaction });
    const endMinute = Math.min(1439, minute + 15);
    const endTime = `${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}:00`;
    const appointment = await ClinicAppointment.create({ clinicId: ctx.clinicId, branchId, patientId, doctorMembershipId: doctor.id, appointmentDate: date, startTime: `${clock}:00`, endTime, reason: reason ? `Walk-in: ${reason}` : 'Walk-in', status: 'checked_in', createdBy: actorId }, { transaction });
    const queueEntry = await ClinicQueueEntry.create({ clinicId: ctx.clinicId, branchId, appointmentId: appointment.id, queueDate: date, tokenNumber: count + 1 }, { transaction });
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: 'appointment.walk_in_checked_in', entityType: 'appointment', entityId: appointment.id, req, transaction, metadata: { queueEntryId: queueEntry.id, tokenNumber: queueEntry.tokenNumber } });
    return { appointment, queueEntry };
  });
}
async function listAppointments(ctx, scope, { date, branchId } = {}) {
  const where = { clinicId: ctx.clinicId }; if (date) where.appointmentDate = date;
  if (branchId) where.branchId = branchId; else if (!scope.allBranches) where.branchId = { [Op.in]: scope.branchIds };
  if (ctx.role.slug === 'doctor') where.doctorMembershipId = ctx.membership.id;
  return ClinicAppointment.findAll({ where, order: [['appointmentDate','ASC'],['startTime','ASC']], include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName','phone'] }, { model: ClinicMembership, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['name'] }] }, { model: Branch, as: 'branch', attributes: ['id','name'] }] });
}
async function setAppointmentStatus(ctx, scope, id, status, actorId, req) {
  const a = await ClinicAppointment.findOne({ where: { id, clinicId: ctx.clinicId } }); if (!a) throw notFound('Appointment not found');
  if (!scope.allBranches && !scope.branchIds.includes(a.branchId)) throw notFound('Appointment not found');
  const allowed = { booked:['confirmed','cancelled','checked_in'], confirmed:['cancelled','checked_in','no_show'], checked_in:['completed','no_show'], completed:[], no_show:[], cancelled:[] };
  if (!allowed[a.status]?.includes(status)) throw badRequest(`Cannot change appointment from ${a.status} to ${status}`);
  return sequelize.transaction(async (transaction) => {
    await a.update({ status }, { transaction });
    if (status === 'checked_in') {
      await Branch.findOne({ where: { id: a.branchId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
      const count = await ClinicQueueEntry.count({ where: { branchId: a.branchId, queueDate: a.appointmentDate }, transaction });
      await ClinicQueueEntry.create({ clinicId: ctx.clinicId, branchId: a.branchId, appointmentId: a.id, queueDate: a.appointmentDate, tokenNumber: count+1 }, { transaction });
    }
    await audit.log({ userId: actorId, clinicId: ctx.clinicId, action: `appointment.${status}`, entityType: 'appointment', entityId: a.id, req, transaction }); return a;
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
  const where = { clinicId: ctx.clinicId, queueDate: date }; if (branchId) where.branchId = branchId; else if (!scope.allBranches) where.branchId = { [Op.in]: scope.branchIds };
  const ownDoctor = ctx.role.slug === 'doctor';
  return ClinicQueueEntry.findAll({ where, order: [['tokenNumber','ASC']], include: [{ model: ClinicAppointment, as: 'appointment', ...(ownDoctor ? { where: { doctorMembershipId: ctx.membership.id }, required: true } : {}), include: [{ model: ClinicPatient, as: 'patient', attributes: ['patientNumber','firstName','lastName'] }, { model: ClinicMembership, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['name'] }] }] }, { model: Branch, as: 'branch', attributes: ['id','name'] }] });
}
async function updateQueueStatus(ctx, scope, id, status, actorId, req) {
  return sequelize.transaction(async (transaction) => {
    const entry = await ClinicQueueEntry.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!entry || (!scope.allBranches && !scope.branchIds.includes(entry.branchId))) throw notFound('Queue entry not found');
    const allowed = { waiting: ['called', 'skipped'], called: ['called', 'in_consultation', 'skipped'], in_consultation: ['completed'], skipped: ['waiting'], completed: [] };
    if (!allowed[entry.status]?.includes(status)) throw badRequest(`Cannot change queue entry from ${entry.status} to ${status}`);
    await entry.update({ status }, { transaction });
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
module.exports = { listPatients, createPatient, updatePatient, patientDetail, createAppointment, createWalkIn, rescheduleAppointment, listAppointments, setAppointmentStatus, listQueue, updateQueueStatus, appointmentOptions, appointmentSlots, dashboard };
