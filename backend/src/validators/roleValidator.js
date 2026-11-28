'use strict';

const { z, trimmed } = require('./common');

const name = trimmed(100, 'Role name').refine((v) => v.length >= 2, 'Role name is too short');
const description = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.string().trim().max(255).optional());
const permissions = z.array(z.string().trim().min(1).max(120)).max(200);

const createRole = z.object({ name, description, permissions }).strict();
const updateRole = z.object({ name: name.optional(), description }).strict();
const setPermissions = z.object({ permissions }).strict();
const setStatus = z.object({ isActive: z.boolean() }).strict();
const duplicateRole = z.object({ name: name.optional() }).strict();

module.exports = { createRole, updateRole, setPermissions, setStatus, duplicateRole };
