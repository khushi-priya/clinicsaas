'use strict';
const service = require('../services/supportTicketService');
const { success, created, asyncHandler } = require('../utils/responseHandler');
const listClinic = asyncHandler(async (req, res) => success(res, { data: await service.clinicList(req.clinicContext, req.user.id, req.query) }));
const createClinic = asyncHandler(async (req, res) => created(res, { data: await service.clinicCreate(req.clinicContext, req.user, req.body, req) }));
const detailsClinic = asyncHandler(async (req, res) => success(res, { data: await service.clinicDetails(req.clinicContext, req.params.id) }));
const replyClinic = asyncHandler(async (req, res) => success(res, { message: 'Reply added', data: await service.addReply(req.params.id, req.user, req.body, req, false) }));
module.exports = { listClinic, createClinic, detailsClinic, replyClinic };
