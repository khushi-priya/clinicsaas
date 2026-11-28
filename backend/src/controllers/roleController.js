'use strict';

const roleService = require('../services/roleService');
const { success, created, asyncHandler } = require('../utils/responseHandler');

const list = asyncHandler(async (req, res) => success(res, { data: { roles: await roleService.listRoles(req.clinicContext) } }));

const catalog = asyncHandler(async (req, res) =>
  success(res, { data: { modules: await roleService.getPermissionCatalog(req.clinicContext) } }));

const get = asyncHandler(async (req, res) =>
  success(res, { data: { role: await roleService.getRole(req.clinicContext, Number(req.params.id)) } }));

const create = asyncHandler(async (req, res) => {
  const role = await roleService.createRole(req, req.clinicContext, req.user, req.body);
  return created(res, { message: 'Role created', data: { role } });
});

const update = asyncHandler(async (req, res) => {
  const role = await roleService.updateRole(req, req.clinicContext, req.user, Number(req.params.id), req.body);
  return success(res, { message: 'Role updated', data: { role } });
});

const setPermissions = asyncHandler(async (req, res) => {
  const role = await roleService.setPermissions(req, req.clinicContext, req.user, Number(req.params.id), req.body.permissions);
  return success(res, { message: 'Permissions updated', data: { role } });
});

const duplicate = asyncHandler(async (req, res) => {
  const role = await roleService.duplicateRole(req, req.clinicContext, req.user, Number(req.params.id), req.body);
  return created(res, { message: 'Role duplicated', data: { role } });
});

const setStatus = asyncHandler(async (req, res) => {
  const role = await roleService.setStatus(req, req.clinicContext, req.user, Number(req.params.id), req.body.isActive);
  return success(res, { message: req.body.isActive ? 'Role activated' : 'Role deactivated', data: { role } });
});

const remove = asyncHandler(async (req, res) => {
  await roleService.deleteRole(req, req.clinicContext, req.user, Number(req.params.id));
  return success(res, { message: 'Role deleted' });
});

module.exports = { list, catalog, get, create, update, setPermissions, duplicate, setStatus, remove };
