'use strict';

const { AuditLog } = require('../models');

/**
 * Records a security event. Pass `transaction` when logging inside a transaction so the entry
 * commits / rolls back together with the change it describes.
 * Never put secrets (passwords, OTPs, tokens) in metadata.
 */
async function log({ userId = null, clinicId = null, action, entityType = null, entityId = null, req = null, metadata = null, transaction } = {}) {
  try {
    await AuditLog.create(
      {
        userId,
        clinicId,
        action,
        entityType,
        entityId: entityId === null || entityId === undefined ? null : String(entityId),
        ipAddress: req ? (req.ip || '').slice(0, 64) : null,
        userAgent: req ? String(req.get('user-agent') || '').slice(0, 255) : null,
        metadata,
      },
      { transaction }
    );
  } catch (err) {
    // Auditing must never break the request flow.
    // eslint-disable-next-line no-console
    console.error('[audit] failed to write audit log:', err.message);
  }
}

module.exports = { log };
