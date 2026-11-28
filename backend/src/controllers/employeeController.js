'use strict';

const employeeService = require('../services/employeeService');
const branchService = require('../services/branchService');
const permissionService = require('../services/permissionService');
const { success, created, asyncHandler } = require('../utils/responseHandler');

const scopedContext = (req) => ({ ...req.clinicContext, branchScope: req.branchScope });
const list = asyncHandler(async (req, res) => success(res, { data: await employeeService.listEmployees(scopedContext(req), req.query, req.branchScope) }));

const get = asyncHandler(async (req, res) =>
  success(res, { data: { employee: await employeeService.getEmployee(req.clinicContext, Number(req.params.id), req.branchScope) } }));

const create = asyncHandler(async (req, res) => {
  const data = await employeeService.createEmployee(req, scopedContext(req), req.user, req.body);
  return created(res, { message: 'Invitation sent', data });
});

const update = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployee(req, scopedContext(req), req.user, Number(req.params.id), req.body);
  return success(res, { message: 'Employee updated', data: { employee } });
});

const setStatus = asyncHandler(async (req, res) => {
  const employee = await employeeService.setStatus(req, scopedContext(req), req.user, Number(req.params.id), req.body.status);
  return success(res, { message: `Employee ${req.body.status === 'active' ? 'activated' : 'suspended'}`, data: { employee } });
});

const resend = asyncHandler(async (req, res) => {
  const data = await employeeService.resendInvitation(req, scopedContext(req), req.user, Number(req.params.id));
  return success(res, { message: 'Invitation re-sent', data });
});

const revoke = asyncHandler(async (req, res) => {
  const employee = await employeeService.revokeInvitation(req, scopedContext(req), req.user, Number(req.params.id));
  return success(res, { message: 'Invitation revoked', data: { employee } });
});

/* branches (needed to assign employees to branches) */
const listBranches = asyncHandler(async (req, res) => {
  const scope = await permissionService.branchAccessFor({ userId: req.user.id, clinicId: req.clinicContext.clinicId, permissions: req.clinicContext.permissions });
  return success(res, { data: { branches: await branchService.listBranches(req.clinicContext, scope) } });
});

const manageBranches = asyncHandler(async (req, res) => {
  const data = await branchService.listManagedBranches(req.clinicContext, req.branchScope, req.query);
  return success(res, { data });
});

const getBranch = asyncHandler(async (req, res) => {
  return success(res, { data: await branchService.getBranch(req.clinicContext, Number(req.params.branchId)) });
});

const createBranch = asyncHandler(async (req, res) => {
  const branch = await branchService.createBranch(req, req.clinicContext, req.user, req.body);
  return created(res, { message: 'Branch created', data: { branch } });
});

const updateBranch = asyncHandler(async (req, res) => {
  const branch = await branchService.updateBranch(req, req.clinicContext, req.user, Number(req.params.branchId), req.body);
  return success(res, { message: 'Branch updated', data: { branch } });
});

const setBranchStatus = asyncHandler(async (req, res) => {
  const branch = await branchService.setBranchStatus(req, req.clinicContext, req.user, Number(req.params.branchId), req.body.status);
  return success(res, { message: `Branch ${req.body.status === 'active' ? 'reactivated' : 'deactivated'}`, data: { branch } });
});

const branchEmployees = asyncHandler(async (req, res) => {
  // requireBranchAccess has already verified clinic + branch access
  const data = await employeeService.listEmployees(req.clinicContext, { page: 1, limit: 100 }, req.branchScope);
  const items = data.items.filter((e) => e.branches.some((b) => b.id === req.branch.id));
  return success(res, { data: { branch: { id: req.branch.id, name: req.branch.name }, items } });
});

module.exports = { list, get, create, update, setStatus, resend, revoke, listBranches, manageBranches, getBranch, createBranch, updateBranch, setBranchStatus, branchEmployees };
