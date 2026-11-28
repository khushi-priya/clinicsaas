'use strict';

const { z } = require('zod');
const query = z.object({ q: z.string().trim().min(3).max(180) }).strict();
module.exports = { query };
