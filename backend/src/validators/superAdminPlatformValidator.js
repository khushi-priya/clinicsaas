'use strict';
const { z, optionalEmail, optionalMobile, id } = require('./common');
const positiveLimit = z.preprocess((v) => v === '' || v === null ? null : v, z.coerce.number().int().positive().nullable().optional());
const nonnegativeInt = z.coerce.number().int().min(0);
const money = z.preprocess((v) => v === '' || v === null ? null : v, z.coerce.number().min(0).nullable().optional());
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const pagination = { page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional(), search: z.string().trim().max(120).optional() };

const planBase = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,40}$/).optional(), name: z.string().trim().min(2).max(100).optional(), description: z.string().trim().max(1000).nullable().optional(),
  monthlyPrice: money, annualPrice: money, trialDays: z.coerce.number().int().min(0).max(365).optional(), graceDays: z.coerce.number().int().min(0).max(90).optional(),
  maxDoctors: positiveLimit, maxEmployees: positiveLimit, maxBranches: positiveLimit, maxPatients: positiveLimit, storageCapacityMb: positiveLimit, smsCredits: positiveLimit, whatsappCredits: positiveLimit,
  status: z.enum(['active','inactive']).optional(), moduleIds: z.array(id).max(50).optional(),
}).strict();
const planCreate = planBase.extend({ code: planBase.shape.code.unwrap(), name: planBase.shape.name.unwrap() });
const planUpdate = planBase.refine((value) => Object.keys(value).length > 0, 'Provide at least one plan field to update');
const listQuery = z.object({ ...pagination, status: z.string().max(30).optional(), clinicId: id.optional(), planId: id.optional(), priority: z.string().max(20).optional() }).strict();
const moduleCreate = z.object({ code: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,60}$/), name: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).nullable().optional(), isAvailable: z.boolean().optional() }).strict();
const moduleUpdate = moduleCreate.partial().refine((value) => Object.keys(value).length > 0, 'Provide at least one module field to update');
const moduleAvailability = z.object({ isAvailable: z.boolean() }).strict();
const subscriptionCreate = z.object({ clinicId: id, planId: id, billingCycle: z.enum(['monthly','annual']), startTrial: z.boolean().default(false), notes: z.string().trim().max(1000).optional() }).strict();
const subscriptionPlan = z.object({ planId: id }).strict();
const gracePeriod = z.object({ days: z.coerce.number().int().min(1).max(90) }).strict();
const invoiceCreate = z.object({ periodStart: date, periodEnd: date, dueDate: date.optional(), taxAmount: z.coerce.number().min(0).max(100000000).default(0), amount: z.coerce.number().positive().max(100000000).optional() }).strict().refine((v) => v.periodStart < v.periodEnd, 'Invoice period end must be after its start');
const branchCreate = z.object({ clinicId: id, name: z.string().trim().min(2).max(150), branchCode: z.string().trim().min(1).max(30).regex(/^[A-Za-z0-9_-]+$/), branchType: z.string().trim().max(80).nullable().optional(), email: optionalEmail.nullable().optional(), phone: optionalMobile.nullable().optional(), address: z.string().trim().max(255).nullable().optional(), addressLine2: z.string().trim().max(255).nullable().optional(), postalCode: z.string().trim().max(20).nullable().optional(), city: z.string().trim().max(100).nullable().optional(), state: z.string().trim().max(100).nullable().optional(), country: z.string().trim().max(100).nullable().optional() }).strict();
const branchUpdate = branchCreate.omit({ clinicId: true }).partial().refine((v) => Object.keys(v).length > 0, 'Provide at least one branch field to update');
const branchStatus = z.object({ status: z.enum(['active','inactive']) }).strict();
const reportsQuery = z.object({ startDate: date.optional(), endDate: date.optional() }).strict().refine((v) => Boolean(v.startDate) === Boolean(v.endDate), 'Provide both startDate and endDate').refine((v) => !v.startDate || v.startDate < v.endDate, 'startDate must be before endDate');
const auditQuery = z.object({ ...pagination, action: z.string().trim().max(80).optional(), entityType: z.string().trim().max(60).optional(), clinicId: id.optional(), from: date.optional(), to: date.optional() }).strict().refine((v) => !v.from || !v.to || v.from <= v.to, 'from must be before or equal to to');
const ticketQuery = z.object({ ...pagination, status: z.enum(['all','open','in_progress','waiting','resolved','closed']).optional(), priority: z.enum(['all','low','normal','high','urgent']).optional(), clinicId: id.optional() }).strict();
const ticketCreate = z.object({ subject: z.string().trim().min(3).max(180), description: z.string().trim().min(10).max(10000), priority: z.enum(['low','normal','high','urgent']).optional() }).strict();
const ticketUpdate = z.object({ status: z.enum(['open','in_progress','waiting','resolved','closed']).optional(), assignedTo: id.nullable().optional(), priority: z.enum(['low','normal','high','urgent']).optional() }).strict().refine((v) => Object.keys(v).length > 0, 'Provide a ticket update');
const ticketReply = z.object({ body: z.string().trim().min(2).max(10000), isInternal: z.boolean().optional() }).strict();
const clinicTicketQuery = z.object({ page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional(), status: z.enum(['all','open','in_progress','waiting','resolved','closed']).optional() }).strict();

module.exports = { listQuery, planCreate, planUpdate, moduleCreate, moduleUpdate, moduleAvailability, subscriptionCreate, subscriptionPlan, gracePeriod, invoiceCreate, branchCreate, branchUpdate, branchStatus, reportsQuery, auditQuery, ticketQuery, ticketCreate, ticketUpdate, ticketReply, clinicTicketQuery };
