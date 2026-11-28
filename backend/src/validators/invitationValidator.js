'use strict';

const { z, password } = require('./common');

const acceptInvitation = z
  .object({
    token: z.string({ required_error: 'Invitation token is required' }).regex(/^[a-f0-9]{64}$/i, 'Invitation token is missing or malformed'),
    password: password.optional(),
    confirmPassword: password.optional(),
    name: z.string().trim().min(2).max(150).optional(),
  })
  .strict();

const tokenParam = z.object({ token: z.string({ required_error: 'Invitation token is required' }).regex(/^[a-f0-9]{64}$/i, 'Invitation token is missing or malformed') });

module.exports = { acceptInvitation, tokenParam };
