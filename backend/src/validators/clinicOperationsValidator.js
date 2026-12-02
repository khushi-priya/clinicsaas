'use strict';
const { z, id, optionalTenDigitPhone } = require('./common');
const { QUEUE_STATUS } = require('../utils/queueStatuses');
const gender = z.enum(['male','female','other','unspecified']).optional();
const clinicalList = z.array(z.string().trim().min(1).max(200)).max(100).optional().nullable();
const patient = z.object({ firstName: z.string().trim().min(1).max(100), lastName: z.string().trim().min(1).max(100), branchId: id.optional(), dateOfBirth: z.string().date().optional().nullable(), gender, phone: optionalTenDigitPhone.nullable().optional(), email: z.string().trim().email().max(190).optional().nullable(), address: z.string().trim().max(255).optional().nullable(), city: z.string().trim().max(100).optional().nullable(), state: z.string().trim().max(100).optional().nullable(), postalCode: z.string().trim().max(20).optional().nullable(), emergencyContactName: z.string().trim().max(150).optional().nullable(), emergencyContactPhone: optionalTenDigitPhone.nullable().optional(), bloodGroup: z.enum(['A+','A-','B-','B+','AB+','AB-','O+','O-']).optional().nullable(), medicalHistory: z.string().max(10000).optional().nullable(), allergies: clinicalList, existingConditions: clinicalList, currentMedications: clinicalList, surgicalHistory: z.string().max(10000).optional().nullable(), familyHistory: z.string().max(10000).optional().nullable() }).strict();
const patientPatch = patient.partial();
const listing = z.object({ q: z.string().trim().max(100).optional(), page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().min(1).max(100).default(20), branchId: id.optional(), status: z.enum(['active','inactive']).optional() }).strict();
const globalPatientLookup = z.object({ q: z.string().trim().min(2).max(120) }).strict();
const linkPatient = z.object({ patientUserId: id, branchId: id.optional() }).strict();
const appointment = z.object({ branchId: id, patientId: id, doctorMembershipId: id, appointmentDate: z.string().date(), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/), durationMinutes: z.coerce.number().int().min(5).max(240).optional(), reason: z.string().trim().max(500).optional() }).strict();
const followUpAppointment = z.object({ appointmentDate: z.string().date(), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/), durationMinutes: z.coerce.number().int().min(5).max(240).optional(), reason: z.string().trim().max(500).optional() }).strict();
const walkIn = z.object({ branchId: id, patientId: id, doctorMembershipId: id, reason: z.string().trim().max(500).optional() }).strict();
const rescheduleAppointment = z.object({ appointmentDate: z.string().date(), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/), durationMinutes: z.coerce.number().int().min(5).max(240).optional() }).strict();
const appointmentQuery = z.object({ date: z.string().date().optional(), branchId: id.optional() }).strict();
const appointmentSlotsQuery = z.object({ branchId: id, doctorMembershipId: id, date: z.string().date(), durationMinutes: z.coerce.number().int().min(5).max(240).optional(), excludeAppointmentId: id.optional() }).strict();
const appointmentStatus = z.object({ status: z.enum(['confirmed','checked_in','completed','no_show','cancelled']) }).strict();
const queueQuery = z.object({ date: z.string().date().optional(), branchId: id.optional() }).strict();
const queueStatus = z.object({ status: z.enum([QUEUE_STATUS.CALLED,QUEUE_STATUS.IN_CONSULTATION,QUEUE_STATUS.COMPLETED,QUEUE_STATUS.SKIPPED,QUEUE_STATUS.WAITING,QUEUE_STATUS.WAITING_FOR_NURSE,QUEUE_STATUS.TRIAGE_IN_PROGRESS,QUEUE_STATUS.READY_FOR_DOCTOR,QUEUE_STATUS.CANCELLED,QUEUE_STATUS.NO_SHOW]) }).strict();
const symptoms = z.array(z.string().trim().min(1).max(200)).max(100).optional().nullable();
const diagnoses = z.array(z.object({ name: z.string().trim().min(1).max(200), code: z.string().trim().max(40).optional().nullable(), notes: z.string().trim().max(1000).optional().nullable() }).strict()).max(50).optional().nullable();
const consultationFields = { speciality: z.string().trim().max(100).optional().nullable(), templateKey: z.string().trim().regex(/^[a-z0-9_]{2,80}$/).optional(), templateVersion: z.coerce.number().int().min(1).max(1000).optional(), templateData: z.record(z.unknown()).optional(), shareWithPatient: z.boolean().optional(), chiefComplaints: z.string().trim().max(10000).optional().nullable(), symptoms, examinationFindings: z.string().trim().max(10000).optional().nullable(), diagnoses, treatmentPlan: z.string().trim().max(10000).optional().nullable(), doctorObservations: z.string().trim().max(10000).optional().nullable(), followUpDate: z.string().date().optional().nullable(), followUpRecommendations: z.string().trim().max(10000).optional().nullable() };
const createConsultation = z.object({ appointmentId: id, branchId: id, ...consultationFields }).strict();
const updateConsultation = z.object(consultationFields).strict().refine((v) => Object.keys(v).length > 0, 'Provide at least one consultation field');
const consultationParams = z.object({ id }).strict();
const triageParams = z.object({ appointmentId: id }).strict();
const consultationQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25), patientId: id.optional(), status: z.enum(['draft','finalized']).optional(), date: z.string().date().optional(), branchId: id.optional(), doctorMembershipId: id.optional(), q: z.string().trim().max(120).optional() }).strict();
const prescription = z.object({ medicines: z.array(z.object({ medicineName: z.string().trim().min(1).max(200), strength: z.string().trim().max(100).optional().nullable(), dosage: z.string().trim().min(1).max(120), route: z.string().trim().max(80).optional().nullable(), frequency: z.string().trim().min(1).max(120), duration: z.string().trim().min(1).max(80), quantity: z.string().trim().max(40).optional().nullable(), foodInstructions: z.enum(['before_food','after_food','with_food','any']).optional().nullable(), instructions: z.string().trim().max(1000).optional().nullable() }).strict()).min(1).max(50), notes: z.string().trim().max(2000).optional().nullable() }).strict();
const measurement = (schema) => z.preprocess((value) => value === '' || value === null || value === undefined ? undefined : value, schema.optional());
const vitalRecord = z.object({
  branchId: id,
  appointmentId: id.optional(),
  consultationId: id.optional(),
  systolicBloodPressure: measurement(z.coerce.number().int().min(40).max(300)),
  diastolicBloodPressure: measurement(z.coerce.number().int().min(20).max(200)),
  heartRate: measurement(z.coerce.number().int().min(20).max(250)),
  respiratoryRate: measurement(z.coerce.number().int().min(4).max(80)),
  temperatureCelsius: measurement(z.coerce.number().min(25).max(45)),
  oxygenSaturation: measurement(z.coerce.number().min(0).max(100)),
  weightKg: measurement(z.coerce.number().min(0.1).max(500)),
  heightCm: measurement(z.coerce.number().min(10).max(280)),
  bloodGlucose: measurement(z.coerce.number().min(10).max(1000)),
  painScore: measurement(z.coerce.number().int().min(0).max(10)),
  notes: z.string().trim().max(1000).optional().nullable(),
}).strict().refine((v) => Object.entries(v).some(([key, value]) => !['branchId','appointmentId','consultationId','notes'].includes(key) && value !== undefined), 'Provide at least one valid vital sign');
const triageRecord = z.object({
  chiefComplaint: z.string().trim().max(5000).optional().nullable(), symptoms: z.string().trim().max(10000).optional().nullable(),
  allergyStatus: z.enum(['unknown','no_known_allergies','allergies_present']).default('unknown'), allergyDetails: z.string().trim().max(5000).optional().nullable(),
  currentMedications: z.string().trim().max(10000).optional().nullable(), medicalHistory: z.string().trim().max(10000).optional().nullable(),
  surgicalHistory: z.string().trim().max(10000).optional().nullable(), observations: z.string().trim().max(10000).optional().nullable(),
}).strict();
module.exports = { patient, patientPatch, listing, globalPatientLookup, linkPatient, appointment, followUpAppointment, walkIn, rescheduleAppointment, appointmentQuery, appointmentSlotsQuery, appointmentStatus, queueQuery, queueStatus, createConsultation, updateConsultation, consultationParams, triageParams, consultationQuery, prescription, vitalRecord, triageRecord };
