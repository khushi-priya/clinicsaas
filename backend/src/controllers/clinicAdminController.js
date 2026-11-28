'use strict';

const clinicAdmin = require('../services/clinicAdminService');
const invoices = require('../services/clinicInvoiceService');
const clinical = require('../services/clinicalRecordService');
const { success, asyncHandler } = require('../utils/responseHandler');
const addressGeocoder = require('../services/openStreetMapGeocoder');

const profile = asyncHandler(async (req, res) => success(res, { data: { profile: await clinicAdmin.getProfile(req.clinicContext) } }));
const updateProfile = asyncHandler(async (req, res) => success(res, { message: 'Clinic profile updated', data: { profile: await clinicAdmin.updateProfile(req, req.clinicContext, req.body) } }));
const publishWebsite = asyncHandler(async (req, res) => success(res, { message: 'Website publication updated', data: { website: await clinicAdmin.setWebsitePublished(req, req.clinicContext, req.body.published) } }));
const websiteReadiness = asyncHandler(async (req, res) => success(res, { data: { readiness: await clinicAdmin.getWebsiteReadiness(req.clinicContext) } }));
const settings = asyncHandler(async (req, res) => success(res, { data: { settings: await clinicAdmin.getSettings(req.clinicContext) } }));
const updateSettings = asyncHandler(async (req, res) => success(res, { message: 'Clinic settings updated', data: { settings: await clinicAdmin.updateSettings(req, req.clinicContext, req.body) } }));
const workingHours = asyncHandler(async (req, res) => success(res, { data: await clinicAdmin.getWorkingHours(req.clinicContext) }));
const updateWorkingHours = asyncHandler(async (req, res) => success(res, { message: 'Working hours and holidays updated', data: await clinicAdmin.updateWorkingHours(req, req.clinicContext, req.body) }));
const auditLogs = asyncHandler(async (req, res) => success(res, { data: await clinicAdmin.listAuditLogs(req.clinicContext, req.branchScope, req.query) }));
const billingSettings = asyncHandler(async (req, res) => success(res, { data: await clinicAdmin.getBillingSettings(req.clinicContext, req.branch?.id || null) }));
const updateBillingSettings = asyncHandler(async (req, res) => success(res, { message: 'Billing configuration updated', data: await clinicAdmin.updateBillingSettings(req, req.clinicContext, req.branch || null, req.body) }));
const listInvoices = asyncHandler(async (req, res) => success(res, { data: await invoices.list(req.clinicContext, req.branchScope, req.query) }));
const createInvoice = asyncHandler(async (req, res) => success(res, { status: 201, message: 'Invoice created', data: { invoice: await invoices.create(req, req.clinicContext, req.branchScope, req.body, req.branch || null) } }));
const invoiceDetail = asyncHandler(async (req, res) => success(res, { data: { invoice: await invoices.detail(req.clinicContext, req.branchScope, req.params.id) } }));
const invoicePayment = asyncHandler(async (req, res) => success(res, { message: 'Payment recorded', data: { invoice: await invoices.recordPayment(req, req.clinicContext, req.branchScope, req.params.id, req.body) } }));
const razorpayOrder = asyncHandler(async (req, res) => success(res, { data: { order: await invoices.createRazorpayOrder(req, req.clinicContext, req.branchScope, req.params.id) } }));
const verifyRazorpayPayment = asyncHandler(async (req, res) => success(res, { message: 'Razorpay payment verified', data: { invoice: await invoices.verifyRazorpayPayment(req, req.clinicContext, req.branchScope, req.params.id, req.body) } }));
const searchBusinessAddress = asyncHandler(async (req, res) => success(res, { data: { results: await addressGeocoder.search(req.query.q) } }));
const consultations = asyncHandler(async (req, res) => success(res, { data: await clinical.listConsultations(req.clinicContext, req.branchScope, req.query) }));
const createConsultation = asyncHandler(async (req, res) => success(res, { status: 201, message: 'Consultation draft created', data: { consultation: await clinical.createConsultation(req, req.clinicContext, req.branchScope, req.body) } }));
const updateConsultation = asyncHandler(async (req, res) => success(res, { message: 'Consultation draft saved', data: { consultation: await clinical.updateConsultation(req, req.clinicContext, req.branchScope, req.params.id, req.body) } }));
const finalizeConsultation = asyncHandler(async (req, res) => success(res, { message: 'Consultation finalized', data: { consultation: await clinical.finalizeConsultation(req, req.clinicContext, req.branchScope, req.params.id) } }));
const recordVitals = asyncHandler(async (req, res) => success(res, { status: 201, message: 'Vitals recorded', data: { vitals: await clinical.recordVitals(req, req.clinicContext, req.branchScope, req.params.patientId, req.body) } }));
const patientHistory = asyncHandler(async (req, res) => success(res, { data: await clinical.patientHistory(req.clinicContext, req.branchScope, req.params.patientId) }));

module.exports = { profile, updateProfile, publishWebsite, websiteReadiness, settings, updateSettings, workingHours, updateWorkingHours, auditLogs, billingSettings, updateBillingSettings, listInvoices, createInvoice, invoiceDetail, invoicePayment, razorpayOrder, verifyRazorpayPayment, searchBusinessAddress, consultations, createConsultation, updateConsultation, finalizeConsultation, recordVitals, patientHistory };
