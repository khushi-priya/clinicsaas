'use strict';
const { z } = require('zod');
const id = z.coerce.number().int().positive();
const bool = z.preprocess((v) => v === 'true' ? true : v === 'false' ? false : v, z.boolean());
module.exports = {
  list: z.object({ patientId: id.optional(), branchId: id.optional() }).strict(),
  upload: z.object({ patientId:id, branchId:id, consultationId:id.optional(), category:z.enum(['medical_history','lab_report','imaging','referral','insurance','other']), patientVisible:bool.default(false) }).strict(),
};
