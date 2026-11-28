'use strict';
const { z, id } = require('./common');
const { optionalTenDigitPhone } = require('./common');
const profile = z.object({ name: z.string().trim().min(2).max(150).optional(), dateOfBirth: z.string().date().nullable().optional(), gender: z.enum(['male','female','other','unspecified']).optional(), address: z.string().trim().max(255).nullable().optional(), city: z.string().trim().max(100).nullable().optional(), state: z.string().trim().max(100).nullable().optional(), postalCode: z.string().trim().max(20).nullable().optional(), emergencyContactName: z.string().trim().max(150).nullable().optional(), emergencyContactPhone: optionalTenDigitPhone.nullable().optional() }).strict().refine((v) => Object.keys(v).length > 0, 'Provide at least one profile field');
const claim = z.object({ patientNumber: z.string().trim().min(5).max(40), dateOfBirth: z.string().date() }).strict();
const discovery = z.object({ query: z.string().trim().max(100).optional(), city: z.string().trim().max(100).optional(), speciality: z.string().trim().max(100).optional() }).strict();
const slots = z.object({ clinicSlug: z.string().trim().min(1).max(120), branchId: id, doctorMembershipId: id, date: z.string().date(), durationMinutes: z.coerce.number().int().min(5).max(240).optional() }).strict();
const booking = z.object({ clinicSlug: z.string().trim().min(1).max(120), branchId: id, doctorMembershipId: id, appointmentDate: z.string().date(), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/), durationMinutes: z.coerce.number().int().min(5).max(240).optional(), reason: z.string().trim().max(500).optional() }).strict();
module.exports = { profile, claim, discovery, slots, booking };
