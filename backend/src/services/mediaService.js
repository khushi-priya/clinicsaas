'use strict';

const path = require('path');
const { MediaAsset, ClinicMembership, DoctorProfile, ClinicServiceItem, Branch, sequelize } = require('../models');
const storage = require('./localMediaStorage');
const audit = require('./auditService');
const { AUDIT } = require('../utils/constants');
const { badRequest, notFound, AppError } = require('../utils/errors');

const PURPOSES = new Set(['logo', 'cover', 'banner', 'video', 'gallery', 'branch', 'doctor', 'employee', 'service', 'speciality']);
const permissionFor = (purpose) => ['gallery', 'banner', 'cover', 'video', 'speciality', 'service'].includes(purpose) ? 'website.manage' : ['doctor', 'employee'].includes(purpose) ? 'employees.update' : 'clinic.settings.update';

function status(ctx) {
  if (!ctx.permissions.has('website.manage') && !ctx.permissions.has('clinic.settings.view')) {
    throw new AppError(403, 'You do not have permission to view media configuration', { code: 'PERMISSION_DENIED' });
  }
  return storage.status();
}

async function list(ctx, purpose) {
  const where = { clinicId: ctx.clinicId };
  if (purpose) {
    if (!PURPOSES.has(purpose)) throw badRequest('Invalid media purpose', { code: 'INVALID_MEDIA_PURPOSE' });
    where.purpose = purpose;
  }
  const assets = await MediaAsset.findAll({ where, order: [['createdAt', 'DESC']] });
  return assets.map((a) => ({ id: a.id, purpose: a.purpose, relatedEntityId: a.relatedEntityId, url: a.secureUrl, format: a.format, mimeType: a.mimeType, bytes: a.bytes, originalFilename: a.originalFilename, storedFilename: a.storedFilename, width: a.width, height: a.height, createdAt: a.createdAt }));
}

async function assertRelatedEntity(ctx, purpose, relatedEntityId) {
  if (!['doctor', 'employee', 'service', 'branch'].includes(purpose)) return;
  if (!Number.isInteger(relatedEntityId) || relatedEntityId <= 0) throw badRequest('Choose the related clinic record for this image', { code: 'RELATED_ENTITY_REQUIRED' });
  const owner = purpose === 'doctor'
    ? await DoctorProfile.findOne({ where: { clinicId: ctx.clinicId, membershipId: relatedEntityId } })
    : purpose === 'employee'
      ? await ClinicMembership.findOne({ where: { clinicId: ctx.clinicId, id: relatedEntityId } })
      : purpose === 'service'
        ? await ClinicServiceItem.findOne({ where: { clinicId: ctx.clinicId, id: relatedEntityId } })
        : await Branch.findOne({ where: { clinicId: ctx.clinicId, id: relatedEntityId } });
  if (!owner) throw notFound('Related clinic record not found');
}

async function upload(req, ctx) {
  const purpose = req.body.purpose;
  const relatedEntityId = req.body.relatedEntityId ? Number(req.body.relatedEntityId) : null;
  if (!PURPOSES.has(purpose)) throw badRequest('Choose a supported clinic media type', { code: 'INVALID_MEDIA_PURPOSE' });
  if (!ctx.permissions.has(permissionFor(purpose))) throw new AppError(403, 'You do not have permission to upload this image', { code: 'PERMISSION_DENIED' });
  if (!req.file || !req.detectedImage) throw badRequest('Choose a valid image or video to upload', { code: 'IMAGE_REQUIRED' });
  const isVideo = req.detectedImage.mime.startsWith('video/');
  if (isVideo !== (purpose === 'video')) throw badRequest(purpose === 'video' ? 'Choose an MP4 or WebM video' : 'Choose an image file for this media type', { code: 'MEDIA_TYPE_MISMATCH' });
  await assertRelatedEntity(ctx, purpose, relatedEntityId);

  const stored = await storage.uploadFile({ clinicId: ctx.clinicId, category: purpose, buffer: req.file.buffer, mimeType: req.detectedImage.mime });
  const oldAssets = ['logo', 'cover', 'video'].includes(purpose) ? await MediaAsset.findAll({ where: { clinicId: ctx.clinicId, purpose } }) : [];
  try {
    const asset = await sequelize.transaction(async (transaction) => {
      const created = await MediaAsset.create({
        clinicId: ctx.clinicId, purpose, relatedEntityId, publicId: stored.key, storedFilename: stored.filename, secureUrl: storage.getFileUrl(stored.key),
        resourceType: isVideo ? 'video' : 'image', format: req.detectedImage.format, mimeType: req.detectedImage.mime,
        originalFilename: path.basename(req.file.originalname || 'image').slice(0, 255), width: null,
        height: null, bytes: stored.bytes, uploadedBy: req.user.id,
      }, { transaction });
      if (oldAssets.length) await MediaAsset.destroy({ where: { id: oldAssets.map((a) => a.id), clinicId: ctx.clinicId }, transaction });
      await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.MEDIA_UPLOADED, entityType: 'media', entityId: created.id, req, metadata: { purpose }, transaction });
      return created;
    });
    await Promise.all(oldAssets.filter((old) => storage.isLocalUrl(old.secureUrl)).map((old) => storage.deleteFile(old.publicId).catch(() => false)));
    return { id: asset.id, purpose: asset.purpose, relatedEntityId: asset.relatedEntityId, url: asset.secureUrl, format: asset.format, mimeType: asset.mimeType, bytes: asset.bytes, originalFilename: asset.originalFilename, storedFilename: asset.storedFilename, width: asset.width, height: asset.height, createdAt: asset.createdAt };
  } catch (error) {
    await storage.deleteFile(stored.key).catch(() => false);
    throw error;
  }
}

async function remove(req, ctx, id) {
  const asset = await MediaAsset.findOne({ where: { id, clinicId: ctx.clinicId } });
  if (!asset) throw notFound('Image not found');
  if (!ctx.permissions.has(permissionFor(asset.purpose))) throw new AppError(403, 'You do not have permission to delete this image', { code: 'PERMISSION_DENIED' });
  await sequelize.transaction(async (transaction) => {
    await asset.destroy({ transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.MEDIA_DELETED, entityType: 'media', entityId: asset.id, req, metadata: { purpose: asset.purpose }, transaction });
  });
  if (storage.isLocalUrl(asset.secureUrl)) await storage.deleteFile(asset.publicId);
}

module.exports = { list, status, upload, remove, PURPOSES };
