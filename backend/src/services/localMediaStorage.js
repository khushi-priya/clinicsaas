'use strict';

const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const root = path.resolve(__dirname, '../../uploads/clinics');
const categories = new Set(['logo', 'cover', 'banner', 'video', 'gallery', 'speciality', 'service', 'doctor', 'employee', 'branch']);
const extensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'video/mp4': '.mp4', 'video/webm': '.webm' };

function relativeKey(clinicId, category, filename) {
  if (!Number.isSafeInteger(Number(clinicId)) || Number(clinicId) <= 0 || !categories.has(category)
    || path.basename(filename) !== filename || !/^[a-f0-9-]+\.(jpg|png|webp|mp4|webm)$/.test(filename)) {
    const error = new Error('Invalid clinic image path');
    error.code = 'INVALID_MEDIA_PATH';
    throw error;
  }
  return `${clinicId}/${category}/${filename}`;
}

async function uploadFile({ clinicId, category, buffer, mimeType }) {
  const extension = extensions[mimeType];
  if (!extension || !Buffer.isBuffer(buffer)) throw new Error('Unsupported local image upload');
  const filename = `${randomUUID()}${extension}`;
  const key = relativeKey(clinicId, category, filename);
  const destination = path.resolve(root, key);
  if (!destination.startsWith(`${root}${path.sep}`)) throw new Error('Invalid clinic image path');
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, buffer, { flag: 'wx', mode: 0o644 });
  return { key, filename, url: `/uploads/clinics/${key}`, bytes: buffer.length };
}

async function deleteFile(key) {
  if (typeof key !== 'string') return false;
  const parts = key.split('/');
  if (parts.length !== 3) return false;
  const normalized = relativeKey(Number(parts[0]), parts[1], parts[2]);
  const destination = path.resolve(root, normalized);
  if (!destination.startsWith(`${root}${path.sep}`)) return false;
  try { await fs.unlink(destination); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

function filePath(key) {
  const parts = String(key || '').split('/');
  if (parts.length !== 3) return null;
  const normalized = relativeKey(Number(parts[0]), parts[1], parts[2]);
  const destination = path.resolve(root, normalized);
  return destination.startsWith(`${root}${path.sep}`) ? destination : null;
}

function getFileUrl(key) {
  const safePath = filePath(key);
  if (!safePath) throw new Error('Invalid clinic image path');
  return `/uploads/clinics/${key}`;
}

function isLocalUrl(url) { return typeof url === 'string' && url.startsWith('/uploads/clinics/'); }

async function status() {
  try {
    await fs.mkdir(root, { recursive: true });
    await fs.access(root, require('fs').constants.W_OK);
    return { configured: true, provider: 'local', message: 'Clinic images are stored on this server.' };
  } catch (_) {
    return { configured: false, provider: 'local', message: 'Clinic image storage is not writable. Grant the backend process write access to backend/uploads/clinics and restart it.' };
  }
}

module.exports = { uploadFile, deleteFile, getFileUrl, filePath, status, isLocalUrl, root };
