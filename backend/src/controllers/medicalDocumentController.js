'use strict';
const service = require('../services/medicalDocumentService');
const { success, asyncHandler } = require('../utils/responseHandler');

function sendFile(res, result, disposition) {
  const filename = encodeURIComponent(result.originalFilename).replace(/['()]/g, escape);
  return res.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Disposition': `${disposition}; filename*=UTF-8''${filename}`,
  }).type(result.mimeType).sendFile(result.path);
}

module.exports = {
  list: asyncHandler(async (req,res) => success(res,{ data: await service.list(req.clinicContext,req.branchScope,req.query) })),
  upload: asyncHandler(async (req,res) => success(res,{ status:201, message:'Medical document uploaded', data: await service.upload(req,req.clinicContext,req.branchScope,req.body,req.file) })),
  preview: asyncHandler(async (req,res) => sendFile(res,await service.getClinicDocument(req.params.id,req,req.clinicContext,req.branchScope,'previewed'),'inline')),
  download: asyncHandler(async (req,res) => sendFile(res,await service.getClinicDocument(req.params.id,req,req.clinicContext,req.branchScope,'downloaded'),'attachment')),
  setStatus: asyncHandler(async (req,res) => success(res,{ message:'Document status updated', data: await service.setStatus(req.params.id,req.body.status,req,req.clinicContext,req.branchScope) })),
  auditHistory: asyncHandler(async (req,res) => success(res,{ data: await service.auditHistory(req.params.id,req.clinicContext,req.branchScope) })),
  remove: asyncHandler(async (req,res) => success(res,{ message:'Document archived', data: await service.setStatus(req.params.id,'archived',req,req.clinicContext,req.branchScope) })),
  patientDownload: asyncHandler(async (req,res) => sendFile(res,await service.getPatientDocument(req.params.id,req.user.id),'attachment')),
};
