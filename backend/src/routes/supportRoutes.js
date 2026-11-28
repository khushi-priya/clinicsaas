'use strict';
const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const requireAccountActive = require('../middleware/requireAccountActive');
const requireClinicMembership = require('../middleware/requireClinicMembership');
const requireActiveClinic = require('../middleware/requireActiveClinic');
const validate = require('../middleware/validateRequest');
const v = require('../validators/superAdminPlatformValidator');
const c = require('../controllers/supportTicketController');

// Clinic support stays available during subscription read-only or expiry so clinics can request help.
router.use(authenticate, requireAccountActive, requireClinicMembership, requireActiveClinic);
router.get('/', validate(v.clinicTicketQuery, 'query'), c.listClinic);
router.post('/', validate(v.ticketCreate), c.createClinic);
router.get('/:id', validate(require('../validators/superAdminValidator').categoryParams, 'params'), c.detailsClinic);
router.post('/:id/replies', validate(require('../validators/superAdminValidator').categoryParams, 'params'), validate(v.ticketReply), c.replyClinic);
module.exports = router;
