'use strict';

const multer = require('multer');
const { AppError, badRequest } = require('../utils/errors');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });
const signatures = [
  { format: 'jpg', mime: 'image/jpeg', test: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { format: 'png', mime: 'image/png', test: (b) => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  { format: 'webp', mime: 'image/webp', test: (b) => b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
];

const videoSignatures = [
  { format: 'mp4', mime: 'video/mp4', test: (b) => b.length >= 12 && b.toString('ascii', 4, 8) === 'ftyp' },
  { format: 'webm', mime: 'video/webm', test: (b) => b.length >= 4 && b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
];

function validateImageContent(req, res, next) {
  if (!req.file) return next(badRequest('Choose an image or video to upload', { code: 'IMAGE_REQUIRED' }));
  if (String(req.file.mimetype || '').startsWith('image/') && req.file.size > 5 * 1024 * 1024) return next(new AppError(413, 'Images must be 5 MB or smaller', { code: 'FILE_TOO_LARGE' }));
  const detectedImage = signatures.find((s) => s.test(req.file.buffer));
  const detectedVideo = videoSignatures.find((s) => s.test(req.file.buffer));
  const detected = detectedImage || detectedVideo;
  if (!detected || detected.mime !== req.file.mimetype) return next(badRequest('Upload a valid JPG, PNG, WebP, MP4, or WebM file', { code: 'INVALID_IMAGE' }));
  req.detectedImage = detected;
  return next();
}

module.exports = { uploadImage: upload.single('image'), validateImageContent };
