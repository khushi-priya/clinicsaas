'use strict';

const registration = require('../services/clinicRegistrationService');
const { success, created, asyncHandler } = require('../utils/responseHandler');

const initiateClinic = asyncHandler(async (req, res) => {
  const data = await registration.initiateClinic(req, req.body);
  return success(res, { message: 'Verification code sent', data });
});

const completeClinic = asyncHandler(async (req, res) => {
  const data = await registration.completeClinic(req);
  return created(res, {
    message: data.awaitingApproval
      ? 'Clinic registered. It will be activated once the platform team approves it.'
      : 'Clinic registered successfully. You can now log in.',
    data,
  });
});

const initiatePatient = asyncHandler(async (req, res) => {
  const data = await registration.initiatePatient(req, req.body);
  return success(res, { message: 'Verification code sent', data });
});

const completePatient = asyncHandler(async (req, res) => {
  const { state, csrfToken } = await registration.completePatient(req);
  return created(res, { message: 'Registration complete', data: { ...state, csrfToken } });
});

module.exports = { initiateClinic, completeClinic, initiatePatient, completePatient };
