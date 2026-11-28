'use strict';

const media = require('../services/mediaService');
const storage = require('../services/localMediaStorage');
const { MediaAsset, Clinic, ClinicMembership, User, Role } = require('../models');
const permissionService = require('../services/permissionService');
const fs = require('fs');
const { success, asyncHandler } = require('../utils/responseHandler');
const { notFound } = require('../utils/errors');
const PUBLIC_PURPOSES = new Set(['logo', 'cover', 'banner', 'video', 'gallery', 'speciality', 'service', 'doctor', 'branch']);
const imageMimeTypes = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const list = asyncHandler(async (req, res) => success(res, { data: { assets: await media.list(req.clinicContext, req.query.purpose) } }));
const status = asyncHandler(async (req, res) => success(res, { data: { storage: await media.status(req.clinicContext) } }));
const upload = asyncHandler(async (req, res) => success(res, { message: 'Media uploaded', data: { asset: await media.upload(req, req.clinicContext) }, status: 201 }));
const remove = asyncHandler(async (req, res) => { await media.remove(req, req.clinicContext, Number(req.params.id)); return success(res, { message: 'Image deleted' }); });

const authorizeFileRead = asyncHandler(async (req, res, next) => {
  const parts = req.path.split('/').filter(Boolean);
  if (parts.length !== 3) throw notFound('Clinic image not found');
  const [clinicPart, category, filename] = parts;
  const clinicId = Number(clinicPart);
  const key = `${clinicId}/${category}/${filename}`;
  const asset = await MediaAsset.findOne({ where: { clinicId, publicId: key, secureUrl: `/uploads/clinics/${key}` } });
  if (!asset) throw notFound('Clinic image not found');
  const clinic = await Clinic.findOne({ where: { id: clinicId, status: 'active' }, attributes: ['id', 'websitePublished'] });
  let allowed = Boolean(clinic?.websitePublished && PUBLIC_PURPOSES.has(asset.purpose));
  if (!allowed && clinic && req.session?.userId && req.session?.activeMembershipId) {
    const user = await User.findByPk(req.session.userId, { attributes: ['id', 'status', 'sessionVersion'] });
    const membership = await ClinicMembership.findOne({ where: { id: req.session.activeMembershipId, userId: user?.id, clinicId }, include: [{ model: Role, as: 'role' }] });
    if (user?.status === 'active' && user.sessionVersion === req.session.sessionVersion && membership?.status === 'active' && membership.role?.isActive) {
      const permissions = new Set(await permissionService.permissionsOfRole(membership.roleId));
      allowed = permissions.has('website.manage');
    }
  }
  const file = storage.filePath(key);
  if (!allowed || !file) throw notFound('Clinic image not found');
  try { await fs.promises.access(file, fs.constants.R_OK); }
  catch (_) { throw notFound('Clinic image not found'); }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', clinic.websitePublished ? 'public, max-age=3600' : 'private, no-store');
  const format = String(asset.format || '').toLowerCase();
  const fallbackMime = imageMimeTypes[format] || imageMimeTypes[filename.split('.').pop().toLowerCase()];
  res.setHeader('Content-Type', asset.mimeType || fallbackMime || 'application/octet-stream');
  return next();
});

module.exports = { list, status, upload, remove, authorizeFileRead };
