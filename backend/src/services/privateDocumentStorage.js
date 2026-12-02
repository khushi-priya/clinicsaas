'use strict';
const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');
const { createHash } = require('crypto');
const root = path.resolve(__dirname, '../../private/medical-documents');
const types = {
  'application/pdf': { extension: '.pdf', check: (b) => b.length >= 5 && b.subarray(0,5).toString('ascii') === '%PDF-' },
  'image/jpeg': { extension: '.jpg', check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { extension: '.png', check: (b) => b.length >= 8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) },
};
async function store(file) {
  const type = types[file?.mimetype];
  if (!type || !Buffer.isBuffer(file.buffer) || !type.check(file.buffer)) { const e = new Error('Upload a valid PDF, JPG, or PNG document.'); e.statusCode = 400; e.code = 'INVALID_DOCUMENT'; throw e; }
  if (file.size > 10 * 1024 * 1024) { const e = new Error('Medical documents must be 10 MB or smaller.'); e.statusCode = 413; e.code = 'DOCUMENT_TOO_LARGE'; throw e; }
  const key = `${randomUUID()}${type.extension}`;
  const destination = path.resolve(root,key);
  if (!destination.startsWith(`${root}${path.sep}`)) throw new Error('Invalid document destination');
  await fs.mkdir(root,{recursive:true,mode:0o700}); await fs.writeFile(destination,file.buffer,{flag:'wx',mode:0o600});
  return { key, path: destination, mimeType:file.mimetype, bytes:file.size, checksumSha256: createHash('sha256').update(file.buffer).digest('hex') };
}
function filePath(key) {
  if (typeof key !== 'string' || !/^[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(key)) return null;
  const target = path.resolve(root,key); return target.startsWith(`${root}${path.sep}`) ? target : null;
}
async function remove(key) { const target = filePath(key); if (!target) return false; try { await fs.unlink(target); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } }
module.exports = { root, store, filePath, remove };
