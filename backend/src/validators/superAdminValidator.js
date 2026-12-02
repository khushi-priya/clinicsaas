'use strict';

const { z, optionalEmail, optionalMobile } = require('./common');

const rejectRequest = z.object({ reason: z.string().trim().min(5).max(2000) }).strict();
const suspendClinic = z.object({ reason: z.string().trim().min(5).max(2000) }).strict();
const dashboardQuery = z.object({
  period: z.enum(['today', '7d', '30d', 'custom']).default('30d'),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
}).strict().superRefine((value, ctx) => {
  const hasStart = Boolean(value.startDate);
  const hasEnd = Boolean(value.endDate);
  if (hasStart !== hasEnd) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Provide both startDate and endDate' });
  if (value.period === 'custom' && !hasStart) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Custom date range requires startDate and endDate' });
  if (hasStart && hasEnd && Date.parse(value.startDate) >= Date.parse(value.endDate)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'startDate must be earlier than endDate' });
  }
});

const categoryParams = z.object({ id: z.coerce.number().int().positive() }).strict();
const categoryStatus = z.object({ status: z.enum(['active', 'inactive']) }).strict();
const categoryQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(120).optional(),
  status: z.enum(['all', 'active', 'inactive']).optional(),
}).strict();
const categoryCreate = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  icon: z.string().trim().max(80).nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
}).strict();
const categoryUpdate = categoryCreate.partial().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
const clinicUpdate = z.object({
  name: z.string().trim().min(2).max(190).optional(),
  email: z.string().trim().email().max(190).nullable().optional(),
  mobile: optionalMobile.nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  postalCode: z.string().trim().max(20).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  registrationNumber: z.string().trim().max(100).nullable().optional(),
  website: z.preprocess((value) => value === '' ? null : value, z.string().url().max(255).nullable().optional()),
  doctorCount: z.coerce.number().int().min(0).max(50000).nullable().optional(),
  staffCount: z.coerce.number().int().min(0).max(50000).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  specialityIds: z.array(z.coerce.number().int().positive()).max(30).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
const createClinic = z.object({
  clinic: z.object({
    name: z.string().trim().min(2).max(190),
    email: optionalEmail.nullable().optional(),
    mobile: optionalMobile.nullable().optional(),
    address: z.string().trim().max(255).nullable().optional(),
    postalCode: z.string().trim().max(20).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    state: z.string().trim().max(100).nullable().optional(),
    country: z.string().trim().max(100).nullable().optional(),
    description: z.string().trim().max(2000).nullable().optional(),
  }).strict(),
  owner: z.object({ name: z.string().trim().min(2).max(150), email: optionalEmail.nullable().optional(), mobile: optionalMobile.nullable().optional() }).strict().refine((owner) => owner.email || owner.mobile, 'Provide an owner email or mobile number'),
  specialityIds: z.array(z.coerce.number().int().positive()).min(1).max(30),
}).strict();
const userListQuery = z.object({
  page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(120).optional(), status: z.enum(['all', 'active', 'inactive', 'suspended', 'pending']).optional(),
  role: z.string().trim().max(100).optional(), clinicId: z.coerce.number().int().positive().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict().refine((value) => !value.from || !value.to || value.from <= value.to, 'from must be on or before to');
const userUpdate = z.object({ name: z.string().trim().min(2).max(150).optional(), email: optionalEmail.nullable().optional(), mobile: optionalMobile.nullable().optional() }).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
const userStatus = z.object({ status: z.enum(['active', 'inactive', 'suspended']) }).strict();
const userInviteOptions = z.object({ clinicId: z.coerce.number().int().positive() }).strict();
const createUser = z.object({
  clinicId: z.coerce.number().int().positive(), roleId: z.coerce.number().int().positive(),
  branchIds: z.array(z.coerce.number().int().positive()).min(1).max(50),
  name: z.string().trim().min(2).max(150), email: optionalEmail.nullable().optional(), mobile: optionalMobile.nullable().optional(),
  employmentType: z.string().trim().max(40).nullable().optional(),
}).strict().refine((value) => value.email || value.mobile, 'Provide an email or mobile number');
const staffListQuery = z.object({
  page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(120).optional(), status: z.enum(['all', 'pending', 'active', 'suspended', 'removed']).optional(),
  clinicId: z.coerce.number().int().positive().optional(), branchId: z.coerce.number().int().positive().optional(), roleId: z.coerce.number().int().positive().optional(),
}).strict();
const staffUpdate = z.object({
  name: z.string().trim().min(2).max(150).optional(), roleId: z.coerce.number().int().positive().optional(),
  branchIds: z.array(z.coerce.number().int().positive()).min(1).max(50).optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contract', 'visiting', 'intern']).nullable().optional(),
  doctorProfile: z.object({
    qualifications: z.string().trim().max(255).nullable().optional(),
    specialities: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
    registrationNumber: z.string().trim().max(100).nullable().optional(),
    experienceYears: z.coerce.number().int().min(0).max(80).nullable().optional(),
    biography: z.string().trim().max(5000).nullable().optional(),
  }).strict().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
const staffStatus = z.object({ status: z.enum(['active', 'suspended']) }).strict();
const patientListQuery = z.object({ page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional(), search: z.string().trim().max(120).optional(), status: z.enum(['all', 'active', 'inactive', 'suspended', 'pending']).optional() }).strict();
const globalPatientRegistration = z.object({ name: z.string().trim().min(2).max(150), mobile: optionalMobile.nullable().optional(), email: optionalEmail.nullable().optional(), dateOfBirth: z.string().date().nullable().optional(), gender: z.enum(['male','female','other','unspecified']).optional(), address: z.string().trim().max(255).nullable().optional(), provisional: z.boolean().optional() }).strict().refine((v) => Boolean(v.mobile || v.email || v.provisional), 'A mobile number or email is required unless this is a provisional record');
const clinicPatientLink = z.object({ clinicId: z.coerce.number().int().positive(), branchId: z.coerce.number().int().positive().optional(), patientUserId: z.coerce.number().int().positive() }).strict();
const patientUpdate = z.object({ name: z.string().trim().min(2).max(150).optional(), email: optionalEmail.nullable().optional(), mobile: optionalMobile.nullable().optional(), dateOfBirth: z.string().date().nullable().optional(), gender: z.enum(['male', 'female', 'other', 'unspecified']).optional() }).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
const patientStatus = z.object({ status: z.enum(['active', 'inactive', 'suspended']) }).strict();
const clinicPatientListQuery = z.object({ page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional(), search: z.string().trim().max(120).optional(), status: z.enum(['all', 'active', 'inactive']).optional() }).strict();
const patientRegistration = z.object({
  clinicId: z.coerce.number().int().positive(), branchId: z.coerce.number().int().positive(),
  fullName: z.string().trim().min(3).max(150), gender: z.enum(['male', 'female', 'other']),
  dateOfBirth: z.string().date(), mobile: z.string().trim().regex(/^\d{10}$/, 'Enter a 10-digit mobile number'),
  email: z.preprocess((v) => v === '' || v === null ? undefined : v, z.string().trim().email().max(190).optional()),
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  district: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).optional().nullable(),
  emergencyContactMobile: z.preprocess((v) => v === '' || v === null ? undefined : v, z.string().trim().regex(/^\d{10}$/, 'Enter a 10-digit emergency contact number').optional()),
}).strict().superRefine((value, ctx) => {
  if (value.dateOfBirth >= new Date().toISOString().slice(0, 10)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dateOfBirth'], message: 'Date of birth must be in the past' });
  if (value.fullName.trim().split(/\s+/).length < 2) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['fullName'], message: 'Enter first and last name' });
});
const clinicPatientStatus = z.object({ status: z.enum(['active', 'inactive']) }).strict();

module.exports = { rejectRequest, suspendClinic, dashboardQuery, categoryParams, categoryStatus, categoryQuery, categoryCreate, categoryUpdate, clinicUpdate, createClinic, userListQuery, userUpdate, userStatus, userInviteOptions, createUser, staffListQuery, staffUpdate, staffStatus, patientListQuery, globalPatientRegistration, clinicPatientLink, patientUpdate, patientStatus, clinicPatientListQuery, patientRegistration, clinicPatientStatus };
