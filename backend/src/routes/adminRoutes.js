'use strict';

const router = require('express').Router();
const c = require('../controllers/adminController');
const v = require('../validators/adminValidator');
const validateRequest = require('../middleware/validateRequest');
const authenticate = require('../middleware/authenticate');
const requireAccountActive = require('../middleware/requireAccountActive');
const requirePlatformRole = require('../middleware/requirePlatformRole');

// Platform administration: super_admin through the admin portal only.
router.use(authenticate, requireAccountActive, requirePlatformRole('super_admin'));

router.get('/clinics', c.listClinics);
router.patch('/clinics/:id/status', validateRequest(v.clinicStatus), c.setClinicStatus);

module.exports = router;
