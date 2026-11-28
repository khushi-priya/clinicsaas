'use strict';

const { z, id, trimmed } = require('./common');

const text = (max) => z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().trim().max(max).optional());
const branchIds = z.array(id).max(50);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const sessions = z.array(z.object({ startTime: time, endTime: time, slotMinutes: z.coerce.number().int().min(5).max(240).optional() }).strict()).max(6);
const updateDoctor = z.object({
  qualifications: text(255),
  specialities: z.array(trimmed(100, 'Speciality')).max(20).optional().default([]),
  registrationNumber: text(100),
  experienceYears: z.preprocess((value) => value === '' || value === null ? undefined : value, z.coerce.number().int().min(0).max(80).nullable().optional()),
  biography: text(3000),
  branchIds,
  branchSettings: z.array(z.object({
    branchId: id,
    consultationFee: z.preprocess((value) => value === '' || value === null || value === undefined ? null : value, z.coerce.number().min(0).max(10000000).nullable()),
    slotMinutes: z.coerce.number().int().min(5).max(240),
  }).strict()).max(50),
  schedules: z.array(z.object({ branchId: id, dayOfWeek: z.number().int().min(0).max(6), sessions }).strict()).max(350),
}).strict();

const createLeave = z.object({
  branchId: id,
  startDate: z.string().date(),
  endDate: z.string().date(),
  reason: z.string().trim().max(500).optional().nullable(),
}).strict().refine((value) => value.endDate >= value.startDate, { message: 'Leave end date must be on or after its start date', path: ['endDate'] });

const listDoctors = z.object({
  search: z.string().trim().max(100).optional(),
  branchId: id.optional(),
  status: z.enum(['active', 'pending', 'suspended']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
}).strict();

module.exports = { updateDoctor, listDoctors, createLeave };
