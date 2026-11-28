'use strict';

const website = require('../services/publicWebsiteService');
const categories = require('../services/clinicCategoryService');
const { success, asyncHandler } = require('../utils/responseHandler');

module.exports = {
  specialities: asyncHandler(async (_req, res) => success(res, { data: await categories.listActive() })),
  discover: asyncHandler(async (req, res) => success(res, { data: await website.discover({ query: String(req.query.query || '').slice(0, 120), city: String(req.query.city || '').slice(0, 100), speciality: String(req.query.speciality || '').slice(0, 150) }) })),
  get: asyncHandler(async (req, res) => success(res, { data: await website.getBySlug(req.params.slug) })),
  preview: asyncHandler(async (req, res) => success(res, { data: await website.getPreview(req.clinicContext.clinicId) })),
};
