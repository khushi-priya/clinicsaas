'use strict';

const { z, id, trimmed } = require('./common');
const optionalText = (max) => z.preprocess((value) => value === '' || value === null ? undefined : value, z.string().trim().max(max).optional());

const scopeQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  branchId: id.optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
}).strict();
const createService = z.object({
  name: trimmed(150, 'Service name'),
  description: optionalText(3000),
  category: optionalText(100),
  price: z.coerce.number().min(0).max(10000000),
  specialities: z.array(trimmed(100, 'Speciality')).max(20).default([]),
  branchIds: z.array(id).min(1).max(100),
}).strict();
const updateService = createService.extend({ status: z.enum(['active', 'inactive']).optional() }).strict();
const serviceStatus = z.object({ status: z.enum(['active', 'inactive']) }).strict();
const includedService = z.object({ serviceId: id, quantity: z.coerce.number().int().min(1).max(1000) }).strict();
const createPackage = z.object({
  name: trimmed(150, 'Package name'),
  description: optionalText(3000),
  price: z.coerce.number().min(0).max(10000000),
  validityDays: z.coerce.number().int().min(1).max(3650),
  usageLimit: z.preprocess((value) => value === '' || value === null ? null : value, z.coerce.number().int().min(1).max(10000).nullable()),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  branchIds: z.array(id).min(1).max(100),
  services: z.array(includedService).min(1).max(100),
}).strict();
const updatePackage = createPackage;

module.exports = { scopeQuery, createService, updateService, serviceStatus, createPackage, updatePackage };
