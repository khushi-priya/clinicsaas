'use strict';

const catalog = require('../services/catalogService');
const { success, asyncHandler } = require('../utils/responseHandler');

const listServices = asyncHandler(async (req, res) => success(res, { data: await catalog.listServices(req.clinicContext, req.branchScope, req.query) }));
const getService = asyncHandler(async (req, res) => success(res, { data: { service: await catalog.getService(req.clinicContext, req.branchScope, req.params.id) } }));
const saveService = asyncHandler(async (req, res) => success(res, { status: req.params.id ? 200 : 201, message: req.params.id ? 'Service updated' : 'Service created', data: { service: await catalog.saveService(req, req.clinicContext, req.branchScope, req.body, req.params.id || null) } }));
const serviceStatus = asyncHandler(async (req, res) => success(res, { message: 'Service status updated', data: { service: await catalog.setServiceStatus(req, req.clinicContext, req.branchScope, req.params.id, req.body.status) } }));
const listPackages = asyncHandler(async (req, res) => success(res, { data: await catalog.listPackages(req.clinicContext, req.branchScope, req.query) }));
const getPackage = asyncHandler(async (req, res) => success(res, { data: { package: await catalog.getPackage(req.clinicContext, req.branchScope, req.params.id) } }));
const savePackage = asyncHandler(async (req, res) => success(res, { status: req.params.id ? 200 : 201, message: req.params.id ? 'Package updated' : 'Package created', data: { package: await catalog.savePackage(req, req.clinicContext, req.branchScope, req.body, req.params.id || null) } }));

module.exports = { listServices, getService, saveService, serviceStatus, listPackages, getPackage, savePackage };
