'use strict';

const { z, trimmed, optionalEmail, optionalMobile, id } = require('./common');

const employmentType = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.enum(['full_time', 'part_time', 'contract', 'visiting', 'intern']).optional()
);
const branchIds = z.array(id).max(50);

const createEmployee = z
  .object({
    name: trimmed(150, 'Employee name').refine((v) => v.length >= 2, 'Employee name is too short'),
    email: optionalEmail,
    mobile: optionalMobile,
    roleId: id,
    branchIds: branchIds.optional().default([]),
    employmentType,
    expiresInHours: z.coerce.number().int().min(1).max(24 * 14).optional(),
  })
  .strict()
  .refine((v) => v.email || v.mobile, { message: 'Provide an email address or a mobile number', path: ['email'] });

const updateEmployee = z
  .object({
    name: trimmed(150, 'Employee name').optional(),
    roleId: id.optional(),
    branchIds: branchIds.optional(),
    employmentType,
  })
  .strict();

const setEmployeeStatus = z.object({ status: z.enum(['active', 'suspended']) }).strict();

const listEmployees = z.object({
  status: z.enum(['pending', 'active', 'suspended', 'removed']).optional(),
  roleId: id.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const text = (max) => z.preprocess((v) => (v === '' || v === null ? undefined : v), z.string().trim().max(max).optional());
const nullableId = z.preprocess((v) => (v === '' || v === null ? null : v), id.nullable().optional());
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'Use 24-hour time (HH:mm)');
const session = z.object({ startTime: time, endTime: time }).strict();
const workingHours = z.array(z.object({ dayOfWeek: z.number().int().min(0).max(6), sessions: z.array(session).max(4) }).strict()).max(7);
const holidays = z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), name: trimmed(150, 'Holiday name') }).strict()).max(100);

const createBranch = z.object({
  name: trimmed(150, 'Branch name').refine((v) => v.length >= 2, 'Branch name is too short'),
  branchCode: trimmed(30, 'Branch code').transform((v) => v.toUpperCase()),
  branchType: text(80), email: optionalEmail, phone: optionalMobile,
  address: text(255), addressLine2: text(255), postalCode: text(20),
  city: text(100), state: text(100), country: text(100), managerUserId: nullableId,
  workingHours: workingHours.optional().default([]), holidays: holidays.optional().default([]),
}).strict();

const updateBranch = z.object({
  name: trimmed(150, 'Branch name').refine((v) => v.length >= 2, 'Branch name is too short').optional(),
  branchType: text(80), email: optionalEmail, phone: optionalMobile,
  address: text(255), addressLine2: text(255), postalCode: text(20),
  city: text(100), state: text(100), country: text(100), managerUserId: nullableId,
  workingHours: workingHours.optional(), holidays: holidays.optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

const branchStatus = z.object({ status: z.enum(['active', 'inactive']) }).strict();
const listBranches = z.object({
  search: z.string().trim().max(100).optional(), city: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  sortBy: z.enum(['name', 'branchCode', 'city', 'status', 'createdAt']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});

module.exports = { createEmployee, updateEmployee, setEmployeeStatus, listEmployees, createBranch, updateBranch, branchStatus, listBranches };
