'use strict';

const { z } = require('./common');

const clinicStatus = z.object({
  status: z.enum(['active', 'suspended', 'rejected']),
  reason: z.string().trim().min(5).max(2000).optional(),
}).strict().refine((v) => v.status !== 'rejected' && v.status !== 'suspended' || Boolean(v.reason), {
  message: 'A reason is required for rejection or suspension',
  path: ['reason'],
});

module.exports = { clinicStatus };
