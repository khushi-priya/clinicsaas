'use strict';
const service = require('../services/medicalDocumentService');
const { success, asyncHandler } = require('../utils/responseHandler');
const sendFile = (res, result) => res.set({ 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' }).type(result.row.mimeType).attachment(result.row.originalFilename).sendFile(result.path);
module.exports = {
  list: asyncHandler(async (req,res) => success(res,{ data: await service.list(req.clinicContext,req.branchScope,req.query.patientId) })),
  upload: asyncHandler(async (req,res) => success(res,{ status:201, message:'Medical document uploaded', data: await service.upload(req,req.clinicContext,req.branchScope,req.body,req.file) })),
  download: asyncHandler(async (req,res) => sendFile(res,await service.getClinicDocument(req.params.id,req.clinicContext,req.branchScope))),
  remove: asyncHandler(async (req,res) => success(res,{ message:'Medical document deleted', data: await service.remove(req.params.id,req,req.clinicContext,req.branchScope) })),
  patientDownload: asyncHandler(async (req,res) => sendFile(res,await service.getPatientDocument(req.params.id,req.user.id))),
};
