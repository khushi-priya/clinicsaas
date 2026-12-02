'use strict';

const { z, id, trimmed, optionalEmail, optionalMobile } = require('./common');

const optionalText = (max) => z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().trim().max(max).optional());
const email = optionalEmail;
const mobile = optionalMobile;
const specialties = z.array(trimmed(100, 'Speciality')).max(20).optional().transform((values) => values ? [...new Set(values)] : values);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'Use 24-hour time (HH:mm)');
const session = z.object({ startTime: time, endTime: time }).strict();
const workingHours = z.array(z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  sessions: z.array(session).max(6),
}).strict()).max(7);
const holiday = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  name: trimmed(150, 'Holiday name'),
  kind: z.enum(['holiday', 'closure']).default('holiday'),
}).strict();

const updateProfile = z.object({
  name: trimmed(190, 'Clinic name').optional(),
  description: optionalText(2000), email, mobile,
  address: optionalText(255), postalCode: optionalText(20), city: optionalText(100), state: optionalText(100), country: optionalText(100),
  speciality: optionalText(150), additionalSpecialities: specialties, clinicType: optionalText(100),
  specialityIds: z.array(id).max(30).optional(),
  registrationNumber: optionalText(100), website: z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().url().max(255).optional()),
  websiteHeadline: optionalText(180),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one profile field');

const updateSettings = z.object({
  timeZone: optionalText(100),
  triageEnabled: z.boolean().optional(),
  checkInEarlyMinutes: z.coerce.number().int().min(0).max(240).optional(),
  currency: z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().trim().regex(/^[A-Z]{3}$/).optional()),
  dateFormat: z.enum(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']).optional(),
  language: z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().trim().regex(/^[a-z]{2}(-[A-Z]{2})?$/).optional()),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one setting');
const publishWebsite = z.object({ published: z.boolean() }).strict();

const updateWorkingHours = z.object({ workingHours, holidays: z.array(holiday).max(200) }).strict();
const listAuditLogs = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
  action: z.string().trim().max(80).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict();

const billingScopeQuery = z.object({ branchId: id.optional() }).strict();
const updateBillingSettings = z.object({
  invoicePrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,20}$/),
  nextInvoiceNumber: z.coerce.number().int().min(1).max(2147483647),
  taxPercent: z.coerce.number().min(0).max(100),
  discountPercent: z.coerce.number().min(0).max(100),
  paymentMethods: z.array(z.enum(['cash', 'bank_transfer', 'card', 'upi', 'other', 'razorpay'])).max(6),
  invoiceFooter: optionalText(2000),
  paymentTermsDays: z.preprocess((value) => value === '' || value === null ? null : value, z.coerce.number().int().min(0).max(365).nullable()),
  includeClinicDetails: z.boolean(),
}).strict();
const createInvoice = z.object({
  patientId: id, branchId: id.optional(), dueDate: z.preprocess((v) => v === '' || v === null ? undefined : v, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  discountPercent: z.coerce.number().min(0).max(100).optional(), notes: optionalText(2000),
  items: z.array(z.object({ description: trimmed(180, 'Item description'), quantity: z.coerce.number().int().min(1).max(10000), unitPrice: z.coerce.number().min(0).max(99999999) }).strict()).min(1).max(100),
}).strict();
const recordInvoicePayment = z.object({ amount: z.coerce.number().positive().max(9999999999), method: z.enum(['cash','bank_transfer','card','upi','other']), reference: optionalText(120), receivedAt: z.string().datetime().optional() }).strict();
const verifyRazorpayPayment = z.object({ orderId: z.string().trim().min(8).max(80), paymentId: z.string().trim().min(8).max(80), signature: z.string().trim().regex(/^[a-f0-9]{64}$/i) }).strict();
const invoiceList = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25), status: z.enum(['unpaid','partial','paid','void']).optional(), search: z.string().trim().max(100).optional() }).strict();

module.exports = { updateProfile, updateSettings, updateWorkingHours, listAuditLogs, billingScopeQuery, updateBillingSettings, publishWebsite, createInvoice, recordInvoicePayment, verifyRazorpayPayment, invoiceList };
