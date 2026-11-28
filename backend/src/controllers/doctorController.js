'use strict';

const doctorService = require('../services/doctorService');
const { success, asyncHandler } = require('../utils/responseHandler');

const list = asyncHandler(async (req, res) => success(res, { data: await doctorService.listDoctors(req.clinicContext, req.branchScope, req.query, req.clinicContext.permissions) }));
const get = asyncHandler(async (req, res) => success(res, { data: { doctor: await doctorService.getDoctor(req.clinicContext, Number(req.params.membershipId), req.branchScope, req.clinicContext.permissions) } }));
const update = asyncHandler(async (req, res) => success(res, { message: 'Doctor profile and branch schedule updated', data: { doctor: await doctorService.updateDoctor(req, req.clinicContext, Number(req.params.membershipId), req.branchScope, req.body) } }));
const createLeave = asyncHandler(async (req, res) => success(res, { message: 'Doctor leave added', data: { doctor: await doctorService.createLeave(req, req.clinicContext, Number(req.params.membershipId), req.branchScope, req.body) } }));
const cancelLeave = asyncHandler(async (req, res) => success(res, { message: 'Doctor leave cancelled', data: { doctor: await doctorService.cancelLeave(req, req.clinicContext, Number(req.params.membershipId), Number(req.params.leaveId), req.branchScope) } }));

module.exports = { list, get, update, createLeave, cancelLeave };
