'use strict';

const router = require('express').Router();
const c = require('../controllers/invitationController');
const v = require('../validators/invitationValidator');
const validateRequest = require('../middleware/validateRequest');
const limiter = require('../middleware/rateLimiter');

router.get('/verify/:token', limiter.invitationLimiter, validateRequest(v.tokenParam, 'params'), c.verify);
router.post('/accept', limiter.invitationLimiter, validateRequest(v.acceptInvitation), c.accept);

module.exports = router;
