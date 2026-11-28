'use strict';

const router = require('express').Router();
const csrfProtection = require('../middleware/csrfProtection');

router.get('/health', (req, res) => res.json({ success: true, message: 'OK', data: { status: 'up' } }));

// CSRF applies to every state-changing request below (the session holds the token).
router.use(csrfProtection);

router.use('/auth', require('./authRoutes'));
router.use('/register', require('./registrationRoutes'));
router.use('/invitations', require('./invitationRoutes'));
router.use('/clinic/roles', require('./roleRoutes'));
router.use('/clinic/media', require('./mediaRoutes'));
router.use('/clinic/operations', require('./clinicOperationsRoutes'));
router.use('/clinic/support-tickets', require('./supportRoutes'));
router.use('/public', require('./publicWebsiteRoutes'));
router.use('/clinic', require('./employeeRoutes'));
router.use('/patient/portal', require('./patientPortalRoutes'));
router.use('/admin', require('./adminRoutes'));
router.use('/super-admin', require('./superAdminRoutes'));

module.exports = router;
