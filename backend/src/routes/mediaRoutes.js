'use strict';

const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const requireAccountActive = require('../middleware/requireAccountActive');
const requireClinicMembership = require('../middleware/requireClinicMembership');
const requireActiveClinic = require('../middleware/requireActiveClinic');
const requirePermission = require('../middleware/requirePermission');
const { uploadImage, validateImageContent } = require('../middleware/uploadValidation');
const c = require('../controllers/mediaController');
const requireClinicModule = require('../middleware/requireClinicModule');

router.use(authenticate, requireAccountActive, requireClinicMembership, requireActiveClinic);
router.get('/status', requirePermission('website.manage', 'clinic.settings.view', { any: true }), c.status);
router.get('/', requirePermission('website.manage', 'clinic.settings.update', 'employees.update', { any: true }), c.list);
router.post('/', requireClinicModule('custom_branding'), requirePermission('website.manage', 'clinic.settings.update', 'employees.update', { any: true }), (req, res, next) => uploadImage(req, res, (err) => {
  if (err) return next(err);
  return next();
}), validateImageContent, c.upload);
router.delete('/:id', requireClinicModule('custom_branding'), requirePermission('website.manage', 'clinic.settings.update', 'employees.update', { any: true }), c.remove);

module.exports = router;
